// Comportamiento de la tienda independiente del buscador elegido.
function installCheRestock(context) {
  if (!CHE_RESTOCK_WHATSAPP && !context) return;
  const chat = document.querySelector('.chat a[href^="https://wa.me/"]');
  const title = document.querySelector(".product-vip__title")?.textContent.trim();
  if (!chat || !title) return;
  const url = new URL(chat.href);
  if (!/^\/\d+\/?$/.test(url.pathname)) return;
  const link = document.querySelector('link[rel="canonical"]')?.href || location.origin + location.pathname;
  if (context) {
    url.searchParams.set("text", `¡Hola! Tengo una consulta sobre este cómic.\n\n*${title}*\n\n${link}`);
    chat.href = url.href;
  }
  const sold = CHE_RESTOCK_WHATSAPP && document.querySelector(".product-vip .product-vip__out-of-stock");
  if (!sold || document.querySelector("#che-restock")) return;
  url.searchParams.set("text", `¡Hola! 👋 Me interesa este cómic y vi que está agotado.

*${title}*

¿Me avisarías si lo volvés a conseguir?

${link}`);
  const button = document.createElement("a");
  button.id = "che-restock";
  button.href = url.href;
  button.target = "_blank";
  button.rel = "noopener noreferrer";
  const label = "Avisame si vuelve a ingresar";
  button.setAttribute("aria-label", label + " por WhatsApp");
  const icon = document.createElement("i");
  icon.className = "fab fa-whatsapp";
  icon.setAttribute("aria-hidden", "true");
  button.append(icon, label);
  sold.after(button);
}

function moveCheDesktopInfo() {
  if (typeof CHE_DESKTOP_INFO_RIGHT !== "undefined" && !CHE_DESKTOP_INFO_RIGHT) return;
  const left = document.querySelector(".header-menu__desktop > .uk-flex-left");
  const right = document.querySelector(".header-menu__desktop > .uk-flex-right");
  if (!left || !right) return;
  const info = Array.from(left.children).find((item) => {
    const label = item.querySelector(":scope > a")?.textContent || "";
    return label.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase() === "informacion";
  });
  if (info) {
    info.dataset.cheInfoNav = "";
    right.prepend(info);
  }
}

if (typeof document !== "undefined") moveCheDesktopInfo();

