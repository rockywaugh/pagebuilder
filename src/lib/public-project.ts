import { isPlaceholderPageName } from "./config";
import { editorTabs, withExtraPages, type ComposePageId } from "./compose-pages";
import { isShopSpec, SHOP_CATEGORY_IDS, SHOP_CATEGORY_LABELS, withShop } from "./shop";
import { EXAMPLES } from "./examples-catalog";
import { fontStack } from "./composer";
import { entitlementsFor, listProjectsForOwner } from "./store";
import { STEP_COPY, stepsFor } from "./guide";
import { siteLoginPath, sitePath } from "./site-url";
import { fontById, moodById, patternById, patternChrome } from "./ui-source";
import type {
  Entitlements,
  ExampleItem,
  HeaderStyle,
  LoginFeature,
  Project,
  SiteSection,
  SiteSpec,
  SiteTheme,
  UserRecord,
  WizardStage,
} from "./types";

export type ComposePreview = {
  name: string;
  audience: string;
  footer: string;
  headerStyle: HeaderStyle;
  fontId?: string;
  fontStack: string;
  hero: SiteSpec["hero"];
  theme: SiteTheme;
  navTabs: string[];
  showLogin: boolean;
  showCheckout: boolean;
  navKind: "tabs" | "burger";
  shop?: {
    category: "new" | "women" | "men";
    items: Array<{ id: string; imageId?: string; caption?: string; src: string | null }>;
  }[];
  pages: Array<{
    id: ComposePageId;
    label: string;
    sections: SiteSection[];
  }>;
};

function composePreview(spec: SiteSpec): ComposePreview {
  const ready = withExtraPages(spec);
  const pattern = patternById(ready.patternId);
  const chrome = pattern
    ? patternChrome(pattern)
    : { tabs: ["Home", "About", "Contact"], showLogin: true, showCheckout: false };
  const tabs = editorTabs(ready.navTabs?.length ? ready.navTabs : chrome.tabs, ready.patternId);
  const shopReady = isShopSpec(ready) ? withShop(ready) : ready;
  return {
    name: ready.name,
    audience: ready.audience,
    footer: ready.footer,
    headerStyle: ready.theme.headerStyle,
    fontId: ready.fontId,
    fontStack: fontStack(ready),
    hero: ready.hero,
    theme: ready.theme,
    navTabs: tabs,
    showLogin: ready.showLogin ?? chrome.showLogin,
    showCheckout: ready.showCheckout ?? chrome.showCheckout,
    navKind: isShopSpec(ready) ? "burger" : "tabs",
    shop: shopReady.shop
      ? SHOP_CATEGORY_IDS.map((category) => ({
          category,
          items: shopReady.shop!.categories[category].map((item) => ({
            ...item,
            src: item.imageId ? `/api/assets/${item.imageId}` : null,
          })),
        }))
      : undefined,
    pages: shopReady.shop
      ? SHOP_CATEGORY_IDS.map((category) => ({
          id: category,
          label: SHOP_CATEGORY_LABELS[category],
          sections: shopReady.shop!.categories[category].map((item) => ({
            id: item.id,
            type: "gallery" as const,
            title: item.caption || "Look",
            body: "",
            imageId: item.imageId,
          })),
        }))
      : [
          { id: "home", label: "Home", sections: ready.sections },
          { id: "about", label: "About", sections: ready.extraPages!.about },
          { id: "contact", label: "Contact", sections: ready.extraPages!.contact },
        ],
  };
}

function defaultExamples(project: Project, extras?: ExampleItem[]): ExampleItem[] | undefined {
  if (project.step === "header") {
    return EXAMPLES.filter((item) => item.kind === "header");
  }
  if (project.step === "imagery") {
    const items = extras?.length ? extras : (project.exampleBrowse?.items ?? []);
    const backgrounds = items.filter((item) => item.kind === "background");
    return backgrounds.length ? backgrounds : EXAMPLES.filter((item) => item.kind === "background");
  }
  return undefined;
}

