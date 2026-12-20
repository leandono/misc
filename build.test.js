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
      querySelectorAll: () => [],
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

test("Solo los agotados con aviso activo ofrecen WhatsApp con el título completo y la ficha", () => {
  const source = require("node:fs").readFileSync(require.resolve("./navigation.js"), "utf8");
  assert.doesNotMatch(source, /mask-image/);
  const location = { origin: "https://www.checomics.com.ar", pathname: "/marvel/x-men" };
  const title = "X-Men #1 & #2";
  const chat = "https://wa.me/5491173851573";
  function aviso(enabled, sold, context = false, onProduct = true) {
    let link;
    const bubble = { href: chat };
    const document = {
      querySelector: selector => ({
        ".product-vip .product-vip__out-of-stock": sold ? { after(a) { link = a; } } : null,
        ".product-vip__title": onProduct ? { textContent: title } : null,
        '.chat a[href^="https://wa.me/"]': bubble,
      })[selector] ?? null,
      createElement: () => ({ append() {}, setAttribute() {} }),
    };
    runInNewContext(source + "\ninstallCheRestock(context)", {
      CHE_RESTOCK_WHATSAPP: enabled, context, document, location, URL, URLSearchParams,
    });
    return { link, bubbleHref: bubble.href };
  }
  assert.equal(aviso(false, true).link, undefined);
  assert.equal(aviso(true, false).link, undefined);
  assert.equal(aviso(true, false, false).bubbleHref, chat);
  assert.equal(aviso(false, false, true, false).bubbleHref, chat);
  const contextual = new URL(aviso(false, false, true, true).bubbleHref);
  assert.equal(contextual.origin + contextual.pathname, chat);
  assert.match(contextual.searchParams.get("text"), /consulta sobre este cómic/);
  assert.ok(contextual.searchParams.get("text").includes(title));
  assert.ok(contextual.searchParams.get("text").endsWith(location.origin + location.pathname));
  const both = aviso(true, true, true, true);
  assert.match(new URL(both.bubbleHref).searchParams.get("text"), /consulta/);
  const url = new URL(both.link.href);
  assert.equal(url.origin + url.pathname, chat);
  const message = url.searchParams.get("text");
  assert.ok(message.includes(title));
  assert.ok(message.includes(location.origin + location.pathname));
});

const lookupFactory = runInNewContext(
  require("node:fs").readFileSync(require.resolve("./credits.js"), "utf8") + "\n" +
  require("node:fs").readFileSync(require.resolve("./search-index.js"), "utf8") + "\ncreateCheLookup",
);
function catalog(options) {
  const rows = [
    ["Spider-Man #1", "/spider", "", true, 20, "Historia de Peter Parker"],
    ["Avengers #257", "/avengers", "", true, 20, "Nebula"],
    ["Fantastic Four #200", "/ff", "", true, 20, "Doom"],
    ["Captain America #750", "/cap", "", true, 20, "Capitán América"],
    ["Batman #423", "/bat", "", false, 20, ""],
    ["Batman #1", "/bat1", "", true, 20, ""],
    ["Batmen #2", "/batmen", "", true, 20, ""],
  ];
  return lookupFactory(rows, [{ label: "Avengers Doomsday" }, { label: "Clásicos" }], options).lookup;
}

test("Las equivalencias ignoran tildes y conservan los números de ejemplar", () => {
  const lookup = catalog();
  for (const [query, url] of [
    ["el hombre arana", "/spider"], ["HOMBRE ARAÑA #1", "/spider"],
    ["los Vengadores 257", "/avengers"], ["LOS 4 FANTÁSTICOS 200", "/ff"],
    ["Cuatro Fantasticos #200", "/ff"], ["capitan america", "/cap"],
  ]) {
    assert.deepEqual(Array.from(lookup(query).hits, h => h.item.url), [url]);
  }
  assert.equal(lookup("vengadores doomsday").categoryHits[0].label, "Avengers Doomsday");
  assert.equal(lookup("4 fantasticos 201").hits.length, 0);
  assert.equal(lookup("ff 200").hits.length, 0);
});

test("Sugiere una corrección comprobada sin tocar la búsqueda original", () => {
  const lookup = catalog();
  for (const [input, expected] of [
    ["batmn", "Batman"], ["batmann", "Batman"], ["batmam", "Batman"],
    ["batamn", "Batman"], ["spidr-man", "Spider-Man"], ["vengdores #257", "Vengadores #257"],
    ["hombre arna", "Hombre Araña"], ["cláscos", "Clásicos"],
  ]) {
    const result = lookup(input);
    assert.equal(result.hits.length, 0);
    assert.equal(result.suggestion, expected);
    const corrected = lookup(result.suggestion);
    assert.ok(corrected.hits.length || corrected.categoryHits.length);
  }
  assert.equal(lookup("Batman").hits[0].item.stock, true);
  for (const term of ["batmen", "avengers", "clásicos", "batmn 999", "batman 999", "123", "xyz"]) {
    assert.ok(!lookup(term).suggestion);
  }
});

