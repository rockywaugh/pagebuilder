import {
  DEFAULT_NEW_SECTION,
  newSection,
  setSectionsForPage,
  splitSectionText,
  navPagesFor,
  withExtraPages,
  type ComposePageId,
} from "@/lib/compose-pages";
import { LIMITS } from "@/lib/config";
import { reviewUserText } from "@/lib/content-policy";
import { moderateText } from "@/lib/moderation";
import { requireProject } from "@/lib/project";
import { toPublic } from "@/lib/public-project";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { cleanText, newId } from "@/lib/sanitize";
import { jsonError, sameOrigin } from "@/lib/security";
import { saveProject } from "@/lib/store";
import {
  CUSTOM_PAGE_PREFIX,
  DEFAULT_SHOP_SIZES,
  defaultPageLabel,
  emptyShopSlots,
  isShopPage,
  NAV_PAGE_MAX,
  NAV_PAGE_MIN,
  NAV_TAB_MAX,
  NAV_TAB_MIN,
  resetShopNav,
  setShopItems,
  shopItems,
  withShop,
} from "@/lib/shop";
import type { SiteSection } from "@/lib/types";

const PAGES: ComposePageId[] = ["home", "about", "contact", "new", "women", "men", "shop", "look", "visit"];

function isPageId(value: string | undefined): value is ComposePageId {
  return !!value && (PAGES.includes(value as ComposePageId) || value.startsWith(CUSTOM_PAGE_PREFIX));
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
    kind?: "body" | "footer" | "image" | "nav";
    text?: string;
    title?: string;
    bodyText?: string;
    itemId?: string;
    focus?: "caption" | "price" | "heading" | "sizes" | "reset";
    clear?: boolean;
    tabIndex?: number;
  } | null;

  const action = body?.action;
  if (action !== "update" && action !== "add" && action !== "remove") {
    return jsonError("Choose update, add, or remove.");
  }
  if (!isPageId(body?.pageId)) return jsonError("Choose a page section.");

  const { user, project } = await requireProject();
  let spec = withExtraPages(project.spec);
  let sectionId = body?.sectionId;

  if (body.kind === "nav") {
    const ready = isShopPage(body.pageId) ? withShop(spec) : spec;
    const tabs = [...(ready.navTabs ?? [])];
    const pages = [...navPagesFor(ready, tabs)];

    if (body.focus === "reset") {
      spec = isShopPage(body.pageId) ? resetShopNav(ready) : { ...ready, navTabs: undefined, navPages: undefined };
      project.spec = spec;
      project.previewRevision += 1;
      await saveProject(project);
      return Response.json({
        project: await toPublic(project, user),
        sectionId,
      });
    }

    if (action === "add") {
      if (tabs.length >= NAV_PAGE_MAX) {
        return jsonError(`The menu can hold ${NAV_PAGE_MAX} page names.`);
      }
      const pageKey = newId("pg") as ComposePageId;
      const nextTabs = [...tabs, defaultPageLabel(pageKey)];
      const nextPages = [...pages, pageKey];
      spec = isShopPage(body.pageId)
        ? {
            ...ready,
            navTabs: nextTabs,
            navPages: nextPages,
            shop: {
              categories: {
                ...(ready.shop?.categories ?? {}),
                [pageKey]: emptyShopSlots(LIMITS.shopStarterSlots),
              },
            },
          }
        : { ...ready, navTabs: nextTabs, navPages: nextPages };
      sectionId = pageKey;
      project.spec = spec;
      project.previewRevision += 1;
      await saveProject(project);
      return Response.json({
        project: await toPublic(project, user),
        sectionId,
      });
    }

    const index = Number.isFinite(body.tabIndex) ? Number(body.tabIndex) : Number(body.itemId);
    if (!Number.isInteger(index) || index < 0 || index >= tabs.length) {
      return jsonError("Choose a page name to change.");
    }

    if (action === "remove") {
      if (tabs.length <= NAV_PAGE_MIN) {
        return jsonError("Keep at least one page in the menu.");
      }
      const nextTabs = tabs.filter((_, i) => i !== index);
      const nextPages = pages.filter((_, i) => i !== index);
      const removed = pages[index];
      let next = { ...ready, navTabs: nextTabs, navPages: nextPages };
      if (isShopPage(body.pageId) && removed && next.shop) {
        const categories = { ...next.shop.categories };
        delete categories[removed];
        next = { ...next, shop: { categories } };
      }
      spec = next;
      project.spec = spec;
      project.previewRevision += 1;
      await saveProject(project);
      return Response.json({
        project: await toPublic(project, user),
        sectionId,
      });
    }

    const label = cleanText(body?.title || body?.text || body?.bodyText || "", NAV_TAB_MAX);
    if (label.length < NAV_TAB_MIN) {
      return jsonError(`Use at least ${NAV_TAB_MIN} letters so the names still have room.`);
    }
    tabs[index] = label;
    spec = { ...ready, navTabs: tabs, navPages: pages };
    project.spec = spec;
    project.previewRevision += 1;
    await saveProject(project);
    return Response.json({
      project: await toPublic(project, user),
      sectionId,
    });
  }

  if (isShopPage(body.pageId)) {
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
      const focus =
        body?.focus === "price"
          ? "price"
          : body?.focus === "heading"
            ? "heading"
            : body?.focus === "sizes"
              ? "sizes"
              : "caption";
      spec = setShopItems(
        ready,
        category,
        items.map((item) => {
          if (item.id !== target) return item;
          if (focus === "price") {
            if (body?.clear) return { ...item, priceCents: undefined };
            const raw = cleanText(body?.title || body?.text || body?.bodyText || "", 24);
            const cents = Number.parseFloat(raw.replace(/[^0-9.]/g, ""));
            return {
              ...item,
              priceCents: Number.isFinite(cents) ? Math.round(cents * 100) : item.priceCents,
            };
          }
          if (focus === "heading") {
            if (body?.clear) return { ...item, heading: undefined };
            return { ...item, heading: cleanText(body?.title || body?.text || body?.bodyText || "", 32) };
          }
          if (focus === "sizes") {
            if (body?.clear) return { ...item, sizes: undefined };
            return { ...item, sizes: item.sizes?.length ? item.sizes : DEFAULT_SHOP_SIZES.slice() };
          }
          if (body?.clear) return { ...item, caption: undefined };
          return { ...item, caption: cleanText(body?.title || body?.text || body?.bodyText || "", 48) };
        }),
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
