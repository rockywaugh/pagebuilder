import { withExtraPages } from "./compose-pages";
import { DEFAULT_PAGE_NAME, isPlaceholderPageName, LIMITS } from "./config";
import { analyticsSnippet } from "./analytics";
import { fontStack } from "./composer";
import { monetizeSnippet } from "./monetize";
import { stripMarkup } from "./sanitize";
import { isShopSpec, SHOP_CATEGORY_IDS, SHOP_CATEGORY_LABELS, withShop } from "./shop";
import { siteLoginPath } from "./site-url";
import { readUpload } from "./store";
import { patternById, patternChrome } from "./ui-source";
import { themeCta, themeRuleWeight, type Project, type SiteSpec } from "./types";

function googleFontHref(spec: SiteSpec): string {
  const families: Record<string, string> = {
    "inter-tight": "Inter+Tight:ital,wght@0,400;0,500;0,600;0,700",
    figtree: "Figtree:wght@400;500;600;700",
    inter: "Inter:wght@400;500;600;700",
    newsreader: "Newsreader:opsz,wght@6..72,400;6..72,600",
  };
  const id = spec.fontId;
  const family = (id && families[id]) || (spec.theme.font === "sans" ? families.figtree : undefined);
  if (!family) return "";
  return `https://fonts.googleapis.com/css2?family=${family}&display=swap`;
}

