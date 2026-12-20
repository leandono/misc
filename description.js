// Empretienda incluye una copia de la descripción para cada tamaño de pantalla.
function installCheDescription(openArtist) {
  const links = CHE_ARTIST_LINKS && typeof openArtist === "function";
  if (!CHE_PRODUCT_DESCRIPTION && !links) return;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  // La etiqueta y el valor pueden estar repartidos entre varios nodos de Quill.
  function textRange(row, start, end) {
    const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    let offset = 0;
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const next = offset + node.length;
      if (offset <= start && start < next) range.setStart(node, start - offset);
      if (end <= next) {
        range.setEnd(node, end - offset);
        return range;
      }
      offset = next;
    }
  }

  function leadIcon(row) {
    const buttons = row.querySelectorAll(".cc-artist");
    if (!buttons.length) return null;
    const icon = element("i", "fas fa-search cc-lead");
    icon.setAttribute("aria-hidden", "true");
    if (buttons.length === 1) {
      icon.style.cursor = "pointer";
      icon.addEventListener("click", () => buttons[0].click());
    }
    return icon;
  }

  function linkArtists(row, prefix) {
    const text = row.textContent;
    let cursor = prefix;
    for (const name of cheCreditNames(text.slice(prefix))) {
      const start = text.indexOf(name, cursor);
      if (start < 0 || !name) continue;
      cursor = start + name.length;
      if (openArtist.hasOther?.(name) === false) continue;
      const range = textRange(row, start, cursor);
      if (Array.from(row.querySelectorAll("a,button")).some(node => range.intersectsNode(node))) continue;

      const button = element("button", "cc-artist");
      button.type = "button";
      button.setAttribute("aria-label", "Buscar otros cómics de " + name);
      button.append(range.extractContents());
      button.addEventListener("click", () => openArtist(name));
      range.insertNode(button);
    }
  }

  const field = /^\s*(C[oó]mic|Año|Key issue|Gui[oó]n(?:,\s*portada y arte| y arte)?|Portada(?: y arte)?|Arte)\s*:\s*(?=\S)/i;
  for (const box of document.querySelectorAll(".product-vip__description")) {
    if (box.querySelector(".cc-info,.cc-artist")) continue;
    const rows = new Map();
    for (const row of box.querySelectorAll(":scope > p")) {
      const match = row.textContent.match(field);
      if (match) rows.set(row, match);
    }
    const labels = Array.from(rows.values(), match => match[1]);
    if (!labels.some(label => /^c[oó]mic$/i.test(label)) || labels.length < 2) continue;
    // Una etiqueta enlazada o con imágenes no se puede sustituir por texto plano.
    if (Array.from(rows).some(([row, match]) =>
      Array.from(row.querySelectorAll("a,button,img,svg")).some(node =>
        textRange(row, 0, match[0].length).intersectsNode(node)))) continue;

    if (links) {
      for (const [row, match] of rows) {
        if (/^(gui|portada|arte)/i.test(match[1])) {
          linkArtists(row, match[0].length);
          if (!CHE_PRODUCT_DESCRIPTION) {
            const icon = leadIcon(row);
            if (icon) {
              const range = textRange(row, 0, match[0].length);
              range.collapse(false);
              range.insertNode(icon);
            }
          }
        }
      }
    }
    if (!CHE_PRODUCT_DESCRIPTION) continue;

    const root = element("div", "cc-info");
    const grid = element("div", "cc-data");
    const heading = element("h3", "", "Ficha técnica");
    root.append(heading, grid);
    let state = false;
    let seenField = false;
    let hasKey = Array.from(rows.values()).some(match => /^key issue$/i.test(match[1]));
    for (const node of Array.from(box.childNodes)) {
      const match = rows.get(node);
      if (match) {
        seenField = true;
        const label = match[1];
        textRange(node, 0, match[0].length).deleteContents();
        const icon = leadIcon(node);
        if (icon) node.prepend(icon);
        if (/^key issue$/i.test(label)) {
          const key = element("div", "cc-key");
          key.append(element("h3", "", label), node);
          root.insertBefore(key, heading);
        } else {
          grid.append(element("span", "cc-meta", /^comic$/i.test(label) ? "Cómic" : label), node);
        }
        continue;
      }

      // Mantener las notas, imágenes, enlaces y demás contenido en su orden original.
      const text = node.textContent.trim();
      if (node.nodeName === "P" && !text && !node.querySelector(":not(br)")) continue;
      // Si no hay etiqueta "Key issue:", el párrafo inicial va directo arriba de la ficha técnica.
      if (!seenField && !hasKey && node.nodeName === "P" && text && !/^(Estado|Ver fotos|Todos los c[oó]mics)\b/i.test(text)) {
        const key = element("div", "cc-key");
        key.append(node);
        root.insertBefore(key, heading);
        hasKey = true;
        continue;
      }
      if (node.nodeName === "P" && !state && (text.search(cheConditionStart) === 0 || /^Ver fotos\b/i.test(text))) {
        root.append(element("h3", "cc-bound", "Estado del ejemplar"));
        state = true;
      }
      if (node.nodeName === "P" && /^Todos los c[oó]mics\b/i.test(text)) {
        const foot = element("div", "cc-foot");
        const icon = element("i", "fas fa-box");
        icon.setAttribute("aria-hidden", "true");
        foot.append(icon, node);
        root.append(foot);
      } else root.append(node);
    }
    box.replaceChildren(root);
  }

  if (!document.querySelector(".cc-info,.cc-artist") || document.getElementById("cc-description-css")) return;
  const css = element("style");
  css.id = "cc-description-css";
  css.textContent = `
.cc-info{font-family:Kanit,sans-serif;color:#17261f;font-size:16px;line-height:1.43;text-align:left;overflow-wrap:anywhere}
.cc-info p{margin:0}
.cc-info .cc-key{margin:0 0 23px;line-height:1.5;text-wrap:pretty}
.cc-info h3{font:700 19px/1.15 Kanit,sans-serif;color:#11291f;margin:0 0 7px}
.cc-info .cc-key h3{font-size:22px;color:#141414}
.cc-data{display:grid;grid-template-columns:fit-content(38%) minmax(0,1fr);gap:9px 16px;align-items:baseline;margin:12px 0 0}
.cc-meta{font-size:15px;color:#56655c;font-weight:400}
.product-vip__description .cc-artist{margin:0;padding:0;border:0;background:none;font:inherit;font-weight:500;cursor:pointer;text-align:left;max-width:100%;overflow-wrap:anywhere;text-decoration:underline;text-underline-offset:4px;text-decoration-color:#72a68e;color:#10553c}
.product-vip__description .cc-artist:hover{color:#0d3f27;text-decoration-thickness:2px}
.cc-lead{font-size:12px;margin-right:6px;color:#277450}
.cc-info h3.cc-bound{margin-top:23px}
.cc-foot{font-size:15px;color:#40584b;margin-top:15px;display:flex;align-items:baseline;gap:10px}
.cc-foot i{color:#1c694c}
@media(max-width:380px){.cc-data{gap:9px 12px}}
`;
  document.head.append(css);
}
