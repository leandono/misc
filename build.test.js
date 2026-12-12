const { test } = require("node:test");
const assert = require("node:assert/strict");
const { runInNewContext } = require("node:vm");
const { parseCatalog, bundle } = require("./build");
const xml = `<rss><channel><item>
<id>1</id><title>Test &amp; #1</title><description>Eastman & Laird</description>
<link>https://www.checomics.com.ar/test</link><image_link>https://example.org/1.jpg</image_link>
<availability>in stock</availability><price>200.00 ARS</price><sale_price>160.80 ARS</sale_price>
</item></channel></rss>`;

test("Conserva la oferta, disponibilidad y créditos. La salida es reproducible", () => {
  const rows = parseCatalog(xml);
  assert.equal(rows[0][0], "Test & #1");
  assert.deepEqual(rows[0].slice(3), [true, 160.8, " Eastman & Laird", 20]);
  assert.equal(bundle(rows), bundle(parseCatalog(xml)));
  assert.notEqual(bundle(rows), bundle(parseCatalog(xml.replace("in stock", "out of stock"))));
});
test("Frena un feed vacío, truncado o con datos incompatibles", () => {
  for (const invalid of [
    "<rss/>",
    xml.slice(0, -9),
    xml.replace("160.80", "?"),
    xml.replace("https://www.checomics.com.ar", "https://example.com"),
  ])
    assert.throws(() => parseCatalog(invalid));
});

test("El generador lee un booleano de la configuración de la tienda", () => {
  const { CHE_SEARCH_ENABLED } = require("./checomics.js");
  assert.equal(typeof CHE_SEARCH_ENABLED, "boolean");
});

test("Al apagar la búsqueda se conservan precios y recuento sin cargar el catálogo", () => {
  const js = bundle(undefined, 628);
  assert.match(js, /^\/\/ Che Comics catalog 628 search false/);
  assert.doesNotMatch(js, /installCheSearch/);
  assert.equal(runInNewContext(js + "cheCashAmount(31040, CASH_DISCOUNT)"), 24832);
  assert.equal(runInNewContext(js + "cheCashAmount(160.81, CASH_DISCOUNT)"), 128.65);
  assert.throws(() => bundle([]));
});

test("El buscador se incluye para todos sin sortear ni guardar grupos", () => {
  const js = bundle(parseCatalog(xml));
  assert.match(js, /^\/\/ Che Comics catalog 1 search true/);
  assert.match(js, /installCheSearch/);
  assert.doesNotMatch(js, /localStorage|Math\.random/);
});

test("El paginador muestra y conserva su etiqueta con ambos buscadores", () => {
  for (const js of [bundle(undefined), bundle(parseCatalog(xml))]) {
    const more = { dataset: {} };
    const document = {
      head: { append() {} },
      createElement: () => ({}),
      querySelector: selector => ({
        ".products-feed__products": {},
        "#products_feed-btn": more,
      })[selector],
    };
    const ready = [];
    const jQuery = () => ({ ready: cb => ready.push(cb) });
    const context = {
      document, location: { pathname: "/marvel" }, window: { addEventListener() {} },
      performance: { getEntriesByType: () => [{type: "navigate"}] },
      jQuery: arg => typeof arg === "function" ? arg() : jQuery(),
      setTimeout() {}, setInterval() {},
    };
    runInNewContext(js, context);
    assert.equal(more.textContent, "Ver más cómics");
    assert.equal(more.dataset.label, more.textContent);
  }
});
