import { newId } from "./sanitize";
import type { ShopCatalog, ShopCategoryId, ShopItem, SiteSpec } from "./types";

export const SHOP_CATEGORY_IDS: ShopCategoryId[] = ["new", "women", "men"];
export const SHOP_CATEGORY_LABELS: Record<ShopCategoryId, string> = {
  new: "New",
  women: "Women",
  men: "Men",
};

export function isShopSpec(spec: Pick<SiteSpec, "patternId" | "navKind" | "shop">): boolean {
  return spec.patternId === "commerce-clothing";
}

export function isShopCategory(value: string | undefined): value is ShopCategoryId {
  return value === "new" || value === "women" || value === "men";
}

export function emptyShopSlots(count = 4): ShopItem[] {
  return Array.from({ length: count }, () => ({ id: newId("itm") }));
}

export function emptyShop(slots = 4): ShopCatalog {
  return {
    categories: {
      new: emptyShopSlots(slots),
      women: emptyShopSlots(slots),
      men: emptyShopSlots(slots),
    },
  };
}

export function withShop(spec: SiteSpec): SiteSpec {
  if (!isShopSpec(spec)) return spec;
  return {
    ...spec,
    navKind: "burger",
    navTabs: spec.navTabs?.length ? spec.navTabs : ["New", "Women", "Men"],
    shop: spec.shop ?? emptyShop(),
  };
}

export function shopItems(spec: SiteSpec, category: ShopCategoryId): ShopItem[] {
  return withShop(spec).shop?.categories[category] ?? [];
}

export function setShopItems(spec: SiteSpec, category: ShopCategoryId, items: ShopItem[]): SiteSpec {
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

export function countShopImages(spec: SiteSpec, category?: ShopCategoryId): number {
  const ready = withShop(spec);
  const cats = category ? [category] : SHOP_CATEGORY_IDS;
  return cats.reduce(
    (sum, id) => sum + (ready.shop?.categories[id].filter((item) => item.imageId).length ?? 0),
    0,
  );
}
