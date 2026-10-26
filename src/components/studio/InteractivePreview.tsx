"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { BurgerHeader } from "./BurgerHeader";
import { pageForTab, type ComposePageId, type SectionEdit } from "@/lib/compose-pages";
import { isPlaceholderPageName, DEFAULT_PAGE_NAME } from "@/lib/config";
import { PREVIEW_MIN_HEIGHT, PREVIEW_PAD, PREVIEW_WIDTH } from "@/lib/preview-plate";
import type { ComposePreview } from "@/lib/public-project";
import { themeCta, themeRuleWeight, type SiteSection } from "@/lib/types";

function inkLine(ink: string, opacity: number) {
  return `color-mix(in srgb, ${ink} ${Math.round(opacity * 100)}%, transparent)`;
}

function PlusIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path d="M7 2.2v9.6M2.2 7h9.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function MinusIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path d="M2.2 7h9.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function BagIcon({ color }: { color: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden>
      <path d="M3.2 6.2h13.6l-1 11.2H4.2L3.2 6.2z" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M7 6.2V4.8a3 3 0 0 1 6 0v1.4" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function selectedMatch(edit: SectionEdit | null, next: SectionEdit) {
  if (!edit || edit.pageId !== next.pageId || edit.kind !== next.kind) return false;
  if (next.kind === "footer") return true;
  if (next.mode === "add") return edit.mode === "add" && edit.afterId === next.afterId;
  if (next.kind === "image") return (edit.mode === "edit" || edit.mode === "remove") && edit.itemId === next.itemId;
  return (edit.mode === "edit" || edit.mode === "remove") && edit.sectionId === next.sectionId;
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
          style={{
            width: PREVIEW_WIDTH,
            transform: `scale(${box.scale})`,
            transformOrigin: "top left",
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

export function InteractivePreview({
  compose,
  pageId,
  edit,
  onPage,
  onEdit,
  onAdd,
  onRemove,
}: {
  compose: ComposePreview;
  pageId: ComposePageId;
  edit: SectionEdit | null;
  onPage: (page: ComposePageId) => void;
  onEdit: (next: SectionEdit) => void;
  onAdd?: (pageId: ComposePageId, afterId: string) => void;
  onRemove?: (pageId: ComposePageId, sectionId: string) => void;
}) {
  const page = compose.pages.find((item) => item.id === pageId) ?? compose.pages[0];
  const font = compose.fontStack;
  const name = isPlaceholderPageName(compose.name) ? DEFAULT_PAGE_NAME : compose.name;
  const wordmark = name.length > 22 ? `${name.slice(0, 20)}…` : name;
  const ink = compose.theme.ink;
  const bg = compose.theme.bg;
  const muted = compose.theme.muted;
  const accent = compose.theme.accent;
  const rule = themeRuleWeight(compose.theme);
  const tabWidth = (PREVIEW_WIDTH - PREVIEW_PAD * 2) / Math.max(compose.navTabs.length, 1);
  const burger = compose.navKind === "burger";
  const shopPage = compose.shop?.find((entry) => entry.category === pageId) ?? compose.shop?.[0];
  const [menuOpen, setMenuOpen] = useState(false);

  function select(next: SectionEdit) {
    onEdit(next);
  }

  return (
    <PlateScale>
      <div
        className="ip-preview"
        data-font={font}
        style={{
          width: PREVIEW_WIDTH,
          minHeight: PREVIEW_MIN_HEIGHT,
          background: bg,
          color: ink,
          fontFamily: font,
          ["--ip-font" as string]: font,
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
              onMenu={() => setMenuOpen((open) => !open)}
            />
          ) : (
          <div
            className="flex items-end justify-between"
            style={{ height: 46, padding: `0 ${PREVIEW_PAD}px 12px` }}
          >
            <p style={{ fontSize: 13, fontWeight: 650, lineHeight: "13px" }}>{wordmark}</p>
            <div className="flex items-center" style={{ gap: 10 }}>
              {compose.showLogin ? <span style={{ fontSize: 12, lineHeight: "12px" }}>Log in</span> : null}
              {compose.showCheckout ? <BagIcon color={ink} /> : null}
            </div>
          </div>
          )}
          {burger ? null : (
            <>
              <div style={{ height: 1, margin: `0 ${PREVIEW_PAD}px`, background: inkLine(ink, 0.12) }} />
              <nav className="flex" style={{ height: 49, padding: `0 ${PREVIEW_PAD}px` }}>
                {compose.navTabs.map((tab) => {
                  const target = pageForTab(tab);
                  const homeTab = compose.navTabs.find((item) => pageForTab(item) === "home");
                  const isCurrent =
                    (pageId === "home" && target === "home" && tab === homeTab) ||
                    (pageId !== "home" && target === pageId);
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => onPage(target)}
                      className="flex flex-col items-start justify-center"
                      style={{ width: tabWidth, fontSize: 11, fontWeight: isCurrent ? 600 : 400, color: isCurrent ? ink : muted }}
                    >
                      {tab}
                      <span
                        style={{
                          display: "block",
                          marginTop: 8,
                          width: Math.min(36, tabWidth - 8),
                          height: 2,
                          background: isCurrent ? accent : "transparent",
                        }}
                      />
                    </button>
                  );
                })}
              </nav>
            </>
          )}
        </div>
        <div style={{ height: 1, background: inkLine(ink, 0.1) }} />

        {burger ? (
          <nav className={`ip-drawer${menuOpen ? " open" : ""}`} style={{ background: bg }} aria-hidden={!menuOpen}>
            {compose.navTabs.map((tab) => {
              const target = pageForTab(tab);
              const isCurrent = target === pageId;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    onPage(target);
                    setMenuOpen(false);
                  }}
                  className="block w-full text-left"
                  style={{
                    padding: "12px 14px",
                    fontSize: 13,
                    fontWeight: isCurrent ? 650 : 400,
                    color: isCurrent ? ink : muted,
                  }}
                >
                  {tab}
                </button>
              );
            })}
          </nav>
        ) : null}

        {pageId === "home" && !burger ? <Hero compose={compose} /> : null}

        {burger && shopPage ? (
          <div style={{ padding: `16px ${PREVIEW_PAD}px 56px` }}>
            <p style={{ fontSize: 11, letterSpacing: "0.16em", textTransform: "uppercase", color: muted, marginBottom: 12 }}>
              {shopPage.category}
            </p>
            <div className="shop-grid">
              {shopPage.items.map((item) => (
                <ShopSlot
                  key={item.id}
                  src={item.src}
                  caption={item.caption}
                  ink={ink}
                  bg={bg}
                  selected={selectedMatch(edit, { pageId, mode: "edit", kind: "image", itemId: item.id, sectionId: item.id })}
                  onSelect={() => select({ pageId, mode: "edit", kind: "image", itemId: item.id, sectionId: item.id })}
                  onRemove={() =>
                    onRemove
                      ? onRemove(pageId, item.id)
                      : select({ pageId, mode: "remove", kind: "image", itemId: item.id, sectionId: item.id })
                  }
                />
              ))}
            </div>
            {shopPage.items.length < 32 ? (
              <button
                type="button"
                onClick={() =>
                  onAdd
                    ? onAdd(pageId, shopPage.items.at(-1)?.id ?? "")
                    : select({ pageId, mode: "add", kind: "image", afterId: shopPage.items.at(-1)?.id })
                }
                className="mt-3 text-left"
                style={{ fontSize: 11, color: muted }}
              >
                + Add a slot
              </button>
            ) : null}
          </div>
        ) : (
        <div style={{ padding: `0 ${PREVIEW_PAD}px 56px` }}>
          {page.sections.map((section) => (
            <PreviewSection
              key={section.id}
              section={section}
              ink={ink}
              bg={bg}
              muted={muted}
              rule={rule}
              selected={selectedMatch(edit, { pageId, mode: "edit", kind: "body", sectionId: section.id })}
              adding={selectedMatch(edit, { pageId, mode: "add", kind: "body", afterId: section.id })}
              onSelect={() => select({ pageId, mode: "edit", kind: "body", sectionId: section.id })}
              onAdd={() =>
                onAdd
                  ? onAdd(pageId, section.id)
                  : select({ pageId, mode: "add", kind: "body", afterId: section.id })
              }
              onRemove={() =>
                onRemove
                  ? onRemove(pageId, section.id)
                  : select({ pageId, mode: "remove", kind: "body", sectionId: section.id })
              }
            />
          ))}

          <button
            type="button"
            onClick={() => select({ pageId, mode: "edit", kind: "footer" })}
            className={`ip-editable w-full text-center ${
              selectedMatch(edit, { pageId, mode: "edit", kind: "footer" }) ? "selected" : ""
            }`}
            style={{ color: muted, fontSize: 11, lineHeight: "11px", padding: "20px 0 24px" }}
          >
            {compose.footer}
          </button>
        </div>
        )}

        <p
          className="text-right"
          style={{ padding: `0 12px 14px`, fontSize: 9, color: muted, opacity: 0.7 }}
        >
          PageBuilder preview · not source
        </p>
      </div>
    </PlateScale>
  );
}