test("Las equivalencias y las sugerencias se pueden apagar por separado", () => {
  const english = catalog({ spanish: false });
  assert.equal(english("hombre araña").hits.length, 0);
  assert.equal(english("batmn").suggestion, "Batman");
  const exact = catalog({ suggest: false });
  assert.equal(exact("hombre araña").hits.length, 1);
  assert.ok(!exact("batmn").suggestion);
});

const cheRelated = runInNewContext(
  require("node:fs").readFileSync(require.resolve("./credits.js"), "utf8") + "\n" +
  require("node:fs").readFileSync(require.resolve("./related-index.js"), "utf8") + "\ncheRelated",
);
function comic(title, slug, stock = true, category = "Marvel") {
  return [title, "/" + slug, "https://example.org/" + slug + ".jpg", stock, 20000,
    category + " Comic: " + title.split(" - ")[0], 0];
}

test("Prioriza la serie sobre el personaje y excluye la ficha actual, agotados y URL repetidas", () => {
  const current = comic("Amazing Spider-Man #299 (1988) - Clásico con la primera aparición de Venom", "asm299");
  const series = comic("Amazing Spider-Man #262 (1985) - Clásico numero y tapa fotográfica de Spidey", "asm262");
  const rows = [
    comic("Web of Spider-Man #8 (1985) - Clásica portada en su traje negro por Charles Vess", "web8"),
    [...current], comic("Amazing Spider-Man #311 (1989)", "asm311", false), series, [...series],
  ];
  const before = structuredClone(rows);
  assert.deepEqual(Array.from(cheRelated(rows, current), match => match.row[1]), ["/asm262", "/web8"]);
  assert.deepEqual(rows, before);
  assert.deepEqual(current, before[1]);
});

test("No rellena con otros títulos por compartir editorial, año, número o términos genéricos", () => {
  const current = comic("Batman #423 (2026) - Edición facsimil con la icónica tapa de Todd McFarlane", "bat", true, "DC");
  const rows = [
    current, comic("V for Vendetta #1 (2026) - Facsimil del icónico primer número", "v", true, "DC"),
    comic("Superman #423 (2026) - Edición facsimil con la icónica tapa", "sup", true, "DC"),
  ];
  assert.equal(cheRelated(rows, current).length, 0);
});

test("Recomienda hasta cuatro ejemplares por defecto y respeta un límite menor", () => {
  const rows = [299, 262, 200, 39, 294, 248].map(n => comic("Amazing Spider-Man #" + n, "asm" + n));
  assert.equal(cheRelated(rows, rows[0]).length, 4);
  assert.equal(cheRelated(rows, rows[0], 2).length, 2);
});

test("Explica la relación por artista y descarta créditos genéricos", () => {
  const current = comic("Watchmen #1", "wm");
  current[5] += "Portada y arte: Dave Gibbons, entre otrosKey issue: Alan Moore";
  const lantern = comic("Green Lantern #181", "gl");
  lantern[5] += "Portada: Dave GibbonsArte: Don Newton, Dave GibbonsKey issue: Hal Jordan";
  const other = comic("Thor #2", "thor");
  other[5] += "Arte: Jack Kirby, entre otros";
  const matches = cheRelated([other, lantern], current);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].row, lantern);
  assert.equal(matches[0].artist, "Dave Gibbons");
});

test("Las dos secciones se activan por separado y manda el stock de la ficha abierta", () => {
  const url = "https://www.checomics.com.ar/dc/watchmen";
  const source = require("node:fs").readFileSync(require.resolve("./related.js"), "utf8");
  for (const sold of [false, true]) {
    for (const enabled of [false, true]) {
      const product = { querySelector: () => sold };
      const document = {
        querySelector: s => s === "section.product-vip" ? product : null,
      };
      const row = ["Watchmen #1", url, "", sold];
      let requested = 0;
      runInNewContext(source + "\ninstallCheRelated(rows)", {
        rows: [row], document, location: { href: url + "/?source=test" },
        CHE_RELATED_PRODUCTS: sold ? !enabled : enabled,
        CHE_SOLD_ALTERNATIVES: sold ? enabled : !enabled,
        cheRelated(rows, current, limit) {
          assert.equal(current, row);
          requested = limit;
          return [];
        },
      });
      assert.equal(requested, enabled ? (sold ? 3 : 4) : 0);
    }
  }
});