function css(spec: SiteSpec) {
  const rule = themeRuleWeight(spec.theme);
  const cta = themeCta(spec.theme);
  const luxury = spec.theme.mood === "luxury";
  const ease = "0.2s cubic-bezier(0.4, 0, 0.2, 1)";
  return `
:root {
  --bg: ${spec.theme.bg};
  --ink: ${spec.theme.ink};
  --accent: ${spec.theme.accent};
  --muted: ${spec.theme.muted};
}
* { box-sizing: border-box; }
html, body { margin: 0; background: var(--bg); color: var(--ink); font-family: ${fontStack(spec)}; }
html { scroll-behavior: smooth; }
img { max-width: 100%; display: block; }
.topbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 18px 10px; }
.topbar .wordmark { letter-spacing: 0.08em; text-transform: uppercase; font-size: 12px; color: var(--ink); font-weight: 650; transition: color ${ease}; }
.topbar .wordmark:hover { color: var(--accent); }
.topbar.shop { position: relative; padding: 14px 18px; }
.topbar.shop .wordmark { position: absolute; left: 50%; transform: translateX(-50%); text-decoration: none; }
.menu-label { font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; }
.top-actions { display: flex; align-items: center; gap: 14px; font-size: 13px; }
.top-actions a { color: var(--ink); text-decoration: none; transition: color ${ease}, opacity ${ease}; }
.top-actions a:hover { opacity: 0.7; }
.tabs { display: flex; gap: 16px; padding: 0 18px 12px; border-bottom: 1px solid color-mix(in srgb, var(--ink) 12%, transparent); overflow-x: auto; }
.tabs a { color: var(--muted); text-decoration: none; font-size: 12px; white-space: nowrap; transition: color ${ease}; }
.tabs a:hover { color: var(--ink); }
.tabs a.active { color: var(--ink); font-weight: 600; box-shadow: inset 0 -2px 0 var(--accent); padding-bottom: 10px; }
.brand { display: flex; align-items: center; gap: 12px; }
.menu-btn { width: 36px; height: 36px; border: 0; background: transparent; color: var(--ink); display: grid; gap: 5px; place-content: center; cursor: pointer; }
.menu-btn span { display: block; width: 18px; height: 1.5px; background: currentColor; }
.drawer { display: none; padding: 8px 18px 16px; border-bottom: 1px solid color-mix(in srgb, var(--ink) 12%, transparent); }
.drawer.open { display: block; }
.drawer a { display: block; padding: 10px 0; color: var(--muted); text-decoration: none; font-size: 15px; }
.drawer a.active { color: var(--ink); font-weight: 650; }
.shop-page { max-width: 1280px; margin: 0 auto; padding: 28px 18px 72px; }
.shop-page .eyebrow { letter-spacing: 0.16em; text-transform: uppercase; font-size: 11px; color: var(--muted); margin: 0 0 18px; }
.shop-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.shop-slot { aspect-ratio: 3 / 4; background: color-mix(in srgb, var(--ink) 6%, transparent); overflow: hidden; }
.shop-slot img { width: 100%; height: 100%; object-fit: cover; }
.page { max-width: 920px; margin: 0 auto; padding: 28px 18px 72px; }
.wordmark { letter-spacing: 0.14em; text-transform: uppercase; font-size: 12px; color: var(--muted); }
h1 { font-size: clamp(32px, 8vw, 68px); line-height: 1.05; font-weight: 650; margin: 18px 0 16px; letter-spacing: ${luxury ? "-0.03em" : "0"}; }
.sub { color: var(--muted); font-size: 16px; max-width: 36rem; }
.cta { display: inline-block; margin-top: 22px; background: ${cta.fill}; color: ${cta.color}; text-decoration: none; padding: 12px 22px; border-radius: ${cta.radius ? "999px" : "0"}; transition: transform ${ease}, background-color ${ease}, box-shadow ${ease}, filter ${ease}; }
.cta:hover, .cta.is-hot { background: color-mix(in srgb, ${cta.fill} 86%, ${cta.color}); box-shadow: 0 10px 28px color-mix(in srgb, var(--ink) 16%, transparent); }
.cta:active { transform: translateY(1px) scale(0.99); }
.split { display: grid; grid-template-columns: 1.1fr 0.9fr; min-height: 48vh; }
.split .pane { padding: 40px 24px; }
.split .field { background: var(--accent); }
.center { text-align: center; padding: 40px 18px 48px; }
.center .sub { margin: 0 auto; }
.rule { width: 100%; height: ${rule}px; background: color-mix(in srgb, var(--ink) 14%, transparent); border: 0; margin: 0 0 24px; }
section { padding: 40px 0 8px; border-top: ${rule}px solid color-mix(in srgb, var(--ink) 14%, transparent); }
section h2 { font-size: 24px; margin: 0 0 12px; }
section p { color: var(--muted); font-size: 16px; line-height: 1.6; max-width: 40rem; }
footer { margin-top: 56px; color: var(--muted); font-size: 13px; }
.hero-bg { background-size: cover; background-position: center; }
.login-card { max-width: 420px; margin: 48px auto 0; padding: 28px 24px; border: 1px solid color-mix(in srgb, var(--ink) 12%, transparent); }
.login-card h1 { font-size: 32px; margin: 8px 0 12px; }
.login-card label { display: block; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); margin: 16px 0 6px; }
.login-card input { width: 100%; padding: 10px 12px; border: 1px solid color-mix(in srgb, var(--ink) 18%, transparent); background: var(--bg); color: var(--ink); font: inherit; }
.login-card button { margin-top: 22px; width: 100%; background: ${cta.fill}; color: ${cta.color}; border: 0; padding: 12px 22px; font: inherit; cursor: pointer; border-radius: ${cta.radius ? "999px" : "0"}; transition: transform ${ease}, background-color ${ease}, box-shadow ${ease}; }
.login-card button:hover, .login-card button.is-hot { background: color-mix(in srgb, ${cta.fill} 86%, ${cta.color}); box-shadow: 0 10px 28px color-mix(in srgb, var(--ink) 16%, transparent); }
.login-note { margin-top: 16px; color: var(--muted); font-size: 13px; line-height: 1.5; }
@media (prefers-reduced-motion: no-preference) {
  .reveal { opacity: 0; transform: translateY(14px); }
  .reveal.is-in { opacity: 1; transform: none; transition: opacity 0.7s cubic-bezier(0.4, 0, 0.2, 1), transform 0.7s cubic-bezier(0.4, 0, 0.2, 1); }
}
@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  .cta, .login-card button, .tabs a, .top-actions a, .topbar .wordmark { transition: none; }
}
@media (max-width: 1100px) { .shop-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 800px) { .split { grid-template-columns: 1fr; } .split .field { min-height: 120px; } .shop-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
`;
}

