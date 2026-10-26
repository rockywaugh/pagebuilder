import {
  DEFAULT_NEW_SECTION,
  newSection,
  setSectionsForPage,
  splitSectionText,
  withExtraPages,
  type ComposePageId,
} from "@/lib/compose-pages";
import { LIMITS } from "@/lib/config";
import { reviewUserText } from "@/lib/content-policy";
import { moderateText } from "@/lib/moderation";
import { requireProject } from "@/lib/project";
import { toPublic } from "@/lib/public-project";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { cleanText } from "@/lib/sanitize";
import { jsonError, sameOrigin } from "@/lib/security";
import { saveProject } from "@/lib/store";
import { emptyShopSlots, isShopCategory, setShopItems, shopItems, withShop } from "@/lib/shop";
import type { SiteSection } from "@/lib/types";

const PAGES: ComposePageId[] = ["home", "about", "contact", "new", "women", "men"];

function isPageId(value: string | undefined): value is ComposePageId {
  return !!value && PAGES.includes(value as ComposePageId);
}

function insertAfter(sections: SiteSection[], afterId: string | undefined, next: SiteSection): SiteSection[] {
  const index = afterId ? sections.findIndex((section) => section.id === afterId) : -1;
  if (index === -1) return [...sections, next];
  return [...sections.slice(0, index + 1), next, ...sections.slice(index + 1)];
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return jsonError("Blocked cross-origin request.", 403);

  const limited = rateLimit(clientKey(request, "chat"), LIMITS.chatPerHour);
  if (!limited.ok) {
    return jsonError("Too many edits. Wait a bit, then continue.", 429, {
      retryAfterSec: limited.retryAfterSec,
    });
  }

  const body = (await request.json().catch(() => null)) as {
    action?: "update" | "add" | "remove";
    pageId?: string;
    sectionId?: string;
    afterId?: string;
    kind?: "body" | "footer" | "image";
    text?: string;
    title?: string;
    bodyText?: string;
    itemId?: string;
  } | null;

  const action = body?.action;
  if (action !== "update" && action !== "add" && action !== "remove") {
    return jsonError("Choose update, add, or remove.");
  }
  if (!isPageId(body?.pageId)) return jsonError("Choose a page section.");

  const { user, project } = await requireProject();
  let spec = withExtraPages(project.spec);
  let sectionId = body?.sectionId;

  if (isShopCategory(body.pageId)) {
    const category = body.pageId;
    const ready = withShop(spec);
    const items = shopItems(ready, category);
    if (action === "remove") {
      const target = body.itemId || body.sectionId;
      if (!target) return jsonError("Choose a photo slot to remove.");
      spec = setShopItems(
        ready,
        category,
        items.filter((item) => item.id !== target),
      );
    } else if (action === "add") {
      if (items.length >= LIMITS.shopImagesPerCategory) {
        return jsonError(`A category can hold ${LIMITS.shopImagesPerCategory} photos.`);
      }
      const created = emptyShopSlots(1)[0];
      const index = body.afterId ? items.findIndex((item) => item.id === body.afterId) : items.length - 1;
      const next =
        index === -1 ? [...items, created] : [...items.slice(0, index + 1), created, ...items.slice(index + 1)];
      spec = setShopItems(ready, category, next);
      sectionId = created.id;
    } else {
      const target = body.itemId || body.sectionId;
      const caption = cleanText(body?.title || body?.text || "", 48);
      spec = setShopItems(
        ready,
        category,
        items.map((item) => (item.id === target ? { ...item, caption } : item)),
      );
    }
    project.spec = spec;
    project.previewRevision += 1;
    await saveProject(project);
    return Response.json({
      project: await toPublic(project, user),
      sectionId,
    });
  }

  if (action === "remove") {
    if (!body.sectionId) return jsonError("Choose a section to remove.");
    const current = body.pageId === "home" ? spec.sections : spec.extraPages![body.pageId];
    spec = setSectionsForPage(
      spec,
      body.pageId,
      current.filter((section) => section.id !== body.sectionId),
    );
  } else {
    const title = cleanText(body?.title || "", 48);
    const bodyText = cleanText(body?.bodyText || "", LIMITS.maxMessageChars);
    const text = cleanText(body?.text || "", LIMITS.maxMessageChars);
    const parsed = text ? splitSectionText(text) : { title, body: bodyText };
    const nextTitle = (title || parsed.title || DEFAULT_NEW_SECTION.title).slice(0, 48);
    const nextBody = (bodyText || parsed.body || (action === "add" ? DEFAULT_NEW_SECTION.body : "")).slice(0, 400);
    const combined = body?.kind === "footer" ? nextBody || text : `${nextTitle}\n${nextBody}`.trim();
    if (body?.kind !== "footer" && action === "update" && !nextTitle && !nextBody) {
      return jsonError("Write a short line first.");
    }
    if (body?.kind === "footer" && !nextBody && !text) return jsonError("Write a short line first.");

    const policy = reviewUserText(combined || nextBody || text);
    if (!policy.ok) return jsonError(policy.reason, 400, { code: policy.code });

    const moderated = await moderateText(combined || nextBody || text);
    if (!moderated.ok) return jsonError(moderated.reason, 400);

    if (body?.kind === "footer") {
      spec = { ...spec, footer: (nextBody || text).slice(0, 180) };
    } else if (action === "add") {
      const created = newSection(nextTitle, nextBody || DEFAULT_NEW_SECTION.body);
      const current = body.pageId === "home" ? spec.sections : spec.extraPages![body.pageId];
      spec = setSectionsForPage(spec, body.pageId, insertAfter(current, body.afterId, created));
      sectionId = created.id;
    } else {
      const current = body.pageId === "home" ? spec.sections : spec.extraPages![body.pageId];
      const index = current.findIndex((section) => section.id === body.sectionId);
      if (index === -1) return jsonError("That section is no longer on the page.");
      const next = current.map((section, i) =>
        i === index
          ? { ...section, title: nextTitle || section.title, body: nextBody || section.body }
          : section,
      );
      spec = setSectionsForPage(spec, body.pageId, next);
    }
  }

  project.spec = spec;
  project.previewRevision += 1;
  await saveProject(project);

  return Response.json({
    project: await toPublic(project, user),
    sectionId,
  });
}
