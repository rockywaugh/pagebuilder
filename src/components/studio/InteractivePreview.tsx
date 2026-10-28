"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { BurgerHeader } from "./BurgerHeader";
import { MastheadHeader } from "./MastheadHeader";
import { Wordmark } from "./Wordmark";
import { uploadStudioImage } from "./ImageDropzone";
import { pageForTab, type ComposePageId, type SectionEdit } from "@/lib/compose-pages";
import { isPlaceholderPageName, DEFAULT_PAGE_NAME } from "@/lib/config";
import { PREVIEW_MIN_HEIGHT, PREVIEW_PAD, PREVIEW_WIDTH } from "@/lib/preview-plate";
import type { ComposePreview, PublicProject } from "@/lib/public-project";
import { pageWashOverlay } from "@/lib/readable-ink";
import { themeCta, themeRuleWeight, type SiteSection } from "@/lib/types";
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
  pricingMode = false,
  imageryMode = false,
  onPage,
  onEdit,
  onAdd,
  onRemove,
  onProject,
}: {
  compose: ComposePreview;
  pageId: ComposePageId;
  edit: SectionEdit | null;
  pricingMode?: boolean;
  imageryMode?: boolean;
  onPage: (page: ComposePageId) => void;
  onEdit: (next: SectionEdit | null) => void;
  onAdd?: (pageId: ComposePageId, afterId: string) => void;
  onRemove?: (pageId: ComposePageId, sectionId: string) => void;
  onProject?: (project: PublicProject) => void;
}) {
  const page = compose.pages.find((item) => item.id === pageId) ?? compose.pages[0];
  const font = compose.fontStack;
  const name = isPlaceholderPageName(compose.name) ? DEFAULT_PAGE_NAME : compose.name;
  const wordmark = name.length > 22 ? `${name.slice(0, 20)}…` : name;
  const bg = compose.theme.bg;
  const accent = compose.theme.accent;
  const solidInk = compose.theme.ink;
  const solidMuted = compose.theme.muted;
  const rule = themeRuleWeight(compose.theme);
  const tabWidth = (PREVIEW_WIDTH - PREVIEW_PAD * 2) / Math.max(compose.navTabs.length, 1);
  const burger = compose.navKind === "burger";
  const inlineNav = compose.navKind === "inline";
  const masthead = compose.navKind === "masthead";
  const shopNav = burger || inlineNav || masthead;
  const dividedDrawer = inlineNav || masthead;
  const shopPage = compose.shop?.find((entry) => entry.category === pageId);
  const navEditing = edit?.kind === "nav";
  const [navHovered, setNavHovered] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [visitorName, setVisitorName] = useState(compose.visitorFirstName || "");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [pickedSize, setPickedSize] = useState<Record<string, string>>({});
  const [bgHot, setBgHot] = useState(false);
  const backgroundInputRef = useRef<HTMLInputElement>(null);
  const mappedBackground = compose.backgroundByPage?.[pageId];
  const backgroundSrc = mappedBackground === undefined
    ? (pageId === "home" ? compose.backgroundSrc : null)
    : mappedBackground;
  const { ink, muted } = useFadedType(compose.theme, backgroundSrc);
  const checkoutLive = compose.checkoutEnabled && !pricingMode;
  const catalog = compose.shop?.flatMap((entry) => entry.items) ?? [];
  const cartCount = Object.values(cart).reduce((sum, qty) => sum + qty, 0);
  const cartLines = Object.entries(cart)
    .map(([key, qty]) => {
      const [id, size] = key.split("::");
      const item = catalog.find((look) => look.id === id);
      if (!item || !qty || !item.priceCents) return null;
      return {
        ...item,
        cartKey: key,
        size,
        qty,
        line: item.priceCents * qty,
      };
    })
    .filter((line): line is NonNullable<typeof line> => !!line);
  const cartTotal = cartLines.reduce((sum, item) => sum + item.line, 0);

  function cartKey(id: string, size?: string) {
    return size ? `${id}::${size}` : id;
  }

  function setQty(id: string, delta: number, size?: string) {
    const key = cartKey(id, size);
    setCart((current) => {
      const next = Math.max(0, (current[key] || 0) + delta);
      if (!next) {
        const copy = { ...current };
        delete copy[key];
        return copy;
      }
      return { ...current, [key]: next };
    });
  }

  function select(next: SectionEdit) {
    if (next.kind !== "nav") setMenuOpen(false);
    onEdit(next);
  }

  async function uploadBackground(file: File) {
    const result = await uploadStudioImage(file, { role: "background", pageId });
    if (result.ok) {
      const data = result.data as { project?: PublicProject };
      if (data.project) onProject?.(data.project);
    }
  }

  async function removeBackground() {
    const match = backgroundSrc?.match(/\/api\/assets\/([^/?]+)/);
    const assetId = match?.[1];
    if (!assetId || !onProject) return;
    const response = await fetch("/api/upload", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assetId, pageId }),
    });
    const data = (await response.json().catch(() => ({}))) as { project?: PublicProject };
    if (response.ok && data.project) onProject(data.project);
  }

  useEffect(() => {
    setBgHot(false);
  }, [pageId]);

  useEffect(() => {
    if (!menuOpen && !navEditing) return;
    const preview = previewRef.current;
    if (!preview) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest("[data-drawer]")) return;
      if (target.closest("[data-menu]")) return;
      setMenuOpen(false);
      if (navEditing) onEdit(null);
    };
    preview.addEventListener("pointerdown", onPointerDown);
    return () => preview.removeEventListener("pointerdown", onPointerDown);
  }, [menuOpen, navEditing, onEdit]);

  return (
    <PlateScale>
      <div
        ref={previewRef}
        className={`ip-preview${imageryMode && bgHot ? " ip-bg-hot" : ""}`}
        data-font={font}
        style={{
          width: PREVIEW_WIDTH,
          minHeight: PREVIEW_MIN_HEIGHT,
          ...pageSurface(bg, backgroundSrc),
          color: ink,
          fontFamily: font,
          ["--ip-font" as string]: font,
          ["--ip-bg" as string]: bg,
          ["--ip-ink" as string]: ink,
        }}
      >
        <BackgroundBoard
          enabled={imageryMode}
          src={backgroundSrc}
          hovered={bgHot}
          onHover={setBgHot}
          onPick={() => {
            backgroundInputRef.current?.click();
          }}
          onRemove={() => void removeBackground()}
        >
        <div
          className={`relative ${navHovered || navEditing ? "ip-nav-hot" : ""}`}
          data-nav
          style={{ height: shopNav ? 56 : 96 }}
          onMouseEnter={() => setNavHovered(true)}
          onMouseLeave={() => setNavHovered(false)}
        >
          {navHovered || navEditing ? (
            imageryMode ? null : (
            <button
              type="button"
              className="ip-chrome caption ip-chrome-btn"
              style={{ top: 4, left: 4, bottom: "auto" }}
              onClick={() => select({ pageId, mode: "edit", kind: "nav" })}
            >
              {navEditing ? "Editing" : "Edit"}
            </button>
            )
          ) : null}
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
                loginLabel={visitorName || "Log in"}
                cartCount={cartCount}
                compact
                tabs={compose.navTabs}
                currentIndex={compose.navPageIds.indexOf(pageId)}
                onMenu={() => {
                  setCartOpen(false);
                  setMenuOpen((open) => !open);
                  if (edit && edit.kind !== "nav") onEdit(null);
                }}
                onCart={() => {
                  setMenuOpen(false);
                  setCartOpen((open) => !open);
                }}
                onLogin={() => {
                  setMenuOpen(false);
                  setLoginOpen(true);
                }}
                onTab={(index) => {
                  const target = compose.navPageIds[index] ?? pageForTab(compose.navTabs[index] || "");
                  onPage(target);
                  setMenuOpen(false);
                }}
              />
            ) : (
            <BurgerHeader
              wordmark={wordmark}
              logoSrc={compose.logoSrc}
              ink={ink}
              accent={accent}
              bg={bg}
              menuOpen={menuOpen}
              showLogin={compose.showLogin}
              showCheckout={compose.showCheckout}
              loginLabel={visitorName || "Log in"}
              cartCount={cartCount}
              showMenuLabel={!inlineNav}
              onMenu={() => {
                setCartOpen(false);
                setMenuOpen((open) => !open);
                if (edit && edit.kind !== "nav") onEdit(null);
              }}
              onCart={() => {
                setMenuOpen(false);
                setCartOpen((open) => !open);
              }}
              onLogin={() => {
                setMenuOpen(false);
                setLoginOpen(true);
              }}
            />
            )
          ) : (
            <>
              <div className="flex items-end justify-between" style={{ height: 46, padding: `0 ${PREVIEW_PAD}px 12px` }}>
                <Wordmark name={wordmark} logoSrc={compose.logoSrc} color={ink} />
                <div className="flex items-center" style={{ gap: 10 }}>
                  {compose.showLogin ? (
                    <button type="button" onClick={() => setLoginOpen(true)} style={{ fontSize: 12, lineHeight: "12px" }}>
                      {visitorName || "Log in"}
                    </button>
                  ) : null}
                  {compose.showCheckout ? (
                    <button type="button" onClick={() => setCartOpen((open) => !open)} className="relative" aria-label="Checkout">
                      <BagIcon color={ink} />
                    </button>
                  ) : null}
                </div>
              </div>
              <div style={{ height: 1, margin: `0 ${PREVIEW_PAD}px`, background: inkLine(ink, 0.12) }} />
              <nav className="flex" style={{ height: 49, padding: `0 ${PREVIEW_PAD}px` }}>
                {compose.navTabs.map((tab, index) => {
                  const target = compose.navPageIds[index] ?? pageForTab(tab);
                  const homeTab = compose.navTabs.find((item, itemIndex) => (compose.navPageIds[itemIndex] ?? pageForTab(item)) === "home");
                  const isCurrent =
                    (pageId === "home" && target === "home" && tab === homeTab) ||
                    (pageId !== "home" && target === pageId);
                  const selectedTab = navEditing && edit?.itemId === String(index);
                  return (
                    <button
                      key={`${tab}-${index}`}
                      type="button"
                      onClick={() => {
                        if (navEditing) {
                          select({ pageId: target, mode: "edit", kind: "nav", itemId: String(index), sectionId: tab });
                          return;
                        }
                        onPage(target);
                      }}
                      className={`flex flex-col items-start justify-center ${selectedTab ? "ip-editable selected" : navEditing ? "ip-editable" : ""}`}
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
        {shopNav || pageId === "home" ? <div style={{ height: 1, background: inkLine(ink, 0.1) }} /> : null}

        {shopNav ? (
          <nav
            className={`ip-drawer${menuOpen || navEditing ? " open" : ""}${navHovered || navEditing ? " ip-nav-hot" : ""}${dividedDrawer ? " divided" : ""}${masthead ? " from-right" : ""}${navEditing ? " editing" : ""}`}
            data-drawer
            style={{ background: bg, color: solidInk }}
            aria-hidden={!menuOpen && !navEditing}
            onMouseEnter={() => setNavHovered(true)}
            onMouseLeave={() => setNavHovered(false)}
          >
            {!imageryMode && (menuOpen || navEditing) ? (
              <div className={`ip-drawer-chrome${navEditing ? " editing" : ""}`}>
                {navEditing ? (
                  <>
                    <button
                      type="button"
                      className="ip-chrome-btn"
                      onClick={() => {
                        setMenuOpen(true);
                        onEdit(null);
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="ip-chrome-btn"
                      onClick={() => select({ pageId, mode: "remove", kind: "nav", focus: "reset" })}
                    >
                      Reset Default
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="ip-chrome-btn"
                    onClick={() => select({ pageId, mode: "edit", kind: "nav" })}
                  >
                    Edit
                  </button>
                )}
              </div>
            ) : null}
            <div className="ip-drawer-items">
            {compose.navTabs.map((tab, index) => {
              const target = compose.navPageIds[index] ?? pageForTab(tab);
              const isCurrent = target === pageId;
              const selectedTab = navEditing && edit?.itemId === String(index);
              return (
                <div key={`${tab}-${index}`} className="ip-drawer-row relative">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      if (navEditing) {
                        select({ pageId: target, mode: "edit", kind: "nav", itemId: String(index), sectionId: tab });
                        return;
                      }
                      onPage(target);
                      setMenuOpen(false);
                    }}
                    className={`block w-full text-left ${selectedTab ? "ip-editable selected" : navEditing ? "ip-editable" : ""}`}
                    style={{
                      padding: "12px 14px",
                      fontSize: 13,
                      fontWeight: isCurrent ? 650 : 400,
                      color: isCurrent ? solidInk : solidMuted,
                    }}
                  >
                    {tab || "Page"}
                  </button>
                  {navEditing ? (
                    <button
                      type="button"
                      className="ip-chrome remove ip-chrome-btn"
                      style={{ top: 6, right: 6 }}
                      onClick={(event) => {
                        event.stopPropagation();
                        select({
                          pageId: target,
                          mode: "remove",
                          kind: "nav",
                          itemId: String(index),
                          sectionId: tab,
                        });
                      }}
                    >
                      Remove Page
                    </button>
                  ) : null}
                </div>
              );
            })}
            </div>
            {navEditing && !imageryMode ? (
              <div className="ip-drawer-add">
                <button
                  type="button"
                  className="ip-chrome-btn"
                  onClick={() => select({ pageId, mode: "add", kind: "nav" })}
                >
                  Add Page
                </button>
              </div>
            ) : null}
          </nav>
        ) : null}

        {compose.showCheckout ? (
          <aside className={`ip-drawer cart${cartOpen ? " open" : ""}`} style={{ background: bg, color: solidInk }} aria-hidden={!cartOpen}>
            {cartLines.length ? (
              cartLines.map((item) => (
                <div key={item.cartKey} className="flex justify-between gap-2" style={{ padding: "10px 14px", fontSize: 12 }}>
                  <span>
                    {item.caption || item.heading || "Look"}
                    {item.size ? ` · ${item.size}` : ""} × {item.qty}
                  </span>
                  <span>${(item.line / 100).toFixed(2)}</span>
                </div>
              ))
            ) : (
              <p style={{ padding: "12px 14px", fontSize: 12, color: solidMuted }}>Your bag is empty.</p>
            )}
            <div style={{ padding: 14, borderTop: `1px solid ${inkLine(solidInk, 0.12)}` }}>
              <p style={{ fontSize: 12 }}>Total ${(cartTotal / 100).toFixed(2)}</p>
              {checkoutLive ? (
                <button
                  type="button"
                  onClick={() => setPayOpen(true)}
                  className="mt-3 w-full"
                  style={{ background: solidInk, color: bg, padding: "8px 10px", fontSize: 11 }}
                >
                  Checkout
                </button>
              ) : null}
            </div>
          </aside>
        ) : null}

        {imageryMode ? (
          <input
            ref={backgroundInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void uploadBackground(file);
            }}
          />
        ) : null}

        {pageId === "home" && !compose.shop ? <Hero compose={compose} ink={ink} muted={muted} /> : null}

        {shopPage ? (
          <div style={{ padding: `16px ${PREVIEW_PAD}px 56px` }}>
            <p style={{ fontSize: 11, letterSpacing: "0.16em", textTransform: "uppercase", color: muted, marginBottom: 12, textAlign: inlineNav ? "center" : "left" }}>
              {compose.navTabs[compose.navPageIds.indexOf(pageId)] || shopPage.category}
            </p>
            <div className={`shop-grid${inlineNav ? " centered" : ""}`}>
              {shopPage.items.map((item, index) => (
                <ShopSlot
                  key={`${item.id}-${index}`}
                  src={item.src}
                  heading={item.heading}
                  caption={item.caption}
                  priceCents={item.priceCents}
                  qty={cart[cartKey(item.id, pickedSize[item.id] || item.sizes?.[0])] || 0}
                  sizes={item.sizes}
                  selectedSize={pickedSize[item.id] || item.sizes?.[0]}
                  ink={ink}
                  bg={bg}
                  muted={muted}
                  pricingMode={pricingMode}
                  checkoutLive={checkoutLive}
                  locked={imageryMode}
                  selected={selectedMatch(edit, { pageId, mode: "edit", kind: "image", itemId: item.id, sectionId: item.id })}
                  onSelect={() =>
                    select({
                      pageId,
                      mode: "edit",
                      kind: "image",
                      itemId: item.id,
                      sectionId: item.id,
                      focus: pricingMode ? "price" : "photo",
                    })
                  }
                  onHeading={() =>
                    select({
                      pageId,
                      mode: "edit",
                      kind: "image",
                      itemId: item.id,
                      sectionId: item.id,
                      focus: "heading",
                    })
                  }
                  onCaption={() =>
                    select({
                      pageId,
                      mode: "edit",
                      kind: "image",
                      itemId: item.id,
                      sectionId: item.id,
                      focus: "caption",
                    })
                  }
                  onClearCaption={() =>
                    select({
                      pageId,
                      mode: "remove",
                      kind: "image",
                      itemId: item.id,
                      sectionId: item.id,
                      focus: "caption",
                    })
                  }
                  onToggleSizes={() =>
                    select({
                      pageId,
                      mode: item.sizes?.length ? "remove" : "edit",
                      kind: "image",
                      itemId: item.id,
                      sectionId: item.id,
                      focus: "sizes",
                    })
                  }
                  onSize={(size) => setPickedSize((current) => ({ ...current, [item.id]: size }))}
                  onPrice={() =>
                    select({
                      pageId,
                      mode: "edit",
                      kind: "image",
                      itemId: item.id,
                      sectionId: item.id,
                      focus: "price",
                    })
                  }
                  onClearPrice={() =>
                    select({
                      pageId,
                      mode: "remove",
                      kind: "image",
                      itemId: item.id,
                      sectionId: item.id,
                      focus: "price",
                    })
                  }
                  onRemove={() =>
                    onRemove
                      ? onRemove(pageId, item.id)
                      : select({ pageId, mode: "remove", kind: "image", itemId: item.id, sectionId: item.id })
                  }
                  onQty={(delta) => setQty(item.id, delta, pickedSize[item.id] || item.sizes?.[0])}
                />
              ))}
            </div>
            {shopPage.items.length < 32 && !imageryMode ? (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  if (onAdd) onAdd(pageId, shopPage.items.at(-1)?.id ?? "");
                  else select({ pageId, mode: "add", kind: "image", afterId: shopPage.items.at(-1)?.id });
                }}
                className="mt-3 text-left"
                style={{ fontSize: 11, color: muted }}
              >
                + Add a slot
              </button>
            ) : null}
          </div>
        ) : (
        <div style={{ padding: `0 ${PREVIEW_PAD}px 56px` }}>
          {page.sections.map((section, index) => (
            <PreviewSection
              key={`${section.id}-${index}`}
              section={section}
              ink={ink}
              bg={bg}
              muted={muted}
              rule={pageId === "home" || index > 0 ? rule : 0}
              selected={selectedMatch(edit, { pageId, mode: "edit", kind: "body", sectionId: section.id })}
              adding={selectedMatch(edit, { pageId, mode: "add", kind: "body", afterId: section.id })}
              locked={imageryMode}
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

          {imageryMode ? (
            <p className="ip-footer w-full text-center" style={{ color: muted, fontSize: 11, lineHeight: "11px", padding: "20px 0 24px" }}>
              {compose.footer}
            </p>
          ) : (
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
          )}
        </div>
        )}
        </BackgroundBoard>

        {loginOpen ? (
          <div className="absolute inset-0 z-10 flex items-end bg-black/20">
            <form
              className="w-full p-4"
              style={{ background: bg, color: solidInk }}
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                const name = String(data.get("firstName") || "").trim();
                if (name) setVisitorName(name);
                setLoginOpen(false);
              }}
            >
              <p style={{ fontSize: 12, marginBottom: 8 }}>Continue with Google or Apple</p>
              <input name="firstName" placeholder="First name" className="mb-2 w-full border px-2 py-1 text-xs" />
              <input name="email" type="email" placeholder="Account email" className="mb-2 w-full border px-2 py-1 text-xs" />
              <div className="flex gap-2">
                <button type="submit" style={{ background: solidInk, color: bg, padding: "6px 10px", fontSize: 11 }}>
                  Continue
                </button>
                <button type="button" onClick={() => setLoginOpen(false)} style={{ fontSize: 11 }}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        ) : null}

        {payOpen ? (
          <div className="absolute inset-0 z-10 flex items-end bg-black/20">
            <div className="w-full p-4" style={{ background: bg, color: solidInk }}>
              <p style={{ fontSize: 13, fontWeight: 600 }}>Checkout</p>
              <p style={{ fontSize: 11, color: solidMuted, margin: "8px 0" }}>
                Total ${(cartTotal / 100).toFixed(2)}. Visa, Amex, Mastercard, Discover, PayPal, Google Pay, Apple Pay.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCart({});
                  setPayOpen(false);
                  setCartOpen(false);
                }}
                style={{ background: solidInk, color: bg, padding: "8px 10px", fontSize: 11 }}
              >
                Place order
              </button>
            </div>
          </div>
        ) : null}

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

function isPageChrome(target: EventTarget | null) {
  const el = target instanceof Element ? target : null;
  if (!el) return false;
  return !!el.closest("[data-nav], [data-menu], [data-drawer], .ip-drawer, .ip-chrome-btn");
}

function BackgroundBoard({
  enabled,
  src,
  hovered,
  onHover,
  onPick,
  onRemove,
  children,
}: {
  enabled: boolean;
  src: string | null;
  hovered: boolean;
  onHover: (next: boolean) => void;
  onPick: () => void;
  onRemove: () => void;
  children: ReactNode;
}) {
  if (!enabled) return children;
  const chrome = hovered;

  return (
    <div
      className="ip-bg-board relative"
      onMouseEnter={() => onHover(true)}
      onMouseMove={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      onClick={(event) => {
        if (isPageChrome(event.target)) return;
        onPick();
      }}
    >
      {children}
      {chrome ? (
        <div className="ip-bg-chrome">
          {src ? (
            <button
              type="button"
              className="ip-chrome-btn"
              onClick={(event) => {
                event.stopPropagation();
                onRemove();
              }}
            >
              Remove Background
            </button>
          ) : (
            <button
              type="button"
              className="ip-chrome-btn"
              onClick={(event) => {
                event.stopPropagation();
                onPick();
              }}
            >
              Add background
            </button>
          )}
        </div>
      ) : null}
    </div>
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

function Hero({
  compose,
  ink,
  muted,
}: {
  compose: ComposePreview;
  ink: string;
  muted: string;
}) {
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
          style={{ top: 127, fontSize: 13, fontWeight: 400, lineHeight: "13px", color: muted }}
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
              color: muted,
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
            color: muted,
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
            background: inkLine(ink, 0.14),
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
            color: muted,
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
      <div className="relative">{header}</div>
      <div style={{ height: after }} />
    </>
  );
}

function ShopSlot({
  src,
  heading,
  caption,
  priceCents,
  qty,
  sizes,
  selectedSize,
  ink,
  bg,
  muted,
  selected,
  pricingMode,
  checkoutLive,
  locked = false,
  onSelect,
  onHeading,
  onCaption,
  onClearCaption,
  onToggleSizes,
  onSize,
  onPrice,
  onClearPrice,
  onRemove,
  onQty,
}: {
  src: string | null;
  heading?: string;
  caption?: string;
  priceCents?: number;
  qty: number;
  sizes?: string[];
  selectedSize?: string;
  ink: string;
  bg: string;
  muted: string;
  selected: boolean;
  pricingMode: boolean;
  checkoutLive: boolean;
  locked?: boolean;
  onSelect: () => void;
  onHeading: () => void;
  onCaption: () => void;
  onClearCaption: () => void;
  onToggleSizes: () => void;
  onSize: (size: string) => void;
  onPrice: () => void;
  onClearPrice: () => void;
  onRemove: () => void;
  onQty: (delta: number) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const chrome = !locked && (hovered || selected);

  return (
    <div
      className="shop-slot-wrap"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <p className="shop-slot-heading">{heading}</p>
      <div className="shop-slot-frame">
      <button
        type="button"
        onClick={() => {
          if (!locked) onSelect();
        }}
        className={`shop-slot${locked ? "" : " ip-editable"}${selected && !locked ? " selected" : ""}`}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={caption || "Look"} />
        ) : (
          <span>Add photo</span>
        )}
      </button>
      {chrome && !pricingMode ? (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onRemove();
          }}
          className="ip-chrome remove ip-chrome-btn"
        >
          Remove slot
        </button>
      ) : null}
      {chrome && !pricingMode ? (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onHeading();
          }}
          className="ip-chrome heading ip-chrome-btn"
        >
          {heading ? "Edit header" : "Add header"}
        </button>
      ) : null}
      {chrome && !pricingMode ? (
        <div className="ip-chrome-stack">
          <div className="ip-chrome-row">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onCaption();
              }}
              className="ip-chrome-btn"
            >
              {caption ? "Edit text" : "Add text"}
            </button>
            {caption ? (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onClearCaption();
                }}
                className="ip-chrome-btn"
              >
                Remove text
              </button>
            ) : null}
          </div>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onToggleSizes();
            }}
            className="ip-chrome-btn"
          >
            {sizes?.length ? "Remove sizes" : "Add Size Selector"}
          </button>
        </div>
      ) : null}
      {chrome && pricingMode ? (
        <>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onPrice();
            }}
            className="ip-chrome caption ip-chrome-btn"
          >
            {priceCents ? "Edit price" : "Add price"}
          </button>
          {priceCents ? (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onClearPrice();
              }}
              className="ip-chrome price ip-chrome-btn"
            >
              Remove price
            </button>
          ) : null}
        </>
      ) : null}
      </div>
      <div className="shop-slot-meta">
        {caption ? <p>{caption}</p> : null}
        {sizes?.length ? (
          <div className="shop-sizes">
            {sizes.map((size, index) => {
              const active = size === selectedSize;
              return (
                <button
                  key={`${size}-${index}`}
                  type="button"
                  className={`shop-size${active ? " selected" : ""}`}
                  onClick={() => onSize(size)}
                  style={{
                    borderColor: ink,
                    background: active ? ink : "transparent",
                    color: active ? bg : ink,
                  }}
                >
                  {size}
                </button>
              );
            })}
          </div>
        ) : null}
        {(checkoutLive || pricingMode) && priceCents ? (
          <p style={{ color: muted }}>${(priceCents / 100).toFixed(2)}</p>
        ) : null}
        {checkoutLive && priceCents ? (
          <div className="shop-qty">
            <button type="button" onClick={() => onQty(-1)} aria-label="Remove from bag">
              −
            </button>
            <span>{qty}</span>
            <button type="button" onClick={() => onQty(1)} aria-label="Add to bag">
              +
            </button>
          </div>
        ) : null}
      </div>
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
  locked = false,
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
  locked?: boolean;
  onSelect: () => void;
  onAdd: () => void;
  onRemove: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const showChrome = !locked && (hovered || selected);

  return (
    <div
      className="ip-section relative"
      style={{ paddingTop: 6 + rule, paddingBottom: 20 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {rule ? <div style={{ height: rule, background: inkLine(ink, 0.14), position: "absolute", top: 0, left: 0, right: 0 }} /> : null}
      <button
        type="button"
        onClick={() => {
          if (!locked) onSelect();
        }}
        className={`w-full text-left${locked ? "" : " ip-editable"}${selected && !locked ? " selected" : ""}`}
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
