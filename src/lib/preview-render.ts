import sharp from "sharp";
import { DEFAULT_PAGE_NAME, isPlaceholderPageName } from "./config";
import { fontStack } from "./composer";
import { PREVIEW_MIN_HEIGHT, PREVIEW_PAD, PREVIEW_WIDTH } from "./preview-plate";
import { escapeXml } from "./sanitize";
import { readUpload } from "./store";
import { isShopSpec, shopCategoryIds, shopNavKind, withShop } from "./shop";
import { patternById, patternChrome } from "./ui-source";
import { backgroundIdForPage } from "./page-background";
import { FALLBACK_PHOTO, PAGE_WASH, fadedTypeColors } from "./readable-ink";
import { sampleAverageRgb } from "./sample-image-color";
import { themeCta, themeRuleWeight, type Asset, type Project, type SiteSection, type SiteSpec } from "./types";

const WIDTH = PREVIEW_WIDTH;
const PAD = PREVIEW_PAD;

function wrap(text: string, width: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > width) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 6);
}

function textBlock(x: number, y: number, lines: string[], size: number, fill: string, font: string, weight = 500) {
  return lines
    .map(
      (line, index) =>
        `<text x="${x}" y="${y + index * (size + 6)}" font-size="${size}" fill="${fill}" font-family="${escapeXml(font)}" font-weight="${weight}">${escapeXml(line)}</text>`,
    )
    .join("");
}

function sectionBlock(
  section: SiteSection,
  x: number,
  y: number,
  width: number,
  spec: SiteSpec,
  font: string,
): { svg: string; height: number } {
  const title = wrap(section.title, 36);
  const body = wrap(section.body, 50);
  const weight = themeRuleWeight(spec.theme);
  const titleY = y + 20 + weight;
  const svg = [
    `<line x1="${x}" y1="${y + weight / 2}" x2="${x + width}" y2="${y + weight / 2}" stroke="${spec.theme.ink}" stroke-opacity="0.14" stroke-width="${weight}" />`,
    textBlock(x, titleY, title, 18, spec.theme.ink, font, 600),
    textBlock(x, titleY + title.length * 24, body, 13, spec.theme.muted, font, 400),
  ].join("");
  return { svg, height: 40 + weight + title.length * 24 + body.length * 18 };
}

function burgerIcon(x: number, y: number, color: string) {
  return `<g transform="translate(${x} ${y})" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round">
    <path d="M3 5h14M3 10h14M3 15h14"/>
  </g>`;
}

function bagIcon(x: number, y: number, color: string) {
  return `<g transform="translate(${x} ${y})" fill="none" stroke="${color}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">
    <path d="M3.2 6.2h13.6l-1 11.2H4.2L3.2 6.2z"/>
    <path d="M7 6.2V4.8a3 3 0 0 1 6 0v1.4"/>
  </g>`;
}

function chromeFor(spec: SiteSpec) {
  const pattern = patternById(spec.patternId);
  const fromPattern = pattern ? patternChrome(pattern) : null;
  return {
    tabs: spec.navTabs?.length ? spec.navTabs : fromPattern?.tabs ?? ["Home", "About", "Contact"],
    showLogin: spec.showLogin ?? fromPattern?.showLogin ?? true,
    showCheckout: spec.showCheckout ?? fromPattern?.showCheckout ?? false,
  };
}