test("Black Cat encuentra las tres tapas, incluso si sólo se describe en Key issue", () => {
  const cat = comic("Black Cat #13 - Portada variante de Inhyuk Lee", "cat", false);
  cat[5] += "Portada: Inhyuk LeeArte: Andres GenoletKey issue: Portada variante";
  const hulk = comic("Sensational She-Hulk #1", "shehulk");
  hulk[5] += "Portada: Kaare AndrewsArte: Andres GenoletKey issue: Portada variante";
  const swimsuit = comic("Marvel Swimsuit Special - Variante firmada", "summer");
  swimsuit[5] += "Key issue: Variante virgin exclusiva de Black Cat por J. Scott Campbell";
  const first = comic("Amazing Spider-Man #35 - Variante exclusiva de Black Cat por Sabine Rich", "35");
  const next = comic("Amazing Spider-Man #48 - Variante exclusiva de Black Cat por Ejikure", "48");
  const story = comic("Spectacular Spider-Man #100", "story");
  story[5] += "Key issue: Portada de Al Milgrom. Spidey y Black Cat se enfrentan a Kingpin.";
  const rows = [swimsuit, hulk, story, first, cat, next];
  const ranked = cheRelated(rows, cat);
  assert.deepEqual(Array.from(ranked, m => m.row[1]), ["/35", "/48", "/summer"]);
  assert.ok(ranked.every(m => m.cover === "Black Cat"));
  assert.deepEqual(Array.from(cheRelated(rows, first, 2), m => m.row[1]), ["/48", "/summer"]);
});

test("El personaje en tapa supera a otra variante del mismo número y al artista", () => {
  const current = comic("Amazing Spider-Man #5 - Portada variante de Mary Jane por R1C0", "5");
  const same = comic("Amazing Spider-Man #5 - Variante de Venom", "5b");
  const cover = comic("Ultimate Spider-Man #12 - Portada variante de Mary Jane por Jeehyung Lee", "12");
  const artist = comic("Thor #9", "thor");
  current[5] += "Portada: R1C0Arte: John Doe";
  same[5] += "Portada: R1C0Arte: John Doe";
  artist[5] += "Portada y arte: R1C0";
  const ranked = cheRelated([artist, same, cover], current);
  assert.deepEqual(Array.from(ranked, m => m.row[1]), ["/12", "/5b", "/thor"]);
  assert.equal(ranked[2].artist, "R1C0");
});

test("Los créditos excluyen homenajes y la ficha abierta, agrupan roles y priorizan el stock", () => {
  const rows = [
    comic("Batman #619", "batman"), comic("X-Men #1", "xmen", false),
    comic("Wonder Woman #1", "wonder"), comic("Superman #1", "superman"),
  ];
  rows[0][1] = "https://www.checomics.com.ar/batman";
  rows[0][5] += "Guión: Jeph LoebPortada y arte: Jim LeeKey issue: Hush";
  rows[1][5] += "Guión: Jim Lee y Chris ClaremontPortada y arte: Jim LeeKey issue: Firmado";
  rows[2][5] += "Guión: Tom KingPortada: Jim Lee, Scott WilliamsArte: Daniel Sampere";
  rows[3][5] += "Guión: Varios artistasPortada: Jim Lee Jr.Arte: Entre otrosKey issue: Homenaje a Jim Lee";
  const { byArtist, lookup } = lookupFactory(rows, []);
  const results = byArtist("JIM LEE", "/batman/").hits;
  assert.deepEqual(Array.from(results, x => [x.item.url, x.role]), [
    ["/wonder", "Portada"], ["/xmen", "Guión · Portada y arte"],
  ]);
  assert.equal(lookup("Jim Lee").hits.length, 4);
  assert.equal(byArtist("Chris Claremont", "/xmen").hits.length, 0);
  assert.equal(byArtist("Varios artistas", "/").hits.length, 0);
});

test("Guión, portada y arte admite nombres compuestos, tildes y varios autores", () => {
  const item = comic("Test #1", "test");
  item[5] += "Guión, portada y arte: José Luis García-López & John Byrne; Todd McFarlaneEstado bueno";
  const { byArtist } = lookupFactory([item], []);
  for (const name of ["Jose Luis Garcia Lopez", "John Byrne", "Todd McFarlane"])
    assert.equal(byArtist(name, "/").hits[0].role, "Guión, portada y arte");
});

