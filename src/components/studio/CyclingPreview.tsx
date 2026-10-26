"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { BurgerHeader } from "./BurgerHeader";
import { pageForTab, type ComposePageId } from "@/lib/compose-pages";
import { isPlaceholderPageName, DEFAULT_PAGE_NAME } from "@/lib/config";
import { PREVIEW_MIN_HEIGHT, PREVIEW_PAD, PREVIEW_WIDTH } from "@/lib/preview-plate";
import type { ComposePreview } from "@/lib/public-project";

function inkLine(ink: string, opacity: number) {
  return `color-mix(in srgb, ${ink} ${Math.round(opacity * 100)}%, transparent)`;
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

export function CyclingPreview({ compose }: { compose: ComposePreview }) {
  const burger = compose.navKind === "burger";
  const tabs = compose.navTabs;
  const [tick, setTick] = useState(0);
  const name = isPlaceholderPageName(compose.name) ? DEFAULT_PAGE_NAME : compose.name;
  const wordmark = name.length > 22 ? `${name.slice(0, 20)}…` : name;
  const ink = compose.theme.ink;
  const bg = compose.theme.bg;
  const muted = compose.theme.muted;
  const accent = compose.theme.accent;
  const tabWidth = (PREVIEW_WIDTH - PREVIEW_PAD * 2) / Math.max(tabs.length, 1);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return;
    const id = window.setInterval(() => setTick((value) => value + 1), 1600);
    return () => window.clearInterval(id);
  }, []);

  const burgerPhase = tick % 5;
  const menuOpen = burger && burgerPhase >= 1 && burgerPhase <= 3;
  const shopIndex = burger ? [0, 0, 1, 2, 2][burgerPhase] : 0;
  const tabIndex = burger ? 0 : tick % Math.max(tabs.length, 1);
  const pageId: ComposePageId = burger
    ? (compose.shop?.[shopIndex]?.category ?? "new")
    : pageForTab(tabs[tabIndex] || "Home");
  const shopPage = compose.shop?.find((entry) => entry.category === pageId) ?? compose.shop?.[0];
  const page = compose.pages.find((item) => item.id === pageId) ?? compose.pages[0];

  return (
    <PlateScale>
      <div
        className="ip-preview"
        style={{
          width: PREVIEW_WIDTH,
          minHeight: PREVIEW_MIN_HEIGHT,
          background: bg,
          color: ink,
          fontFamily: compose.fontStack,
          ["--ip-font" as string]: compose.fontStack,
        }}
      >
        <div style={{ height: burger ? 56 : 96 }}>
          {burger ? (
            <BurgerHeader
              wordmark={wordmark}
              ink={ink}
              accent={accent}
              menuOpen={menuOpen}
              showLogin={compose.showLogin}
              showCheckout={compose.showCheckout}
            />
          ) : (
          <div
            className="flex items-center justify-between"
            style={{ height: 46, padding: `0 ${PREVIEW_PAD}px` }}
          >
            <p style={{ fontSize: 13, fontWeight: 650, lineHeight: "13px" }}>{wordmark}</p>
            <div className="flex items-center" style={{ gap: 10 }}>
              {compose.showLogin ? <span style={{ fontSize: 12 }}>Log in</span> : null}
              {compose.showCheckout ? <BagIcon color={ink} /> : null}
            </div>
          </div>
          )}
          {burger ? null : (
            <>
              <div style={{ height: 1, margin: `0 ${PREVIEW_PAD}px`, background: inkLine(ink, 0.12) }} />
              <nav className="flex" style={{ height: 49, padding: `0 ${PREVIEW_PAD}px` }}>
                {tabs.map((tab, index) => {
                  const current = index === tabIndex;
                  return (
                    <div
                      key={tab}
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
        <div style={{ height: 1, background: inkLine(ink, 0.1) }} />

        {burger ? (
          <nav className={`ip-drawer${menuOpen ? " open" : ""}`} style={{ background: bg }} aria-hidden={!menuOpen}>
            {tabs.map((tab) => {
              const current = pageForTab(tab) === pageId;
              return (
                <p
                  key={tab}
                  style={{
                    padding: "12px 14px",
                    fontSize: 13,
                    fontWeight: current ? 650 : 400,
                    color: current ? ink : muted,
                  }}
                >
                  {tab}
                </p>
              );
            })}
          </nav>
        ) : null}

        {burger && shopPage ? (
          <div style={{ padding: `16px ${PREVIEW_PAD}px 56px` }}>
            <p
              style={{
                fontSize: 11,
                letterSpacing: "0.16em",
                textTransform: "uppercase",
                color: muted,
                marginBottom: 12,
              }}
            >
              {shopPage.category}
            </p>
            <div className="shop-grid">
              {shopPage.items.slice(0, 8).map((item) => (
                <div key={item.id} className="shop-slot">
                  {item.src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.src} alt={item.caption || "Look"} />
                  ) : (
                    <span>Look</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div style={{ padding: `16px ${PREVIEW_PAD}px 56px` }}>
            {(page?.sections ?? []).slice(0, 3).map((section) => (
              <div key={section.id} style={{ padding: "16px 0", borderTop: `1px solid ${inkLine(ink, 0.1)}` }}>
                <p style={{ fontSize: 16, fontWeight: 600 }}>{section.title}</p>
                <p style={{ marginTop: 8, fontSize: 12, color: muted, lineHeight: "18px" }}>{section.body}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </PlateScale>
  );
}
