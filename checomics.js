// Cash price
if (
  typeof jQuery !== "undefined" &&
  typeof Intl === "object" &&
  typeof Intl.NumberFormat !== "undefined"
) {
  var CASH_DISCOUNT = 20;
  var CASH_TEXT = "OFF transferencia";
  var CASH_DISCOUNT_SHOW = true;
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

  jQuery(document).ready(function () {
    var getPriceCash = function (discount, priceStr) {
      if (
        discount &&
        priceStr &&
        priceStr.startsWith("$") &&
        priceStr.includes(",")
      ) {
        var price = priceStr
          .replace("$", "")
          .replace(/\./g, "")
          .replace(",", ".");
        var priceInt = parseFloat(price);
        var discount = priceInt * (discount / 100);
        var priceCash = priceInt - discount;
        var formatter = new Intl.NumberFormat("es-AR", {
          style: "decimal",
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
        return {
          str: formatter.format(priceCash).trim(),
          int: priceCash,
        };
      }
    };

    var getPriceCard = function (installments, priceStr) {
      if (
        installments > 1 &&
        priceStr &&
        priceStr.startsWith("$") &&
        priceStr.includes(",")
      ) {
        var price = priceStr
          .replace("$", "")
          .replace(/\./g, "")
          .replace(",", ".");
        var priceInt = parseFloat(price);
        var priceCard = Math.round((priceInt / installments) * 100) / 100;
        var formatter = new Intl.NumberFormat("es-AR", {
          style: "decimal",
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
        return {
          str: formatter.format(priceCard).trim(),
          int: priceCard,
        };
      }
    };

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

      var priceStr = main.find(priceSelector).text().trim();
      // Get the last price shown
      priceStr = priceStr
        ? (priceStr.match(/\$\d+(\.\d{3})*,\d{2}/g) || []).pop()
        : "";
      var priceCash = getPriceCash(CASH_DISCOUNT, priceStr);

      if (priceCash) {
        priceAdditional.append(
          `<span class="checomics-cash-discount">${
            INSTALLMENTS_SHOW ? "o " : ""
          }$${priceCash.str} ${textDiscount}</span>`,
        );

        if (FREE_SHIPPING_SHOW && priceCash.int >= FREE_SHIPPING_MIN) {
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
    var priceProductTransfer = ".product-vip__promo-transfer-value";
    if (
      CASH_DISCOUNT_SHOW &&
      jQuery(priceProduct).length &&
      jQuery(priceProductTransfer).length
    ) {
      var priceSelector = jQuery(priceProduct).has("del").length
        ? jQuery(priceProduct).clone().find("del").remove().end()
        : jQuery(priceProduct);
      var priceStr = priceSelector.text().trim();
      var priceCash = getPriceCash(CASH_DISCOUNT, priceStr);
      if (
        priceCash &&
        !jQuery(priceProductTransfer).find(".checomics-product-cash").length
      ) {
        jQuery(priceProductTransfer).append(
          ' <strong class="checomics-product-cash">$' +
            priceCash.str +
            "</strong>",
        );
      }
    }

    var priceProductCard = ".product-vip__promo-installments";

    if (
      INSTALLMENTS_ALT_SHOW &&
      jQuery(priceProductCard).length === 0 &&
      jQuery(priceProduct).length
    ) {
      var priceSelector = jQuery(priceProduct).has("del").length
        ? jQuery(priceProduct).clone().find("del").remove().end()
        : jQuery(priceProduct);
      var priceStr = priceSelector.text().trim();
      var priceCard = getPriceCard(INSTALLMENTS_ALT_NUMBER, priceStr);
      if (priceCard) {
        jQuery(priceProductWrap).after(
          `<p class="product-vip__promo-installments text--primary">
            <i class="far fa-credit-card"></i>
            <span class="product-vip__promo-installments-value"><strong>${INSTALLMENTS_ALT_NUMBER}</strong> cuotas sin interés de <strong>$${priceCard.str}</strong></span>
          </p>`,
        );
      }
    }

    // Home
    var homeItems = ".block-products-feed__product-wrapper";
    var homePrice = ".block-products-feed__product-price";
    var homePriceAdditional = ".block-products-feed__product-additional";
    var homeItemsMedia = ".block-products-feed__product-media";
    if (CASH_DISCOUNT_SHOW && jQuery(homeItems).length) {
      jQuery(homeItems).each(function () {
        appendCashDiscount(
          this,
          homePrice,
          homePriceAdditional,
          homeItemsMedia,
          `(${CASH_DISCOUNT}% ${CASH_TEXT})`,
        );
      });
    }

    // Sale Home
    var homeSaleItems = ".block-products-set__product-wrapper";
    var homeSalePrice = ".block-products-set__product-price";
    var homeSalePriceAdditional = ".block-products-set__product-additional";
    var homeSaleItemsMedia = ".block-products-set__product-media";
    if (CASH_DISCOUNT_SHOW && jQuery(homeSaleItems).length) {
      jQuery(homeSaleItems).each(function () {
        appendCashDiscount(
          this,
          homeSalePrice,
          homeSalePriceAdditional,
          homeSaleItemsMedia,
          `(${CASH_DISCOUNT}% ${CASH_TEXT})`,
        );
      });
    }

    // Products
    var productsItems = ".products-feed__product-wrapper";
    var productsPrice = ".products-feed__product-price";
    var productsPriceAdditional = ".products-feed__product-additional";
    var productsItemsMedia = ".products-feed__product-media";
    if (CASH_DISCOUNT_SHOW && jQuery(productsItems).length) {
      setInterval(function () {
        jQuery(productsItems).each(function () {
          var productsPriceAdditionalText = jQuery(this)
            .find(productsPriceAdditional)
            .text()
            .trim();
          if (!productsPriceAdditionalText.includes(CASH_TEXT)) {
            appendCashDiscount(
              this,
              productsPrice,
              productsPriceAdditional,
              productsItemsMedia,
              `(${CASH_DISCOUNT}% ${CASH_TEXT})`,
            );
          }
        });
      }, 1000);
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
        jQuery(".mobile-menu-sidenav__list-item--divider").before(
          `<li class="mobile-menu-sidenav__list-item"><a href="${PREORDERS_URL}" target="_self" class="mobile-menu-sidenav__item-link">Preventas</a></li>`,
        );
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

// // Fix ML
// function get_mercadopago_installments(callback) {
//   if (medios_pago.mercadopago) {
//     var installments = {
//       2: {
//         setup: false,
//         free: [],
//       },

//       3: {
//         setup: false,
//         free: [],
//       },

//       6: {
//         setup: false,
//         free: [],
//       },

//       9: {
//         setup: false,
//         free: [],
//       },

//       12: {
//         setup: false,
//         free: [],
//       },

//       18: {
//         setup: false,
//         free: [],
//       },

//       24: {
//         setup: false,
//         free: [],
//       },
//     };

//     Mercadopago.setPublishableKey(medios_pago.mercadopago_public_key);
//     Mercadopago.getInstallments(
//       {
//         bin: "480543",
//         amount: s_producto.precio,
//       },

//       function (status, response_b) {
//         if (status === 200) {
//           if (response_b.length) {
//             response_b[0].payer_costs.forEach(function (item) {
//               if (item.installment_rate === 0 && item.installments > 1) {
//                 installments[item.installments.toString()].setup = true;
//               }
//             });

//             return callback(false, installments);
//           } else {
//             return callback(false, installments);
//           }
//         } else {
//           return callback(false, installments);
//         }
//       }
//     );
//   } else {
//     return callback(false, null);
//   }
// }