test("La descripción no agrega bordes decorativos y coloca una única lupa al inicio por línea de crédito", () => {
  const descSource = require("node:fs").readFileSync(require.resolve("./description.js"), "utf8");
  assert.doesNotMatch(descSource, /border-left/);
  assert.match(descSource, /cc-lead/);
});

test("Información pasa antes de Cuenta en escritorio cuando el flag está activo", () => {
  const navSource = require("node:fs").readFileSync(require.resolve("./navigation.js"), "utf8");
  function item(label) {
    return {
      label,
      dataset: {},
      querySelector: sel => sel === ":scope > a" ? { textContent: " " + label + " " } : null,
    };
  }
  function runMenu(enabled, infoLabel = "Información") {
    const inicio = item("Inicio"), comics = item("Comics"), info = item(infoLabel), cuenta = item("Cuenta");
    const left = { children: [inicio, comics, info] };
    const right = {
      children: [cuenta],
      prepend(node) {
        const idx = left.children.indexOf(node);
        if (idx >= 0) left.children.splice(idx, 1);
        right.children.unshift(node);
      },
    };
    const document = {
      querySelector: sel => ({
        ".header-menu__desktop > .uk-flex-left": left,
        ".header-menu__desktop > .uk-flex-right": right,
      })[sel] ?? null,
    };
    runInNewContext(navSource + "\nmoveCheDesktopInfo()", { CHE_DESKTOP_INFO_RIGHT: enabled, document });
    return {
      left: left.children.map(x => x.label),
      right: right.children.map(x => x.label),
      marked: "cheInfoNav" in info.dataset,
    };
  }
  assert.deepEqual(runMenu(false), { left: ["Inicio", "Comics", "Información"], right: ["Cuenta"], marked: false });
  assert.deepEqual(runMenu(true), { left: ["Inicio", "Comics"], right: ["Información", "Cuenta"], marked: true });
  assert.deepEqual(runMenu(true, "INFORMACION"), { left: ["Inicio", "Comics"], right: ["INFORMACION", "Cuenta"], marked: true });
});

test("La firma detecta cambios por producto y omite reordenamientos e imágenes secundarias", () => {
  const { manifest } = require("./build");
  const a = xml.match(/<item>[\s\S]*<\/item>/)[0];
  const b = a.replace("<id>1", "<id>2").replace("/test<", "/otro<").replace("in stock","out of stock");
  const both = xml.replace(a, a + b);
  const sign = text => manifest(parseCatalog(text)).sha256;
  const original = sign(both);
  assert.equal(original, sign(xml.replace(a,b+a)));
  assert.equal(original, sign(both.replace("</item>", "<additional_image_link>x</additional_image_link></item>")));
  assert.notEqual(original, sign(xml.replace(a,a.replace("in stock","out of stock")+b.replace("out of stock","in stock"))));
  for (const [from,to] of [["160.80","171.00"],["200.00","250.00"],["Eastman","Kevin"],["Test","Otro"],["1.jpg","3.jpg"],["/test<","/nuevo<"],["<item>","<item><product_type>DC</product_type>"]]) {
    assert.notEqual(original, sign(both.replace(from,to)), from);
  }
  assert.notEqual(original, sign(xml));
  assert.deepEqual(manifest(undefined,2), {enabled:false, count:2, sha256:null});
});

