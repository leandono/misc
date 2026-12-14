;(() => {
  if (typeof document === "undefined" || typeof location === "undefined") return;
  const route = location.pathname.replace(/\/$/, "");
  if (route !== "/preguntas-frecuentes" && route !== "/sobre-che-comics") return;

  function create(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  }

  function buildFaq(source) {
    const faq = create("div", "che-faq");
    const tabs = create("div", "che-faq-tabs");
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", "Temas de preguntas frecuentes");
    faq.append(tabs);
    const panels = [];
    let panel, answer;

    // Empretienda conserva los H2 y H3 al pegar con formato.
    // Si la estructura no coincide, se mantiene el contenido del editor.
    for (const block of source.children) {
      const title = block.textContent.trim();
      if (!title && !block.querySelector("img")) continue;
      if (block.tagName === "H2") {
        if (panel && !answer?.childElementCount) return null;
        const index = panels.length + 1;
        const button = create("button", "", title);
        button.type = "button";
        button.id = "che-faq-tab-" + index;
        button.setAttribute("role", "tab");
        panel = create("section", "che-faq-panel");
        panel.id = "che-faq-panel-" + index;
        panel.setAttribute("role", "tabpanel");
        panel.setAttribute("aria-labelledby", button.id);
        button.setAttribute("aria-controls", panel.id);
        tabs.append(button);
        faq.append(panel);
        const heading = create("div", "che-faq-heading");
        const toggle = create("button", "che-faq-toggle", "Abrir todas");
        toggle.type = "button";
        heading.append(create("h2", "", title), toggle);
        panel.append(heading);
        const group = { panel, button, toggle };
        panels.push(group);
        button.addEventListener("click", () => select(group));
        toggle.addEventListener("click", () => {
          const open = !!group.panel.querySelector("details:not([open])");
          for (const item of group.panel.querySelectorAll("details")) item.open = open;
          updateToggle(group);
        });
        panel.addEventListener("toggle", () => updateToggle(group), true);
        answer = null;
      } else if (block.tagName === "H3") {
        if (!panel || (answer && !answer.childElementCount)) return null;
        const item = create("details");
        answer = create("div", "che-faq-answer");
        item.append(create("summary", "", title), answer);
        panel.append(item);
      } else {
        if (!answer || block.querySelector("h2,h3")) return null;
        answer.append(block.cloneNode(true));
      }
    }
    if (panels.length < 2 || !answer?.childElementCount) return null;

    function updateToggle({ panel, toggle, button }) {
      toggle.textContent = panel.querySelector("details:not([open])")
        ? "Abrir todas"
        : "Cerrar todas";
      toggle.setAttribute("aria-label", toggle.textContent + " las respuestas de " + button.textContent);
    }

    function select(group) {
      for (const item of panels) {
        const active = item === group;
        item.button.setAttribute("aria-selected", String(active));
        item.button.tabIndex = active ? 0 : -1;
        item.panel.hidden = !active;
      }
    }

    tabs.addEventListener("keydown", event => {
      const index = panels.findIndex(({ button }) => button === event.target);
      if (index === -1) return;
      let next;
      switch (event.key) {
        case "ArrowLeft": case "ArrowUp":
          next = (index + panels.length - 1) % panels.length;
          break;
        case "ArrowRight": case "ArrowDown":
          next = (index + 1) % panels.length;
          break;
        case "Home": next = 0; break;
        case "End": next = panels.length - 1; break;
        default: return;
      }
      event.preventDefault();
      select(panels[next]);
      panels[next].button.focus();
    });
    const slug = text => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    function selectFromHash() {
      let raw = location.hash.slice(1);
      try { raw = decodeURIComponent(raw); } catch { /* Conservar hash literal si está mal codificado. */ }
      const key = slug(raw);
      if (!key) return false;
      const match = panels.find(({ button }) => {
        const tab = slug(button.textContent);
        return tab === key || tab.split("-").includes(key);
      });
      if (match) select(match);
      return Boolean(match);
    }

    for (const group of panels) updateToggle(group);
    if (!selectFromHash()) select(panels[0]);
    if (typeof window !== "undefined") window.addEventListener("hashchange", selectFromHash);
    return faq;
  }

  function formatAbout(source) {
    const blocks = Array.from(source.children);
    const photo = blocks.findIndex(el => el.tagName === "P" && el.querySelector("img"));
    const nextHeading = blocks.findIndex(el => el.tagName === "H2");
    if (photo < 1 || nextHeading <= photo) return;
    const story = create("div", "che-about-story");
    const intro = create("div", "che-about-intro");
    const figure = create("figure", "che-about-photo");
    const history = create("div", "che-about-history");
    const rest = create("div", "che-about-rest");
    story.append(intro, figure, history);
    const img = blocks[photo].querySelector("img");
    img.alt = "Mis dos primeros cómics. Batman #40 y #41 de Ediciones Zinco.";
    figure.append(img);
    for (const [index, block] of blocks.entries()) {
      if (index === photo || (!block.textContent.trim() && !block.querySelector("img"))) continue;
      if (index < photo) intro.append(block);
      else if (index < nextHeading) history.append(block);
      else rest.append(block);
    }
    const link = create("a", "che-about-faq-link", "Preguntas frecuentes →");
    link.href = "/preguntas-frecuentes";
    rest.append(link);
    source.replaceChildren(story, rest);
  }

  function init() {
    const page = document.querySelector(".page:has(> .page__content)");
    if (!page || page.classList.contains("che-info-page")) return;
    const content = page.querySelector(".page__content");
    const source = content.querySelector(".ql-editor") || content;
    if (route === "/preguntas-frecuentes") {
      const faq = buildFaq(source);
      if (!faq) return;
      source.replaceChildren(faq);
    } else {
      formatAbout(source);
    }
    page.classList.add("che-info-page");
    const style = create("style");
    style.textContent = CHE_INFO_PAGE_CSS;
    document.head.append(style);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
