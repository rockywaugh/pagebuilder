import { currentUser } from "@/lib/auth";
import { patternOffersCheckout } from "@/lib/checkout";
import { STEP_COPY, nextStep } from "@/lib/guide";
import { requireProject } from "@/lib/project";
import { toPublic } from "@/lib/public-project";
import { cleanText, newId } from "@/lib/sanitize";
import { jsonError, sameOrigin } from "@/lib/security";
import { notifyGuestPageReady } from "@/lib/guest";
import { entitlementsFor, listProjectsForOwner, saveProject, saveUser } from "@/lib/store";
import type { CheckoutFeature } from "@/lib/types";

function isCheckoutFeature(value: unknown): value is CheckoutFeature {
  return value === "none" || value === "hosted";
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return jsonError("Blocked cross-origin request.", 403);

  const body = (await request.json().catch(() => null)) as {
    feature?: string;
    payoutEmail?: string;
    advance?: boolean;
  } | null;
  if (!isCheckoutFeature(body?.feature)) {
    return jsonError("Choose a checkout option.");
  }

  const feature = body.feature;
  const { user, project } = await requireProject();

  if (!patternOffersCheckout(project.spec.patternId)) {
    project.checkoutFeature = "none";
    project.spec = { ...project.spec, checkoutFeature: "none", showCheckout: false };
    project.step = "complete";
    await saveProject(project);
    return Response.json({ ready: true, project: await toPublic(project, user) });
  }

  const payoutEmail = cleanText(body?.payoutEmail || project.spec.payoutEmail || user?.payoutEmail || "", 120);

  project.checkoutFeature = feature;
  project.spec = {
    ...project.spec,
    checkoutFeature: feature,
    showCheckout: feature === "hosted" ? true : project.spec.showCheckout,
    payoutEmail: feature === "hosted" ? payoutEmail : project.spec.payoutEmail,
  };
  project.previewRevision += 1;

  if (feature === "none") {
    if (body?.advance === false) {
      project.step = "pricing";
      await saveProject(project);
      return Response.json({ ready: false, project: await toPublic(project, user) });
    }
    project.step = "complete";
    if (project.messages.at(-1)?.text !== STEP_COPY.complete.prompt) {
      project.messages.push({
        id: newId("msg"),
        role: "assistant",
        text: STEP_COPY.complete.prompt,
        createdAt: new Date().toISOString(),
      });
    }
    await saveProject(project);
    const guestMail = user ? null : await notifyGuestPageReady(project);
    return Response.json({ ready: true, project: await toPublic(project, user), guestMail });
  }

  if (!payoutEmail || !payoutEmail.includes("@")) {
    await saveProject(project);
    return Response.json({
      ready: false,
      needsPayout: true,
      project: await toPublic(project, user),
    });
  }

  if (!user) {
    await saveProject(project);
    return Response.json({
      ready: false,
      needsAuth: true,
      project: await toPublic(project, user),
    });
  }

  if (payoutEmail !== user.payoutEmail) {
    user.payoutEmail = payoutEmail;
    await saveUser(user);
  }

  const pages = await listProjectsForOwner(user.id);
  const entitlement = entitlementsFor(user, project, pages.length);

  if (!entitlement.membership) {
    await saveProject(project);
    return Response.json({
      ready: false,
      needsMembership: true,
      project: await toPublic(project, user),
    });
  }

  if (!entitlement.hasPaymentMethod) {
    await saveProject(project);
    return Response.json({
      ready: false,
      needsPaymentMethod: true,
      project: await toPublic(project, user),
    });
  }

  if (!entitlement.hostedCheckout) {
    await saveProject(project);
    return Response.json({
      ready: false,
      needsHostedCheckout: true,
      project: await toPublic(project, user),
    });
  }

  project.step = nextStep("checkout", project.spec.patternId, { checkoutOn: true });
  if (project.messages.at(-1)?.text !== STEP_COPY.pricing.prompt) {
    project.messages.push({
      id: newId("msg"),
      role: "assistant",
      text: STEP_COPY.pricing.prompt,
      createdAt: new Date().toISOString(),
    });
  }
  await saveProject(project);

  return Response.json({
    ready: true,
    project: await toPublic(project, user),
  });
}
