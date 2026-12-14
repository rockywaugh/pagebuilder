export const APP_NAME = "PageBuilder";
export const DEFAULT_PAGE_NAME = "Your page name here";

export function isPlaceholderPageName(name: string | undefined) {
  return !name || name === "Untitled page" || name === DEFAULT_PAGE_NAME;
}

export const PRICES = {
  exportUsd: 29,
  membershipUsd: 19,
  hostedLoginUsd: 5,
  hostedCheckoutUsd: 5,
  deployUsd: 10,
  checkoutFeeRate: 0.1,
  includedViewsPerMonth: 10_000,
  overagePerThousandUsd: 2,
} as const;

/** Path segments that must never become a published site URL. */
export const RESERVED_SITE_SLUGS = [
  "account",
  "api",
  "assets",
  "catalog",
  "examples",
  "export",
  "favicon.ico",
  "live",
  "login",
  "preview",
  "pricing",
  "robots.txt",
  "signup",
  "sitemap.xml",
  "static",
  "studio",
  "www",
] as const;

export const LIMITS = {
  maxMessageChars: 2_000,
  maxMessagesPerProject: 400,
  maxUploadsPerProject: 12,
  guestImageLimit: 0,
  freeImageLimit: 8,
  memberImageLimit: 100,
  shopImagesPerCategory: 32,
  shopStarterSlots: 4,
  maxExamplesPerQuery: 8,
  guestProjectLimit: 1,
  freePageLimit: 1,
  pageLimit: 4,
  guestTtlDays: 1,
  guestTtlHours: 24,
  deploySlotsDefault: 1,
  deploySlotsPlan: 2,
  chatPerHour: 200,
  uploadsPerHour: 20,
  searchPerHour: 120,
} as const;

export const LOGO_RULES = {
  allowedMime: ["image/jpeg", "image/png", "image/webp"] as const,
  uploadMaxBytes: 2 * 1024 * 1024,
  minWidth: 48,
  minHeight: 24,
  maxWidth: 1600,
  maxHeight: 800,
  outputMaxWidth: 640,
  maxBytes: 400 * 1024,
} as const;

export const IMAGE_RULES = {
  allowedMime: ["image/jpeg", "image/png", "image/webp"] as const,
  allowedExt: [".jpg", ".jpeg", ".png", ".webp"] as const,
  /** Incoming file cap. Phone photos are often larger than the stored WebP. */
  uploadMaxBytes: 16 * 1024 * 1024,
  /** Stored photo after resize/compress. */
  maxBytes: 4 * 1024 * 1024,
  minBytes: 12 * 1024,
  minWidth: 640,
  minHeight: 400,
  maxWidth: 12000,
  maxHeight: 12000,
  maxPixels: 40_000_000,
  minLaplacianVariance: 28,
  maxSkinRatio: 0.72,
  warnSkinRatio: 0.55,
  outputMaxWidth: 1600,
} as const;

export const PRODUCTION_APP_URL = "https://pagebuilder.biz";

export function isDemoPayments() {
  return !process.env.STRIPE_SECRET_KEY;
}

export function isProduction() {
  return process.env.NODE_ENV === "production";
}

export function demoPaymentsAllowed() {
  return isDemoPayments() && !isProduction();
}

export function publicAppUrl() {
  const raw = (
    process.env.NEXT_PUBLIC_APP_URL || (isProduction() ? PRODUCTION_APP_URL : "http://localhost:3000")
  ).trim();
  return raw.replace(/\/+$/, "");
}

export function publicAppHost() {
  try {
    return new URL(publicAppUrl()).host;
  } catch {
    return isProduction() ? "pagebuilder.biz" : "localhost:3000";
  }
}

export function allowedHosts() {
  const hosts = new Set<string>();
  hosts.add(publicAppHost());
  const railway = process.env.RAILWAY_PUBLIC_DOMAIN?.trim();
  if (railway) hosts.add(railway);
  const extra = process.env.ALLOWED_ORIGINS || "";
  for (const item of extra.split(",")) {
    const value = item.trim();
    if (!value) continue;
    try {
      hosts.add(value.includes("://") ? new URL(value).host : value);
    } catch {
      hosts.add(value);
    }
  }
  if (!isProduction()) {
    hosts.add("localhost:3000");
    hosts.add("127.0.0.1:3000");
  }
  return hosts;
}

export function mailFrom() {
  return process.env.MAIL_FROM?.trim() || (isProduction() ? "PageBuilder <noreply@pagebuilder.biz>" : "PageBuilder <noreply@localhost>");
}
