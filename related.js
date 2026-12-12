// Usar el estado de la ficha abierta aunque el catálogo todavía no se haya actualizado.
function installCheRelated(rows) {
  function mount() {
    const product = document.querySelector("section.product-vip");
    if (!product || document.querySelector("#che-related")) return;
    const sold = product.querySelector(".product-vip__out-of-stock");
    if (sold ? !CHE_SOLD_ALTERNATIVES : !CHE_RELATED_PRODUCTS) return;
    const url = document.querySelector('link[rel="canonical"]')?.href || location.href;
    const current = rows.find(row => row[1] === url.split(/[?#]/)[0].replace(/\/$/, ""));
    if (!current) return;
    const matches = cheRelated(rows, current, sold ? 3 : 4);
    // Reservar el tercer lugar de un agotado para otra tapa del personaje.
    if (sold && matches.length === 3 && !matches[2].cover) matches.pop();
    if (!matches.length) return;

    const style = document.createElement("style");
    style.textContent = `
#che-related{margin-top:32px;color:#0e211a;text-align:left}
#che-related h2{color:inherit;margin:0 0 16px;padding-left:10px;border-left:6px solid #50b732;font:inherit;font-weight:700;font-size:clamp(22px,2.2vw,29px);line-height:1.15}
#che-related .che-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:26px}
#che-related a{color:inherit;text-decoration:none;line-height:1.3;font-size:16px;overflow-wrap:anywhere}
#che-related img{display:block;width:100%;aspect-ratio:2/3;object-fit:contain;background:#f6f6f6;margin-bottom:10px}
#che-related strong{font-weight:500}
#che-related a:is(:hover,:focus-visible) strong{color:#10553c;text-decoration:underline}
#che-related b{display:block;margin-top:6px;font-weight:700;font-size:19px}
#che-related .che-artist{display:block;color:#485952;font-size:14px;margin:3px 0}
#che-related:not(.che-alternatives) a,#che-related:not(.che-alternatives) a>span{display:flex;flex-direction:column}
#che-related:not(.che-alternatives) a>span{flex:1}
#che-related:not(.che-alternatives) b{margin-top:auto;padding-top:6px}
#che-related small{display:block;color:#10553c;font-size:14px;font-weight:500;margin-top:2px}
@media(max-width:959px){
  #che-related .che-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:22px 16px}
  #che-related a{font-size:15px}
  #che-related b{font-size:17px}
}
#che-related.che-alternatives{margin-top:22px}
#che-related.che-alternatives h2{font-size:20px}
#che-related.che-alternatives .che-grid{grid-template-columns:minmax(0,1fr);gap:16px}
#che-related.che-alternatives a{display:grid;grid-template-columns:24% 1fr;align-items:center;gap:14px;font-size:15px}
#che-related.che-alternatives b{font-size:17px}
#che-related.che-alternatives img{margin:0}
`;
    const money = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS" });
    const section = document.createElement("section");
    section.id = "che-related";
    if (sold) section.className = "che-alternatives";
    const heading = document.createElement("h2");
    heading.textContent = sold ? "Alternativas en stock" : "Cómics relacionados";
    const grid = document.createElement("div");
    grid.className = "che-grid";
    for (const { row: [title, href, image, , price], artist, cover: subject } of matches) {
      const card = document.createElement("a");
      card.href = href;
      const cover = document.createElement("img");
      cover.alt = "";
      cover.loading = "lazy";
      cover.decoding = "async";
      cover.fetchPriority = "low";
      cover.src = image;
      const copy = document.createElement("span");
      const name = document.createElement("strong");
      name.textContent = title;
      const amount = document.createElement("b");
      amount.textContent = money.format(price);
      copy.append(name);
      if (artist || (subject && !title.toLowerCase().includes(subject.toLowerCase()))) {
        const credit = document.createElement("span");
        credit.className = "che-artist";
        credit.textContent = subject ? subject + " en tapa" : "Artista en común · " + artist;
        copy.append(credit);
      }
      copy.append(amount);
      if (CASH_DISCOUNT_SHOW && CASH_DISCOUNT > 0) {
        const transfer = document.createElement("small");
        transfer.textContent = money.format(cheCashAmount(price, CASH_DISCOUNT)) + " por\u00a0transferencia";
        copy.append(transfer);
      }
      card.append(cover, copy);
      grid.append(card);
    }
    section.append(heading, grid);
    document.head.append(style);
    if (sold) (product.querySelector("#che-restock") || sold).after(section);
    else product.append(section);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount, { once: true });
  else mount();
}
