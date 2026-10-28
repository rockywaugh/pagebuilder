import { navPagesFor, withExtraPages } from "./compose-pages";
import { backgroundIdsByPage } from "./page-background";
import { DEFAULT_PAGE_NAME, isPlaceholderPageName, LIMITS } from "./config";
import { analyticsSnippet } from "./analytics";
import { fontStack } from "./composer";
import { monetizeSnippet } from "./monetize";
import { stripMarkup } from "./sanitize";
import {
  defaultPageLabel,
  isBoutiqueSpec,
  isGoodsSpec,
  isShopSpec,
  SHOP_NAV_BREAKPOINT,
  SHOP_NAV_MAX_ROWS,
  shopPageIds,
  withShop,
} from "./shop";
import { PRICES } from "./config";
import { siteCheckoutPath, siteLoginPath } from "./site-url";
import { readUpload } from "./store";
import { patternById, patternChrome } from "./ui-source";
import { FALLBACK_PHOTO, PAGE_WASH, fadedTypeColors } from "./readable-ink";
import { sampleAverageRgb } from "./sample-image-color";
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

function css(spec: SiteSpec, pageBackgroundCss = "") {
  const rule = themeRuleWeight(spec.theme);
  const cta = themeCta(spec.theme);
  const luxury = spec.theme.mood === "luxury";
  const ease = "0.2s cubic-bezier(0.4, 0, 0.2, 1)";
  const pageBg = pageBackgroundCss;
  return `
:root {
  --bg: ${spec.theme.bg};
  --ink: ${spec.theme.ink};
  --accent: ${spec.theme.accent};
  --muted: ${spec.theme.muted};
  --theme-ink: ${spec.theme.ink};
  --theme-muted: ${spec.theme.muted};
}
* { box-sizing: border-box; }
html, body { margin: 0; background: var(--bg); color: var(--ink); font-family: ${fontStack(spec)}; }
body { position: relative; overflow-x: hidden; }
${pageBg}
html { scroll-behavior: smooth; }
img { max-width: 100%; display: block; }
.topbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 18px 10px; }
.topbar .wordmark { letter-spacing: 0.08em; text-transform: uppercase; font-size: 12px; color: var(--ink); font-weight: 650; transition: color ${ease}; }
.topbar .wordmark:hover { color: var(--accent); }
.topbar.shop { position: relative; padding: 14px 18px; }
.topbar.shop .wordmark { position: absolute; left: 50%; transform: translateX(-50%); text-decoration: none; }
.topbar.inline { gap: 18px; justify-content: flex-start; align-items: flex-start; }
.topbar.inline .top-actions { margin-left: auto; padding-top: 2px; }
.topbar.inline .inline-tabs { display: flex; flex-wrap: wrap; gap: 10px 16px; min-width: 13rem; flex: 1 1 auto; align-content: flex-start; }
.topbar.inline .inline-tabs a { color: var(--muted); text-decoration: none; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; white-space: nowrap; }
.topbar.inline .inline-tabs a.active { color: var(--ink); font-weight: 600; }
.shop-chrome .shop-compact { display: none; }
.shop-chrome .shop-wide { display: flex; }
@media (max-width: ${SHOP_NAV_BREAKPOINT - 1}px) {
  .shop-chrome .shop-wide { display: none; }
  .shop-chrome .shop-compact { display: flex; }
}
.shop-chrome.is-compact .shop-wide { display: none; }
.shop-chrome.is-compact .shop-compact { display: flex; }
.drawer.from-right { left: auto; right: 0; border-left: 1px solid color-mix(in srgb, var(--ink) 12%, transparent); border-right: 0; transform: translateX(100%); }
.drawer.from-right.open { transform: translateX(0); }
.masthead-wide { display: flex; flex-direction: column; }
.masthead-top { display: flex; align-items: center; justify-content: space-between; position: relative; padding: 14px 18px 8px; }
.masthead-search { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--muted); }
.masthead-search svg { display: block; }
.masthead-top .wordmark { position: absolute; left: 50%; transform: translateX(-50%); }
.shop-chrome.masthead + header .wordmark,
.shop-chrome.masthead + .split .wordmark,
.shop-chrome.masthead + .center .wordmark { display: none; }
.masthead-tabs { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px 22px; padding: 8px 18px 14px; }
.masthead-tabs a { color: var(--muted); text-decoration: none; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; }
.masthead-tabs a.active { color: var(--ink); font-weight: 600; }
.masthead-compact.topbar.shop { justify-content: space-between; }
.masthead-compact.topbar.shop .wordmark { position: static; transform: none; }
.masthead-end { display: flex; align-items: center; gap: 14px; }
.drawer.divided a { position: relative; }
.drawer.divided a + a::before { content: ""; position: absolute; top: 0; left: 14px; right: 14px; height: 1px; background: color-mix(in srgb, var(--ink) 12%, transparent); }
.wordmark img { height: 22px; max-width: 120px; object-fit: contain; display: block; }
.shop-heading { margin: 0 0 8px; font-size: 13px; font-weight: 600; }
.shop-caption, .shop-heading { text-align: inherit; }
.shop-page.centered .shop-caption, .shop-page.centered .shop-heading, .shop-page.centered .eyebrow { text-align: center; }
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
.drawer, .login-card { --ink: var(--theme-ink); --muted: var(--theme-muted); color: var(--ink); }
.drawer { position: absolute; top: 56px; left: 0; z-index: 8; width: 240px; padding: 8px 4px 16px; border: 1px solid color-mix(in srgb, var(--ink) 12%, transparent); border-left: 0; background: var(--bg); transform: translateX(-100%); transition: transform 0.45s cubic-bezier(0.22, 1, 0.36, 1); }
.drawer.open { transform: translateX(0); }
.drawer a { display: block; padding: 10px 14px; color: var(--muted); text-decoration: none; font-size: 15px; transition: color 0.15s ease; }
.drawer a:hover { color: var(--ink); }
.drawer a.active { color: var(--ink); font-weight: 650; }
.cart-drawer { left: auto; right: 0; width: 280px; border-left: 1px solid color-mix(in srgb, var(--ink) 12%, transparent); border-right: 0; transform: translateX(100%); }
.cart-drawer.open { transform: translateX(0); }
.cart-line { display: flex; justify-content: space-between; gap: 12px; padding: 10px 14px; font-size: 13px; }
.cart-total { padding: 14px; border-top: 1px solid color-mix(in srgb, var(--ink) 12%, transparent); }
.bag { position: relative; color: var(--ink); text-decoration: none; }
.bag-count { position: absolute; top: -8px; right: -10px; min-width: 16px; height: 16px; padding: 0 4px; border-radius: 999px; background: var(--ink); color: var(--bg); font-size: 10px; line-height: 16px; text-align: center; }
.shop-page { max-width: 1280px; margin: 0 auto; padding: 28px 18px 72px; }
.shop-page .eyebrow { letter-spacing: 0.16em; text-transform: uppercase; font-size: 11px; color: var(--muted); margin: 0 0 18px; }
.shop-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); column-gap: 10px; row-gap: 10px; }
.shop-item { min-width: 0; display: grid; grid-template-rows: subgrid; grid-row: span 3; }
.shop-slot { aspect-ratio: 3 / 4; background: color-mix(in srgb, var(--ink) 6%, transparent); overflow: hidden; }
.shop-slot img { width: 100%; height: 100%; object-fit: cover; }
.shop-heading:empty, .shop-meta:empty { margin: 0; padding: 0; min-height: 0; }
.shop-caption, .shop-price { margin: 8px 0 0; font-size: 13px; }
.shop-sizes { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0 0; }
.shop-page.centered .shop-sizes { justify-content: center; }
.shop-size { min-width: 32px; height: 32px; padding: 0 8px; border: 1px solid color-mix(in srgb, var(--ink) 70%, transparent); background: transparent; color: var(--ink); font: inherit; font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; cursor: pointer; }
.shop-size.selected { background: var(--ink); color: var(--bg); }
.shop-price { color: var(--muted); }
.shop-qty { display: flex; align-items: center; gap: 10px; margin-top: 8px; font-size: 13px; }
.shop-qty button { width: 24px; height: 24px; border: 1px solid color-mix(in srgb, var(--ink) 18%, transparent); background: transparent; color: var(--ink); cursor: pointer; }
.pay-methods { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 16px 0; }
.pay-methods button { border: 1px solid color-mix(in srgb, var(--ink) 18%, transparent); background: transparent; color: var(--ink); padding: 10px; font: inherit; cursor: pointer; text-align: left; }
.pay-methods button.active { background: var(--ink); color: var(--bg); }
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

export function checkoutHref(project: Project): string {
  if (project.checkoutFeature === "hosted" || project.spec.checkoutFeature === "hosted") {
    return project.publishedSlug ? siteCheckoutPath(project.publishedSlug) : "checkout.html";
  }
  return "";
}

function wrapPage(spec: SiteSpec, title: string, body: string, extras = "", pageBackgroundCss = "") {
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
  <style>${css(spec, pageBackgroundCss)}</style>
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

function shopScript(project: Project) {
  const checkoutOn = project.checkoutFeature === "hosted" || project.spec.checkoutFeature === "hosted";
  const checkoutUrl = checkoutHref(project);
  return `
<script>
(function () {
  var btn = document.querySelector("[data-menu]");
  var drawer = document.querySelector("[data-drawer]");
  var cartBtns = document.querySelectorAll("[data-cart]");
  var cartDrawer = document.querySelector("[data-cart-drawer]");
  var key = "pb-cart-${project.id}";
  function readCart() {
    try { return JSON.parse(localStorage.getItem(key) || "{}") || {}; } catch (e) { return {}; }
  }
  function writeCart(cart) { localStorage.setItem(key, JSON.stringify(cart)); }
  function count(cart) {
    return Object.keys(cart).reduce(function (sum, id) { return sum + (cart[id].qty || 0); }, 0);
  }
  function money(cents) { return "$" + (Math.max(0, cents) / 100).toFixed(2); }
  function render() {
    var cart = readCart();
    document.querySelectorAll("[data-cart-count]").forEach(function (badge) {
      var n = count(cart);
      badge.textContent = n ? String(n) : "";
      badge.hidden = !n;
    });
    document.querySelectorAll("[data-item]").forEach(function (node) {
      var id = node.getAttribute("data-id");
      var sizeBtn = node.querySelector("[data-size].selected");
      var size = sizeBtn ? sizeBtn.getAttribute("data-size") : "";
      var key = size ? id + "::" + size : id;
      var qty = (cart[key] && cart[key].qty) || 0;
      var label = node.querySelector("[data-qty]");
      if (label) label.textContent = String(qty);
    });
    if (!cartDrawer) return;
    var lines = cartDrawer.querySelector("[data-cart-lines]");
    var total = cartDrawer.querySelector("[data-cart-total]");
    if (!lines) return;
    var ids = Object.keys(cart);
    lines.innerHTML = ids.length
      ? ids.map(function (id) {
          var item = cart[id];
          var label = item.name + (item.size ? " · " + item.size : "");
          return '<div class="cart-line"><span>' + label + " × " + item.qty + '</span><span>' + money(item.priceCents * item.qty) + "</span></div>";
        }).join("")
      : '<div class="cart-line"><span>Your bag is empty.</span></div>';
    var sum = ids.reduce(function (n, id) { return n + cart[id].priceCents * cart[id].qty; }, 0);
    if (total) total.textContent = money(sum);
  }
  if (btn && drawer) {
    btn.addEventListener("click", function () {
      drawer.classList.toggle("open");
      if (cartDrawer) cartDrawer.classList.remove("open");
      btn.setAttribute("aria-expanded", drawer.classList.contains("open") ? "true" : "false");
    });
    document.addEventListener("pointerdown", function (event) {
      if (!drawer.classList.contains("open")) return;
      var target = event.target;
      if (target && target.nodeType !== 1) target = target.parentElement;
      if (!target) return;
      if (drawer.contains(target)) return;
      if (btn.contains(target)) return;
      var brand = btn.closest(".brand");
      if (brand && brand.contains(target)) return;
      drawer.classList.remove("open");
      btn.setAttribute("aria-expanded", "false");
    });
    drawer.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        drawer.querySelectorAll("a").forEach(function (item) { item.classList.remove("active"); });
        link.classList.add("active");
      });
    });
  }
  var chrome = document.querySelector("[data-shop-nav]");
  var tabs = document.querySelector("[data-inline-tabs]");
  function shopNavMode() {
    if (!chrome || !tabs) return;
    chrome.classList.remove("is-compact");
    if (window.innerWidth < ${SHOP_NAV_BREAKPOINT}) {
      chrome.classList.add("is-compact");
      return;
    }
    var rows = {};
    for (var i = 0; i < tabs.children.length; i++) {
      rows[tabs.children[i].offsetTop] = 1;
    }
    if (Object.keys(rows).length > ${SHOP_NAV_MAX_ROWS}) chrome.classList.add("is-compact");
  }
  if (chrome && tabs) {
    shopNavMode();
    window.addEventListener("resize", shopNavMode);
  }
  if (cartBtns.length && cartDrawer) {
    cartBtns.forEach(function (cartBtn) {
      cartBtn.addEventListener("click", function (event) {
        event.preventDefault();
        cartDrawer.classList.toggle("open");
        if (drawer) drawer.classList.remove("open");
      });
    });
  }
  document.querySelectorAll("[data-size]").forEach(function (button) {
    button.addEventListener("click", function () {
      var item = button.closest("[data-item]");
      if (!item) return;
      item.querySelectorAll("[data-size]").forEach(function (el) { el.classList.remove("selected"); });
      button.classList.add("selected");
      render();
    });
  });
  document.querySelectorAll("[data-plus], [data-minus]").forEach(function (button) {
    button.addEventListener("click", function () {
      var item = button.closest("[data-item]");
      if (!item) return;
      var id = item.getAttribute("data-id");
      var sizeBtn = item.querySelector("[data-size].selected");
      var size = sizeBtn ? sizeBtn.getAttribute("data-size") : "";
      if (item.querySelector("[data-size]") && !size) return;
      var key = size ? id + "::" + size : id;
      var cart = readCart();
      var current = cart[key] || { name: item.getAttribute("data-name"), priceCents: Number(item.getAttribute("data-price") || 0), qty: 0, size: size };
      current.qty += button.hasAttribute("data-plus") ? 1 : -1;
      if (current.qty <= 0) delete cart[key];
      else cart[key] = current;
      writeCart(cart);
      render();
    });
  });
  var visitor = null;
  try { visitor = JSON.parse(localStorage.getItem("pb-visitor") || "null"); } catch (e) {}
  if (visitor && visitor.firstName) {
    document.querySelectorAll("[data-login]").forEach(function (login) {
      login.textContent = visitor.firstName;
    });
  }
  render();
  ${checkoutOn ? `var go = document.querySelector("[data-checkout]"); if (go) go.setAttribute("href", ${JSON.stringify(checkoutUrl)});` : ""}
})();
</script>`;
}

function wordmarkHtml(spec: SiteSpec, pageName: string, home: string, logoUrl = "") {
  const mark = logoUrl
    ? `<img src="${logoUrl}" alt="${stripMarkup(pageName)}" onerror="this.style.display='none';var n=this.nextElementSibling;if(n)n.hidden=false" /><span class="wordmark-text" hidden>${stripMarkup(pageName)}</span>`
    : stripMarkup(pageName);
  return `<a class="wordmark" href="${home}" style="text-decoration:none">${mark}</a>`;
}

function pageNav(project: Project, burger = false, logoUrl = "") {
  const spec = project.spec;
  const chrome = chromeFor(spec);
  const tabs = spec.navTabs?.length ? spec.navTabs : chrome.tabs;
  const login = loginHref(project);
  const checkout = checkoutHref(project);
  const showLogin = spec.showLogin ?? chrome.showLogin;
  const showCheckout = (spec.showCheckout ?? chrome.showCheckout) || !!checkout;
  const checkoutOn = project.checkoutFeature === "hosted" || spec.checkoutFeature === "hosted";
  const pageName = pageNameOf(spec);
  const home = project.publishedSlug ? `/${project.publishedSlug}` : "./index.html";
  const hrefs = isShopSpec(spec) && !isGoodsSpec(spec) ? shopPageIds(spec) : navPagesFor(spec, tabs);
  const actions = `
      <div class="top-actions">
        ${showLogin ? `<a href="${login || "#login"}" data-login>Log in</a>` : ""}
        ${showCheckout ? `<a href="#cart" class="bag" data-cart aria-label="Checkout">Bag<span class="bag-count" data-cart-count hidden></span></a>` : ""}
      </div>`;

  if (isShopSpec(spec) || isGoodsSpec(spec) || burger) {
    const boutique = isBoutiqueSpec(spec);
    const goods = isGoodsSpec(spec);
    const links = tabs
      .map((tab, index) => {
        const id = hrefs[index] || stripMarkup(tab).toLowerCase();
        return `<a href="#${id}" class="${index === 0 ? "active" : ""}">${stripMarkup(tab)}</a>`;
      })
      .join("");
    const cart = showCheckout
      ? `<aside class="drawer cart-drawer" data-cart-drawer>
      <div data-cart-lines></div>
      <div class="cart-total">
        <p>Total <span data-cart-total>$0.00</span></p>
        ${checkoutOn ? `<a class="cta" data-checkout href="${checkout || "#"}">Checkout</a>` : ""}
      </div>
    </aside>`
      : "";
    if (goods) {
      return `
    <div class="shop-chrome masthead" data-shop-nav>
      <div class="masthead-wide shop-wide">
        <div class="masthead-top">
          <div class="masthead-search" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 20 20" fill="none"><circle cx="8.5" cy="8.5" r="5.2" stroke="currentColor" stroke-width="1.5"/><path d="M12.4 12.4 16 16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>Search</div>
          ${wordmarkHtml(spec, pageName, home, logoUrl)}
          ${actions}
        </div>
        <nav class="masthead-tabs" data-inline-tabs>${links}</nav>
      </div>
      <div class="topbar shop shop-compact masthead-compact">
        ${wordmarkHtml(spec, pageName, home, logoUrl)}
        <div class="masthead-end">
          ${actions}
          <button class="menu-btn" type="button" data-menu aria-label="Menu" aria-expanded="false">
            <span></span><span></span><span></span>
          </button>
        </div>
      </div>
      <nav class="drawer divided from-right" data-drawer>${links}</nav>
      ${cart}
    </div>`;
    }
    return `
    <div class="shop-chrome" data-shop-nav>
      <div class="topbar shop shop-compact">
        <div class="brand">
          <button class="menu-btn" type="button" data-menu aria-label="Menu" aria-expanded="false">
            <span></span><span></span><span></span>
          </button>
          ${boutique ? "" : `<span class="menu-label">Menu</span>`}
        </div>
        ${wordmarkHtml(spec, pageName, home, logoUrl)}
        ${actions}
      </div>
      <div class="topbar inline shop-wide">
        ${wordmarkHtml(spec, pageName, home, logoUrl)}
        <nav class="inline-tabs" data-inline-tabs>${links}</nav>
        ${actions}
      </div>
      <nav class="drawer${boutique ? " divided" : ""}" data-drawer>${links}</nav>
      ${cart}
    </div>`;
  }

  return `
    <div class="topbar">
      ${wordmarkHtml(spec, pageName, home, logoUrl)}
      ${actions}
    </div>
    <nav class="tabs">
      ${tabs.map((tab, index) => `<a href="#${hrefs[index] || stripMarkup(tab).toLowerCase()}" class="${index === 0 ? "active" : ""}">${stripMarkup(tab)}</a>`).join("")}
    </nav>
    ${
      showCheckout
        ? `<aside class="drawer cart-drawer" data-cart-drawer>
      <div data-cart-lines></div>
      <div class="cart-total">
        <p>Total <span data-cart-total>$0.00</span></p>
        ${checkoutOn ? `<a class="cta" data-checkout href="${checkout || "#"}">Checkout</a>` : ""}
      </div>
    </aside>`
        : ""
    }`;
}