test("Apps Script solo solicita cambios pendientes, reintenta fallos y evita duplicados", () => {
  const src = require("node:fs").readFileSync(require.resolve("./catalogo.gs"), "utf8");
  const { manifest } = require("./build");
  const live = manifest(parseCatalog(xml));
  let feed = xml, attempts = 0, status = 403, triggers = 0;
  const props = new Map([["GITHUB_TOKEN","test"]]);
  const context = {
    console: { log() {} },
    LockService: { getScriptLock: () => ({ tryLock:()=>true, releaseLock() {} }) },
    Utilities: {DigestAlgorithm:{}, Charset:{}, computeDigest:(_,text)=>[...require("node:crypto").createHash("sha256").update(text).digest()].map(n=>n>127?n-256:n)},
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v)})},
    ScriptApp:{
      getProjectTriggers:()=>triggers ? [{getHandlerFunction:()=>"revisarCatalogo"}] : [],
      newTrigger:name=>({timeBased:()=>({everyHours:n=>({create(){assert.equal(name,"revisarCatalogo");assert.equal(n,1);triggers++}})})}),
    },
    UrlFetchApp:{fetch(url,opts){
      if (url.endsWith("/catalog.json")) return {getContentText:()=>JSON.stringify(live)};
      if (url.endsWith(".xml")) return {getContentText:()=>feed};
      if (url.endsWith("publish.yml")) return {getResponseCode:()=>200,getContentText:()=>'{"state":"active"}'};
      assert.equal(url,"https://api.github.com/repos/leandono/misc/actions/workflows/publish.yml/dispatches");
      assert.equal(opts.method,"post");
      assert.deepEqual(JSON.parse(opts.payload),{ref:"main"});
      attempts++;
      return {getResponseCode:()=>status,getContentText:()=>'{"workflow_run_id":1}'};
    }},
  };
  runInNewContext(src,context);
  context.leerXml_ = parseCatalog;
  context.instalar();
  context.instalar();
  assert.equal(triggers,1);
  assert.equal(attempts,0);
  feed = xml.replace("160.80","128.00");
  assert.throws(()=>context.revisarCatalogo(),/403/);
  assert.equal(props.has("ULTIMO_PEDIDO"),false);
  status=200;
  context.revisarCatalogo();
  context.revisarCatalogo();
  assert.equal(attempts,2);
  props.set("ULTIMO_PEDIDO",String(Date.now()-3600000));
  context.revisarCatalogo();
  assert.equal(attempts,3);
  Object.assign(live,manifest(parseCatalog(feed)));
  props.delete("ULTIMO_PEDIDO");
  context.revisarCatalogo();
  assert.equal(attempts,3);
  live.count=10;
  assert.throws(()=>context.revisarCatalogo(),/caída/);
  live.enabled=false;
  context.revisarCatalogo();
  assert.equal(attempts,3);
});

test("Preguntas frecuentes abre la pestaña indicada en el hash como #preventas", () => {
  const pagesSource = require("node:fs").readFileSync(require.resolve("./pages.js"), "utf8");
  function fakeEl(tag, className = "", textContent = "") {
    const attrs = new Map();
    const children = [];
    const el = {
      tagName: tag.toUpperCase(),
      className,
      textContent,
      children,
      style: {},
      classList: { contains: () => false, add() {} },
      get childElementCount() { return children.length; },
      setAttribute(k, v) { attrs.set(k, v); },
      getAttribute(k) { return attrs.get(k); },
      addEventListener() {},
      querySelector(sel) {
        if (sel === ".page__content" || sel === ".ql-editor") return source;
        if (sel === "img") return null;
        if (sel === "details:not([open])") return {};
        return null;
      },
      querySelectorAll: () => [],
      append(...nodes) { children.push(...nodes); },
      replaceChildren(...nodes) { children.length = 0; children.push(...nodes); },
      cloneNode() { return fakeEl(tag, className, textContent); },
    };
    return el;
  }
  const source = fakeEl("div");
  source.append(
    fakeEl("h2", "", "Pagos y descuentos"),
    fakeEl("h3", "", "¿Cómo pago?"),
    fakeEl("p", "", "Por transferencia o tarjeta."),
    fakeEl("h2", "", "Preventas"),
    fakeEl("h3", "", "¿Cómo reservo?"),
    fakeEl("p", "", "Con el 60%."),
  );
  const page = fakeEl("div", "page");
  const document = {
    readyState: "complete",
    head: fakeEl("head"),
    createElement: tag => fakeEl(tag),
    querySelector: sel => sel === ".page:has(> .page__content)" ? page : null,
  };
  runInNewContext(pagesSource, {
    CHE_INFO_PAGE_CSS: "",
    document,
    location: { pathname: "/preguntas-frecuentes", hash: "#preventas" },
    window: { addEventListener() {} },
  });
  const tabs = source.children[0].children[0].children;
  assert.equal(tabs[0].getAttribute("aria-selected"), "false");
  assert.equal(tabs[1].getAttribute("aria-selected"), "true");
});