function motionScript(luxury: boolean) {
  if (!luxury) return "";
  return `
<script>
(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var buttons = document.querySelectorAll(".cta, .login-card button");
  buttons.forEach(function (el) {
    el.addEventListener("pointerenter", function () { el.classList.add("is-hot"); });
    el.addEventListener("pointerleave", function () {
      el.classList.remove("is-hot");
      el.style.transform = "";
    });
    if (reduce) return;
    el.addEventListener("pointermove", function (event) {
      var box = el.getBoundingClientRect();
      var x = ((event.clientX - box.left) / box.width - 0.5) * 8;
      var y = ((event.clientY - box.top) / box.height - 0.5) * 6;
      el.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) scale(1.03)";
    });
  });
  var nodes = document.querySelectorAll(".reveal");
  if (reduce || !("IntersectionObserver" in window)) {
    nodes.forEach(function (node) { node.classList.add("is-in"); });
    return;
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-in");
      io.unobserve(entry.target);
    });
  }, { threshold: 0.12 });
  nodes.forEach(function (node) { io.observe(node); });
})();
</script>`;
}

function pageNameOf(spec: SiteSpec) {
  return isPlaceholderPageName(spec.name) ? DEFAULT_PAGE_NAME : spec.name;
}

function trackingSite(project: Project) {
  return project.publishedSlug || `draft-${project.id.slice(-8)}`;
}

function trackingMarkup(project: Project, enabled: boolean) {
  if (!enabled) return "";
  const site = trackingSite(project);
  return `${analyticsSnippet(site)}\n${monetizeSnippet(site)}`;
}

export function loginHref(project: Project): string {
  if (project.loginFeature === "hosted") {
    return project.publishedSlug ? siteLoginPath(project.publishedSlug) : "#login";
  }
  if (project.loginFeature === "code") return "login.html";
  return "";
}

