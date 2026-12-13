import Stripe from "stripe";
import { PRICES, publicAppUrl } from "./config";
import { findUserById } from "./store";

export type CheckoutKind = "export" | "membership" | "hostedLogin" | "hostedCheckout" | "deploy";

export function stripeClient() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  return new Stripe(key);
}

function priceFor(kind: CheckoutKind) {
  if (kind === "export") return process.env.STRIPE_PRICE_EXPORT;
  if (kind === "deploy") return process.env.STRIPE_PRICE_DEPLOY;
  if (kind === "hostedLogin") return process.env.STRIPE_PRICE_HOSTED_LOGIN;
  if (kind === "hostedCheckout") return process.env.STRIPE_PRICE_HOSTED_CHECKOUT;
  return process.env.STRIPE_PRICE_MEMBERSHIP;
}

function fallbackLine(kind: CheckoutKind): Stripe.Checkout.SessionCreateParams.LineItem {
  if (kind === "export") {
    return {
      quantity: 1,
      price_data: {
        currency: "usd",
        unit_amount: PRICES.exportUsd * 100,
        product_data: { name: "PageBuilder page files" },
      },
    };
  }
  const recurring = { interval: "month" as const };
  if (kind === "deploy") {
    return {
      quantity: 1,
      price_data: {
        currency: "usd",
        recurring,
        unit_amount: PRICES.deployUsd * 100,
        product_data: { name: "PageBuilder deploy · up to 2 live pages" },
      },
    };
  }
  if (kind === "hostedCheckout") {
    return {
      quantity: 1,
      price_data: {
        currency: "usd",
        recurring,
        unit_amount: PRICES.hostedCheckoutUsd * 100,
        product_data: { name: "PageBuilder checkout services" },
      },
    };
  }
  if (kind === "hostedLogin") {
    return {
      quantity: 1,
      price_data: {
        currency: "usd",
        recurring,
        unit_amount: PRICES.hostedLoginUsd * 100,
        product_data: { name: "PageBuilder hosted login" },
      },
    };
  }
  return {
    quantity: 1,
    price_data: {
      currency: "usd",
      recurring,
      unit_amount: PRICES.membershipUsd * 100,
      product_data: { name: "PageBuilder membership" },
    },
  };
}

export async function createCheckout(opts: {
  kind: CheckoutKind;
  email?: string;
  projectId: string;
  userId: string;
  returnTo?: string;
}) {
  const stripe = stripeClient();
  if (!stripe) return null;

  const app = publicAppUrl();
  const price = priceFor(opts.kind);
  const returnTo = opts.returnTo === "/account" ? "/account" : "/studio";
  const user = await findUserById(opts.userId);
  const customer = user?.stripeCustomerId;
  const metadata = {
    kind: opts.kind,
    projectId: opts.projectId,
    userId: opts.userId,
  };

  return stripe.checkout.sessions.create({
    mode: opts.kind === "export" ? "payment" : "subscription",
    customer: customer || undefined,
    customer_email: customer ? undefined : opts.email,
    client_reference_id: opts.userId,
    success_url: `${app}${returnTo}?paid=${opts.kind}`,
    cancel_url: `${app}/studio?checkout=cancel`,
    metadata,
    subscription_data:
      opts.kind === "export"
        ? undefined
        : {
            metadata,
          },
    line_items: price ? [{ price, quantity: 1 }] : [fallbackLine(opts.kind)],
  });
}

export async function createBillingPortal(customerId: string, returnTo = "/account") {
  const stripe = stripeClient();
  if (!stripe) return null;
  const app = publicAppUrl();
  return stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: `${app}${returnTo === "/studio" ? "/studio" : "/account"}`,
  });
}

export async function createShopCheckout(opts: {
  orderId: string;
  site: string;
  projectId: string;
  ownerId?: string;
  email?: string;
  items: Array<{ name: string; qty: number; priceCents: number }>;
  feeCents: number;
}) {
  const stripe = stripeClient();
  if (!stripe) return null;
  const app = publicAppUrl();
  const success = opts.site ? `${app}/${opts.site}?paid=order` : `${app}/studio?paid=order`;
  const cancel = opts.site ? `${app}/${opts.site}/checkout` : `${app}/studio`;

  return stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: opts.email,
    success_url: success,
    cancel_url: cancel,
    metadata: {
      kind: "shop_order",
      orderId: opts.orderId,
      projectId: opts.projectId,
      site: opts.site,
      ownerId: opts.ownerId || "",
    },
    line_items: opts.items.map((item) => ({
      quantity: item.qty,
      price_data: {
        currency: "usd",
        unit_amount: item.priceCents,
        product_data: { name: item.name.slice(0, 120) },
      },
    })),
  });
}