test("Enlaza agotados solo a colecciones de preventa activas y prioriza las específicas", () => {
  const { activePreorderSlugsFromCatalog } = require("./build");
  const { cheMatchPreorderCollection } = require("./preorder-links.js");
  assert.equal(
    cheMatchPreorderCollection(
      "Midnight Spider-Man #1 (2026) - 1er número de la nueva serie de horror de Spidey",
      "https://www.checomics.com.ar/marvel/midnight-spider-man-1",
    )?.slug,
    "marvel-midnight",
  );
  assert.equal(
    cheMatchPreorderCollection(
      "Absolute Batman #25 (2026) - 1er enfrentamiento",
      "https://www.checomics.com.ar/dc/absolute-batman-25",
    )?.slug,
    "absolute-universe",
  );
  assert.equal(
    cheMatchPreorderCollection(
      "Batman #1 (2025) - Portada variante homenaje a Absolute Batman #1",
      "https://www.checomics.com.ar/dc/batman-1-2025",
    )?.slug,
    "batman",
  );
  assert.equal(
    cheMatchPreorderCollection(
      "Batman #423 (2026) - Edición facsimil con la icónica tapa de Todd McFarlane",
      "https://www.checomics.com.ar/dc/batman-423-facsimil",
    )?.slug,
    "ediciones-facsimiles",
  );
  assert.equal(
    cheMatchPreorderCollection(
      "Spawn #1 (1992) - Primera aparición",
      "https://www.checomics.com.ar/image/spawn-1",
    ),
    null,
  );

  const openSlugs = activePreorderSlugsFromCatalog({
    groups: [
      { publisher: "MARVEL COMICS", title: "Midnight Spider-Man", cheClosesAt: "2027-01-10T02:59:59.999Z" },
      { publisher: "DC Comics", title: "Batman", cheClosesAt: "2026-01-10T02:59:59.999Z" },
    ],
  }, Date.parse("2026-12-20T00:00:00.000Z"));
  assert.deepEqual(openSlugs, ["marvel-midnight", "spider-man"]);

  const source = require("node:fs").readFileSync(require.resolve("./preorder-links.js"), "utf8");
  function render({ enabled = true, preorders = true, sold = true, title, href, active, hasRestock = true }) {
    let inserted;
    const anchor = { after(node) { inserted = node; } };
    const product = {
      querySelector: sel => ({
        ".product-vip__out-of-stock": sold ? anchor : null,
        ".product-vip__title": { textContent: title },
        "#che-restock": hasRestock ? anchor : null,
        "#che-sold-preorder": null,
      })[sel] ?? null,
    };
    const makeEl = () => {
      const attrs = {};
      const children = [];
      return {
        children,
        setAttribute(k, v) { attrs[k] = v; },
        getAttribute(k) { return attrs[k]; },
        append(...nodes) { children.push(...nodes); },
      };
    };
    const document = {
      readyState: "complete",
      head: { append() {} },
      getElementById: () => null,
      createElement: makeEl,
      querySelector: sel => ({
        "section.product-vip": product,
        'link[rel="canonical"]': { href },
      })[sel] ?? null,
    };
    runInNewContext(source + "\ninstallCheSoldPreorder(active)", {
      CHE_SOLD_PREORDER_LINK: enabled,
      PREORDERS_ENABLED: preorders,
      PREORDERS_URL: "https://preventas.checomics.com.ar/",
      active,
      document,
      location: { href },
    });
    return inserted;
  }

  const midnight = render({
    title: "Midnight Spider-Man #1 (2026) - 1er número",
    href: "https://www.checomics.com.ar/marvel/midnight-spider-man-1",
    active: ["marvel-midnight"],
  });
  assert.equal(midnight.id, "che-sold-preorder");
  const link = midnight.children[1];
  assert.equal(link.href, "https://preventas.checomics.com.ar/series/marvel-midnight/");
  assert.equal(link.getAttribute("data-che-preorder-collection"), "marvel-midnight");
  assert.doesNotMatch(link.href, /utm_/i);
  assert.equal(
    render({
      title: "Midnight Spider-Man #1 (2026)",
      href: "https://www.checomics.com.ar/marvel/midnight-spider-man-1",
      active: ["spider-man"],
    }),
    undefined,
  );
  assert.equal(
    render({
      enabled: false,
      title: "Midnight Spider-Man #1 (2026)",
      href: "https://www.checomics.com.ar/marvel/midnight-spider-man-1",
      active: ["marvel-midnight"],
    }),
    undefined,
  );
  assert.equal(
    render({
      sold: false,
      title: "Midnight Spider-Man #1 (2026)",
      href: "https://www.checomics.com.ar/marvel/midnight-spider-man-1",
      active: ["marvel-midnight"],
    }),
    undefined,
  );
});

