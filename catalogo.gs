// Che Comics · Proyecto privado de Apps Script. El token va en las propiedades del script.
// La conversión a filas y el orden de comparación también se usan en build.js.
function fila_(item) {
  const {title, link, image_link, availability, price, sale_price, product_type, description} = item;
  const finalPrice = (sale_price || price || "").trim();
  const ars = /^\d+(?:\.\d{1,2})? ARS$/;
  if (!title || !title.trim() || !link || !link.startsWith("https://www.checomics.com.ar/") ||
      !image_link || !image_link.startsWith("https://") ||
      !["in stock", "out of stock"].includes(availability) || !ars.test(finalPrice) ||
      (sale_price && (!price || !ars.test(price.trim()) || parseFloat(price) <= 0))) {
    throw Error("Producto inválido " + item.id);
  }
  const details = (description || "").split(/Ver fotos para estimar estado|Todos los comics se envían/i)[0];
  return [title.trim(), link, image_link, availability === "in stock", parseFloat(finalPrice),
    (product_type || "") + " " + details,
    sale_price ? Math.round(100 * (1 - parseFloat(sale_price) / parseFloat(price))) : 0];
}

function contenido_(rows) {
  return rows.map(row => JSON.stringify(row)).sort().join("\n");
}

function leerXml_(xml) {
  if (/<!DOCTYPE/i.test(xml)) throw Error("DOCTYPE inesperado");
  const clean = xml.replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+);)/g, "&amp;");
  const channel = XmlService.parse(clean).getRootElement().getChild("channel");
  if (!channel) throw Error("Falta el canal del catálogo");
  const ids = new Set();
  return channel.getChildren("item").map(el => {
    const item = {};
    for (const key of ["id","title","link","image_link","availability","price","sale_price","product_type","description"]) {
      item[key] = el.getChildText(key);
    }
    if (!item.id || ids.has(item.id)) throw Error("ID vacío o repetido");
    ids.add(item.id);
    return fila_(item);
  });
}

function revisarCatalogo() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const live = JSON.parse(UrlFetchApp.fetch("https://che-comics-misc.pages.dev/catalog.json").getContentText());
    if (live.enabled === false) return console.log("Buscador desactivado");
    if (live.enabled !== true || !Number.isInteger(live.count) || live.count < 1 ||
        !/^[a-f0-9]{64}$/.test(live.sha256)) throw Error("Firma publicada inválida");
    const xml = UrlFetchApp.fetch("https://www.checomics.com.ar/facebook/catalogo-facebook.xml").getContentText("UTF-8");
    const rows = leerXml_(xml);
    if (!rows.length || rows.length < live.count * 0.8) throw Error("Revisar caída del catálogo: " + rows.length);
    const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, contenido_(rows), Utilities.Charset.UTF_8);
    const hash = bytes.map(b => ("0" + (b & 255).toString(16)).slice(-2)).join("");
    const stock = rows.filter(row => row[3]).length;
    console.log(rows.length + " productos · " + stock + " en stock · " + (rows.length - stock) + " agotados");
    if (hash === live.sha256) return console.log("Sin cambios. No se inicia GitHub Actions.");
    const props = PropertiesService.getScriptProperties();
    const last = Number(props.getProperty("ULTIMO_PEDIDO") || 0);
    if (Date.now() - last < 10 * 60000) return console.log("Ya se pidió una actualización hace menos de 10 minutos.");
    const result = github_("/dispatches", "post");
    props.setProperty("ULTIMO_PEDIDO", String(Date.now()));
    console.log("Actualización solicitada " + (result.html_url || result.workflow_run_id || ""));
  } finally {
    lock.releaseLock();
  }
}

function github_(path, method) {
  const token = PropertiesService.getScriptProperties().getProperty("GITHUB_TOKEN");
  if (!token || !token.trim()) throw Error("Configurá GITHUB_TOKEN en las propiedades del script");
  const options = {
    method, followRedirects: false, muteHttpExceptions: true,
    headers: {Authorization: "Bearer " + token.trim(), Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2026-03-10"}
  };
  if (method === "post") {
    options.contentType = "application/json";
    options.payload = JSON.stringify({ref:"main"});
  }
  const response = UrlFetchApp.fetch("https://api.github.com/repos/leandono/misc/actions/workflows/publish.yml" + path, options);
  const code = response.getResponseCode();
  if (code !== 200 && code !== 204) throw Error("GitHub HTTP " + code + ". Revisá GITHUB_TOKEN y los permisos de Actions en misc.");
  return code === 204 ? {} : JSON.parse(response.getContentText());
}

function instalar() {
  if (github_("", "get").state !== "active") throw Error("El workflow está desactivado");
  revisarCatalogo();
  const existing = ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === "revisarCatalogo");
  if (!existing.length) ScriptApp.newTrigger("revisarCatalogo").timeBased().everyHours(1).create();
  console.log("Revisión automática cada hora activa.");
}

if (typeof module !== "undefined") module.exports = { fila_, contenido_ };
