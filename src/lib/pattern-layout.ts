import type { ComposePageId, NavKind } from "./types";

export type PatternLayout = {
  navKind: NavKind;
  tabs: string[];
  pages: ComposePageId[];
  /** Opening page uses photo slots. */
  grid: boolean;
  skipAudience: boolean;
};

function layout(
  navKind: NavKind,
  tabs: string[],
  pages: ComposePageId[],
  grid = false,
): PatternLayout {
  return { navKind, tabs, pages, grid, skipAudience: grid };
}

/**
 * Nav, opening page, and audience path per template.
 * Desktop chrome collapses to a burger below SHOP_NAV_BREAKPOINT.
 */
export const PATTERN_LAYOUTS: Record<string, PatternLayout> = {
  "product-saas": layout("inline", ["Product", "Pricing", "Docs"], ["home", "about", "contact"]),
  "product-fintech": layout("inline", ["Product", "Pricing", "About"], ["home", "about", "contact"]),
  "product-developer": layout("inline", ["Product", "Docs", "Changelog"], ["home", "about", "contact"]),
  "editorial-magazine": layout("masthead", ["Features", "Archive", "Subscribe"], ["home", "about", "contact"]),
  "editorial-museum": layout("masthead", ["Exhibitions", "Visit", "About"], ["shop", "contact", "about"], true),
  "hospitality-hotel": layout("masthead", ["Stay", "Suites", "About"], ["home", "about", "contact"]),
  "hospitality-inn": layout("masthead", ["Stay", "Rooms", "About"], ["home", "about", "contact"]),
  "food-restaurant": layout("masthead", ["Menu", "Reserve", "Hours"], ["home", "about", "contact"]),
  "food-cafe": layout("inline", ["Menu", "Hours", "About"], ["home", "about", "contact"]),
  "food-wine": layout("masthead", ["Wines", "Visit", "Shop"], ["shop", "contact", "about"], true),
  "studio-architecture": layout("inline", ["Work", "About", "Contact"], ["shop", "about", "contact"], true),
  "studio-craft": layout("inline", ["Work", "About", "Visit"], ["shop", "about", "contact"], true),
  "studio-photo": layout("inline", ["Work", "About", "Contact"], ["shop", "about", "contact"], true),
  "professional-law": layout("masthead", ["Practice", "People", "Contact"], ["home", "about", "contact"]),
  "professional-consult": layout("inline", ["Practice", "People", "Contact"], ["home", "about", "contact"]),
  "professional-clinic": layout("inline", ["Care", "Services", "Hours"], ["home", "about", "contact"]),
  "professional-wealth": layout("masthead", ["Practice", "People", "Contact"], ["home", "about", "contact"]),
  "commerce-boutique": layout("inline", ["Shop", "Look", "Visit"], ["shop", "look", "visit"], true),
  "commerce-clothing": layout("burger", ["New", "Women", "Men"], ["new", "women", "men"], true),
  "commerce-goods": layout("masthead", ["Shop", "About", "Visit"], ["shop", "about", "contact"], true),
  "commerce-property": layout("inline", ["Listings", "About", "Contact"], ["shop", "about", "contact"], true),
  "wellness-spa": layout("masthead", ["Treatments", "About", "Book"], ["home", "about", "contact"]),
  "wellness-fitness": layout("inline", ["Classes", "Membership", "About"], ["shop", "about", "contact"], true),
  "civic-nonprofit": layout("inline", ["Mission", "Programs", "Give"], ["home", "about", "contact"]),
  "civic-university": layout("masthead", ["Academics", "Campus", "Apply"], ["home", "about", "contact"]),
  "event-conference": layout("inline", ["Speakers", "Schedule", "Tickets"], ["home", "about", "contact"]),
  "event-wedding": layout("masthead", ["Schedule", "Travel", "RSVP"], ["home", "about", "contact"]),
};

export function patternLayout(patternId?: string | null): PatternLayout | undefined {
  if (!patternId) return undefined;
  return PATTERN_LAYOUTS[patternId];
}

export function patternNavKind(patternId?: string | null): NavKind {
  return patternLayout(patternId)?.navKind ?? "inline";
}

export function patternIsGrid(patternId?: string | null): boolean {
  return !!patternLayout(patternId)?.grid;
}

export function patternSkipsAudience(patternId?: string | null): boolean {
  return !!patternLayout(patternId)?.skipAudience;
}

export function patternGridPageIds(patternId?: string | null): ComposePageId[] {
  const layout = patternLayout(patternId);
  if (!layout?.grid) return [];
  return layout.pages.filter((id) => id !== "about" && id !== "contact" && id !== "home");
}

export function patternMenuNames(patternId?: string | null): string {
  const tabs = patternLayout(patternId)?.tabs;
  if (!tabs?.length) return "the menu pages";
  if (tabs.length === 1) return tabs[0];
  if (tabs.length === 2) return `${tabs[0]} and ${tabs[1]}`;
  return `${tabs.slice(0, -1).join(", ")}, and ${tabs[tabs.length - 1]}`;
}