if (typeof jQuery !== "undefined") jQuery(function () {
  moveCheDesktopInfo();
  const css = document.createElement("style");
  css.textContent = `
#products_feed-btn{min-width:176px;height:auto;min-height:44px;padding-inline:20px}
#product_order{padding-right:30px}
.header-menu .uk-flex-right [data-che-info-nav] .nav.first{left:0;right:auto}
@media(max-width:639px){
  .category-feed__head>div:has(.field--product_order){width:100%;max-width:240px}
  .category-feed__head:has(#filter-btn)>div:has(.field--product_order){width:calc(100% - 120px)}
  .category-feed__head>div:has(#filter-btn){width:120px}
  #filter-btn{padding-inline:4px}
}
@media(max-width:359px){
  .category-feed__head:has(#filter-btn)>div:has(.field--product_order){width:calc(100% - 110px)}
  .category-feed__head>div:has(#filter-btn){width:110px}
  #product_order{padding-left:6px}
  .mobile__actions a[uk-toggle*="cart-sidenav"]{white-space:nowrap}
}
@media(min-width:640px){
  .category-feed__head>div:has(.field--product_order){width:250px}
  .category-feed__head>div:has(.breadcrumb){width:calc(100% - 250px)}
}
#che-restock{display:flex;align-items:center;justify-content:center;gap:8px;box-sizing:border-box;margin-top:10px;padding:10px 8px;min-height:46px;border:1px solid #10553c;border-radius:10px;background:#137649;color:#fff;text-decoration:none;font-size:clamp(15px,4vw,17px);line-height:1.25;font-weight:500;text-align:center}
#che-restock i{font-size:21px}
#che-restock:hover,#che-restock:focus-visible{background:#10553c;color:#fff}
#che-restock:focus-visible{outline:2px solid #10553c;outline-offset:3px}
.che-cart-note{padding:10px 12px;background:#edf6ef;color:#164b36;font-size:14px;line-height:1.35;text-align:left}
.che-cart-note>div{display:block;font-size:15px;margin-bottom:2px}
`;
  document.head.append(css);
  installCheRestock(CHE_CONTEXT_WHATSAPP);

  const categories = CHE_CATEGORY_FADE && document.querySelector(".block-categories-carrousel");
  if (categories && typeof IntersectionObserver !== "undefined") {
    // UIkit mueve la lista con transform. El degradado visual se define en el CSS de la tienda.
    let edges, currentSlider, currentLinks;
    function refresh(slider, links) {
      const bounds = slider.getBoundingClientRect();
      let left = false, right = false;
      for (const link of links) {
        const rect = link.getBoundingClientRect();
        if (!rect.width) continue;
        if (rect.left < bounds.left - 1) left = true;
        if (rect.right > bounds.right + 1) right = true;
      }
      if (left || right) slider.dataset.cheFade = left && right ? "both" : left ? "left" : "right";
      else delete slider.dataset.cheFade;
    }
    const update = () => currentSlider && refresh(currentSlider, currentLinks);
    function bindSlider() {
      edges?.disconnect();
      currentSlider = categories.querySelector(".block-categories-carrousel__slider-container");
      if (!currentSlider) return;
      currentLinks = currentSlider.querySelectorAll("ul a");
      edges = new IntersectionObserver(update,
        { root: currentSlider, rootMargin: "0px 1px", threshold: [0, 1] });
      currentLinks.forEach(link => edges.observe(link));
      update();
    }
    bindSlider();
    categories.addEventListener("transitionend", update);
    categories.addEventListener("touchend", () => requestAnimationFrame(update), { passive: true });
    window.addEventListener("resize", update);
    new MutationObserver(bindSlider).observe(categories, { childList: true, subtree: true });
  }

  const cart = document.querySelector("#cart-sidenav .cart-sidenav__content");
  if (cart && CART_TRANSFER_NOTE_SHOW && CASH_DISCOUNT_SHOW && CASH_DISCOUNT > 0) {
    const note = document.createElement("li");
    note.className = "che-cart-note";
    const title = document.createElement("div");
    const benefit = document.createElement("strong");
    benefit.textContent = CASH_DISCOUNT + "% OFF pagando por transferencia";
    title.append("Tenés ", benefit);
    note.append(title, "Seleccioná Transferencia como medio de pago al finalizar tu compra.");
    function showNote() {
      const subtotal = cart.querySelector(".cart-sidenav__item--detail .cart-sidenav__detail-price")
        ?.closest(".cart-sidenav__item");
      if (!subtotal || !cart.querySelector(".cart-sidenav__product-price")) note.remove();
      else if (subtotal.nextElementSibling !== note) subtotal.after(note);
    }
    showNote();
    new MutationObserver(showNote).observe(cart, { childList: true });
  }

  // Sólo seguir desde la portada si coincide la tanda completa, en el mismo orden.
  const latestKey = "che.latest";
  if (CHE_CONTINUE_LATEST && location.pathname === "/") {
    const link = document.querySelector(".block-products-feed__actions a.block-products-feed__btn-load");
    link?.addEventListener("click", (event) => {
      if (link.origin !== location.origin || link.pathname !== "/productos") return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
      const section = link.closest(".block-products-feed");
      const urls = Array.from(section.querySelectorAll(".block-products-feed__product-name a"), a => a.pathname);
      try {
        sessionStorage.setItem(latestKey, JSON.stringify({ urls, time: Date.now() }));
      } catch { /* Si se bloquea el almacenamiento, se mantiene el enlace original. */ }
    });
  }

  const grid = document.querySelector(".products-feed__products");
  if (!grid) return;
  const more = document.querySelector("#products_feed-btn");
  const order = document.querySelector("#product_order");
  const cards = () => grid.querySelectorAll(".products-feed__product-wrapper");
  const path = card => card.querySelector(".products-feed__product-name a")?.pathname;
  if (more) {
    more.dataset.label = "Ver más cómics";
    more.textContent = more.dataset.label;
  }

  const back = performance.getEntriesByType("navigation")[0]?.type === "back_forward";
  const previous = CHE_REMEMBER_POSITION && back && history.state?.cheGrid;
  if (CHE_REMEMBER_POSITION) {
    window.addEventListener("pagehide", () => {
      const products = cards();
      const anchor = Array.from(products).find(el => el.getBoundingClientRect().bottom > 0);
      if (!products.length) return;
      const cheGrid = { count: products.length, order: order?.value, y: scrollY,
        path: anchor && path(anchor), offset: anchor?.getBoundingClientRect().top };
      history.replaceState({ ...history.state, cheGrid }, "");
    });
  }

  function fromHome() {
    if (!CHE_CONTINUE_LATEST || location.pathname !== "/productos" || location.search || back) return false;
    try {
      const saved = JSON.parse(sessionStorage.getItem(latestKey));
      sessionStorage.removeItem(latestKey);
      const products = cards();
      return saved && Date.now() - saved.time < 30000 && products.length > 0 &&
        saved.urls.length === products.length && saved.urls.every((url, i) => url === path(products[i]));
    } catch { return false; }
  }

  // Usar el paginador de Empretienda para mantener precios, stock, filtros y carruseles.
  function loadBatch(action) {
    return new Promise(resolve => {
      const observer = new MutationObserver(() => {
        if (cards().length) finish(true);
      });
      function finish(ok) {
        clearTimeout(timer);
        observer.disconnect();
        resolve(ok);
      }
      const timer = setTimeout(() => finish(false), 10000);
      observer.observe(grid, { childList: true });
      action();
    });
  }

  async function resume() {
    const firstNew = fromHome() ? cards().length : 0;
    if (!firstNew && !previous) return;
    const target = firstNew ? firstNew + 1 : previous.count;
    const events = new AbortController();
    const stop = () => events.abort();
    for (const type of ["pointerdown", "touchstart", "wheel", "keydown", "pagehide"]) {
      window.addEventListener(type, stop, { signal: events.signal, passive: true });
    }
    try {
      const originalOrder = order?.querySelector("option[selected]")?.value ?? order?.options[0]?.value;
      if (previous && order && previous.order != null && previous.order !== originalOrder) {
        order.value = previous.order;
        if (!await loadBatch(() => order.dispatchEvent(new Event("change", { bubbles: true })))) return;
      }
      while (cards().length < target && !events.signal.aborted) {
        if (!more || more.disabled || !more.offsetWidth) break;
        const before = cards().length;
        if (!await loadBatch(() => more.click()) || cards().length <= before) break;
      }
      await new Promise(requestAnimationFrame);
      if (events.signal.aborted) return;
      const products = cards();
      if (firstNew) {
        const card = products[firstNew];
        if (!card) return;
        const menuHeight = document.querySelector(".header-menu")?.offsetHeight || 0;
        card.querySelector("a")?.focus({ preventScroll: true });
        window.scrollTo(0, scrollY + card.getBoundingClientRect().top - menuHeight - 16);
      } else {
        const anchor = Array.from(products).find(el => path(el) === previous.path);
        window.scrollTo(0, anchor ? scrollY + anchor.getBoundingClientRect().top - previous.offset : previous.y);
      }
    } finally {
      stop();
    }
  }
  setTimeout(resume, 0);
});
