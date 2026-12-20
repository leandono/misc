// Configuración de la tienda. true activa Che Comics y false conserva Empretienda.
var CHE_SEARCH_ENABLED = true;
var CHE_SEARCH_SPANISH = true;
var CHE_SEARCH_SUGGESTIONS = true;
var CHE_RELATED_PRODUCTS = true;
var CHE_SOLD_ALTERNATIVES = true;
var CHE_SOLD_PREORDER_LINK = true;
var CHE_PRODUCT_DESCRIPTION = true;
var CHE_PRODUCT_JSONLD = true;
var CHE_ARTIST_LINKS = true;
var CHE_CATEGORY_FADE = true;
var CHE_CONTEXT_WHATSAPP = true;
var CHE_RESTOCK_WHATSAPP = true;
var CHE_REMEMBER_POSITION = true;
var CHE_CONTINUE_LATEST = true;
var CHE_DESKTOP_INFO_RIGHT = true;
var CART_TRANSFER_NOTE_SHOW = true;
var CASH_DISCOUNT = 20;
var CASH_DISCOUNT_SHOW = true;
var CASH_TEXT = "OFF transferencia";
var INSTALLMENTS_SHOW = true;
var INSTALLMENTS_ALT_SHOW = false;
var INSTALLMENTS_ALT_NUMBER = 3;
var FREE_SHIPPING_MIN = 30000;
var FREE_SHIPPING_SHOW = false;
var PREORDERS_ENABLED = true;
var PREORDERS_URL = "https://preventas.checomics.com.ar/";
var PREORDERS_BADGE_ENABLED = false;
var PREORDERS_BADGE_HTML =
  '<span class="preorders-badge" style="margin-left: 4px; padding: 2px 5px; border-radius: 4px; background: #d92d20; color: #fff; font-size: 10px; font-weight: 700; line-height: 1; vertical-align: middle;">NUEVO!</span>';

// El generador usa el mismo valor que queda publicado en el JS.
if (typeof window === "undefined" && typeof module !== "undefined") {
  module.exports = { CHE_SEARCH_ENABLED };
}

// El precio vigente ya incluye la oferta. Redondear una sola vez a centavos.
function cheCashAmount(price, discount) {
  const cents = Math.round(price * 100);
  return Math.round((cents * (100 - discount)) / 100) / 100;
}