async function shopImageUrl(project: Project, imageId?: string) {
  if (!imageId) return "";
  const bytes = await readUpload(project.id, imageId);
  return bytes ? `data:image/webp;base64,${bytes.toString("base64")}` : "";
}

async function pageBackgroundCss(project: Project) {
  const ids = backgroundIdsByPage(project.spec);
  const rules = await Promise.all(
    Object.entries(ids).map(async ([page, assetId]) => {
      const bytes = await readUpload(project.id, assetId);
      if (!bytes) return "";
      const url = `data:image/webp;base64,${bytes.toString("base64")}`;
      const photo = (await sampleAverageRgb(bytes)) ?? FALLBACK_PHOTO;
      const type = fadedTypeColors(project.spec.theme, photo);
      const wash = Math.round(PAGE_WASH * 100);
      const sel = page === "home" ? "body, #home" : `#${page}`;
      return `${sel} { --ink: ${type.ink}; --muted: ${type.muted}; color: var(--ink); background-image: linear-gradient(color-mix(in srgb, var(--bg) ${wash}%, transparent), color-mix(in srgb, var(--bg) ${wash}%, transparent)), url('${url}'); background-size: cover; background-position: center; }`;
    }),
  );
  return rules.filter(Boolean).join("\n");
}

export async function exportHtml(project: Project, options?: { tracking?: boolean }): Promise<string> {
  const spec = project.spec;
  const backgroundCss = await pageBackgroundCss(project);
  const heroClass = "";
  const heroStyle = "";

  const luxury = spec.theme.mood === "luxury";
  const reveal = luxury ? " reveal" : "";
  const pageName = pageNameOf(spec);

  const logoId = spec.logoAssetId || project.assets.find((asset) => asset.role === "logo")?.id;
  const logoBytes = logoId ? await readUpload(project.id, logoId) : null;
  const logoUrl = logoBytes ? `data:image/webp;base64,${logoBytes.toString("base64")}` : "";

  if (isShopSpec(spec)) {
    const shopReady = withShop(spec);
    const ids = shopPageIds(shopReady);
    const boutique = isBoutiqueSpec(shopReady);
    const goods = isGoodsSpec(shopReady);
    const pages = await Promise.all(
      ids.map(async (category, index) => {
        const items = (shopReady.shop?.categories[category] ?? []).slice(0, LIMITS.shopImagesPerCategory);
        const cells = await Promise.all(
          items.map(async (item) => {
            const src = await shopImageUrl(project, item.imageId);
            const checkoutOn = project.checkoutFeature === "hosted" || spec.checkoutFeature === "hosted";
            const price = checkoutOn && item.priceCents ? `$${(item.priceCents / 100).toFixed(2)}` : "";
            const sizes = item.sizes?.length
              ? `<div class="shop-sizes">${item.sizes
                  .map(
                    (size, sizeIndex) =>
                      `<button type="button" class="shop-size${sizeIndex === 0 ? " selected" : ""}" data-size="${stripMarkup(size)}">${stripMarkup(size)}</button>`,
                  )
                  .join("")}</div>`
              : "";
            return `<div class="shop-item" data-item data-id="${stripMarkup(item.id)}" data-name="${stripMarkup(item.caption || item.heading || "Look")}" data-price="${item.priceCents || 0}">
              <p class="shop-heading">${item.heading ? stripMarkup(item.heading) : ""}</p>
              <div class="shop-slot">${
                src ? `<img src="${src}" alt="${stripMarkup(item.caption || item.heading || defaultPageLabel(category))}" />` : ""
              }</div>
              <div class="shop-meta">
              ${item.caption ? `<p class="shop-caption">${stripMarkup(item.caption)}</p>` : ""}
              ${sizes}
              ${price ? `<p class="shop-price">${price}</p>` : ""}
              ${checkoutOn && item.priceCents ? `<div class="shop-qty"><button type="button" data-minus aria-label="Remove">−</button><span data-qty>0</span><button type="button" data-plus aria-label="Add">+</button></div>` : ""}
              </div>
            </div>`;
          }),
        );
        return `
    <section class="shop-page${reveal}${boutique ? " centered" : ""}" id="${category}">
      <p class="eyebrow">${stripMarkup(shopReady.navTabs?.[index] || defaultPageLabel(category))}</p>
      <div class="shop-grid">${cells.join("")}</div>
    </section>`;
      }),
    );
    const extras = goods
      ? withExtraPages(spec)
      : null;
    const extraMarkup = extras
      ? [
          ...extras.extraPages!.about.map(
            (section, index) => `
    <section class="page${reveal}"${index === 0 ? ` id="about"` : ""}>
      <h2>${stripMarkup(section.title)}</h2>
      <p>${stripMarkup(section.body)}</p>
    </section>`,
          ),
          ...extras.extraPages!.contact.map(
            (section, index) => `
    <section class="page${reveal}"${index === 0 ? ` id="contact"` : ""}>
      <h2>${stripMarkup(section.title)}</h2>
      <p>${stripMarkup(section.body)}</p>
    </section>`,
          ),
        ].join("\n")
      : "";
    const body = `
  ${pageNav(project, true, logoUrl)}
  ${pages.join("\n")}
  ${extraMarkup}
  <footer style="padding:24px 18px 64px;color:var(--muted);font-size:13px">${stripMarkup(spec.footer)}</footer>`;
    return wrapPage(spec, pageName, body, `${trackingMarkup(project, options?.tracking === true)}${shopScript(project)}`, backgroundCss);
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
      ? `<div class="split${reveal}${heroClass}" id="home"${heroStyle}>
          <div class="pane">
            <div class="wordmark">${stripMarkup(pageName)}</div>
            <h1>${stripMarkup(spec.hero.headline)}</h1>
            <p class="sub">${stripMarkup(spec.hero.subhead)}</p>
            ${ctaLink}
          </div>
          <div class="field"></div>
        </div>`
      : spec.theme.headerStyle === "centered"
        ? `<header class="center${reveal}${heroClass}" id="home"${heroStyle}>
            <div class="wordmark">${stripMarkup(pageName)}</div>
            <h1>${stripMarkup(spec.hero.headline)}</h1>
            <p class="sub">${stripMarkup(spec.hero.subhead)}</p>
            ${ctaLink}
          </header>`
        : spec.theme.headerStyle === "minimal"
          ? `<header class="page${reveal}${heroClass}" id="home"${heroStyle}>
              <div class="wordmark">${stripMarkup(pageName)}</div>
              <h1>${stripMarkup(spec.hero.headline)}</h1>
              <p class="sub">${stripMarkup(spec.hero.subhead)}</p>
              ${luxury ? ctaLink : ""}
            </header>`
          : `<header class="page${reveal}${heroClass}" id="home"${heroStyle}>
              <hr class="rule" />
              <div class="wordmark">${stripMarkup(pageName)}</div>
              <h1>${stripMarkup(spec.hero.headline)}</h1>
              <p class="sub">${stripMarkup(spec.hero.subhead)}</p>
              ${luxury ? ctaLink : ""}
            </header>`;

  const body = `
  ${pageNav(project, false, logoUrl)}
  ${header}
  <main class="page">
    ${sections}
    <footer>${stripMarkup(spec.footer)}</footer>
  </main>`;

  return wrapPage(
    spec,
    pageName,
    body,
    `${trackingMarkup(project, options?.tracking === true)}${isGoodsSpec(spec) || showCheckoutChrome(project) ? shopScript(project) : ""}`,
    backgroundCss,
  );
}

function showCheckoutChrome(project: Project) {
  const chrome = chromeFor(project.spec);
  return (project.spec.showCheckout ?? chrome.showCheckout) || project.checkoutFeature === "hosted";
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
        <p class="login-note">Or continue with Google or Apple.</p>
        <div class="pay-methods">
          <button type="button" data-oauth="google">Continue with Google</button>
          <button type="button" data-oauth="apple">Continue with Apple</button>
        </div>
        <form id="oauth-form" hidden>
          <input type="hidden" name="provider" />
          <label for="oauth-email">Account email</label>
          <input id="oauth-email" name="email" type="email" required />
          <label for="oauth-name">First name</label>
          <input id="oauth-name" name="firstName" required />
          <button type="submit">Save and continue</button>
        </form>
        <p class="login-note">${note}</p>
      </div>
    </main>`;

  const extras = `${trackingMarkup(project, options?.tracking === true)}
<script>
(function () {
  var home = ${JSON.stringify(home)};
  var site = ${JSON.stringify(slug)};
  document.querySelectorAll("[data-oauth]").forEach(function (button) {
    button.addEventListener("click", function () {
      var form = document.getElementById("oauth-form");
      form.hidden = false;
      form.provider.value = button.getAttribute("data-oauth");
    });
  });
  var form = document.getElementById("oauth-form");
  if (!form) return;
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var payload = { site: site, provider: form.provider.value, email: form.email.value, firstName: form.firstName.value };
    fetch("/api/sites/auth/oauth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        if (!data.firstName) return;
        localStorage.setItem("pb-visitor", JSON.stringify({ firstName: data.firstName, email: data.email, provider: data.provider }));
        location.href = home;
      });
  });
})();
</script>`;

  return wrapPage(spec, `${pageName} · Sign in`, body, extras);
}

export function exportCheckoutHtml(project: Project, options?: { tracking?: boolean }): string {
  const spec = project.spec;
  const pageName = pageNameOf(spec);
  const slug = project.publishedSlug || "";
  const home = slug ? `/${slug}` : "./index.html";
  const fee = Math.round(PRICES.checkoutFeeRate * 100);
  const body = `
    <div class="topbar">
      <a class="wordmark" href="${home}" style="text-decoration:none">${stripMarkup(pageName)}</a>
    </div>
    <main class="page">
      <div class="login-card">
        <p class="wordmark">${stripMarkup(pageName)}</p>
        <h1>Checkout</h1>
        <p class="sub">Visa, American Express, Mastercard, Discover, PayPal, Google Pay, and Apple Pay.</p>
        <div data-cart-lines></div>
        <p class="login-note">Total <strong data-cart-total>$0.00</strong>. PageBuilder keeps ${fee}% of the purchase. Orders are emailed. PageBuilder is not responsible for shipping.</p>
        <div class="pay-methods">
          <button type="button" class="active" data-brand="visa">Visa</button>
          <button type="button" data-brand="amex">American Express</button>
          <button type="button" data-brand="mastercard">Mastercard</button>
          <button type="button" data-brand="discover">Discover</button>
          <button type="button" data-brand="paypal">PayPal</button>
          <button type="button" data-brand="googlepay">Google Pay</button>
          <button type="button" data-brand="applepay">Apple Pay</button>
        </div>
        <form id="pay-form">
          <label for="pay-name">Name</label>
          <input id="pay-name" name="name" required />
          <label for="pay-email">Email</label>
          <input id="pay-email" name="email" type="email" required />
          <div data-card-fields>
            <label for="pay-number">Card number</label>
            <input id="pay-number" name="number" inputmode="numeric" autocomplete="cc-number" />
            <label for="pay-exp">Expiry</label>
            <input id="pay-exp" name="expiry" placeholder="MM/YY" autocomplete="cc-exp" />
            <label for="pay-cvc">CVC</label>
            <input id="pay-cvc" name="cvc" inputmode="numeric" autocomplete="cc-csc" />
          </div>
          <button type="submit">Place order</button>
        </form>
        <p class="login-note" data-pay-note></p>
      </div>
    </main>`;

  const extras = `${trackingMarkup(project, options?.tracking === true)}