function mobileChrome(spec: SiteSpec, font: string): { svg: string; height: number } {
  const { tabs, showLogin, showCheckout } = chromeFor(spec);
  const kind = shopNavKind(spec);
  const burger = kind === "burger";
  const inline = kind === "inline";
  const masthead = kind === "masthead";
  const shop = burger || inline || masthead;
  const parts: string[] = [];
  parts.push(`<rect x="0" y="0" width="${WIDTH}" height="${shop ? 56 : 96}" fill="${spec.theme.bg}" />`);
  const rawName = isPlaceholderPageName(spec.name) ? DEFAULT_PAGE_NAME : spec.name;
  const wordmark = rawName.length > 22 ? `${rawName.slice(0, 20)}…` : rawName;
  if (masthead) {
    parts.push(
      `<text x="${PAD}" y="34" font-size="13" font-weight="650" fill="${spec.theme.ink}" font-family="${escapeXml(font)}">${escapeXml(wordmark)}</text>`,
    );
  } else if (shop) {
    parts.push(burgerIcon(PAD, 19, spec.theme.ink));
    if (burger) {
      parts.push(
        `<text x="${PAD + 28}" y="34" font-size="11" font-weight="500" letter-spacing="1.4" fill="${spec.theme.ink}" font-family="${escapeXml(font)}">MENU</text>`,
      );
    }
    parts.push(
      `<text x="${WIDTH / 2}" y="34" text-anchor="middle" font-size="13" font-weight="650" fill="${spec.theme.ink}" font-family="${escapeXml(font)}">${escapeXml(wordmark)}</text>`,
    );
  } else {
    parts.push(
      `<text x="${PAD}" y="32" font-size="13" font-weight="650" fill="${spec.theme.ink}" font-family="${escapeXml(font)}">${escapeXml(wordmark)}</text>`,
    );
  }

  let right = WIDTH - PAD;
  if (masthead) {
    parts.push(burgerIcon(right - 18, 19, spec.theme.ink));
    right -= 28;
  }
  if (showCheckout) {
    parts.push(bagIcon(right - 18, 16, spec.theme.ink));
    right -= 28;
  }
  if (showLogin) {
    parts.push(
      `<text x="${right}" y="32" text-anchor="end" font-size="12" fill="${spec.theme.ink}" font-family="${escapeXml(font)}">Log in</text>`,
    );
  }

  if (shop) {
    parts.push(
      `<line x1="0" y1="56" x2="${WIDTH}" y2="56" stroke="${spec.theme.ink}" stroke-opacity="0.1" />`,
    );
    return { svg: parts.join(""), height: 56 };
  }

  parts.push(
    `<line x1="${PAD}" y1="46" x2="${WIDTH - PAD}" y2="46" stroke="${spec.theme.ink}" stroke-opacity="0.12" />`,
  );

  const tabWidth = (WIDTH - PAD * 2) / Math.max(tabs.length, 1);
  tabs.forEach((tab, index) => {
    const x = PAD + index * tabWidth;
    const active = index === 0;
    parts.push(
      `<text x="${x}" y="72" font-size="11" font-weight="${active ? 600 : 400}" fill="${active ? spec.theme.ink : spec.theme.muted}" font-family="${escapeXml(font)}">${escapeXml(tab)}</text>`,
    );
    if (active) {
      parts.push(
        `<rect x="${x}" y="80" width="${Math.min(36, tabWidth - 8)}" height="2" fill="${spec.theme.accent}" />`,
      );
    }
  });
  parts.push(
    `<line x1="0" y1="96" x2="${WIDTH}" y2="96" stroke="${spec.theme.ink}" stroke-opacity="0.1" />`,
  );
  return { svg: parts.join(""), height: 96 };
}

async function embedAsset(project: Project, assetId?: string): Promise<string | null> {
  if (!assetId) return null;
  const asset = project.assets.find((item: Asset) => item.id === assetId);
  if (!asset) return null;
  const bytes = await readUpload(project.id, asset.id);
  if (!bytes) return null;
  const png = await sharp(bytes).png().toBuffer();
  return `data:image/png;base64,${png.toString("base64")}`;
}

function heroBackdrop(href: string | null, y: number, height: number, bg: string) {
  if (href) return "";
  return `<rect x="0" y="${y}" width="${WIDTH}" height="${height}" fill="${bg}" />`;
}

function pageBackdrop(href: string | null, height: number, bg: string) {
  if (!href) return `<rect width="${WIDTH}" height="${height}" fill="${bg}" />`;
  return [
    `<rect width="${WIDTH}" height="${height}" fill="${bg}" />`,
    `<image href="${href}" x="0" y="0" width="${WIDTH}" height="${height}" preserveAspectRatio="xMidYMid slice" />`,
    `<rect width="${WIDTH}" height="${height}" fill="${bg}" fill-opacity="${PAGE_WASH}" />`,
  ].join("");
}