function Cta({
  label,
  top,
  background,
  color,
  radius = 0,
}: {
  label: string;
  top: number;
  background: string;
  color: string;
  radius?: number;
}) {
  return (
    <span
      className={`absolute inline-flex items-center justify-center${radius ? " ip-lux-cta" : ""}`}
      style={{
        top,
        left: "50%",
        width: 140,
        height: 32,
        marginLeft: -70,
        background,
        color,
        fontSize: 12,
        borderRadius: radius ? 999 : 0,
      }}
    >
      {label}
    </span>
  );
}

function Hero({ compose }: { compose: ComposePreview }) {
  const { theme, hero, headerStyle } = compose;
  const rule = themeRuleWeight(theme);
  const after = headerStyle === "minimal" ? 16 : 8;
  const cta = themeCta(theme);
  const tightHead = theme.mood === "luxury" ? "-0.03em" : undefined;

  let header: ReactNode;
  if (headerStyle === "centered") {
    header = (
      <header className="relative text-center" style={{ height: 240 }}>
        <h1
          className="absolute left-5 right-5"
          style={{ top: 30, fontSize: 26, fontWeight: 650, lineHeight: "26px", letterSpacing: tightHead }}
        >
          {hero.headline}
        </h1>
        <p
          className="absolute left-5 right-5"
          style={{ top: 127, fontSize: 13, fontWeight: 400, lineHeight: "13px", color: theme.muted }}
        >
          {hero.subhead}
        </p>
        <Cta
          label={hero.cta}
          top={188}
          background={cta.fill}
          color={cta.color}
          radius={cta.radius}
        />
      </header>
    );
  } else if (headerStyle === "split") {
    header = (
      <header>
        <div style={{ height: 8, background: theme.accent }} />
        <div className="relative" style={{ height: 220 }}>
          <h1
            className="absolute"
            style={{ top: 22, left: PREVIEW_PAD, right: PREVIEW_PAD, fontSize: 26, fontWeight: 650, lineHeight: "26px" }}
          >
            {hero.headline}
          </h1>
          <p
            className="absolute"
            style={{
              top: 117,
              left: PREVIEW_PAD,
              right: PREVIEW_PAD,
              fontSize: 13,
              fontWeight: 400,
              lineHeight: "13px",
              color: theme.muted,
            }}
          >
            {hero.subhead}
          </p>
          <span
            className={`absolute inline-flex items-center justify-center${cta.radius ? " ip-lux-cta" : ""}`}
            style={{
              top: 176,
              left: PREVIEW_PAD,
              width: 140,
              height: 32,
              background: theme.ink,
              color: theme.bg,
              fontSize: 12,
              borderRadius: cta.radius ? 999 : 0,
            }}
          >
            {hero.cta}
          </span>
        </div>
      </header>
    );
  } else if (headerStyle === "minimal") {
    header = (
      <header className="relative" style={{ height: 180 }}>
        <h1
          className="absolute"
          style={{ top: 16, left: PREVIEW_PAD, right: PREVIEW_PAD, fontSize: 24, fontWeight: 500, lineHeight: "24px" }}
        >
          {hero.headline}
        </h1>
        <p
          className="absolute"
          style={{
            top: 97,
            left: PREVIEW_PAD,
            right: PREVIEW_PAD,
            fontSize: 13,
            fontWeight: 400,
            lineHeight: "13px",
            color: theme.muted,
          }}
        >
          {hero.subhead}
        </p>
      </header>
    );
  } else {
    const lux = theme.mood === "luxury";
    header = (
      <header className="relative" style={{ height: lux ? 248 : 220 }}>
        <div
          className="absolute"
          style={{
            top: 28,
            left: PREVIEW_PAD,
            right: PREVIEW_PAD,
            height: rule,
            background: inkLine(theme.ink, 0.14),
          }}
        />
        <h1
          className="absolute"
          style={{
            top: 32,
            left: PREVIEW_PAD,
            right: PREVIEW_PAD,
            fontSize: 26,
            fontWeight: 650,
            lineHeight: "26px",
            letterSpacing: tightHead,
          }}
        >
          {hero.headline}
        </h1>
        <p
          className="absolute"
          style={{
            top: 137,
            left: PREVIEW_PAD,
            right: PREVIEW_PAD,
            fontSize: 13,
            fontWeight: 400,
            lineHeight: "13px",
            color: theme.muted,
          }}
        >
          {hero.subhead}
        </p>
        {lux ? (
          <span
            className="ip-lux-cta absolute inline-flex items-center justify-center"
            style={{
              top: 196,
              left: PREVIEW_PAD,
              width: 140,
              height: 32,
              background: cta.fill,
              color: cta.color,
              fontSize: 12,
              borderRadius: 999,
            }}
          >
            {hero.cta}
          </span>
        ) : null}
      </header>
    );
  }

  return (
    <>
      {header}
      <div style={{ height: after }} />
    </>
  );
}

