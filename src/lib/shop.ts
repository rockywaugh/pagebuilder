import { LIMITS } from "./config";
import { patternGridPageIds, patternIsGrid, patternLayout, patternNavKind } from "./pattern-layout";
import { newId } from "./sanitize";
import type { ComposePageId, NavKind, ShopCatalog, ShopCategoryId, ShopItem, SiteSpec } from "./types";

export const CLOTHING_CATEGORY_IDS: ShopCategoryId[] = ["new", "women", "men"];
export const BOUTIQUE_CATEGORY_IDS: ShopCategoryId[] = ["shop", "look", "visit"];
export const GOODS_CATEGORY_IDS: ShopCategoryId[] = ["shop"];
export const GOODS_NAV_TABS = ["Shop", "About", "Visit"];
export const GOODS_NAV_PAGES: ComposePageId[] = ["shop", "about", "contact"];
export const SHOP_CATEGORY_IDS: ShopCategoryId[] = [...CLOTHING_CATEGORY_IDS, ...BOUTIQUE_CATEGORY_IDS];

export const SHOP_CATEGORY_LABELS: Record<ShopCategoryId, string> = {
  new: "New",
  women: "Women",
  men: "Men",
  shop: "Shop",
  look: "Look",
  visit: "Visit",
};

export const NAV_TAB_MAX = 14;
export const NAV_TAB_MIN = 2;
export const NAV_PAGE_MAX = 8;
export const NAV_PAGE_MIN = 1;
export const ITEM_HEADING_MAX = 32;
export const CUSTOM_PAGE_PREFIX = "pg_";
export const DEFAULT_SHOP_SIZES = ["XS", "S", "M", "L", "XL"];
/** Diva Boutique hides the inline header below 1000px. */
export const SHOP_NAV_BREAKPOINT = 1000;
export const SHOP_NAV_MAX_ROWS = 2;

export function isClothingSpec(spec: Pick<SiteSpec, "patternId">) {
  return spec.patternId === "commerce-clothing";
}

export function isBoutiqueSpec(spec: Pick<SiteSpec, "patternId">) {
  return spec.patternId === "commerce-boutique";
}

export function isGoodsSpec(spec: Pick<SiteSpec, "patternId">) {
  return spec.patternId === "commerce-goods";
}

export function isShopSpec(spec: Pick<SiteSpec, "patternId" | "navKind" | "shop">): boolean {
  return patternIsGrid(spec.patternId);
}

export function isGridPattern(patternId?: string | null) {
  return patternIsGrid(patternId);
}

export function shopNavKind(spec: Pick<SiteSpec, "patternId">): NavKind {
  return patternNavKind(spec.patternId);
}

export function shopCategoryIds(spec: Pick<SiteSpec, "patternId">): ShopCategoryId[] {
  const ids = patternGridPageIds(spec.patternId).filter(
    (id): id is ShopCategoryId => SHOP_CATEGORY_IDS.includes(id as ShopCategoryId),
  );
  if (ids.length) return ids;
  if (isBoutiqueSpec(spec)) return BOUTIQUE_CATEGORY_IDS;
  if (isGoodsSpec(spec)) return GOODS_CATEGORY_IDS;
  return CLOTHING_CATEGORY_IDS;
}

export function isShopCategory(value: string | undefined): value is ShopCategoryId {
  return !!value && SHOP_CATEGORY_IDS.includes(value as ShopCategoryId);
}

export function isShopPage(value: string | undefined): value is ShopCategoryId | `pg_${string}` {
  return !!value && (isShopCategory(value) || value.startsWith(CUSTOM_PAGE_PREFIX));
}

export function defaultPageLabel(id: string): string {
  return SHOP_CATEGORY_LABELS[id as ShopCategoryId] || "Page";
}

export function shopPageIds(spec: Pick<SiteSpec, "patternId" | "navPages">): ComposePageId[] {
  const defaults = shopCategoryIds(spec);
  const pages = (spec.navPages ?? []).filter(isShopPage);
  return pages.length ? pages : defaults;
}

export function emptyShopSlots(count = 4): ShopItem[] {
  return Array.from({ length: count }, () => ({ id: newId("itm") }));
}

export function emptyShop(spec: Pick<SiteSpec, "patternId">, slots = LIMITS.shopStarterSlots): ShopCatalog {
  return {
    categories: Object.fromEntries(shopCategoryIds(spec).map((id) => [id, emptyShopSlots(slots)])),
  };
}

export function defaultShopTabs(spec: Pick<SiteSpec, "patternId" | "navTabs" | "navPages">): string[] {
  const ids = shopPageIds(spec);
  if (spec.navTabs?.length === ids.length) return spec.navTabs;
  return ids.map((id, index) => spec.navTabs?.[index] || defaultPageLabel(id));
}

export function withShop(spec: SiteSpec): SiteSpec {
  if (!isShopSpec(spec)) return spec;
  const layout = patternLayout(spec.patternId);
  const ids = shopCategoryIds(spec);
  const current = spec.shop?.categories ?? {};
  const tabs = spec.navTabs?.length ? spec.navTabs : layout?.tabs ?? defaultShopTabs(spec);
  const pages = spec.navPages?.length === tabs.length ? spec.navPages : layout?.pages.slice() ?? shopPageIds(spec);
  return {
    ...spec,
    navKind: shopNavKind(spec),
    navTabs: tabs,
    navPages: pages,
    shop: {
      categories: Object.fromEntries(
        ids.map((id) => [id, current[id]?.length ? current[id] : emptyShopSlots(LIMITS.shopStarterSlots)]),
      ),
    },
  };
}

export function shopItems(spec: SiteSpec, category: string): ShopItem[] {
  return withShop(spec).shop?.categories[category] ?? [];
}

export function setShopItems(spec: SiteSpec, category: string, items: ShopItem[]): SiteSpec {
  const ready = withShop(spec);
  return {
    ...ready,
    shop: {
      categories: {
        ...ready.shop!.categories,
        [category]: items,
      },
    },
  };
}

export function countShopImages(spec: SiteSpec, category?: string): number {
  const ready = withShop(spec);
  const cats = category ? [category] : shopPageIds(ready);
  return cats.reduce(
    (sum, id) => sum + (ready.shop?.categories[id]?.filter((item) => item.imageId).length ?? 0),
    0,
  );
}

export function shopHasHeadings(spec: SiteSpec): boolean {
  if (!isShopSpec(spec)) return true;
  const ready = withShop(spec);
  return shopPageIds(ready).some((id) =>
    (ready.shop?.categories[id] ?? []).some((item) => !!item.heading?.trim()),
  );
}

export function resetShopNav(spec: SiteSpec): SiteSpec {
  const layout = patternLayout(spec.patternId);
  const ids = shopCategoryIds(spec);
  const current = spec.shop?.categories ?? {};
  const tabs = layout?.tabs.slice() ?? (isGoodsSpec(spec) ? GOODS_NAV_TABS.slice() : ids.map((id) => SHOP_CATEGORY_LABELS[id]));
  const pages = layout?.pages.slice() ?? (isGoodsSpec(spec) ? GOODS_NAV_PAGES.slice() : ids.slice());
  return {
    ...spec,
    navKind: shopNavKind(spec),
    navTabs: tabs,
    navPages: pages,
    shop: {
      categories: Object.fromEntries(
        ids.map((id) => [id, current[id]?.length ? current[id] : emptyShopSlots(LIMITS.shopStarterSlots)]),
      ),
    },
  };
}
