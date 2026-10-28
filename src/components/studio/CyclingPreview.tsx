"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { BurgerHeader } from "./BurgerHeader";
import { MastheadHeader } from "./MastheadHeader";
import { Wordmark } from "./Wordmark";
import { pageForTab, type ComposePageId } from "@/lib/compose-pages";
import { isPlaceholderPageName, DEFAULT_PAGE_NAME } from "@/lib/config";
import { PREVIEW_MIN_HEIGHT, PREVIEW_PAD, PREVIEW_WIDTH } from "@/lib/preview-plate";
import type { ComposePreview } from "@/lib/public-project";
import { pageWashOverlay } from "@/lib/readable-ink";
import { themeCta, themeRuleWeight } from "@/lib/types";
import { useFadedType } from "./useFadedType";

function inkLine(ink: string, opacity: number) {
  return `color-mix(in srgb, ${ink} ${Math.round(opacity * 100)}%, transparent)`;
}

function pageSurface(bg: string, src: string | null) {
  if (!src) return { background: bg };
  const wash = pageWashOverlay(bg);
  return {
    backgroundColor: bg,
    backgroundImage: `linear-gradient(${wash}, ${wash}), url('${src}')`,
    backgroundSize: "cover",
    backgroundPosition: "center",
  };
}

function BagIcon({ color }: { color: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden>
      <path d="M3.2 6.2h13.6l-1 11.2H4.2L3.2 6.2z" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M7 6.2V4.8a3 3 0 0 1 6 0v1.4" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function PlateScale({ children }: { children: ReactNode }) {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ scale: 1, height: PREVIEW_MIN_HEIGHT });

  useLayoutEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;
    const measure = () => {
      const scale = Math.min(1, outer.clientWidth / PREVIEW_WIDTH);
      setBox({ scale, height: Math.max(inner.offsetHeight, PREVIEW_MIN_HEIGHT) * scale });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(outer);
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={outerRef} className="w-full">
      <div className="relative overflow-hidden" style={{ height: box.height }}>
        <div
          ref={innerRef}
          className="origin-top-left"
          style={{ width: PREVIEW_WIDTH, transform: `scale(${box.scale})` }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

function CycleHero({ compose, muted }: { compose: ComposePreview; muted: string }) {
  const { theme, hero, headerStyle } = compose;
  const cta = themeCta(theme);
  const rule = themeRuleWeight(theme);
  return (
    <div
      className="relative"
      style={{
        minHeight: headerStyle === "minimal" ? 160 : 220,
        padding: `20px ${PREVIEW_PAD}px 24px`,
      }}
    >
      {headerStyle === "editorial" ? (
        <div style={{ height: rule, background: inkLine(theme.ink, 0.14), marginBottom: 12 }} />
      ) : null}
      <p style={{ fontSize: 22, fontWeight: 650, lineHeight: "24px" }}>{hero.headline}</p>
      <p style={{ marginTop: 10, fontSize: 12, color: muted, lineHeight: "16px" }}>{hero.subhead}</p>
      <span
        className="mt-4 inline-flex items-center justify-center"
        style={{
          minWidth: 120,
          height: 28,
          padding: "0 12px",
          background: cta.fill,
          color: cta.color,
          fontSize: 11,
          borderRadius: cta.radius ? 999 : 0,
        }}
      >
        {hero.cta}
      </span>
    </div>
  );
}

export function CyclingPreview({ compose }: { compose: ComposePreview }) {
  const burger = compose.navKind === "burger";
  const inlineNav = compose.navKind === "inline";
  const masthead = compose.navKind === "masthead";
  const shopNav = burger || inlineNav || masthead;
  const tabs = compose.navTabs;
  const [tick, setTick] = useState(0);
  const name = isPlaceholderPageName(compose.name) ? DEFAULT_PAGE_NAME : compose.name;
  const wordmark = name.length > 22 ? `${name.slice(0, 20)}…` : name;
  const bg = compose.theme.bg;
  const solidInk = compose.theme.ink;
  const solidMuted = compose.theme.muted;
  const accent = compose.theme.accent;
  const tabWidth = (PREVIEW_WIDTH - PREVIEW_PAD * 2) / Math.max(tabs.length, 1);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return;
    const id = window.setInterval(() => setTick((value) => value + 1), 1600);
    return () => window.clearInterval(id);
  }, []);

  const burgerPhase = tick % 5;
  const menuOpen = shopNav && burgerPhase >= 1 && burgerPhase <= 3;
  const tabIndex = tick % Math.max(compose.navPageIds.length || tabs.length, 1);
  const pageId: ComposePageId = compose.navPageIds[tabIndex]
    ?? (compose.shop
      ? ((compose.shop[tabIndex % Math.max(compose.shop.length, 1)]?.category as ComposePageId) ?? "shop")
      : pageForTab(tabs[tabIndex] || "Home"));
  const shopPage = compose.shop?.find((entry) => entry.category === pageId);
  const page = compose.pages.find((item) => item.id === pageId) ?? compose.pages[0];
  const mappedBackground = compose.backgroundByPage?.[pageId];
  const backgroundSrc = mappedBackground === undefined
    ? (pageId === "home" ? compose.backgroundSrc : null)
    : mappedBackground;
  const { ink, muted } = useFadedType(compose.theme, backgroundSrc);

  return (
    <PlateScale>
      <div
        className="ip-preview"
        style={{
          width: PREVIEW_WIDTH,
          minHeight: PREVIEW_MIN_HEIGHT,
          ...pageSurface(bg, backgroundSrc),
          color: ink,
          fontFamily: compose.fontStack,
          ["--ip-font" as string]: compose.fontStack,
          ["--ip-ink" as string]: ink,
          ["--ip-bg" as string]: bg,
        }}
      >
        <div style={{ height: shopNav ? 56 : 96 }}>
          {shopNav ? (
            masthead ? (
              <MastheadHeader
                wordmark={wordmark}
                logoSrc={compose.logoSrc}
                ink={ink}
                accent={accent}
                bg={bg}
                menuOpen={menuOpen}
                showLogin={compose.showLogin}
                showCheckout={compose.showCheckout}
                compact
                tabs={tabs}
                currentIndex={tabIndex}
              />
            ) : (
            <BurgerHeader
              wordmark={wordmark}
              logoSrc={compose.logoSrc}
              ink={ink}
              accent={accent}
              menuOpen={menuOpen}
              showLogin={compose.showLogin}
              showCheckout={compose.showCheckout}
              showMenuLabel={!inlineNav}
            />
            )
          ) : (
            <>
              <div className="flex items-center justify-between" style={{ height: 46, padding: `0 ${PREVIEW_PAD}px` }}>
                <Wordmark name={wordmark} logoSrc={compose.logoSrc} color={ink} />
                <div className="flex items-center" style={{ gap: 10 }}>
                  {compose.showLogin ? <span style={{ fontSize: 12 }}>Log in</span> : null}
                  {compose.showCheckout ? <BagIcon color={ink} /> : null}
                </div>
              </div>
              <div style={{ height: 1, margin: `0 ${PREVIEW_PAD}px`, background: inkLine(ink, 0.12) }} />
              <nav className="flex" style={{ height: 49, padding: `0 ${PREVIEW_PAD}px` }}>
                {tabs.map((tab, index) => {
                  const current = index === tabIndex;
                  return (
                    <div
                      key={`cycle-tab-${index}`}
                      className="flex flex-col items-start justify-center"
                      style={{
                        width: tabWidth,
                        fontSize: 11,
                        fontWeight: current ? 600 : 400,
                        color: current ? ink : muted,
                      }}
                    >
                      {tab}
                      <span
                        style={{
                          display: "block",
                          marginTop: 8,
                          width: Math.min(36, tabWidth - 8),
                          height: 2,
                          background: current ? accent : "transparent",
                        }}
                      />
                    </div>
                  );
                })}
              </nav>
            </>
          )}
        </div>
        {shopNav || pageId === "home" ? <div style={{ height: 1, background: inkLine(ink, 0.1) }} /> : null}

        {shopNav ? (
          <nav className={`ip-drawer${menuOpen ? " open" : ""}${inlineNav || masthead ? " divided" : ""}${masthead ? " from-right" : ""}`} style={{ background: bg, color: solidInk }} aria-hidden={!menuOpen}>
            <div className="ip-drawer-items">
            {tabs.map((tab, index) => {
              const current = (compose.navPageIds[index] ?? pageForTab(tab)) === pageId;
              return (
                <p
                  key={`cycle-drawer-${index}`}
                  style={{
                    padding: "12px 14px",
                    fontSize: 13,
                    fontWeight: current ? 650 : 400,
                    color: current ? solidInk : solidMuted,
                  }}
                >
                  {tab}
                </p>
              );
            })}
            </div>
          </nav>
        ) : null}

        {shopPage ? (
          <div style={{ padding: `16px ${PREVIEW_PAD}px 56px` }}>
            <p
              style={{
                fontSize: 11,
                letterSpacing: "0.16em",
                textTransform: "uppercase",
                color: muted,
                marginBottom: 12,
                textAlign: inlineNav ? "center" : "left",
              }}
            >
              {tabs[tabIndex] || shopPage.category}
            </p>
            <div className={`shop-grid${inlineNav ? " centered" : ""}`}>
              {shopPage.items.slice(0, 8).map((item, index) => (
                <div key={`${item.id}-${index}`} className="shop-slot-wrap">
                  <p className="shop-slot-heading">{item.heading}</p>
                  <div className="shop-slot">
                    {item.src ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.src} alt={item.caption || item.heading || "Look"} />
                    ) : (
                      <span>Look</span>
                    )}
                  </div>
                  <div className="shop-slot-meta">
                    {item.caption ? <p>{item.caption}</p> : null}
                    {item.sizes?.length ? (
                      <div className="shop-sizes">
                        {item.sizes.map((size, sizeIndex) => (
                          <span key={`${size}-${sizeIndex}`} className="shop-size">
                            {size}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    {compose.checkoutEnabled && item.priceCents ? (
                      <p style={{ color: muted }}>${(item.priceCents / 100).toFixed(2)}</p>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <>
            {pageId === "home" ? <CycleHero compose={compose} muted={muted} /> : null}
            <div style={{ padding: `16px ${PREVIEW_PAD}px 56px` }}>
              {(page?.sections ?? []).slice(0, 3).map((section, index) => (
                <div key={`${section.id}-${index}`} style={{ padding: "16px 0", borderTop: pageId === "home" || index > 0 ? `1px solid ${inkLine(ink, 0.1)}` : "0" }}>
                  <p style={{ fontSize: 16, fontWeight: 600 }}>{section.title}</p>
                  <p style={{ marginTop: 8, fontSize: 12, color: muted, lineHeight: "18px" }}>{section.body}</p>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </PlateScale>
  );
}
