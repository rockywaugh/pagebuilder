export type WizardStage = "type" | "mood" | "font" | "done";

/** Mood id for the page type's own palette, including its navigation rule. */
export const TEMPLATE_MOOD_ID = "template";

export type GuideStep =
  | "purpose"
  | "mood"
  | "font"
  | "name"
  | "audience"
  | "sections"
  | "header"
  | "imagery"
  | "copy"
  | "refine"
  | "access"
  | "checkout"
  | "pricing"
  | "complete";

/** Login on the composed page. Hosted login also needs the $5/mo add-on. */
export type LoginFeature = "none" | "code" | "hosted";
export type CheckoutFeature = "none" | "hosted";
export type PaymentBrand = "visa" | "amex" | "mastercard" | "discover" | "paypal" | "googlepay" | "applepay";
export type SavedPaymentMethod = {
  id: string;
  brand: PaymentBrand;
  last4?: string;
  label: string;
};

export type HeaderStyle = "centered" | "split" | "editorial" | "minimal";
export type FontMood = "serif" | "sans" | "display";
export type SectionType = "story" | "features" | "gallery" | "quote" | "visit";
export type NavKind = "tabs" | "burger" | "inline" | "masthead";
export type ShopCategoryId = "new" | "women" | "men" | "shop" | "look" | "visit";
export type CustomPageId = `pg_${string}`;
export type ComposePageId = "home" | "about" | "contact" | ShopCategoryId | CustomPageId;

export type ShopItem = {
  id: string;
  imageId?: string;
  heading?: string;
  caption?: string;
  priceCents?: number;
  sizes?: string[];
};

export type ShopCatalog = {
  categories: Record<string, ShopItem[]>;
};

export type SiteTheme = {
  mood: string;
  bg: string;
  ink: string;
  accent: string;
  muted: string;
  font: FontMood;
  headerStyle: HeaderStyle;
  /** Hairline is 1. Later refine can thicken rules above headers. */
  ruleWeight?: number;
};

export function themeRuleWeight(theme: Pick<SiteTheme, "ruleWeight"> | undefined): number {
  const n = theme?.ruleWeight;
  if (typeof n !== "number" || !Number.isFinite(n)) return 1;
  return Math.min(8, Math.max(1, Math.round(n)));
}

export function themeCta(theme: Pick<SiteTheme, "mood" | "bg" | "ink" | "accent">): {
  fill: string;
  color: string;
  radius: number;
} {
  if (theme.mood === "luxury") {
    return { fill: theme.ink, color: theme.bg, radius: 999 };
  }
  return { fill: theme.accent, color: theme.bg, radius: 0 };
}

export type SiteSection = {
  id: string;
  type: SectionType;
  title: string;
  body: string;
  imageId?: string;
};

export type SiteSpec = {
  name: string;
  purpose: string;
  audience: string;
  hero: {
    headline: string;
    subhead: string;
    cta: string;
  };
  theme: SiteTheme;
  sections: SiteSection[];
  footer: string;
  extraPages?: {
    about: SiteSection[];
    contact: SiteSection[];
  };
  backgroundAssetId?: string;
  pageBackgrounds?: Record<string, string>;
  logoAssetId?: string;
  patternId?: string;
  moodId?: string;
  fontId?: string;
  navTabs?: string[];
  navPages?: ComposePageId[];
  navKind?: NavKind;
  shop?: ShopCatalog;
  showLogin?: boolean;
  showCheckout?: boolean;
  checkoutFeature?: CheckoutFeature;
  payoutEmail?: string;
};

export type ChatRole = "assistant" | "user" | "system";

export type ChatMessage = {
  id: string;
  role: ChatRole;
  text: string;
  createdAt: string;
};

export type Asset = {
  id: string;
  filename: string;
  mime: string;
  width: number;
  height: number;
  bytes: number;
  role: "photo" | "background" | "logo";
  createdAt: string;
};

export type Entitlements = {
  exportUnlocked: boolean;
  membership: boolean;
  hostedLogin: boolean;
  hostedCheckout: boolean;
  hasPaymentMethod: boolean;
  deployPlan: boolean;
  deploySlots: number;
  pageCount: number;
  pageLimit: number;
  imageCount: number;
  imageLimit: number;
};

export type Project = {
  id: string;
  ownerId: string | null;
  guestId: string;
  createdAt: string;
  updatedAt: string;
  step: GuideStep;
  messages: ChatMessage[];
  spec: SiteSpec;
  assets: Asset[];
  previewRevision: number;
  exportUnlocked: boolean;
  publishedSlug: string | null;
  guestEmail?: string;
  resumeToken?: string;
  expiresAt?: string | null;
  loginFeature?: LoginFeature;
  checkoutFeature?: CheckoutFeature;
  wizard?: WizardStage;
  resumeStudio?: boolean;
  exampleBrowse?: {
    items: ExampleItem[];
    selectedId?: string;
  };
};

export type UserRecord = {
  id: string;
  email: string;
  passwordHash: string;
  createdAt: string;
  membership: boolean;
  membershipUntil: string | null;
  hostedLogin?: boolean;
  hostedLoginUntil?: string | null;
  hostedCheckout?: boolean;
  hostedCheckoutUntil?: string | null;
  deployPlan?: boolean;
  deployPlanUntil?: string | null;
  stripeCustomerId?: string;
  stripeSubs?: {
    membership?: string;
    deploy?: string;
    hostedLogin?: string;
    hostedCheckout?: string;
  };
  firstName?: string;
  oauthProvider?: "google" | "apple" | "password";
  oauthGoogleSub?: string;
  oauthAppleSub?: string;
  payoutEmail?: string;
  paymentMethod?: SavedPaymentMethod | null;
};

export type ExampleItem = {
  id: string;
  kind: "background" | "header" | "palette";
  title: string;
  tags: string[];
  blurb: string;
  swatches?: string[];
  headerStyle?: HeaderStyle;
};

export type SessionPayload = {
  sub: string;
  guestId: string;
  projectId: string;
  email?: string;
  resumeToken?: string;
};
