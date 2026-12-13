import { recordAnalyticsEvent, saveShopOrder, visitorHashFor } from "@/lib/analytics-db";
import { feeCents, formatUsd } from "@/lib/checkout";
import { demoPaymentsAllowed } from "@/lib/config";
import { requireProject } from "@/lib/project";
import { findProjectIdBySlug } from "@/lib/published";
import { cleanText, isValidEmail, newId } from "@/lib/sanitize";
import { jsonError, sameOrigin } from "@/lib/security";
import { isValidSiteSlug } from "@/lib/site-url";
import { loadProject } from "@/lib/store";
import { createShopCheckout, stripeClient } from "@/lib/stripe";

type OrderItem = {
  id?: string;
  name?: string;
  qty?: number;
  priceCents?: number;
  size?: string;
};

export async function POST(request: Request) {
  if (!sameOrigin(request)) return jsonError("Blocked cross-origin request.", 403);

  const body = (await request.json().catch(() => null)) as {
    site?: string;
    items?: OrderItem[];
    buyerEmail?: string;
    buyerName?: string;
    methodLabel?: string;
  } | null;

  const site = cleanText(body?.site || "", 64).toLowerCase();
  let project = null;
  if (site) {
    if (!isValidSiteSlug(site)) return jsonError("Unknown page.", 404);
    const projectId = await findProjectIdBySlug(site);
    project = projectId ? await loadProject(projectId) : null;
  } else {
    project = (await requireProject()).project;
  }
  if (!project) return jsonError("Unknown page.", 404);
  if (project.checkoutFeature !== "hosted" && project.spec.checkoutFeature !== "hosted") {
    return jsonError("Checkout is not enabled on this page.");
  }

  const items = (body?.items ?? [])
    .map((item) => {
      const size = cleanText(item.size || "", 8);
      const baseName = cleanText(item.name || "Look", 80);
      return {
        id: cleanText(item.id || "", 40),
        name: size && !baseName.includes(size) ? `${baseName} · ${size}` : baseName,
        size: size || undefined,
        qty: Math.max(1, Math.min(20, Math.round(Number(item.qty) || 1))),
        priceCents: Math.max(0, Math.min(1_000_000, Math.round(Number(item.priceCents) || 0))),
      };
    })
    .filter((item) => item.priceCents > 0);

  if (!items.length) return jsonError("Add an item before checkout.");

  const buyerEmail = cleanText(body?.buyerEmail || "", 120).toLowerCase();
  if (buyerEmail && !isValidEmail(buyerEmail)) return jsonError("Enter a valid email.");

  const subtotal = items.reduce((sum, item) => sum + item.priceCents * item.qty, 0);
  const fee = feeCents(subtotal);
  const payout = subtotal - fee;
  const orderId = newId("ord");
  const stripe = stripeClient();

  if (stripe) {
    const session = await createShopCheckout({
      orderId,
      site: site || project.publishedSlug || "",
      projectId: project.id,
      ownerId: project.ownerId || undefined,
      email: buyerEmail || undefined,
      items,
      feeCents: fee,
    });
    if (!session?.url) return jsonError("Could not start checkout.");
    saveShopOrder({
      id: orderId,
      projectId: project.id,
      site: site || project.publishedSlug || undefined,
      status: "pending",
      buyerEmail,
      buyerName: cleanText(body?.buyerName || "", 80),
      items,
      subtotalCents: subtotal,
      feeCents: fee,
      payoutCents: payout,
      payoutEmail: project.spec.payoutEmail || "",
      stripeSessionId: session.id,
    });
    return Response.json({ ok: true, url: session.url, orderId });
  }

  if (!demoPaymentsAllowed()) {
    return jsonError("Card checkout is not configured.", 503);
  }

  saveShopOrder({
    id: orderId,
    projectId: project.id,
    site: site || project.publishedSlug || undefined,
    status: "demo",
    buyerEmail,
    buyerName: cleanText(body?.buyerName || "", 80),
    items,
    subtotalCents: subtotal,
    feeCents: fee,
    payoutCents: payout,
    payoutEmail: project.spec.payoutEmail || "",
  });
  recordAnalyticsEvent({
    site: site || project.publishedSlug || "pagebuilder",
    ownerId: project.ownerId,
    event: "purchase",
    visitorHash: visitorHashFor(request),
  });

  return Response.json({
    ok: true,
    orderId,
    total: formatUsd(subtotal),
    fee: formatUsd(fee),
    payout: formatUsd(payout),
    payoutEmail: project.spec.payoutEmail || "",
  });
}