function selectedHeaderExample(style: HeaderStyle): string {
  return (
    {
      centered: "hdr-centered",
      split: "hdr-split",
      editorial: "hdr-editorial",
      minimal: "hdr-minimal",
    } as const
  )[style];
}

function backgroundExampleId(id?: string): string | undefined {
  return id?.startsWith("bg-") ? id : undefined;
}

export type PublicProject = {
  id: string;
  step: Project["step"];
  stepTitle: string;
  stepIndex: number;
  stepCount: number;
  wizard: WizardStage;
  resumeStudio: boolean;
  reopenId?: string;
  messages: Project["messages"];
  previewRevision: number;
  entitlements: Entitlements;
  assetCount: number;
  pageName: string;
  audience: string;
  placeholderName: boolean;
  headerStyle: HeaderStyle;
  backgroundAssetId: string | null;
  compose: ComposePreview;
  suggestions: string[];
  examples?: ExampleItem[];
  selectedExampleId?: string;
  loginFeature: LoginFeature | null;
  publishedSlug: string | null;
  publishedUrl: string | null;
  siteLoginUrl: string | null;
  pattern: { id: string; name: string; market: string; look: string } | null;
  mood: { id: string; name: string; look: string } | null;
  font: { id: string; name: string; look: string; stack: string } | null;
  guestEmail: string | null;
  expiresAt: string | null;
};

export function wizardStage(project: Pick<Project, "wizard">): WizardStage {
  return project.wizard ?? "done";
}

export async function toPublic(
  project: Project,
  user: UserRecord | null,
  extras?: { suggestions?: string[]; examples?: ExampleItem[] },
): Promise<PublicProject> {
  const pages = user ? await listProjectsForOwner(user.id) : [];
  const pattern = patternById(project.spec.patternId);
  const mood = moodById(project.spec.moodId, pattern);
  const font = fontById(project.spec.fontId);
  return {
    id: project.id,
    step: project.step,
    stepTitle: STEP_COPY[project.step].title,
    stepIndex:
      project.step === "complete"
        ? stepsFor(project.spec.patternId).length
        : Math.max(1, stepsFor(project.spec.patternId).indexOf(project.step) + 1),
    stepCount: stepsFor(project.spec.patternId).length,
    wizard: wizardStage(project),
    resumeStudio: !!project.resumeStudio,
    messages: project.messages,
    previewRevision: project.previewRevision,
    entitlements: entitlementsFor(user, project, pages.length || 1),
    assetCount: project.assets.length,
    pageName: project.spec.name,
    audience: project.spec.audience,
    placeholderName: isPlaceholderPageName(project.spec.name),
    headerStyle: project.spec.theme.headerStyle,
    backgroundAssetId: project.spec.backgroundAssetId ?? null,
    compose: composePreview(project.spec),
    suggestions: extras?.suggestions ?? STEP_COPY[project.step].hints,
    examples: defaultExamples(project, extras?.examples),
    selectedExampleId:
      project.step === "header"
        ? selectedHeaderExample(project.spec.theme.headerStyle)
        : project.step === "imagery"
          ? backgroundExampleId(project.exampleBrowse?.selectedId)
          : project.exampleBrowse?.selectedId,
    loginFeature: project.loginFeature ?? null,
    publishedSlug: project.publishedSlug,
    publishedUrl: project.publishedSlug ? sitePath(project.publishedSlug) : null,
    siteLoginUrl:
      project.loginFeature === "hosted" && project.publishedSlug
        ? siteLoginPath(project.publishedSlug)
        : null,
    pattern: pattern
      ? { id: pattern.id, name: pattern.name, market: pattern.market, look: pattern.look }
      : null,
    mood: mood ? { id: mood.id, name: mood.name, look: mood.look } : null,
    font: font ? { id: font.id, name: font.name, look: font.look, stack: font.stack } : null,
    guestEmail: project.guestEmail ?? null,
    expiresAt: project.expiresAt ?? null,
  };
}
