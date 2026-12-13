import { patternLayout } from "./pattern-layout";
import { isGridPattern, isShopPage } from "./shop";
import { newId } from "./sanitize";
import type { ComposePageId, SiteSection, SiteSpec } from "./types";

export type { ComposePageId } from "./types";

export type SectionEdit = {
  pageId: ComposePageId;
  mode: "edit" | "add" | "remove";
  kind: "body" | "footer" | "image" | "nav" | "background";
  sectionId?: string;
  afterId?: string;
  itemId?: string;
  focus?: "photo" | "caption" | "price" | "heading" | "sizes" | "reset";
};

export function pageForTab(tab: string, patternId?: string): ComposePageId {
  const hay = tab.toLowerCase();
  const layout = patternLayout(patternId);
  if (layout) {
    const index = layout.tabs.findIndex((item) => item.toLowerCase() === hay);
    if (index >= 0) return layout.pages[index] ?? layout.pages[0];
    if (layout.grid) {
      if (/\babout|mission|people\b/.test(hay)) return layout.pages.find((id) => id === "about") ?? "about";
      if (/\bcontact|visit|hours|book|reserve\b/.test(hay)) {
        return layout.pages.find((id) => id === "contact") ?? "contact";
      }
      return layout.pages[0];
    }
  }
  if (patternId && isGridPattern(patternId) && isShopPage(hay)) return hay;
  if (/\babout|mission|people\b/.test(hay)) return "about";
  if (/\bcontact|visit|hours|book|reserve\b/.test(hay)) return "contact";
  return "home";
}

export function defaultNavPages(tabs: string[], patternId?: string): ComposePageId[] {
  const layout = patternLayout(patternId);
  if (layout) return layout.pages.slice();
  return tabs.map((tab) => pageForTab(tab, patternId));
}

export function navPagesFor(spec: Pick<SiteSpec, "navTabs" | "navPages" | "patternId">, tabs = spec.navTabs ?? []): ComposePageId[] {
  const layout = patternLayout(spec.patternId);
  if (layout) {
    if (spec.navPages?.length === tabs.length) {
      return spec.navPages.map((id, index) => {
        const planned = layout.pages[index] ?? id;
        if (layout.grid && id === "home") return planned;
        return id;
      });
    }
    return layout.pages.slice();
  }
  if (spec.navPages?.length === tabs.length) return spec.navPages;
  return defaultNavPages(tabs, spec.patternId);
}

export function editorTabs(tabs: string[], patternId?: string): string[] {
  const layout = patternLayout(patternId);
  if (layout) return tabs.length ? tabs : layout.tabs.slice();
  const next = [...tabs];
  if (!next.some((tab) => /about/i.test(tab))) next.push("About");
  if (!next.some((tab) => /\bcontact|visit\b/i.test(tab))) next.push("Contact");
  return next;
}

export function defaultComposePage(patternId?: string): ComposePageId {
  return patternLayout(patternId)?.pages[0] ?? "home";
}

export const DEFAULT_NEW_SECTION = {
  title: "New section",
  body: "A short note about this part of the page.",
};

export function suggestionsForEdit(edit: SectionEdit | null): string[] {
  if (!edit || edit.mode === "remove") return [];
  if (edit.mode === "add") {
    return ["Hours and a street", "A short offering", "A guest quote", "How the work is done"];
  }
  if (edit.kind === "footer") {
    return ["A quiet closing line", "Come by when you are nearby", "Printed in small type"];
  }
  return ["Keep it to two sentences", "Make it more specific", "A warmer tone", "Shorter and clearer"];
}

export function defaultExtraPages(): NonNullable<SiteSpec["extraPages"]> {
  return {
    about: [
      {
        id: "about-main",
        type: "story",
        title: "About",
        body: "A short note about who this is for and how the work is done.",
      },
    ],
    contact: [
      {
        id: "contact-main",
        type: "visit",
        title: "Visit",
        body: "Hours, a street, and a way to write.",
      },
    ],
  };
}

export function withExtraPages(spec: SiteSpec): SiteSpec {
  const fallback = defaultExtraPages();
  return {
    ...spec,
    extraPages: {
      about: spec.extraPages?.about?.length ? spec.extraPages.about : fallback.about,
      contact: spec.extraPages?.contact?.length ? spec.extraPages.contact : fallback.contact,
    },
  };
}

export function sectionsForPage(spec: SiteSpec, page: ComposePageId): SiteSection[] {
  const ready = withExtraPages(spec);
  if (page === "about") return ready.extraPages!.about;
  if (page === "contact") return ready.extraPages!.contact;
  return ready.sections;
}

export function setSectionsForPage(spec: SiteSpec, page: ComposePageId, sections: SiteSection[]): SiteSpec {
  const ready = withExtraPages(spec);
  if (page === "home") return { ...ready, sections };
  return {
    ...ready,
    extraPages: {
      ...ready.extraPages!,
      [page]: sections,
    },
  };
}

export function splitSectionText(text: string): { title: string; body: string } {
  const trimmed = text.trim();
  const lines = trimmed.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  if (lines.length > 1) {
    return { title: lines[0].slice(0, 48), body: lines.slice(1).join(" ").slice(0, 400) };
  }
  const colon = trimmed.match(/^(.{2,40}):\s+(.+)$/);
  if (colon) return { title: colon[1].slice(0, 48), body: colon[2].slice(0, 400) };
  return { title: "New section", body: trimmed.slice(0, 400) };
}

export function newSection(title: string, body: string): SiteSection {
  const kind = /visit|hour|contact/i.test(title)
    ? "visit"
    : /quote|said/i.test(title)
      ? "quote"
      : /galler|photo/i.test(title)
        ? "gallery"
        : /offer|feature/i.test(title)
          ? "features"
          : "story";
  return { id: newId("sec"), type: kind, title, body };
}