function wrapPage(spec: SiteSpec, title: string, body: string, extras = "") {
  const fontHref = googleFontHref(spec);
  const luxury = spec.theme.mood === "luxury";
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${stripMarkup(title)}</title>
  ${fontHref ? `<link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="${fontHref}" rel="stylesheet" />` : ""}
  <style>${css(spec)}</style>
</head>
<body>
  ${body}
  ${extras}
  ${motionScript(luxury)}
</body>
</html>`;
}

function chromeFor(spec: SiteSpec) {
  const pattern = patternById(spec.patternId);
  return pattern
    ? patternChrome(pattern)
    : {
        tabs: spec.navTabs ?? ["Home", "About", "Contact"],
        showLogin: spec.showLogin ?? true,
        showCheckout: spec.showCheckout ?? false,
      };
}

function shopScript() {
  return `
<script>
(function () {
  var btn = document.querySelector("[data-menu]");
  var drawer = document.querySelector("[data-drawer]");
  if (!btn || !drawer) return;
  btn.addEventListener("click", function () {
    drawer.classList.toggle("open");
    btn.setAttribute("aria-expanded", drawer.classList.contains("open") ? "true" : "false");
  });
  drawer.querySelectorAll("a").forEach(function (link) {
    link.addEventListener("click", function () {
      drawer.querySelectorAll("a").forEach(function (item) { item.classList.remove("active"); });
      link.classList.add("active");
    });
  });
})();
</script>`;
}

function pageNav(project: Project, burger = false) {
  const spec = project.spec;
  const chrome = chromeFor(spec);
  const tabs = spec.navTabs?.length ? spec.navTabs : chrome.tabs;
  const login = loginHref(project);
  const showLogin = (spec.showLogin ?? chrome.showLogin) && !!login;
  const showCheckout = spec.showCheckout ?? chrome.showCheckout;
  const pageName = pageNameOf(spec);
  const home = project.publishedSlug ? `/${project.publishedSlug}` : "./index.html";
  const actions = `
      <div class="top-actions">
        ${showLogin ? `<a href="${login}">Log in</a>` : ""}
        ${showCheckout ? `<a href="#cart" aria-label="Checkout">Bag</a>` : ""}
      </div>`;

  if (burger) {
    return `
    <div class="topbar shop">
      <div class="brand">
        <button class="menu-btn" type="button" data-menu aria-label="Menu" aria-expanded="false">
          <span></span><span></span><span></span>
        </button>
        <span class="menu-label">Menu</span>
      </div>
      <a class="wordmark" href="${home}">${stripMarkup(pageName)}</a>
      ${actions}
    </div>
    <nav class="drawer" data-drawer>
      ${tabs
        .map((tab, index) => {
          const id = stripMarkup(tab).toLowerCase();
          return `<a href="#${id}" class="${index === 0 ? "active" : ""}">${stripMarkup(tab)}</a>`;
        })
        .join("")}
    </nav>`;
  }

  return `
    <div class="topbar">
      <a class="wordmark" href="${home}" style="text-decoration:none">${stripMarkup(pageName)}</a>
      ${actions}
    </div>
    <nav class="tabs">
      ${tabs.map((tab, index) => `<a href="#${stripMarkup(tab).toLowerCase()}" class="${index === 0 ? "active" : ""}">${stripMarkup(tab)}</a>`).join("")}
    </nav>`;
}

async function shopImageUrl(project: Project, imageId?: string) {
  if (!imageId) return "";
  const bytes = await readUpload(project.id, imageId);
  return bytes ? `data:image/webp;base64,${bytes.toString("base64")}` : "";
}

export async function exportHtml(project: Project, options?: { tracking?: boolean }): Promise<string> {
  const spec = project.spec;
  const backgroundId = spec.backgroundAssetId || project.assets.find((asset) => asset.role === "background")?.id;
  const backgroundBytes = backgroundId ? await readUpload(project.id, backgroundId) : null;
  const backgroundUrl = backgroundBytes
    ? `data:image/webp;base64,${backgroundBytes.toString("base64")}`
    : "";
  const heroClass = backgroundUrl ? " hero-bg" : "";
  const heroStyle = backgroundUrl
    ? ` style="background-image:linear-gradient(color-mix(in srgb, var(--bg) 58%, transparent), color-mix(in srgb, var(--bg) 58%, transparent)), url('${backgroundUrl}')"`
    : "";

  const luxury = spec.theme.mood === "luxury";
  const reveal = luxury ? " reveal" : "";
  const pageName = pageNameOf(spec);

  if (isShopSpec(spec)) {
    const shopReady = withShop(spec);
    const pages = await Promise.all(
      SHOP_CATEGORY_IDS.map(async (category) => {
        const items = (shopReady.shop?.categories[category] ?? []).slice(0, LIMITS.shopImagesPerCategory);
        const cells = await Promise.all(
          items.map(async (item) => {
            const src = await shopImageUrl(project, item.imageId);
            return `<div class="shop-slot">${
              src ? `<img src="${src}" alt="${stripMarkup(item.caption || SHOP_CATEGORY_LABELS[category])}" />` : ""
            }</div>`;
          }),
        );
        return `
    <section class="shop-page${reveal}" id="${category}">
      <p class="eyebrow">${SHOP_CATEGORY_LABELS[category]}</p>
      <div class="shop-grid">${cells.join("")}</div>
    </section>`;
      }),
    );
    const body = `
  ${pageNav(project, true)}
  ${pages.join("\n")}
  <footer style="padding:24px 18px 64px;color:var(--muted);font-size:13px">${stripMarkup(spec.footer)}</footer>`;
    return wrapPage(spec, pageName, body, `${trackingMarkup(project, options?.tracking === true)}${shopScript()}`);
  }

  const ready = withExtraPages(spec);
  const sectionMarkup = (section: (typeof ready.sections)[number], pageId?: string) => `
      <section${luxury ? ` class="reveal"` : ""}${pageId ? ` id="${pageId}"` : ""}>
        <h2>${stripMarkup(section.title)}</h2>
        <p>${stripMarkup(section.body)}</p>
      </section>`;
  const sections = [
    ...ready.sections.map((section) => sectionMarkup(section)),
    ...ready.extraPages!.about.map((section, index) => sectionMarkup(section, index === 0 ? "about" : undefined)),
    ...ready.extraPages!.contact.map((section, index) => sectionMarkup(section, index === 0 ? "contact" : undefined)),
  ].join("\n");

  const ctaLink = `<a class="cta" href="#visit">${stripMarkup(spec.hero.cta)}</a>`;
  const header =
    spec.theme.headerStyle === "split"
      ? `<div class="split${reveal}${heroClass}"${heroStyle}>
          <div class="pane">
            <div class="wordmark">${stripMarkup(pageName)}</div>
            <h1>${stripMarkup(spec.hero.headline)}</h1>
            <p class="sub">${stripMarkup(spec.hero.subhead)}</p>
            ${ctaLink}
          </div>
          <div class="field"${
            backgroundUrl
              ? ` style="background-image:url('${backgroundUrl}');background-size:cover;background-position:center"`
              : ""
          }></div>
        </div>`
      : spec.theme.headerStyle === "centered"
        ? `<header class="center${reveal}${heroClass}"${heroStyle}>
            <div class="wordmark">${stripMarkup(pageName)}</div>
            <h1>${stripMarkup(spec.hero.headline)}</h1>
            <p class="sub">${stripMarkup(spec.hero.subhead)}</p>
            ${ctaLink}
          </header>`
        : spec.theme.headerStyle === "minimal"
          ? `<header class="page${reveal}${heroClass}"${heroStyle}>
              <div class="wordmark">${stripMarkup(pageName)}</div>
              <h1>${stripMarkup(spec.hero.headline)}</h1>
              <p class="sub">${stripMarkup(spec.hero.subhead)}</p>
              ${luxury ? ctaLink : ""}
            </header>`
          : `<header class="page${reveal}${heroClass}"${heroStyle}>
              <hr class="rule" />
              <div class="wordmark">${stripMarkup(pageName)}</div>
              <h1>${stripMarkup(spec.hero.headline)}</h1>
              <p class="sub">${stripMarkup(spec.hero.subhead)}</p>
              ${luxury ? ctaLink : ""}
            </header>`;

  const body = `
  ${pageNav(project)}
  ${header}
  <main class="page">
    ${sections}
    <footer>${stripMarkup(spec.footer)}</footer>
  </main>`;

  return wrapPage(spec, pageName, body, trackingMarkup(project, options?.tracking === true));
}

export function exportLoginHtml(project: Project, options?: { tracking?: boolean }): string {
  const spec = project.spec;
  const pageName = pageNameOf(spec);
  const hosted = project.loginFeature === "hosted";
  const slug = project.publishedSlug || "";
  const home = slug ? `/${slug}` : "./index.html";
  const note = hosted
    ? "PageBuilder hosts this login for every member who chooses managed login. Visitor accounts will connect here in a later release."
    : "Host this file next to your page. Wire the form to your own auth when you publish it.";

  const body = `
    <div class="topbar">
      <a class="wordmark" href="${home}" style="text-decoration:none">${stripMarkup(pageName)}</a>
    </div>
    <main class="page">
      <div class="login-card">
        <p class="wordmark">${stripMarkup(pageName)}</p>
        <h1>Sign in</h1>
        <p class="sub">Members of this page sign in here.</p>
        <form method="post" action="${hosted ? "/api/sites/auth" : "#"}">
          ${hosted ? `<input type="hidden" name="site" value="${stripMarkup(slug)}" />` : ""}
          <label for="email">Email</label>
          <input id="email" name="email" type="email" autocomplete="username" required />
          <label for="password">Password</label>
          <input id="password" name="password" type="password" autocomplete="current-password" required />
          <button type="submit">Continue</button>
        </form>
        <p class="login-note">${note}</p>
      </div>
    </main>`;

  return wrapPage(spec, `${pageName} · Sign in`, body, trackingMarkup(project, options?.tracking === true));
}
