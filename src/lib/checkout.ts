import { PRICES } from "./config";

export const NO_CHECKOUT_PATTERNS = new Set([
  "civic-nonprofit",
  "commerce-property",
  "civic-university",
  "professional-wealth",
  "studio-architecture",
]);

export type CheckoutFeature = "none" | "hosted";
export type PaymentBrand = "visa" | "amex" | "mastercard" | "discover" | "paypal" | "googlepay" | "applepay";

export type SavedPaymentMethod = {
  id: string;
  brand: PaymentBrand;
  last4?: string;
  label: string;
};

export const PAYMENT_BRANDS: Array<{ id: PaymentBrand; title: string }> = [
  { id: "visa", title: "Visa" },
  { id: "amex", title: "American Express" },
  { id: "mastercard", title: "Mastercard" },
  { id: "discover", title: "Discover" },
  { id: "paypal", title: "PayPal" },
  { id: "googlepay", title: "Google Pay" },
  { id: "applepay", title: "Apple Pay" },
];

export function patternOffersCheckout(patternId?: string | null) {
  return !!patternId && !NO_CHECKOUT_PATTERNS.has(patternId);
}

export function formatUsd(cents: number) {
  return `$${(Math.max(0, cents) / 100).toFixed(2)}`;
}

export function parsePriceToCents(value: string) {
  const cleaned = value.replace(/[^0-9.]/g, "");
  if (!cleaned) return null;
  const amount = Number.parseFloat(cleaned);
  if (!Number.isFinite(amount) || amount < 0) return null;
  return Math.round(amount * 100);
}

export function feeCents(subtotalCents: number) {
  return Math.round(subtotalCents * PRICES.checkoutFeeRate);
}

export function brandLabel(brand: PaymentBrand) {
  return PAYMENT_BRANDS.find((item) => item.id === brand)?.title ?? brand;
}

export function firstNameOf(value?: string | null, email?: string | null) {
  const given = value?.trim().split(/\s+/)[0];
  if (given) return given;
  const local = email?.split("@")[0]?.trim() || "";
  if (!local) return "";
  return local.charAt(0).toUpperCase() + local.slice(1);
}

export function last4FromNumber(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.slice(-4) || undefined;
}

export function inferCardBrand(value: string): PaymentBrand | null {
  const digits = value.replace(/\D/g, "");
  if (/^3[47]/.test(digits)) return "amex";
  if (/^4/.test(digits)) return "visa";
  if (/^5[1-5]/.test(digits) || /^2(2[2-9]|[3-6]|7[01]|720)/.test(digits)) return "mastercard";
  if (/^6(?:011|5)/.test(digits)) return "discover";
  return null;
}
