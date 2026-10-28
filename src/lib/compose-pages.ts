import {
  BOUTIQUE_CATEGORY_IDS,
  CLOTHING_CATEGORY_IDS,
  GOODS_NAV_PAGES,
  GOODS_NAV_TABS,
  isGridPattern,
  isShopPage,
} from "./shop";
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
  if (patternId === "commerce-goods") {
    if (/\babout|mission|people\b/.test(hay)) return "about";
    if (/\bcontact|visit|hours|book|reserve\b/.test(hay)) return "contact";
    return "shop";
  }
  if (patternId && isGridPattern(patternId) && isShopPage(hay)) return hay;
  if (/\babout|mission|people\b/.test(hay)) return "about";
  if (/\bcontact|visit|hours|book|reserve\b/.test(hay)) return "contact";
  return "home";
}

function goodsNavPages(pages: ComposePageId[] | undefined, tabs: string[]): ComposePageId[] {
  if (pages?.length === tabs.length) {
    return pages.map((id, index) => {
      const tab = tabs[index] || "";
      if (/\babout|mission|people\b/.test(tab) || id === "about") return "about";
      if (/\bcontact|visit|hours|book|reserve\b/.test(tab) || id === "contact") return "contact";
      return "shop";
    });
  }
  return GOODS_NAV_PAGES.slice();
}

export function defaultNavPages(tabs: string[], patternId?: string): ComposePageId[] {
  if (patternId === "commerce-clothing") return CLOTHING_CATEGORY_IDS.slice();
  if (patternId === "commerce-boutique") return BOUTIQUE_CATEGORY_IDS.slice();
  if (patternId === "commerce-goods") return goodsNavPages(undefined, tabs);
  return tabs.map((tab) => pageForTab(tab, patternId));
}

export function navPagesFor(spec: Pick<SiteSpec, "navTabs" | "navPages" | "patternId">, tabs = spec.navTabs ?? []): ComposePageId[] {
  if (spec.patternId === "commerce-goods") return goodsNavPages(spec.navPages, tabs);
  if (spec.navPages?.length === tabs.length) return spec.navPages;
  return defaultNavPages(tabs, spec.patternId);
}

export function editorTabs(tabs: string[], patternId?: string): string[] {
  if (patternId === "commerce-clothing") return tabs.length ? tabs : ["New", "Women", "Men"];
  if (patternId === "commerce-boutique") return tabs.length ? tabs : ["Shop", "Look", "Visit"];
  if (patternId === "commerce-goods") return tabs.length ? tabs : GOODS_NAV_TABS.slice();
  const next = [...tabs];
  if (!next.some((tab) => /about/i.test(tab))) next.push("About");
  if (!next.some((tab) => /\bcontact|visit\b/i.test(tab))) next.push("Contact");
  return next;
}

export function defaultComposePage(patternId?: string): ComposePageId {
  if (patternId === "commerce-clothing") return "new";
  if (patternId === "commerce-boutique" || patternId === "commerce-goods") return "shop";
  return "home";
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