export async function renderProjectSvg(project: Project): Promise<string> {
  const raw = project.spec;
  const backgroundId = backgroundIdForPage(raw, "home");
  const backgroundBytes = backgroundId ? await readUpload(project.id, backgroundId) : null;
  const type = fadedTypeColors(
    raw.theme,
    backgroundBytes ? (await sampleAverageRgb(backgroundBytes)) ?? FALLBACK_PHOTO : null,
  );
  const spec = { ...raw, theme: { ...raw.theme, ink: type.ink, muted: type.muted } };
  const font = fontStack(spec);
  const photo = await embedAsset(
    project,
    backgroundId || spec.backgroundAssetId || spec.sections.find((section) => section.imageId)?.imageId,
  );
  const imageHref = photo && photo.startsWith("data:image") ? photo : null;

  const parts: string[] = [];
  const chrome = mobileChrome(spec, font);
  parts.push(chrome.svg);
  let y = chrome.height;

  if (isShopSpec(spec)) {
    const shop = withShop(spec).shop?.categories[shopCategoryIds(spec)[0]] ?? [];
    const boutique = shopNavKind(spec) === "inline";
    parts.push(
      `<text x="${boutique ? WIDTH / 2 : PAD}" y="${y + 24}" text-anchor="${boutique ? "middle" : "start"}" font-size="11" letter-spacing="2" fill="${spec.theme.muted}" font-family="${escapeXml(font)}">${escapeXml((spec.navTabs?.[0] || "SHOP").toUpperCase())}</text>`,
    );
    y += 36;
    const gap = 6;
    const cellW = (WIDTH - PAD * 2 - gap) / 2;
    const cellH = cellW * (4 / 3);
    for (let i = 0; i < Math.min(shop.length, 6); i += 1) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = PAD + col * (cellW + gap);
      const top = y + row * (cellH + gap);
      const href = await embedAsset(project, shop[i].imageId);
      parts.push(`<rect x="${x}" y="${top}" width="${cellW}" height="${cellH}" fill="${spec.theme.ink}" fill-opacity="0.06" />`);
      if (href) {
        parts.push(
          `<image href="${href}" x="${x}" y="${top}" width="${cellW}" height="${cellH}" preserveAspectRatio="xMidYMid slice" />`,
        );
      }
    }
    y += Math.ceil(Math.min(shop.length, 6) / 2) * (cellH + gap) + 28;
    parts.push(
      `<text x="${WIDTH / 2}" y="${y + 20}" text-anchor="middle" fill="${spec.theme.muted}" font-size="11" font-family="${escapeXml(font)}">${escapeXml(spec.footer)}</text>`,
    );
    y += 56;
    const height = Math.max(PREVIEW_MIN_HEIGHT, y + 24);
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}">
  ${pageBackdrop(imageHref, height, spec.theme.bg)}
  ${parts.join("\n")}
  <text x="${WIDTH - 12}" y="${height - 14}" text-anchor="end" fill="${spec.theme.muted}" font-size="9" font-family="${escapeXml(font)}" opacity="0.7">PageBuilder preview · not source</text>
