import { currentUser } from "@/lib/auth";
import { jsonError, sameOrigin } from "@/lib/security";
import { createBillingPortal } from "@/lib/stripe";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return jsonError("Blocked cross-origin request.", 403);
  const user = await currentUser();
  if (!user) return jsonError("Create an account first.", 401, { needsAuth: true });
  if (!user.stripeCustomerId) {
    return jsonError("Start a membership to manage billing in Stripe.", 400);
  }
  const session = await createBillingPortal(user.stripeCustomerId);
  if (!session?.url) return jsonError("Stripe billing portal is not configured.", 503);
  return Response.json({ url: session.url });
}
