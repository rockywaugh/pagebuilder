import { currentUser } from "@/lib/auth";
import { jsonError, sameOrigin } from "@/lib/security";
import { createBillingPortal, createCheckout } from "@/lib/stripe";
import { requireProject } from "@/lib/project";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return jsonError("Blocked cross-origin request.", 403);
  const user = await currentUser();
  if (!user) return jsonError("Create an account first.", 401, { needsAuth: true });

  if (user.stripeCustomerId) {
    const portal = await createBillingPortal(user.stripeCustomerId);
    if (portal?.url) return Response.json({ url: portal.url });
  }

  const { project } = await requireProject();
  const session = await createCheckout({
    kind: "membership",
    email: user.email,
    projectId: project.id,
    userId: user.id,
    returnTo: "/account",
  });
  if (session?.url) return Response.json({ url: session.url });

  return jsonError("Add a card through Stripe Checkout after Stripe keys are configured.", 503, {
    demo: true,
  });
}
