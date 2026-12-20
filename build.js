const fs = require("node:fs");
const path = require("node:path");
const { Script } = require("node:vm");
const { SaxesParser } = require("saxes");

const { createHash } = require("node:crypto");
const { fila_, contenido_ } = require("./catalogo.gs");
const { CHE_PREORDER_COLLECTIONS } = require("./preorder-links.js");

const store = "https://www.checomics.com.ar";
const feed = store + "/facebook/catalogo-facebook.xml";
const preordersCatalogUrl = "https://preventas.checomics.com.ar/data/catalog.json";

function parseCatalog(xml) {
  const rows = [];
  const ids = new Set();
  const parser = new SaxesParser();
  let item, field;
  parser.on("doctype", () => {
    throw Error("DOCTYPE inesperado");
  });
  parser.on("opentag", ({ name }) => {
    if (name === "item") item = Object.create(null);
    else if (item) {
      field = name;
      item[name] = "";
    }
  });
  function append(text) {
    if (field) item[field] += text;
  }
  parser.on("text", append);
  parser.on("cdata", append);
  parser.on("closetag", ({ name }) => {
    field = null;
    if (name !== "item") return;
    if (!item.id || ids.has(item.id) || new URL(item.link).origin !== store)
      throw Error("Producto inválido o duplicado " + item.id);
    ids.add(item.id);
    rows.push(fila_(item));
    item = null;
  });
  // El feed de la tienda puede incluir ampersands literales en los créditos.
  parser.write(xml.replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+);)/g, "&amp;")).close();
  if (!rows.length) throw Error("Catálogo vacío");
  return rows;
}

function activePreorderSlugsFromCatalog(catalog, now = Date.now()) {
  if (!catalog || !Array.isArray(catalog.groups)) return [];
  const open = catalog.groups.filter((group) => {
    const close = new Date(group.cheClosesAt).getTime();
    return Number.isFinite(close) && close >= now;
  });
  const publisherMatches = {
    "marvel-midnight": /^Marvel(?: Comics)?$/i,
    "absolute-universe": /^DC(?: Comics)?$/i,
  };
  return CHE_PREORDER_COLLECTIONS.filter((collection) =>
    open.some((group) => {
      const publisherRe = publisherMatches[collection.slug];
      if (publisherRe && !publisherRe.test(String(group.publisher || ""))) return false;
      return collection.titleRe.test(String(group.title || ""));
    })
  ).map((collection) => collection.slug);
}

async function fetchActivePreorderSlugs() {
  try {
    const response = await fetch(preordersCatalogUrl, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw Error("HTTP " + response.status);
    return activePreorderSlugsFromCatalog(await response.json());
  } catch (error) {
    console.warn("No se pudo verificar colecciones activas de preventas:", error.message);
    return [];
  }
}

function manifest(rows, lastCount = 0) {
  return {
    enabled: Boolean(rows),
    count: rows?.length ?? lastCount,
    sha256: rows ? createHash("sha256").update(contenido_(rows)).digest("hex") : null,
  };
}

function bundle(rows, lastCount = 0, preorderSlugs = []) {
  const read = (name) => fs.readFileSync(path.join(__dirname, name), "utf8");
  // Con la búsqueda apagada, conservar el recuento para validar la reactivación.
  const count = rows?.length ?? lastCount;
  let source = `// Che Comics catalog ${count} search ${Boolean(rows)}\n`;
  source += "// Generado desde https://github.com/leandono/misc · Buscador controlado por CHE_SEARCH_ENABLED\n";
  source += read("checomics.js") + "\n";
  source += read("analytics.js") + "\n";
  source += read("navigation.js") + "\n";
  source += "const CHE_INFO_PAGE_CSS = " + JSON.stringify(read("pages.css")) + ";\n";
  source += read("pages.js") + "\n";
  const product = read("credits.js") + "\n" + read("description.js");
  const preorderLinks = read("preorder-links.js");
  const productJsonLd = read("product-jsonld.js");
  const preorderData = JSON.stringify(preorderSlugs);
  if (rows) {
    if (!rows.length) throw Error("Catálogo vacío");
    const data = JSON.stringify(rows).replace(/</g, "\\u003c");
    source += `;((rows) => {
${product}
${read("search-index.js")}
${read("search.js")}
${read("related-index.js")}
${read("related.js")}
${preorderLinks}
${productJsonLd}
installCheSearch(rows, installCheDescription);
installCheRelated(rows);
installCheSoldPreorder(${preorderData});
installCheProductJsonLd();
})(${data});\n`;
  } else {
    source += `;(() => {
${product}
${preorderLinks}
${productJsonLd}
if (typeof jQuery !== "undefined") jQuery(() => {
  installCheDescription(null);
  installCheSoldPreorder(${preorderData});
  installCheProductJsonLd();
});
})();\n`;
  }
  new Script(source);
  return source;
}

async function download(url, allowMissing = false) {
  const response = await fetch(url, { signal: AbortSignal.timeout(35000) });
  if (allowMissing && response.status === 404) return "";
  if (!response.ok) throw Error(url + " HTTP " + response.status);
  return response.text();
}

async function main() {
  const { CHE_SEARCH_ENABLED: enabled } = require("./checomics.js");
  if (typeof enabled !== "boolean") throw Error("CHE_SEARCH_ENABLED debe ser true o false en checomics.js");
  let lastCount = 0;
  const project = process.env.PAGES_PROJECT;
  let previous = "";
  let previousManifest = "";
  if (project) {
    if (!/^[a-z0-9-]+$/.test(project)) throw Error("Proyecto Pages inválido");
    const base = "https://" + project + ".pages.dev";
    [previous, previousManifest] = await Promise.all([
      download(base + "/checomics.js", true),
      download(base + "/catalog.json", true),
    ]);
    const header = previous.match(/^\/\/ Che Comics catalog (\d+) search (?:true|false)\n/);
    if (previous && !header) throw Error("El proyecto no corresponde al buscador");
    lastCount = Number(header?.[1] || 0);
  }
  let rows;
  if (enabled) {
    const xml = process.argv[2] ? fs.readFileSync(process.argv[2], "utf8") : await download(feed);
    rows = parseCatalog(xml);
    if (rows.length < lastCount * 0.8)
      throw Error("Revisar la caída del catálogo antes de publicar");
  }
  const preorderSlugs = await fetchActivePreorderSlugs();
  const metadata = JSON.stringify(manifest(rows, lastCount));
  const source = bundle(rows, lastCount, preorderSlugs);
  const changed = source !== previous || metadata !== previousManifest;
  // El cron de respaldo no publica si la tienda y las preventas siguen iguales.
  // Los pushes y pedidos manuales también deben detectar cambios de código.
  if (process.env.GITHUB_EVENT_NAME === "schedule" && previous && !changed) {
    console.log("Catálogo sin cambios. Se omite la generación.");
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, "changed=false\n");
    return;
  }
  fs.mkdirSync("dist", { recursive: true });
  fs.writeFileSync("dist/checomics.js", source);
  fs.writeFileSync("dist/catalog.json", metadata);
  console.log(
    rows ? `Buscador Che · ${rows.length} productos, ${rows.filter((r) => r[3]).length} en stock.`
         : "Buscador Empretienda. Sin catálogo integrado.",
    changed ? "JS generado" : "Sin cambios",
  );
  if (process.env.GITHUB_OUTPUT)
    fs.appendFileSync(process.env.GITHUB_OUTPUT, "changed=" + changed + "\n");
}

if (require.main === module)
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
module.exports = { parseCatalog, bundle, manifest, activePreorderSlugsFromCatalog };