<script>
(function () {
  var key = "pb-cart-${project.id}";
  var wallet = { paypal: 1, googlepay: 1, applepay: 1 };
  var brand = "visa";
  function money(cents) { return "$" + (Math.max(0, cents) / 100).toFixed(2); }
  function readCart() { try { return JSON.parse(localStorage.getItem(key) || "{}") || {}; } catch (e) { return {}; } }
  function render() {
    var cart = readCart();
    var ids = Object.keys(cart);
    var lines = document.querySelector("[data-cart-lines]");
    var total = document.querySelector("[data-cart-total]");
    if (lines) {
      lines.innerHTML = ids.map(function (id) {
        var item = cart[id];
        var label = item.name + (item.size ? " · " + item.size : "");
        return '<div class="cart-line"><span>' + label + " × " + item.qty + "</span><span>" + money(item.priceCents * item.qty) + "</span></div>";
      }).join("") || '<p class="login-note">Your bag is empty.</p>';
    }
    var sum = ids.reduce(function (n, id) { return n + cart[id].priceCents * cart[id].qty; }, 0);
    if (total) total.textContent = money(sum);
  }
  document.querySelectorAll("[data-brand]").forEach(function (button) {
    button.addEventListener("click", function () {
      brand = button.getAttribute("data-brand");
      document.querySelectorAll("[data-brand]").forEach(function (item) { item.classList.toggle("active", item === button); });
      document.querySelector("[data-card-fields]").hidden = !!wallet[brand];
    });
  });
  document.getElementById("pay-form").addEventListener("submit", function (event) {
    event.preventDefault();
    var cart = readCart();
    var items = Object.keys(cart).map(function (id) {
      var item = cart[id];
      var size = item.size || "";
      var name = item.name + (size ? " · " + size : "");
      return { id: id.split("::")[0], name: name, qty: item.qty, priceCents: item.priceCents, size: size };
    });
    fetch("/api/shop/order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: items,
        buyerEmail: document.getElementById("pay-email").value,
        buyerName: document.getElementById("pay-name").value,
        methodLabel: brand
      })
    }).then(function (res) { return res.json(); }).then(function (data) {
      var note = document.querySelector("[data-pay-note]");
      if (!data.ok) { note.textContent = data.error || "Could not place that order."; return; }
      localStorage.removeItem(key);
      note.textContent = "Order " + data.orderId + " is on its way by email. Total " + data.total + ".";
    });
  });
  render();
})();
</script>`;

  return wrapPage(spec, `${pageName} · Checkout`, body, extras);
}