function ShopSlot({
  src,
  caption,
  ink,
  bg,
  selected,
  onSelect,
  onRemove,
}: {
  src: string | null;
  caption?: string;
  ink: string;
  bg: string;
  selected: boolean;
  onSelect: () => void;
  onRemove: () => void;
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      className="shop-slot-wrap relative"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        onClick={onSelect}
        className={`shop-slot ip-editable ${selected ? "selected" : ""}`}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={caption || "Look"} />
        ) : (
          <span>Add photo</span>
        )}
      </button>
      {hovered || selected ? (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onRemove();
          }}
          className="ip-chrome remove"
          style={{ borderColor: `${ink}40`, color: ink, background: bg }}
        >
          Remove slot
        </button>
      ) : null}
    </div>
  );
}

function PreviewSection({
  section,
  ink,
  bg,
  muted,
  rule,
  selected,
  adding,
  onSelect,
  onAdd,
  onRemove,
}: {
  section: SiteSection;
  ink: string;
  bg: string;
  muted: string;
  rule: number;
  selected: boolean;
  adding: boolean;
  onSelect: () => void;
  onAdd: () => void;
  onRemove: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const showChrome = hovered || selected;

  return (
    <div
      className="ip-section relative"
      style={{ paddingTop: 6 + rule, paddingBottom: 20 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div style={{ height: rule, background: inkLine(ink, 0.14), position: "absolute", top: 0, left: 0, right: 0 }} />
      <button
        type="button"
        onClick={onSelect}
        className={`ip-editable w-full text-left ${selected ? "selected" : ""}`}
      >
        <h2 style={{ fontSize: 18, fontWeight: 600, lineHeight: "24px", color: ink }}>{section.title}</h2>
        <p style={{ fontSize: 13, fontWeight: 400, lineHeight: "19px", color: muted }}>{section.body}</p>
        {showChrome ? (
          <>
            <span
              role="button"
              tabIndex={0}
              onClick={(event) => {
                event.stopPropagation();
                onRemove();
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  event.stopPropagation();
                  onRemove();
                }
              }}
              className="ip-chrome minus inline-flex h-6 w-6 items-center justify-center rounded-full border"
              style={{ borderColor: `${ink}40`, color: ink, background: bg }}
              aria-label={`Remove ${section.title}`}
            >
              <MinusIcon />
            </span>
            <span
              role="button"
              tabIndex={0}
              onClick={(event) => {
                event.stopPropagation();
                onAdd();
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  event.stopPropagation();
                  onAdd();
                }
              }}
              className="ip-chrome plus inline-flex h-6 w-6 items-center justify-center rounded-full border"
              style={{ borderColor: `${ink}40`, color: ink, background: bg }}
              aria-label={`Add a section under ${section.title}`}
            >
              <PlusIcon />
            </span>
          </>
        ) : null}
      </button>
      {adding ? (
        <div className="ip-editable selected mt-5 text-left" style={{ color: ink }}>
          <h2 style={{ fontSize: 18, fontWeight: 600, lineHeight: "24px" }}>New section</h2>
          <p style={{ fontSize: 13, lineHeight: "19px", color: muted }}>A short note about this part of the page.</p>
        </div>
      ) : null}
    </div>
  );
}
