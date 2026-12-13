"use client";

export function Wordmark({
  name,
  logoSrc,
  color,
  size = 13,
}: {
  name: string;
  logoSrc?: string | null;
  color: string;
  size?: number;
}) {
  return (
    <span className="relative inline-flex items-center" style={{ minHeight: size + 4 }}>
      {logoSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoSrc}
          alt={name}
          style={{ display: "block", height: Math.max(18, size + 6), maxWidth: 92, objectFit: "contain" }}
          onError={(event) => {
            event.currentTarget.style.display = "none";
            const fallback = event.currentTarget.parentElement?.querySelector("[data-wordmark-text]") as HTMLElement | null;
            if (fallback) fallback.style.display = "block";
          }}
        />
      ) : null}
      <span
        data-wordmark-text
        style={{
          display: logoSrc ? "none" : "block",
          fontSize: size,
          fontWeight: 650,
          lineHeight: `${size}px`,
          color,
        }}
      >
        {name}
      </span>
    </span>
  );
}
