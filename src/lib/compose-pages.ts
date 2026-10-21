import { newId } from "./sanitize";
import type { SiteSection, SiteSpec } from "./types";

export type ComposePageId = "home" | "about" | "contact";

export type SectionEdit = {
  pageId: ComposePageId;
  mode: "edit" | "add" | "remove";
  kind: "body" | "footer";
  sectionId?: string;
  afterId?: string;
};

export function pageForTab(tab: string): ComposePageId {
  const hay = tab.toLowerCase();
  if (/\babout|mission|people\b/.test(hay)) return "about";
  if (/\bcontact|visit|hours|book|reserve\b/.test(hay)) return "contact";
  return "home";
}

export function editorTabs(tabs: string[]): string[] {
  const next = [...tabs];
  if (!next.some((tab) => /about/i.test(tab))) next.push("About");
  if (!next.some((tab) => /\bcontact|visit\b/i.test(tab))) next.push("Contact");
  return next;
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
