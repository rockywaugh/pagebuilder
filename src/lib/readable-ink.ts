export const PAGE_WASH = 0.28;

export type Rgb = { r: number; g: number; b: number };

/** Mid-dark stand-in used before a photo is sampled. */
export const FALLBACK_PHOTO: Rgb = { r: 72, g: 74, b: 70 };

const DARK_INK: Rgb = { r: 20, g: 18, b: 16 };
const LIGHT_INK: Rgb = { r: 245, g: 242, b: 235 };

export function parseHexColor(hex: string): Rgb | null {
  const raw = hex.trim().replace("#", "");
  if (raw.length === 3 && /^[0-9a-f]{3}$/i.test(raw)) {
    return {
      r: Number.parseInt(raw[0] + raw[0], 16),
      g: Number.parseInt(raw[1] + raw[1], 16),
      b: Number.parseInt(raw[2] + raw[2], 16),
    };
  }
  if (raw.length !== 6 || /[^0-9a-f]/i.test(raw)) return null;
  return {
    r: Number.parseInt(raw.slice(0, 2), 16),
    g: Number.parseInt(raw.slice(2, 4), 16),
    b: Number.parseInt(raw.slice(4, 6), 16),
  };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const byte = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${byte(r)}${byte(g)}${byte(b)}`;
}

export function mixRgb(a: Rgb, b: Rgb, amountA: number): Rgb {
  const t = Math.max(0, Math.min(1, amountA));
  return {
    r: a.r * t + b.r * (1 - t),
    g: a.g * t + b.g * (1 - t),
    b: a.b * t + b.b * (1 - t),
  };
}

function channel(c: number) {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(rgb: Rgb): number {
  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
}

export function contrastRatio(a: Rgb, b: Rgb): number {
  const hi = Math.max(relativeLuminance(a), relativeLuminance(b));
  const lo = Math.min(relativeLuminance(a), relativeLuminance(b));
  return (hi + 0.05) / (lo + 0.05);
}

export function fadedSurface(bg: string, photo: Rgb | null | undefined): Rgb {
  const base = parseHexColor(bg) ?? { r: 247, g: 246, b: 243 };
  if (!photo) return base;
  return mixRgb(base, photo, PAGE_WASH);
}

export function pageWashOverlay(bg: string) {
  return `color-mix(in srgb, ${bg} ${Math.round(PAGE_WASH * 100)}%, transparent)`;
}

function isDark(rgb: Rgb) {
  return relativeLuminance(rgb) < 0.45;
}

function pickReadableInk(themeInk: string, surface: Rgb): string {
  const theme = parseHexColor(themeInk);
  const darkHex = theme && isDark(theme) ? themeInk : rgbToHex(DARK_INK);
  const darkRgb = theme && isDark(theme) ? theme : DARK_INK;
  if (contrastRatio(darkRgb, surface) >= 2.4) return darkHex;
  return rgbToHex(LIGHT_INK);
}

export function averageBrighterRgb(pixels: Rgb[]): Rgb | null {
  if (!pixels.length) return null;
  const ranked = [...pixels].sort((a, b) => relativeLuminance(b) - relativeLuminance(a));
  const slice = ranked.slice(0, Math.max(1, Math.ceil(ranked.length * 0.6)));
  const total = slice.reduce(
    (sum, pixel) => ({ r: sum.r + pixel.r, g: sum.g + pixel.g, b: sum.b + pixel.b }),
    { r: 0, g: 0, b: 0 },
  );
  return { r: total.r / slice.length, g: total.g / slice.length, b: total.b / slice.length };
}

function pickMuted(ink: string, surface: Rgb, themeMuted?: string): string {
  const muted = themeMuted ? parseHexColor(themeMuted) : null;
  if (muted && contrastRatio(muted, surface) >= 3) return themeMuted as string;
  const inkRgb = parseHexColor(ink);
  if (!inkRgb) return themeMuted || rgbToHex(DARK_INK);
  const soft = mixRgb(inkRgb, surface, 0.68);
  if (contrastRatio(soft, surface) >= 3) return rgbToHex(soft);
  return ink;
}

export function fadedTypeColors(
  theme: { bg: string; ink: string; muted: string },
  photo: Rgb | null | undefined,
): { ink: string; muted: string } {
  if (!photo) return { ink: theme.ink, muted: theme.muted };
  const surface = fadedSurface(theme.bg, photo);
  const ink = pickReadableInk(theme.ink, surface);
  return { ink, muted: pickMuted(ink, surface, theme.muted) };
}
