"use client";

import { PREVIEW_PAD } from "@/lib/preview-plate";
import { Wordmark } from "./Wordmark";

function BurgerIcon({ color }: { color: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden>
      <path d="M3 5h14M3 10h14M3 15h14" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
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

function SearchMark({ color }: { color: string }) {
  return (
    <span className="inline-flex items-center" style={{ gap: 6, color, opacity: 0.72, fontSize: 12 }}>
      <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden>
        <circle cx="8.5" cy="8.5" r="5.2" stroke={color} strokeWidth="1.5" />
        <path d="M12.4 12.4 16 16" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      Search
    </span>
  );
}

export function MastheadHeader({
  wordmark,
  logoSrc,
  ink,
  accent,
  bg,
  menuOpen,
  showLogin,
  showCheckout,
  loginLabel = "Log in",
  cartCount = 0,
  compact = true,
  tabs = [],
  currentIndex = 0,
  onMenu,
  onCart,
  onLogin,
  onTab,
}: {
  wordmark: string;
  logoSrc?: string | null;
  ink: string;
  accent: string;
  bg?: string;
  menuOpen: boolean;
  showLogin: boolean;
  showCheckout: boolean;
  loginLabel?: string;
  cartCount?: number;
  compact?: boolean;
  tabs?: string[];
  currentIndex?: number;
  onMenu?: () => void;
  onCart?: () => void;
  onLogin?: () => void;
  onTab?: (index: number) => void;
}) {
  const mark = (
    <span
      aria-hidden
      className="inline-flex items-center justify-center"
      style={{
        padding: 4,
        outline: menuOpen ? `2px solid ${accent}` : "2px solid transparent",
        outlineOffset: 2,
      }}
    >
      <BurgerIcon color={ink} />
    </span>
  );

  const actions = (
    <div className="relative z-[1] flex items-center" style={{ gap: 10 }}>
      {showLogin ? (
        onLogin ? (
          <button type="button" onClick={onLogin} style={{ fontSize: 12, lineHeight: "12px" }}>
            {loginLabel}
          </button>
        ) : (
          <span style={{ fontSize: 12, lineHeight: "12px" }}>{loginLabel}</span>
        )
      ) : null}
      {showCheckout ? (
        onCart ? (
          <button type="button" onClick={onCart} className="relative" aria-label="Checkout">
            <BagIcon color={ink} />
            {cartCount > 0 ? (
              <span
                className="absolute"
                style={{
                  top: -6,
                  right: -8,
                  minWidth: 14,
                  height: 14,
                  padding: "0 3px",
                  borderRadius: 999,
                  background: ink,
                  color: bg || "#fff",
                  fontSize: 9,
                  lineHeight: "14px",
                  textAlign: "center",
                }}
              >
                {cartCount}
              </span>
            ) : null}
          </button>
        ) : (
          <span className="relative">
            <BagIcon color={ink} />
          </span>
        )
      ) : null}
      {compact ? (
        onMenu ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onMenu();
            }}
            aria-label="Menu"
            aria-expanded={menuOpen}
            data-menu
          >
            {mark}
          </button>
        ) : (
          <span data-menu>{mark}</span>
        )
      ) : null}
    </div>
  );

  if (!compact) {
    return (
      <div>
        <div
          className="relative flex items-center justify-between"
          style={{ height: 52, padding: `0 ${PREVIEW_PAD}px` }}
        >
          <div className="relative z-[1]">
            <SearchMark color={ink} />
          </div>
          <p className="absolute left-1/2 -translate-x-1/2" style={{ fontSize: 13, fontWeight: 650, lineHeight: "13px" }}>
            <Wordmark name={wordmark} logoSrc={logoSrc} color={ink} />
          </p>
          {actions}
        </div>
        <nav className="flex items-center justify-center" style={{ height: 40, gap: 18, padding: `0 ${PREVIEW_PAD}px` }}>
          {tabs.map((tab, index) => (
            <button
              key={`masthead-tab-${index}`}
              type="button"
              onClick={() => onTab?.(index)}
              style={{
                fontSize: 11,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                fontWeight: index === currentIndex ? 600 : 400,
                color: index === currentIndex ? ink : undefined,
                opacity: index === currentIndex ? 1 : 0.62,
              }}
            >
              {tab}
            </button>
          ))}
        </nav>
      </div>
    );
  }

  return (
    <div className="relative flex items-center justify-between" style={{ height: 56, padding: `0 ${PREVIEW_PAD}px` }}>
      <p className="relative z-[1]" style={{ fontSize: 13, fontWeight: 650, lineHeight: "13px" }}>
        <Wordmark name={wordmark} logoSrc={logoSrc} color={ink} />
      </p>
      {actions}
    </div>
  );
}