test("Créditos y relacionados funcionan igual con Key issue antes, sin etiqueta o después de la ficha", () => {
  const baseUrl = "https://www.checomics.com.ar/marvel/";
  const oldDetails =
    "Comic: Amazing Spider-Man (2022) #35Año: 2023Guión: Zeb WellsPortada: Sabine RichArte: Patrick GleasonKey issue: Variante exclusiva de Black Cat por Sabine Rich.Estado: Muy bueno.";
  const newDetails =
    "Key issue: Variante exclusiva de Black Cat por Sabine Rich.Comic: Amazing Spider-Man (2022) #35Año: 2023Guión: Zeb WellsPortada: Sabine RichArte: Patrick GleasonEstado: Muy bueno.";
  const plainIntroDetails =
    "Marvel Variante exclusiva de Black Cat por Sabine Rich.Comic: Amazing Spider-Man (2022) #35Año: 2023Guión: Zeb WellsPortada: Sabine RichArte: Patrick GleasonEstado: Muy bueno.";
  const target = [
    "Black Cat #13 (2025)",
    baseUrl + "black-cat-13",
    "https://example.org/bc13.jpg",
    true,
    10000,
    "Comic: Black Cat (2025) #13Año: 2025Guión: Jed MacKayPortada: Adam HughesArte: Carlos Villa",
    0,
  ];
  const sameArtist = [
    "Daredevil #1 (2024)",
    baseUrl + "daredevil-1",
    "https://example.org/dd1.jpg",
    true,
    10000,
    "Inicio de etapa.Comic: Daredevil (2024) #1Año: 2024Guión: Saladin AhmedPortada: Sabine RichArte: Aaron KuderEstado: Muy bueno.",
    0,
  ];
  const oldRow = ["Amazing Spider-Man #35 (2023)", baseUrl + "asm-35", "https://example.org/asm35.jpg", true, 12000, oldDetails, 0];
  const newRow = ["Amazing Spider-Man #35 (2023)", baseUrl + "asm-35", "https://example.org/asm35.jpg", true, 12000, newDetails, 0];
  const plainRow = ["Amazing Spider-Man #35 (2023)", baseUrl + "asm-35", "https://example.org/asm35.jpg", true, 12000, plainIntroDetails, 0];

  const creditsFactory = runInNewContext(
    require("node:fs").readFileSync(require.resolve("./credits.js"), "utf8") + "\ncheCreditIndex",
  );
  const norm = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  for (const variantRow of [oldRow, newRow, plainRow]) {
    const idx = creditsFactory([variantRow, sameArtist], norm);
    assert.deepEqual([...idx.get("sabine rich").keys()], [0, 1]);
    assert.deepEqual([...idx.get("patrick gleason").keys()], [0]);
    assert.deepEqual([...idx.get("zeb wells").keys()], [0]);
    assert.equal(idx.has("sabine rich estado"), false);
  }

  const rel = cheRelated;
  const oldMatches = rel([target, oldRow, sameArtist], target, 4);
  for (const variantRow of [newRow, plainRow]) {
    const matches = rel([target, variantRow, sameArtist], target, 4);
    assert.deepEqual(
      matches.map(m => [m.row[1], m.score, m.cover]),
      oldMatches.map(m => [m.row[1], m.score, m.cover]),
    );
    assert.equal(matches[0].cover, "Black Cat");
    const artistOld = rel([oldRow, sameArtist], oldRow, 4);
    const artistCur = rel([variantRow, sameArtist], variantRow, 4);
    assert.deepEqual(
      artistCur.map(m => [m.row[1], m.score, m.artist]),
      artistOld.map(m => [m.row[1], m.score, m.artist]),
    );
  }
});