if (
  typeof jQuery !== "undefined" &&
  typeof Intl === "object" &&
  typeof Intl.NumberFormat !== "undefined"
) {
  jQuery(document).ready(function () {
    var formatter = new Intl.NumberFormat("es-AR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    // En oferta, el último importe es el precio actual y el primero está tachado.
    function currentPrice(text) {
      var amount = (text.match(/\$[\s\d.]+,\d{2}/g) || []).pop();
      return amount ? Number(amount.replace(/[$\s.]/g, "").replace(",", ".")) : NaN;
    }

    var appendCashDiscount = function (
      mainSelector,
      priceSelector,
      priceAdditionalSelector,
      mediaSelector,
      textDiscount,
    ) {
      var main = jQuery(mainSelector);
      var priceAdditional = main.find(priceAdditionalSelector);
      if (
        priceAdditional.find(".checomics-cash-discount").length ||
        priceAdditional.text().includes(CASH_TEXT)
      ) {
        return;
      }

      var amount = currentPrice(main.find(priceSelector).text());
      if (CASH_DISCOUNT > 0 && Number.isFinite(amount)) {
        var priceCash = cheCashAmount(amount, CASH_DISCOUNT);
        priceAdditional.append(
          `<span class="checomics-cash-discount">${
            INSTALLMENTS_SHOW ? "o " : ""
          }$${formatter.format(priceCash)} ${textDiscount}</span>`,
        );

        if (FREE_SHIPPING_SHOW && priceCash >= FREE_SHIPPING_MIN) {
          main
            .find(mediaSelector)
            .append(
              "<span class='products-free-shipping'>Incluye envío gratis</span>",
            );
        }
      }
    };

    // Product
    var priceProductWrap = ".product-vip__price";
    var priceProduct = ".product-vip__price-value";
    var priceProductCard = ".product-vip__promo-installments";

    if (
      INSTALLMENTS_ALT_SHOW &&
      jQuery(priceProductCard).length === 0 &&
      jQuery(priceProduct).length
    ) {
      var amount = currentPrice(jQuery(priceProduct).text());
      if (INSTALLMENTS_ALT_NUMBER > 1 && Number.isFinite(amount)) {
        var priceCard = Math.round((amount / INSTALLMENTS_ALT_NUMBER) * 100) / 100;
        jQuery(priceProductWrap).after(
          `<p class="product-vip__promo-installments text--primary">
            <i class="far fa-credit-card"></i>
            <span class="product-vip__promo-installments-value"><strong>${INSTALLMENTS_ALT_NUMBER}</strong> cuotas sin interés de <strong>$${formatter.format(priceCard)}</strong></span>
          </p>`,
        );
      }
    }

    if (CASH_DISCOUNT_SHOW) {
      function addPrices(root, prefix) {
        var item = "." + prefix + "__product";
        jQuery(root).find(item + "-wrapper").addBack(item + "-wrapper").each(function () {
          appendCashDiscount(
            this,
            item + "-price",
            item + "-additional",
            item + "-media",
            `<span style="display:inline-block">(${CASH_DISCOUNT}%\u00a0${CASH_TEXT})</span>`,
          );
        });
      }
      addPrices(document, "block-products-feed");
      addPrices(document, "block-products-set");
      addPrices(document, "products-feed");

      // Empretienda agrega las tandas de «Ver más» a la grilla.
      document.querySelectorAll(".products-feed__products").forEach(function (grid) {
        new MutationObserver(function (changes) {
          for (const change of changes) {
            for (const node of change.addedNodes) {
              if (node.nodeType === 1) addPrices(node, "products-feed");
            }
          }
        }).observe(grid, { childList: true });
      });
    }

    // Preorders Navbar
    var preordersDesktopSelector =
      '.header-menu__desktop-list:first-child a[href="' + PREORDERS_URL + '"]';
    var preordersMobileSelector =
      '.mobile-menu-sidenav__list-item a[href="' + PREORDERS_URL + '"]';
    var preordersMobileHeaderSelector =
      ".header-menu__mobile .mobile__hamburger .mobile__hamburger-btn";
    var updatePreordersBadge = function (selector) {
      var link = jQuery(selector);
      if (PREORDERS_BADGE_ENABLED) {
        if (!link.find(".preorders-badge").length) {
          link.append(PREORDERS_BADGE_HTML);
        }
      } else {
        link.find(".preorders-badge").remove();
      }
    };

    if (PREORDERS_ENABLED) {
      if (!jQuery(preordersDesktopSelector).length) {
        jQuery(".header-menu__desktop-list:first-child").append(
          `<li class="desktop-list__item text--primary"><a href="${PREORDERS_URL}" target="_self" class="desktop-list__link">PREVENTAS</a></li>`,
        );
      }
      updatePreordersBadge(preordersDesktopSelector);

      if (!jQuery(preordersMobileSelector).length) {
        var mobilePreordersHtml = `<li class="mobile-menu-sidenav__list-item"><a href="${PREORDERS_URL}" target="_self" class="mobile-menu-sidenav__item-link">Preventas</a></li>`;
        var mobileComicsItem = jQuery(
          '.mobile-menu-sidenav__list > .mobile-menu-sidenav__list-item > a[href$="/productos"]',
        )
          .first()
          .parent("li");
        if (mobileComicsItem.length) {
          mobileComicsItem.after(mobilePreordersHtml);
        } else {
          jQuery(".mobile-menu-sidenav__list-item--divider").before(mobilePreordersHtml);
        }
      }
      updatePreordersBadge(preordersMobileSelector);

      jQuery(preordersMobileHeaderSelector).css({
        display: "inline-block",
        position: "relative",
      });
      jQuery(".header-menu__mobile-logo-wrapper").css({
        marginLeft: "auto",
        marginRight: "8px",
        flexShrink: "0",
      });
      jQuery(preordersMobileHeaderSelector).css({
        padding: "10px 10px 10px 0",
      });
      updatePreordersBadge(preordersMobileHeaderSelector);
      jQuery(preordersMobileHeaderSelector)
        .find(".preorders-badge")
        .css({
          position: "absolute",
          top: "-8px",
          right: "-8px",
          left: "auto",
          marginLeft: "0",
          transform: "none",
          whiteSpace: "nowrap",
          zIndex: "1",
        });
    } else {
      jQuery('a[href="' + PREORDERS_URL + '"]')
        .parent("li")
        .hide();
      jQuery(preordersMobileHeaderSelector)
        .find(".preorders-badge")
        .remove();
      updatePreordersBadge(preordersDesktopSelector);
      updatePreordersBadge(preordersMobileSelector);
    }
  });

  // Checkout
  if (INSTALLMENTS_SHOW) {
    setInterval(function () {
      if (
        jQuery(".checkout__payment-result-list").is(":visible") &&
        jQuery(".installments-extra").length === 0
      ) {
        jQuery(
          ".checkout__payment-result-list li:first-child .checkout__payment-result-item-info-title-highlight-wrapper",
        ).before(
          `<span class="checkout__payment-result-item-info-title-sub installments-extra"> (hasta ${INSTALLMENTS_ALT_NUMBER} cuotas sin interés) </span>`,
        );
      }
    }, 1000);
  }
}
