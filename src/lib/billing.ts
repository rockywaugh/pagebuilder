import type { CheckoutKind } from "./stripe";
import type { UserRecord } from "./types";

export type StripeSubs = NonNullable<UserRecord["stripeSubs"]>;

function monthFrom(seconds?: number | null) {
  if (seconds && Number.isFinite(seconds)) return new Date(seconds * 1000).toISOString();
  const until = new Date();
  until.setMonth(until.getMonth() + 1);
  return until.toISOString();
}

export function grantPaidPlan(
  user: UserRecord,
  kind: CheckoutKind,
  opts?: { periodEnd?: number | null; customerId?: string; subscriptionId?: string },
) {
  const until = monthFrom(opts?.periodEnd);
  if (opts?.customerId) user.stripeCustomerId = opts.customerId;
  const subs = { ...(user.stripeSubs ?? {}) };
  if (
    opts?.subscriptionId &&
    (kind === "membership" || kind === "deploy" || kind === "hostedLogin" || kind === "hostedCheckout")
  ) {
    subs[kind] = opts.subscriptionId;
  }
  user.stripeSubs = subs;

  if (kind === "membership") {
    user.membership = true;
    user.membershipUntil = until;
  } else if (kind === "deploy") {
    user.deployPlan = true;
    user.deployPlanUntil = until;
  } else if (kind === "hostedLogin") {
    user.hostedLogin = true;
    user.hostedLoginUntil = until;
  } else if (kind === "hostedCheckout") {
    user.hostedCheckout = true;
    user.hostedCheckoutUntil = until;
  }
}

export function revokePaidPlan(user: UserRecord, kind: CheckoutKind) {
  const subs = { ...(user.stripeSubs ?? {}) };
  if (kind !== "export") delete subs[kind];
  user.stripeSubs = subs;
  if (kind === "membership") {
    user.membership = false;
    user.membershipUntil = new Date().toISOString();
  } else if (kind === "deploy") {
    user.deployPlan = false;
    user.deployPlanUntil = new Date().toISOString();
  } else if (kind === "hostedLogin") {
    user.hostedLogin = false;
    user.hostedLoginUntil = new Date().toISOString();
  } else if (kind === "hostedCheckout") {
    user.hostedCheckout = false;
    user.hostedCheckoutUntil = new Date().toISOString();
  }
}

export function kindFromSubscriptionId(user: UserRecord, subscriptionId: string): CheckoutKind | null {
  const subs = user.stripeSubs ?? {};
  for (const [kind, id] of Object.entries(subs)) {
    if (id === subscriptionId && (kind === "membership" || kind === "deploy" || kind === "hostedLogin" || kind === "hostedCheckout")) {
      return kind;
    }
  }
  return null;
}