</svg>`;
  }

  const header = spec.theme.headerStyle;
  if (header === "split") {
    parts.push(`<rect x="0" y="${y}" width="${WIDTH}" height="8" fill="${spec.theme.accent}" />`);
    y += 8;
    parts.push(heroBackdrop(imageHref, y, 220, spec.theme.bg));
    parts.push(textBlock(PAD, y + 48, wrap(spec.hero.headline, 16), 26, spec.theme.ink, font, 650));
    parts.push(textBlock(PAD, y + 130, wrap(spec.hero.subhead, 48), 13, spec.theme.muted, font, 400));
    const cta = themeCta(spec.theme);
    parts.push(
      `<rect x="${PAD}" y="${y + 176}" width="140" height="32" rx="${cta.radius ? 16 : 0}" fill="${spec.theme.ink}" /><text x="${PAD + 70}" y="${y + 197}" text-anchor="middle" fill="${spec.theme.bg}" font-size="12" font-family="${escapeXml(font)}">${escapeXml(spec.hero.cta)}</text>`,
    );
    y += 236;
  } else if (header === "centered") {
    parts.push(heroBackdrop(imageHref, y, 240, spec.theme.bg));
    wrap(spec.hero.headline, 16).forEach((line, i) => {
      parts.push(
        `<text x="${WIDTH / 2}" y="${y + 56 + i * 32}" text-anchor="middle" font-size="26" font-weight="650" fill="${spec.theme.ink}" font-family="${escapeXml(font)}">${escapeXml(line)}</text>`,
      );
    });
    wrap(spec.hero.subhead, 48).forEach((line, i) => {
      parts.push(
        `<text x="${WIDTH / 2}" y="${y + 140 + i * 18}" text-anchor="middle" font-size="13" fill="${spec.theme.muted}" font-family="${escapeXml(font)}">${escapeXml(line)}</text>`,
      );
    });
    const cta = themeCta(spec.theme);
    parts.push(
      `<rect x="${WIDTH / 2 - 70}" y="${y + 188}" width="140" height="32" rx="${cta.radius ? 16 : 0}" fill="${cta.fill}" /><text x="${WIDTH / 2}" y="${y + 209}" text-anchor="middle" fill="${cta.color}" font-size="12" font-family="${escapeXml(font)}">${escapeXml(spec.hero.cta)}</text>`,
    );
    y += 248;
  } else if (header === "minimal") {
    parts.push(heroBackdrop(imageHref, y, 180, spec.theme.bg));
    parts.push(textBlock(PAD, y + 40, wrap(spec.hero.headline, 18), 24, spec.theme.ink, font, 500));
    parts.push(textBlock(PAD, y + 110, wrap(spec.hero.subhead, 48), 13, spec.theme.muted, font, 400));
    y += 196;
  } else {
    const weight = themeRuleWeight(spec.theme);
    parts.push(heroBackdrop(imageHref, y, 220, spec.theme.bg));
    parts.push(
      `<line x1="${PAD}" y1="${y + 28}" x2="${WIDTH - PAD}" y2="${y + 28}" stroke="${spec.theme.ink}" stroke-opacity="0.14" stroke-width="${weight}" />`,
    );
    parts.push(textBlock(PAD, y + 58, wrap(spec.hero.headline, 16), 26, spec.theme.ink, font, 650));
    parts.push(textBlock(PAD, y + 150, wrap(spec.hero.subhead, 48), 13, spec.theme.muted, font, 400));
    if (spec.theme.mood === "luxury") {
      const cta = themeCta(spec.theme);
      parts.push(
        `<rect x="${PAD}" y="${y + 184}" width="140" height="32" rx="${cta.radius ? 16 : 0}" fill="${cta.fill}" /><text x="${PAD + 70}" y="${y + 205}" text-anchor="middle" fill="${cta.color}" font-size="12" font-family="${escapeXml(font)}">${escapeXml(spec.hero.cta)}</text>`,
      );
      y += 256;
    } else {
      y += 228;
    }
  }

  for (const section of spec.sections) {
    const block = sectionBlock(section, PAD, y, WIDTH - PAD * 2, spec, font);
    parts.push(block.svg);
    y += block.height + 20;
  }

  parts.push(
    `<text x="${WIDTH / 2}" y="${y + 20}" text-anchor="middle" fill="${spec.theme.muted}" font-size="11" font-family="${escapeXml(font)}">${escapeXml(spec.footer)}</text>`,
  );
  y += 56;

  const height = Math.max(PREVIEW_MIN_HEIGHT, y + 24);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}">
  ${pageBackdrop(imageHref, height, spec.theme.bg)}
  ${parts.join("\n")}
  <text x="${WIDTH - 12}" y="${height - 14}" text-anchor="end" fill="${spec.theme.muted}" font-size="9" font-family="${escapeXml(font)}" opacity="0.7">PageBuilder preview · not source</text>
</svg>`;
}

export async function renderProjectPng(project: Project): Promise<Buffer> {
  const svg = await renderProjectSvg(project);
  return sharp(Buffer.from(svg)).png({ compressionLevel: 8 }).toBuffer();
}