test("Inyecta JSON-LD Product/Offer en fichas de stock sin duplicar ni inventar reseñas", () => {
  const source = require("node:fs").readFileSync(require.resolve("./product-jsonld.js"), "utf8");
  function render({
    enabled = true,
    onProduct = true,
    existingJsonLd = [],
    title = "Ms. Marvel #18 (1978)",
    priceText = "<del>$97.800,00</del> $78.240,00",
    metaPrice = "78240",
    sold = false,
    href = "https://www.checomics.com.ar/marvel/ms-marvel-18",
    ogImage = "https://d22fxaf9t8d39k.cloudfront.net/cover.jpg",
    keyText = "Primera aparición completa de Mystique.",
  } = {}) {
    let appended;
    const product = {
      querySelector: (sel) => ({
        ".product-vip__title": { textContent: title },
        ".product-vip__price-value": priceText ? { textContent: priceText } : null,
        ".product-vip__price": null,
        ".product-vip__out-of-stock": sold ? {} : null,
        ".cc-key p": keyText ? { textContent: keyText } : null,
        ".product-vip__description": null,
      })[sel] ?? null,
    };
    const document = {
      readyState: "complete",
      head: { append(node) { appended = node; } },
      getElementById: () => null,
      createElement: (tag) => ({ tag }),
      querySelectorAll: (sel) =>
        sel === 'script[type="application/ld+json"]'
          ? existingJsonLd.map((text) => ({ textContent: text }))
          : [],
      querySelector: (sel) => ({
        "section.product-vip": onProduct ? product : null,
        'link[rel="canonical"]': { getAttribute: () => href },
        'meta[property="product:price:amount"]': metaPrice ? { getAttribute: () => metaPrice } : null,
        'meta[property="product:price:currency"]': { getAttribute: () => "ARS" },
        'meta[property="og:image"]': ogImage ? { getAttribute: () => ogImage } : null,
        'meta[name="description"]': { getAttribute: () => "Fallback meta" },
      })[sel] ?? null,
    };
    runInNewContext(source + "\ninstallCheProductJsonLd()", {
      CHE_PRODUCT_JSONLD: enabled,
      document,
      location: { href },
      URL,
    });
    return appended ? JSON.parse(appended.textContent) : null;
  }

  const sale = render();
  assert.equal(sale["@type"], "Product");
  assert.equal(sale.name, "Ms. Marvel #18 (1978)");
  assert.deepEqual(sale.brand, { "@type": "Brand", name: "Marvel Comics" });
  assert.equal(sale.description, "Primera aparición completa de Mystique.");
  assert.equal(sale.review, undefined);
  assert.equal(sale.aggregateRating, undefined);
  assert.deepEqual(sale.offers, {
    "@type": "Offer",
    url: "https://www.checomics.com.ar/marvel/ms-marvel-18",
    priceCurrency: "ARS",
    price: 78240,
    availability: "https://schema.org/InStock",
  });

  const soldOut = render({
    sold: true,
    href: "https://www.checomics.com.ar/dc/batman-423",
    priceText: "$31.590,00",
    metaPrice: "31590",
  });
  assert.equal(soldOut.offers.availability, "https://schema.org/OutOfStock");
  assert.equal(soldOut.offers.price, 31590);
  assert.deepEqual(soldOut.brand, { "@type": "Brand", name: "DC Comics" });

  assert.equal(render({ enabled: false }), null);
  assert.equal(render({ onProduct: false }), null);
  assert.equal(render({ priceText: "", metaPrice: "" }), null);
  assert.equal(
    render({ existingJsonLd: ['{"@context":"https://schema.org","@graph":[{"@type":"Product","name":"X"}]}'] }),
    null,
  );
});

test("Separa el estado del último crédito en búsquedas y recomendaciones", () => {
  const cases = [
    ["Todd McFarlane", "Sin grandes defectos (páginas rotas, faltantes)"],
    ["Mikel Janin", "Cápsula en estado muy bueno"],
    ["Ruben Moreira", "Sin tapa ni contratapa originales"],
    ["Jack Kirby", "Sin grandes defectos"],
    ["Andrea Mutti", "Sin grandes defectos"],
    ["Neal Adams", "Marcas, dobleces y desgastes del tiempo"],
    ["John Byrne", "Marcas y desgastes generales"],
  ];
  for (const [name, condition] of cases) {
    for (const space of ["", " "]) {
      const current = comic("Test #1", "current");
      const other = comic("Other #2", "other");
      const role = name === "Jack Kirby" ? "Guión, portada y arte" : "Portada y arte";
      current[5] += " Portada: " + name;
      other[5] += " " + role + ": " + name + space + condition;
      const { byArtist } = lookupFactory([current, other], []);
      assert.equal(byArtist(name, "/current").hits[0]?.role, role, name);
      assert.equal(cheRelated([current, other], current)[0]?.artist, name);
    }
  }
});

test("Una búsqueda rápida se mide una sola vez, sin enviar la consulta ni la URL privada", () => {
  const calls = [];
  const window = {
    location: { origin: "https://www.checomics.com.ar", href: "https://www.checomics.com.ar/order/privado?q=secreto" },
    gtag: (...args) => calls.push(args),
  };
  let callback;
  const measurement = runInNewContext(
    require("node:fs").readFileSync("analytics.js", "utf8") + "\ncheSearchMeasurement()",
    { window, setTimeout: (fn) => { callback = fn; }, clearTimeout: () => { callback = null; } },
  );
  measurement.update(false);
  measurement.update(true);
  measurement.flush();
  measurement.flush();
  assert.equal(callback, null);
  measurement.update(false);
  callback();
  measurement.flush();
  measurement.update(true);
  measurement.update(null);
  assert.equal(callback, null);
  assert.deepEqual(calls.map((args) => args[1]), ["stock_search", "stock_search", "stock_search_empty"]);
  assert.doesNotMatch(JSON.stringify(calls), /privado|secreto/);
  window.location.origin = "http://localhost";
  measurement.update(true);
  callback();
  assert.equal(calls.length, 3);
  window.location.origin = "https://checomics.com.ar";
  window.gtag = () => { throw Error("bloqueado"); };
  measurement.update(true);
  assert.doesNotThrow(callback);
});
