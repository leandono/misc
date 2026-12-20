// build.js invoca esta función con los datos del XML ya procesados.
function installCheSearch(rows, onReady) {
  function mount() {
    const field = document.querySelector(".header-search__input[name=q]");
    if (!field?.form || document.querySelector("#che-results")) return onReady?.(null);
    const host = field.closest(".header-search__field");
    const header = field.closest(".header-search");
    if (!host || !header || !rows.length) return onReady?.(null);
    const native = window.jQuery?.(field).data("autocomplete");
    if (native && (typeof native.dispose !== "function" || typeof native.disable !== "function"))
      return onReady?.(null);
    // El menú de Comics incluye las categorías secundarias que no figuran en el XML.
    const categories = new Map();
    for (const a of document.querySelectorAll(
      'a[href$="/productos"] + ul a[href], a.block-categories-carrousel__link[href]',
    )) {
      if (a.origin !== "https://www.checomics.com.ar" && a.origin !== location.origin) continue;
      const path = a.pathname.replace(/\/$/, "");
      const label = a.textContent.trim().replace(/\s+/g, " ");
      if (!path || path === "/productos" || !label || categories.has(path)) continue;
      categories.set(path, { label, url: a.href });
    }
    const { normalize, prepareIndex, lookup, byArtist } = createCheLookup(rows, [...categories.values()], {
      spanish: CHE_SEARCH_SPANISH,
      suggest: CHE_SEARCH_SUGGESTIONS,
    });
    const money = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS" });
    if (window.requestIdleCallback) window.requestIdleCallback(prepareIndex);

    const el = (tag, cls, value) => {
      const node = document.createElement(tag);
      if (cls) node.className = cls;
      if (value != null) node.textContent = value;
      return node;
    };
    const styles = el(
      "style",
      "",
      `
.header-search__input[aria-controls="che-results"]{padding-right:46px}
.header-search__input[aria-controls="che-results"]::-webkit-search-cancel-button{display:none}
#che-clear{position:absolute;right:2px;top:4px;display:grid;place-items:center;width:44px;height:44px;padding:0;border:none;background:transparent;cursor:pointer;touch-action:manipulation}
#che-clear::before{content:"";width:21px;height:21px;border-radius:50%;background:#40594d}
#che-clear::after{position:absolute;content:"×";font:20px/1 Arial,sans-serif;color:white}
#che-clear:hover::before{background:#10553c}
#che-clear:focus-visible{outline:2px solid #10553c;outline-offset:-5px}
#che-clear[hidden]{display:none}
.header-search__field .che-close{font-size:14px;font-weight:500;width:52px;height:44px;top:50%;transform:translateY(-50%)}
.che-close~.header-search__input[aria-controls="che-results"]{padding-right:56px}
.che-close~.header-search__input[aria-controls="che-results"]:not(:placeholder-shown){padding-right:98px}
.che-close~#che-clear{right:52px;top:50%;transform:translateY(-50%)}
#che-results{position:absolute;top:calc(100% + 6px);left:0;width:100%;background:#fff;color:#141d18;border-radius:0 0 10px 10px;box-shadow:0 4px 8px #09231529;text-align:left;text-transform:none;line-height:1.25;font-size:15px;overflow:hidden;z-index:10}
#che-results[hidden]{display:none}
#che-results a,#che-results .che-suggestion{display:flex;align-items:center;box-sizing:border-box;width:100%;gap:14px;padding:10px 16px;border:0;border-bottom:1px solid #e8eeea;background:white;text-decoration:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
#che-results a:hover,#che-results .che-suggestion:hover,#che-results .che-active{background:#eaf5ee}
#che-results a:focus-visible,#che-results .che-suggestion:focus-visible{outline:2px solid #10553c;outline-offset:-3px}
#che-results .che-list{max-height:min(var(--room,55dvh),560px);overflow-y:auto;overscroll-behavior-y:contain;touch-action:pan-y pinch-zoom}
#che-results .che-tools{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:0 16px;min-height:34px;font-size:14px;color:#274736;background:#eff5f1}
#che-results img{width:68px;height:auto;aspect-ratio:2/3;object-fit:contain;background:#f1f2f1;flex:none}
#che-results .che-copy{min-width:0;flex:1;overflow-wrap:anywhere}
#che-results strong,#che-results small{display:block}
#che-results small{font-size:14px;color:#495d53;margin-top:4px}
#che-results .cc-role{color:#165d42;font-weight:500;font-size:13px}
#che-results .che-prices{text-align:right;min-width:0}
#che-results .che-transfer{display:block;color:#10553c;font-weight:500;font-size:14px;margin-top:3px}
#che-results b{font-size:16px;color:#131c18;white-space:nowrap}
#che-results .che-offer{display:inline-block;background:#ffdf25;color:#13261b;margin-left:8px;font-size:12px;padding:3px 5px;vertical-align:middle}
#che-results .che-sold{display:inline-block;color:#fff;background:#202c28;font-weight:600;font-size:12px;line-height:1.4;text-transform:uppercase;padding:3px 8px}
#che-results .che-category{background:#10553c;color:#fff;justify-content:space-between;min-height:54px;font-weight:600}
#che-results .che-category span{font-size:13px;white-space:nowrap;font-weight:500}
#che-results .che-category:is(:hover,.che-active){background:#073a29}
#che-results .che-suggestion{color:#10553c;min-height:54px;justify-content:space-between;overflow-wrap:anywhere}
#che-results .che-suggestion b{white-space:normal;color:inherit}
#che-results p{margin:0;padding:15px}
@media(min-width:960px){
.header-search__form{max-width:760px;margin-inline:auto}
#che-results .che-prices{flex-shrink:0}
.header-search:has(#che-results:not([hidden]))::after{content:"";position:absolute;inset:100% 0 auto;height:100vh;background:rgba(5,18,14,.46)}
}
@media(max-width:650px){
#che-results a,#che-results .che-suggestion{padding:10px;gap:10px}
#che-results .che-tools{padding:0 10px;font-size:13px}
#che-results small{font-size:13px;text-wrap:balance}
#che-results .che-prices{text-align:left;margin-top:4px;align-self:start}
#che-results .che-transfer{font-size:13px}
#che-results b{font-size:15px}
#che-results .che-item{display:grid;grid-template-columns:auto minmax(0,1fr);gap:0 12px}
#che-results img{grid-row:1/3;align-self:center}
#che-results .che-copy{align-self:end}
}`,
    );
    const panel = el("div");
    panel.id = "che-results";
    panel.hidden = true;
    const tools = el("div", "che-tools");
    const count = el("span");
    count.setAttribute("role", "status");
    tools.append(count);
    const list = el("div", "che-list");
    panel.append(tools, list);
    let selected,
      hits = [],
      categoryHits = [],
      artistMode = false,
      suggestion = "",
      lastQuery = "";
    function fit() {
      if (panel.hidden) return;
      const viewport = window.visualViewport;
      const bottom = viewport ? viewport.height + viewport.offsetTop : window.innerHeight;
      const space = bottom - list.getBoundingClientRect().top - 12;
      list.style.setProperty("--room", Math.max(64, space) + "px");
    }
    function close() {
      selected = null;
      panel.hidden = true;
      field.setAttribute("aria-expanded", "false");
      field.removeAttribute("aria-activedescendant");
    }
    function card({ item, rank, role }) {
      const a = el("a", "che-item");
      a.href = item.url;
      const cover = el("img");
      cover.alt = "";
      cover.loading = "lazy";
      cover.src = item.image;
      cover.onerror = () => {
        cover.style.visibility = "hidden";
      };
      const copy = el("span", "che-copy");
      const [name, ...rest] = item.title.split(/ [–-] /);
      copy.append(el("strong", "", name));
      if (rest.length) copy.append(el("small", "", rest.join(" – ")));
      if (role) copy.append(el("small", "cc-role", role));
      else if (rank === 1) copy.append(el("small", "", "Coincide en la ficha"));
      const prices = el("span", "che-prices");
      if (item.stock) {
        const price = el("b", "", money.format(item.price));
        if (item.offer) price.append(el("span", "che-offer", item.offer + "% OFF"));
        prices.append(price);
        // El catálogo ya contiene el precio de oferta. Usar la misma tasa que las fichas.
        if (typeof CASH_DISCOUNT_SHOW !== "undefined" && CASH_DISCOUNT_SHOW && CASH_DISCOUNT > 0) {
          const cash = cheCashAmount(item.price, CASH_DISCOUNT);
          prices.append(el("span", "che-transfer", money.format(cash) + " por transferencia"));
        }
      } else {
        prices.append(el("span", "che-sold", "Sin stock"));
      }
      a.append(cover, copy, prices);
      return a;
    }
    // Mantener todos los resultados en memoria y montar sólo las filas cercanas.
    let rendered = 0;
    function appendBatch(target) {
      const end = Math.min(rendered + 10, hits.length);
      while (rendered < end) target.append(card(hits[rendered++]));
    }
    function loadMore() {
      if (rendered >= hits.length || panel.hidden) return;
      if (list.scrollHeight - list.scrollTop > 2 * list.clientHeight) return;
      const fragment = document.createDocumentFragment();
      appendBatch(fragment);
      list.append(fragment);
    }
    list.addEventListener("scroll", loadMore, { passive: true });
    function render() {
      clear.hidden = !field.value;
      const query = artistMode ? "artist:" + field.value : normalize(field.value);
      if (query.length < 2) {
        close();
        return;
      }
      if (!panel.hidden && query === lastQuery) return;
      const opening = panel.hidden;
      if (query !== lastQuery) {
        ({ hits, categoryHits, suggestion } = artistMode
          ? byArtist(field.value, location.pathname)
          : lookup(field.value));
        lastQuery = query;
      }
      const total = hits.length;
      list.scrollTop = 0;
      selected = null;
      field.removeAttribute("aria-activedescendant");
      const categoryOnly = categoryHits.length && !total;
      if (artistMode) count.textContent = total + (total === 1 ? " cómic con " : " cómics con ") + field.value;
      else if (categoryOnly) count.textContent = categoryHits.length === 1 ? "Categoría" : "Categorías";
      else count.textContent = total + (total === 1 ? " producto" : " productos");
      const fragment = document.createDocumentFragment();
      for (const category of categoryHits) {
        const link = el("a", "che-category", category.label);
        link.href = category.url;
        link.append(el("span", "", categoryOnly ? "Ver →" : "Ver categoría →"));
        fragment.append(link);
      }
      if (suggestion) {
        const button = el("button", "che-suggestion");
        button.type = "button";
        const prompt = el("span", "", "¿Quisiste decir ");
        prompt.append(el("b", "", suggestion), "?");
        const arrow = el("span", "", "→");
        arrow.setAttribute("aria-hidden", "true");
        button.append(prompt, arrow);
        button.addEventListener("click", () => {
          field.value = suggestion;
          field.focus({ preventScroll: true });
          render();
        });
        fragment.append(button);
      } else if (!total && !categoryHits.length) {
        fragment.append(el("p", "", "Probá con una serie, un número, un personaje o una categoría."));
      }
      rendered = 0;
      appendBatch(fragment);
      list.replaceChildren(fragment);
      panel.hidden = false;
      field.setAttribute("aria-expanded", "true");
      if (opening || artistMode) fit();
    }
    native?.disable();
    native?.dispose();
    const dismiss = host.querySelector(".search-bar-close");
    if (dismiss) {
      dismiss.removeAttribute("uk-icon");
      dismiss.classList.add("che-close");
      dismiss.textContent = "Cerrar";
      dismiss.setAttribute("aria-label", "Cerrar buscador");
    }
    const clear = el("button");
    clear.id = "che-clear";
    clear.type = "button";
    clear.hidden = !field.value;
    clear.setAttribute("aria-label", "Borrar búsqueda");
    clear.addEventListener("mousedown", (event) => event.preventDefault());
    clear.addEventListener("click", () => {
      field.value = "";
      field.dispatchEvent(new Event("input", { bubbles: true }));
      field.focus({ preventScroll: true });
    });
    host.append(styles, clear, panel);
    field.placeholder = "Título, número, artista o categoría";
    field.setAttribute("role", "combobox");
    field.setAttribute("aria-autocomplete", "list");
    field.setAttribute("aria-label", "Buscar cómics");
    field.setAttribute("aria-controls", panel.id);
    field.setAttribute("aria-expanded", "false");
    const measurement = cheSearchMeasurement();
    field.addEventListener("input", () => {
      artistMode = false;
      const previous = panel.hidden ? "" : lastQuery;
      render();
      if (panel.hidden) measurement.update(null);
      else if (lastQuery !== previous) measurement.update(Boolean(hits.length || categoryHits.length));
    });
    // Capturar antes de que la corrección reemplace los resultados o el enlace navegue.
    list.addEventListener("click", (event) => {
      const choice = event.target.closest(".che-item,.che-category,.che-suggestion");
      if (!choice) return;
      measurement.flush();
      if (artistMode) cheTrack("stock_artist_select");
      else if (choice.matches(".che-suggestion")) cheTrack("stock_search_correct");
      else if (choice.matches(".che-category")) cheTrack("stock_search_category");
      else cheTrack("stock_search_select");
    }, true);
    window.addEventListener("pagehide", () => {
      measurement.update(null);
    });
    field.addEventListener("focus", () => render());
    field.addEventListener("click", () => {
      if (panel.hidden) render();
    });
    list.addEventListener("focusin", () => {
      selected?.classList.remove("che-active");
      selected = null;
      field.removeAttribute("aria-activedescendant");
    });
    field.form.addEventListener("submit", (e) => {
      if (panel.hidden) render();
      e.preventDefault();
      if (panel.hidden) return;
      measurement.flush();
      const products = list.querySelectorAll(".che-item,.che-category");
      if (suggestion) list.querySelector(".che-suggestion").click();
      else if (selected) selected.click();
      else if (products.length === 1 || (categoryHits.length && categoryHits[0].name === lastQuery))
        products[0].click();
      else if (products.length) products[0].focus();
    });
    host.addEventListener("keydown", (e) => {
      if (panel.hidden || e.isComposing) return;
      if (e.key === "Escape") {
        e.preventDefault();
        field.focus();
        close();
        return;
      }
      if (e.target === clear || !["ArrowUp", "ArrowDown"].includes(e.key)) return;
      e.preventDefault();
      if (e.key === "ArrowDown") loadMore();
      const nodes = Array.from(list.querySelectorAll("a, .che-suggestion"));
      const i = nodes.indexOf(selected || document.activeElement);
      const next = e.key === "ArrowDown" ? Math.min(i + 1, nodes.length - 1) : i - 1;
      selected?.classList.remove("che-active");
      selected = nodes[next];
      if (e.target !== field) {
        (selected || field).focus();
        selected = null;
        return;
      }
      if (selected) {
        selected.id = "che-result-" + next;
        selected.classList.add("che-active");
        field.setAttribute("aria-activedescendant", selected.id);
        selected.scrollIntoView({ block: "nearest" });
      } else field.removeAttribute("aria-activedescendant");
    });
    document.addEventListener("pointerdown", (e) => {
      if (e.target === header && !panel.hidden) dismiss?.click();
      if (!host.contains(e.target)) close();
    });
    document.addEventListener("focusin", (e) => {
      if (!host.contains(e.target)) close();
    });
    (window.visualViewport || window).addEventListener("resize", fit);
    window.visualViewport?.addEventListener("scroll", fit);
    function openSearch(value, artist) {
      header.classList.add("header-search--visible");
      artistMode = artist;
      field.value = value;
      render();
      if (matchMedia("(pointer:fine)").matches) field.focus({ preventScroll: true });
    }
    if (CHE_REMEMBER_POSITION) {
      // El estado pertenece a esta entrada del historial, no a futuras búsquedas.
      list.addEventListener("click", (event) => {
        if (!event.target.closest("a") || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        const cheSearch = { value: field.value, artistMode, top: list.scrollTop, rendered };
        history.replaceState({ ...history.state, cheSearch }, "");
      });
      function restore(persisted) {
        const saved = history.state?.cheSearch;
        if (!saved) return;
        const state = { ...history.state };
        delete state.cheSearch;
        history.replaceState(state, "");
        if (persisted) {
          fit();
          return;
        }
        if (performance.getEntriesByType("navigation")[0]?.type !== "back_forward") return;
        openSearch(saved.value, saved.artistMode);
        const fragment = document.createDocumentFragment();
        while (rendered < Math.min(saved.rendered, hits.length)) appendBatch(fragment);
        list.append(fragment);
        fit();
        list.scrollTop = saved.top;
      }
      restore(false);
      window.addEventListener("pageshow", (event) => {
        if (event.persisted) restore(true);
      });
    }
    if (document.activeElement === field) render();
    const openArtist = (name) => openSearch(name, true);
    openArtist.hasOther = (name) => byArtist(name, location.pathname).hits.length > 0;
    onReady?.(openArtist);
  }
  if (window.jQuery) window.jQuery(() => setTimeout(mount, 0));
  else if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", mount, { once: true });
  else mount();
}
