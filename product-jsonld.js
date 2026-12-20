function cheHasProductJsonLd(doc) {
  const scripts = doc.querySelectorAll('script[type="application/ld+json"]');
  for (const script of scripts) {
    try {
      const data = JSON.parse(script.textContent || "");
      const items = Array.isArray(data)
        ? data
        : Array.isArray(data?.["@graph"])
          ? data["@graph"]
          : [data];
      if (items.some((item) => item?.["@type"] === "Product" || (Array.isArray(item?.["@type"]) && item["@type"].includes("Product")))) {
        return true;
      }
    } catch {
      // Ignorar bloques inválidos ajenos.
    }
  }
  return false;
}

function cheProductBrand(url) {
  let pathname = "";
  try {
    pathname = new URL(url).pathname.toLowerCase();
  } catch {
    pathname = String(url || "").toLowerCase();
  }
  if (/^\/dc\//.test(pathname)) return "DC Comics";
  if (/^\/marvel\//.test(pathname)) return "Marvel Comics";
  if (/^\/image\//.test(pathname)) return "Image Comics";
  if (/^\/dark-horse\//.test(pathname)) return "Dark Horse Comics";
  return "";
}

function cheProductPrice(product, doc) {
  const valueEl = product.querySelector(".product-vip__price-value") || product.querySelector(".product-vip__price");
  const text = (valueEl?.textContent || "").trim();
  const amounts = text.match(/\$[\s\d.]+,\d{2}/g);
  if (amounts?.length) {
    const last = amounts[amounts.length - 1];
    const parsed = Number(last.replace(/[$\s.]/g, "").replace(",", "."));
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  const meta = doc.querySelector('meta[property="product:price:amount"]')?.getAttribute("content");
  if (meta) {
    const parsed = Number(String(meta).trim().replace(",", "."));
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return NaN;
}

function cheProductDescription(product, doc) {
  const keyText = (product.querySelector(".cc-key p")?.textContent || "").replace(/\s+/g, " ").trim();
  if (keyText) return keyText.slice(0, 300);

  const box = product.querySelector(".product-vip__description");
  if (box) {
    const paragraphs = Array.from(box.querySelectorAll("p"))
      .map((p) => (p.textContent || "").replace(/\s+/g, " ").trim())
      .filter(Boolean);
    const keyLine = paragraphs.find((p) => /^Key issue\s*:/i.test(p));
    if (keyLine) return keyLine.replace(/^Key issue\s*:\s*/i, "").slice(0, 300);
    const comicIndex = paragraphs.findIndex((p) => /^C[oó]mic\s*:/i.test(p));
    if (comicIndex > 0) return paragraphs[0].slice(0, 300);
  }

  const meta = (doc.querySelector('meta[name="description"]')?.getAttribute("content") || "").replace(/\s+/g, " ").trim();
  return meta.slice(0, 300);
}

function installCheProductJsonLd() {
  function mount() {
    if (!CHE_PRODUCT_JSONLD) return;
    if (document.querySelector("#che-product-jsonld")) return;
    const product = document.querySelector("section.product-vip");
    if (!product) return;
    if (cheHasProductJsonLd(document)) return;

    const name = (product.querySelector(".product-vip__title")?.textContent || "").replace(/\s+/g, " ").trim();
    if (!name) return;
    const price = cheProductPrice(product, document);
    if (!Number.isFinite(price) || price <= 0) return;

    const rawUrl = document.querySelector('link[rel="canonical"]')?.getAttribute("href") || location.href;
    const url = String(rawUrl).split(/[?#]/)[0];
    const currency = (document.querySelector('meta[property="product:price:currency"]')?.getAttribute("content") || "ARS").trim().toUpperCase();
    const sold = Boolean(product.querySelector(".product-vip__out-of-stock"));
    const image = (document.querySelector('meta[property="og:image"]')?.getAttribute("content") || "").trim();
    const description = cheProductDescription(product, document);
    const brand = cheProductBrand(url);

    const data = {
      "@context": "https://schema.org",
      "@type": "Product",
      name,
      url,
      ...(description ? { description } : {}),
      ...(/^https:\/\//i.test(image) ? { image } : {}),
      ...(brand ? { brand: { "@type": "Brand", name: brand } } : {}),
      offers: {
        "@type": "Offer",
        url,
        priceCurrency: currency,
        price,
        availability: sold ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
      },
    };

    const script = document.createElement("script");
    script.id = "che-product-jsonld";
    script.type = "application/ld+json";
    script.textContent = JSON.stringify(data).replace(/</g, "\\u003c");
    document.head.append(script);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount, { once: true });
  } else {
    mount();
  }
}

if (typeof window === "undefined" && typeof module !== "undefined") {
  module.exports = { cheHasProductJsonLd, cheProductBrand, cheProductPrice, cheProductDescription };
}
