import { findShopOrderBySession, markShopOrderPaid, recordAnalyticsEvent } from "@/lib/analytics-db";
import { grantPaidPlan, kindFromSubscriptionId, revokePaidPlan } from "@/lib/billing";
import { keepPagesForMember } from "@/lib/guest";
import { jsonError } from "@/lib/security";
import { stripeClient, type CheckoutKind } from "@/lib/stripe";
import { findUserById, findUserByStripeCustomer, loadProject, saveProject, saveUser } from "@/lib/store";
import type Stripe from "stripe";

function isKind(value: unknown): value is CheckoutKind {
  return (
    value === "export" ||
    value === "membership" ||
    value === "hostedLogin" ||
    value === "hostedCheckout" ||
    value === "deploy"
  );
}

async function userFromStripe(userId?: string, customer?: string | Stripe.Customer | Stripe.DeletedCustomer | null) {
  if (userId) {
    const user = await findUserById(userId);
    if (user) return user;
  }
  const customerId = typeof customer === "string" ? customer : customer && "id" in customer ? customer.id : "";
  if (customerId) return findUserByStripeCustomer(customerId);
  return null;
}

export async function POST(request: Request) {
  const stripe = stripeClient();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) return jsonError("Stripe webhook is not configured.", 503);

  const signature = request.headers.get("stripe-signature");
  if (!signature) return jsonError("Missing signature.", 400);

  const payload = await request.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(payload, signature, secret);
  } catch {
    return jsonError("Invalid signature.", 400);
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const kind = session.metadata?.kind;
    const projectId = session.metadata?.projectId;
    const userId = session.metadata?.userId;
    const customerId = typeof session.customer === "string" ? session.customer : undefined;
    const subscriptionId = typeof session.subscription === "string" ? session.subscription : undefined;

    if (kind === "shop_order") {
      const orderId = session.metadata?.orderId;
      if (orderId) markShopOrderPaid(orderId);
      else if (session.id) {
        const found = findShopOrderBySession(session.id);
        if (found) markShopOrderPaid(found.id);
      }
      const site = session.metadata?.site;
      if (site) {
        recordAnalyticsEvent({
          site,
          ownerId: session.metadata?.ownerId || null,
          event: "purchase",
          visitorHash: `stripe_${session.id.slice(-12)}`,
        });
      }
    }

    if (kind === "export" && projectId) {
      const project = await loadProject(projectId);
      if (project) {
        project.exportUnlocked = true;
        await saveProject(project);
      }
    }

    if (isKind(kind) && kind !== "export" && userId) {
      const user = await userFromStripe(userId, session.customer);
      if (user) {
        grantPaidPlan(user, kind, {
          customerId,
          subscriptionId,
        });
        await saveUser(user);
        if (kind === "membership") await keepPagesForMember(user.id);
      }
    }
  }

  if (event.type === "invoice.paid") {
    const invoice = event.data.object;
    const subscriptionId = (invoice as { subscription?: unknown }).subscription;
    const subId = typeof subscriptionId === "string" ? subscriptionId : undefined;
    const user = await userFromStripe(invoice.metadata?.userId, invoice.customer);
    if (user && subId) {
      const kind = isKind(invoice.metadata?.kind) ? invoice.metadata.kind : kindFromSubscriptionId(user, subId);
      if (kind && kind !== "export") {
        const periodEnd = invoice.lines.data[0]?.period?.end;
        grantPaidPlan(user, kind, {
          periodEnd,
          customerId: typeof invoice.customer === "string" ? invoice.customer : undefined,
          subscriptionId: subId,
        });
        await saveUser(user);
        if (kind === "membership") await keepPagesForMember(user.id);
      }
    }
  }

  if (event.type === "customer.subscription.deleted" || event.type === "customer.subscription.updated") {
    const subscription = event.data.object;
    const user = await userFromStripe(subscription.metadata?.userId, subscription.customer);
    if (user) {
      const kind = isKind(subscription.metadata?.kind)
        ? subscription.metadata.kind
        : kindFromSubscriptionId(user, subscription.id);
      if (kind && kind !== "export") {
        const active = subscription.status === "active" || subscription.status === "trialing";
        if (event.type === "customer.subscription.deleted" || !active) {
          revokePaidPlan(user, kind);
        } else {
          grantPaidPlan(user, kind, {
            periodEnd: (subscription as { current_period_end?: number }).current_period_end,
            customerId: typeof subscription.customer === "string" ? subscription.customer : undefined,
            subscriptionId: subscription.id,
          });
        }
        await saveUser(user);
      }
    }
  }

  return Response.json({ received: true });
}
