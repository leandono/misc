// Usar la etiqueta de Empretienda. No copiar la consulta, el título ni URLs de pedidos.
function cheTrack(name) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  const origin = window.location?.origin;
  if (origin !== "https://www.checomics.com.ar" && origin !== "https://checomics.com.ar") return;
  try {
    const { pathname } = window.location;
    const canonical = typeof document !== "undefined" && document.querySelector("section.product-vip")
      ? document.querySelector('link[rel="canonical"]')?.href
      : null;
    const publicPath = ["/", "/productos", "/search"].includes(pathname) ? pathname : "/[oculto]";
    window.gtag("event", name, {
      send_to: "G-H7RZFG24QP",
      page_location: origin + (canonical ? new URL(canonical).pathname : publicPath),
      page_referrer: "",
      page_title: "Che Comics",
    });
  } catch {
    // Una etiqueta bloqueada no debe interrumpir el pedido.
  }
}

function cheSearchMeasurement() {
  let timer;
  let pending = null;
  function flush() {
    clearTimeout(timer);
    if (pending === null) return;
    cheTrack("stock_search");
    if (!pending) cheTrack("stock_search_empty");
    pending = null;
  }
  return {
    update(hasResults) {
      clearTimeout(timer);
      pending = hasResults;
      if (pending !== null) timer = setTimeout(flush, 800);
    },
    flush,
  };
}

if (typeof document !== "undefined" && document.addEventListener) {
  const clicks = [
    [".search-bar-open", "stock_search_open"],
    ["#che-restock", "stock_restock_click"],
    ["#che-related.che-alternatives a", "stock_alternative_select"],
    ["#che-related a", "stock_related_select"],
    ["#che-sold-preorder a", "stock_series_click"],
    ["#che-preorders-widget a", "stock_widget_click"],
  ];
  document.addEventListener("click", (event) => {
    const match = clicks.find(([selector]) => event.target.closest?.(selector));
    if (match) cheTrack(match[1]);
  }, true);
  document.addEventListener("submit", (event) => {
    if (event.target.id === "add_to_cart-form") cheTrack("stock_cart_intent");
  }, true);
  function measureProduct() {
    const product = document.querySelector("section.product-vip");
    if (!product) return;
    if (product.querySelector(".product-vip__out-of-stock")) cheTrack("stock_view_sold");
    else if (product.querySelector("#add_to_cart-form")) cheTrack("stock_view_available");
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", measureProduct, { once: true });
  else measureProduct();
}
