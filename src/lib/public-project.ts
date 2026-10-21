import { isPlaceholderPageName } from "./config";
import { editorTabs, withExtraPages, type ComposePageId } from "./compose-pages";
import { EXAMPLES } from "./examples-catalog";
import { fontStack } from "./composer";
import { entitlementsFor, listProjectsForOwner } from "./store";
import { STEPS, STEP_COPY } from "./guide";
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
  const tabs = editorTabs(ready.navTabs?.length ? ready.navTabs : chrome.tabs);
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
    pages: [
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
    stepIndex: project.step === "complete" ? STEPS.length : Math.max(1, STEPS.indexOf(project.step) + 1),
    stepCount: STEPS.length,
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
    compose: composePreview(project.spec),
    suggestions: extras?.suggestions ?? STEP_COPY[project.step].hints,
    examples: defaultExamples(project, extras?.examples),
    selectedExampleId:
      project.step === "header"
        ? selectedHeaderExample(project.spec.theme.headerStyle)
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
