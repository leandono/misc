const CHE_PREORDER_COLLECTIONS = [
  {
    slug: "marvel-midnight",
    title: "Marvel Midnight",
    urlRe: /\/marvel\//i,
    titleRe: /^(?:Marvel )?Midnight (?!Suns?\b|Sons?\b)/i,
  },
  {
    slug: "absolute-universe",
    title: "Absolute Universe",
    urlRe: /\/dc\//i,
    titleRe: /^(?:DC W\.?I\.?P\.? )?Absolute (Batman|Superman|Wonder Woman|Flash|Green Lantern|Green Arrow|Cassandra Cain|Justice|Universe|Martian Manhunter|Black Canary|Catwoman)\b/i,
  },
  {
    slug: "ediciones-facsimiles",
    title: "Ediciones facsímiles",
    fullTitle: true,
    titleRe: /\bfacs[ií]mil(?:e|es)?\b/i,
  },
  {
    slug: "spider-man",
    title: "Spider-Man",
    urlRe: /\/marvel\//i,
    titleRe: /\bspider[ -]?man\b/i,
  },
  {
    slug: "batman",
    title: "Batman",
    urlRe: /\/dc\//i,
    titleRe: /\b(?:batman|detective comics)\b/i,
  },
  {
    slug: "superman",
    title: "Superman",
    urlRe: /\/dc\//i,
    titleRe: /\b(?:superman|action comics|superboy)\b/i,
  },
  {
    slug: "x-men",
    title: "X-Men",
    urlRe: /\/marvel\//i,
    titleRe: /\bx[ -]?men\b/i,
  },
  {
    slug: "avengers",
    title: "Avengers",
    urlRe: /\/marvel\//i,
    titleRe: /\bavengers\b/i,
  },
];

function cheMatchPreorderCollection(title, href) {
  const full = String(title || "").trim();
  if (!full) return null;
  const series = full.split(/\s+-\s+/)[0];
  const url = String(href || "");
  for (const collection of CHE_PREORDER_COLLECTIONS) {
    if (collection.urlRe && !collection.urlRe.test(url)) continue;
    const text = collection.fullTitle ? full : series;
    if (collection.titleRe.test(text)) return collection;
  }
  return null;
}

function installCheSoldPreorder(activeSlugs) {
  function mount() {
    if (!CHE_SOLD_PREORDER_LINK || !PREORDERS_ENABLED) return;
    if (!Array.isArray(activeSlugs) || !activeSlugs.length) return;
    const product = document.querySelector("section.product-vip");
    if (!product || product.querySelector("#che-sold-preorder")) return;
    const sold = product.querySelector(".product-vip__out-of-stock");
    if (!sold) return;
    const title = (product.querySelector(".product-vip__title")?.textContent || "").trim();
    const href = document.querySelector('link[rel="canonical"]')?.href || location.href;
    const match = cheMatchPreorderCollection(title, href);
    if (!match || !activeSlugs.includes(match.slug)) return;

    const base = PREORDERS_URL.endsWith("/") ? PREORDERS_URL : PREORDERS_URL + "/";
    const style = document.createElement("style");
    style.id = "che-sold-preorder-css";
    style.textContent = `
#che-sold-preorder{margin-top:12px;padding:12px 14px;border:1px solid #cfe0d6;border-radius:6px;background:#f4f8f5;color:#0e211a;font-family:Kanit,sans-serif;text-align:left}
#che-sold-preorder .che-preorder-kicker{display:block;font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#10553c;margin-bottom:2px}
#che-sold-preorder a{display:inline;color:#10553c;font-size:15px;font-weight:600;line-height:1.35;text-decoration:underline;text-underline-offset:3px}
#che-sold-preorder a span{display:inline-block;margin-left:3px;text-decoration:none}
#che-sold-preorder a:is(:hover,:focus-visible){color:#0a3b29}
`;
    if (!document.getElementById(style.id)) document.head.append(style);

    const box = document.createElement("div");
    box.id = "che-sold-preorder";
    const kicker = document.createElement("span");
    kicker.className = "che-preorder-kicker";
    kicker.textContent = "En preventa ahora";
    const link = document.createElement("a");
    link.href = base + "promociones/" + match.slug + "/";
    link.setAttribute("data-che-preorder-collection", match.slug);
    link.textContent = "Ver los próximos números de " + match.title + "\u00a0";
    const arrow = document.createElement("span");
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "↗";
    link.append(arrow);
    box.append(kicker, link);

    (product.querySelector("#che-restock") || sold).after(box);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount, { once: true });
  } else {
    mount();
  }
}

if (typeof window === "undefined" && typeof module !== "undefined") {
  module.exports = { CHE_PREORDER_COLLECTIONS, cheMatchPreorderCollection };
}
