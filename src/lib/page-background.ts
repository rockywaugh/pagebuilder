import { patternIsGrid } from "./pattern-layout";
import type { SiteSpec } from "./types";

function isOpeningPage(pageId: string) {
  return pageId === "home" || pageId === "shop";
}

export function backgroundIdsByPage(
  spec: Pick<SiteSpec, "backgroundAssetId" | "pageBackgrounds" | "patternId">,
): Record<string, string> {
  const map = { ...(spec.pageBackgrounds ?? {}) };
  const site = spec.backgroundAssetId || map.home || map.shop;
  if (site) {
    if (!map.home) map.home = site;
    if (patternIsGrid(spec.patternId) && !map.shop) map.shop = site;
  }
  return map;
}

export function backgroundIdForPage(
  spec: Pick<SiteSpec, "backgroundAssetId" | "pageBackgrounds" | "patternId">,
  pageId: string,
): string | undefined {
  const map = backgroundIdsByPage(spec);
  if (map[pageId]) return map[pageId];
  if (isOpeningPage(pageId)) return map.home || map.shop || spec.backgroundAssetId;
  return undefined;
}

export function assignPageBackground(spec: SiteSpec, pageId: string, assetId: string): SiteSpec {
  const pageBackgrounds = { ...(spec.pageBackgrounds ?? {}), [pageId]: assetId };
  const opening = isOpeningPage(pageId);
  if (opening) {
    pageBackgrounds.home = assetId;
    if (patternIsGrid(spec.patternId)) pageBackgrounds.shop = assetId;
  }
  return {
    ...spec,
    pageBackgrounds,
    backgroundAssetId: opening ? assetId : spec.backgroundAssetId,
  };
}

export function clearPageBackground(spec: SiteSpec, pageId: string, restoreAssetId?: string): SiteSpec {
  const pageBackgrounds = { ...(spec.pageBackgrounds ?? {}) };
  const opening = isOpeningPage(pageId);
  if (restoreAssetId) {
    pageBackgrounds[pageId] = restoreAssetId;
    if (opening) {
      pageBackgrounds.home = restoreAssetId;
      if (patternIsGrid(spec.patternId)) pageBackgrounds.shop = restoreAssetId;
    }
  } else {
    delete pageBackgrounds[pageId];
    if (opening) {
      delete pageBackgrounds.home;
      delete pageBackgrounds.shop;
    }
  }
  return {
    ...spec,
    pageBackgrounds,
    backgroundAssetId: opening ? restoreAssetId : spec.backgroundAssetId,
  };
}

export function detachBackgroundAsset(spec: SiteSpec, assetId: string): SiteSpec {
  const strip = (section: SiteSpec["sections"][number]) =>
    section.imageId === assetId ? { ...section, imageId: undefined } : section;
  return {
    ...spec,
    sections: spec.sections.map(strip),
    extraPages: spec.extraPages
      ? {
          about: spec.extraPages.about.map(strip),
          contact: spec.extraPages.contact.map(strip),
        }
      : spec.extraPages,
  };
}

export function pageUsesBackground(
  spec: Pick<SiteSpec, "backgroundAssetId" | "pageBackgrounds">,
  assetId: string,
): boolean {
  if (spec.backgroundAssetId === assetId) return true;
  return Object.values(spec.pageBackgrounds ?? {}).includes(assetId);
}

export function composeBackgroundSrc(
  compose: {
    backgroundByPage?: Record<string, string | null>;
    backgroundSrc: string | null;
    navPageIds?: string[];
  },
  pageId: string,
  inheritOpening = false,
): string | null {
  const map = compose.backgroundByPage ?? {};
  const own = map[pageId];
  if (own) return own;
  if (isOpeningPage(pageId) || inheritOpening) {
    const opening = compose.navPageIds?.[0];
    return (opening ? map[opening] : null) || map.home || map.shop || compose.backgroundSrc;
  }
  return own ?? null;
}
