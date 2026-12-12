// Cada frase se compara completa. Los números de ejemplar se conservan.
function createCheLookup(rows, categories, { spanish = true, suggest = true } = {}) {
  const normalize = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const compact = s => s.replace(/ /g, "");
  const canonical = s => s.replace(/\b(spider|iron) man\b/g, "$1man").replace(/\bx men\b/g, "xmen");
  const names = {
    "Spider-Man": ["Hombre Araña", "El Hombre Araña", "Hombrearaña"],
    "Amazing Spider-Man": ["El Asombroso Hombre Araña", "Asombroso Hombre Araña", "El Sorprendente Hombre Araña"],
    "Avengers": ["Vengadores", "Los Vengadores"],
    "New Avengers": ["Nuevos Vengadores", "Los Nuevos Vengadores"],
    "Young Avengers": ["Jóvenes Vengadores", "Los Jóvenes Vengadores"],
    "Fantastic Four": ["Cuatro Fantásticos", "Los Cuatro Fantásticos", "4 Fantásticos", "Los 4 Fantásticos"],
    "Captain America": ["Capitán América", "El Capitán América"],
    "Captain Marvel": ["Capitana Marvel", "La Capitana Marvel", "Capitán Marvel"],
    "X-Men": ["Hombres X", "Los Hombres X", "Patrulla X", "La Patrulla X"],
    "Iron Man": ["Hombre de Hierro", "El Hombre de Hierro"],
    "Black Panther": ["Pantera Negra", "La Pantera Negra"],
    "Wolverine": ["Lobezno", "Guepardo"],
    "Winter Soldier": ["Soldado del Invierno", "El Soldado del Invierno"],
    "Doctor Strange": ["Doctor Extraño"],
    "Moon Knight": ["Caballero Luna", "Caballero de la Luna", "El Caballero de la Luna"],
    "Punisher": ["El Castigador", "Castigador"],
    "Guardians of the Galaxy": ["Guardianes de la Galaxia", "Los Guardianes de la Galaxia"],
    "New Mutants": ["Nuevos Mutantes", "Los Nuevos Mutantes"],
    "Incredible Hulk": ["Increíble Hulk", "El Increíble Hulk"],
    "Silver Surfer": ["Surfista de Plata", "Deslizador de Plata"],
    "Black Widow": ["Viuda Negra", "La Viuda Negra"],
    "Scarlet Witch": ["Bruja Escarlata", "La Bruja Escarlata"],
    "Black Cat": ["Gata Negra", "La Gata Negra"],
    "Wonder Woman": ["Mujer Maravilla", "La Mujer Maravilla"],
    "Green Lantern": ["Linterna Verde"],
    "Justice League": ["Liga de la Justicia", "La Liga de la Justicia"],
    "Swamp Thing": ["Cosa del Pantano", "La Cosa del Pantano"],
    "Batman": ["Hombre Murciélago", "El Hombre Murciélago"],
    "Dark Knight": ["Caballero Oscuro", "El Caballero Oscuro"],
    "Joker": ["Guasón", "El Guasón"],
    "Catwoman": ["Gatúbela", "Mujer Gato"],
    "V for Vendetta": ["V de Vendetta"],
  };
  const aliases = new Map();
  if (spanish) {
    for (const [name, phrases] of Object.entries(names)) {
      for (const phrase of phrases) aliases.set(normalize(phrase), normalize(name));
    }
  }
  // El patrón sólo contiene palabras ya normalizadas del diccionario.
  const pattern = spanish
    ? new RegExp("\\b(?:" + [...aliases.keys()].sort((a, b) => b.length - a.length).join("|") + ")\\b", "g")
    : null;
  const vocabulary = new Map();
  const token = /\p{L}+(?:-\p{L}+)*/gu;
  function learn(label) {
    if (!suggest) return;
    for (const word of label.match(token) || []) {
      const key = compact(normalize(word));
      if (key.length >= 4 && !vocabulary.has(key)) vocabulary.set(key, word);
    }
  }

  const menu = categories.map(c => ({ ...c, name: normalize(c.label) }));
  function matchingCategories(query) {
    const terms = query.split(" ");
    return menu.filter(({ name }) =>
      compact(name).startsWith(compact(query)) ||
      terms.every(term => name.split(" ").some(word => word.startsWith(term)))
    );
  }

  let index;
  function prepareIndex() {
    if (index) return;
    for (const category of menu) learn(category.label);
    if (spanish) for (const phrases of Object.values(names)) phrases.forEach(learn);
    index = rows.map(([title, url, image, stock, price, details, offer]) => {
      learn(title.split(/ [–-] /)[0]);
      const name = normalize(title);
      return {
        title, url, image, stock, price, offer, name,
        flat: compact(name), details: normalize(details),
        numbers: name.match(/\b\d+\b/g) || [],
      };
    });
  }

  function find(query) {
    const translated = pattern ? query.replace(pattern, phrase => aliases.get(phrase)) : query;
    const key = canonical(translated);
    const flat = compact(key);
    const words = key.split(" ");
    const numbers = words.filter(w => /^\d+$/.test(w));
    const found = [];
    for (const item of index) {
      if (!numbers.every(n => item.numbers.includes(n))) continue;
      let rank = 0;
      if (item.flat.startsWith(flat)) rank = 4;
      else if (item.flat.includes(flat)) rank = 3;
      else if (words.every(w => item.name.includes(w) ||
        (["spiderman", "xmen", "ironman"].includes(w) && item.flat.includes(w)))) rank = 2;
      else if (words.every(w => item.name.includes(w) || item.details.includes(w))) rank = 1;
      else if (query !== translated && (item.name.includes(query) || item.details.includes(query))) rank = 1;
      if (rank) found.push({ item, rank });
    }
    found.sort((a, b) => b.item.stock - a.item.stock || b.rank - a.rank);
    return { hits: found, categoryHits: matchingCategories(translated) };
  }

  // Una letra de más, una de menos, una sustitución o dos letras contiguas invertidas.
  function oneEdit(a, b) {
    if (Math.abs(a.length - b.length) > 1 || a === b) return false;
    let i = 0;
    while (a[i] === b[i]) i++;
    if (a.length !== b.length) {
      if (a.length < b.length) return a.slice(i) === b.slice(i + 1);
      return b.slice(i) === a.slice(i + 1);
    }
    return a.slice(i + 1) === b.slice(i + 1) ||
      (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  }

  function correction(input) {
    if (input.length > 100) return "";
    for (const match of input.matchAll(token)) {
      const word = compact(normalize(match[0]));
      if (word.length < 4 || vocabulary.has(word)) continue;
      for (const [key, spelling] of vocabulary) {
        if (!oneEdit(word, key)) continue;
        const candidate = input.slice(0, match.index) + spelling + input.slice(match.index + match[0].length);
        const { hits, categoryHits } = find(normalize(candidate));
        if (hits.length || categoryHits.length)
          return candidate.replace(token, part => vocabulary.get(normalize(part)) || part);
      }
    }
    return "";
  }

  function lookup(input) {
    prepareIndex();
    const query = normalize(input);
    if (query.length < 2) return { hits: [], categoryHits: [] };
    const result = find(query);
    if (suggest && !result.hits.length && !result.categoryHits.length)
      result.suggestion = correction(input.trim());
    return result;
  }
  let credits;
  function byArtist(name, currentPath) {
    prepareIndex();
    credits ??= cheCreditIndex(rows, normalize);
    const hits = [];
    for (const [id, roles] of credits.get(normalize(name)) || []) {
      const item = index[id];
      if (item.url.replace(/^https?:\/\/[^/]+|\/+$/g, "") === currentPath.replace(/\/+$/, "")) continue;
      hits.push({ item, rank: 3, role: [...roles].join(" · ") });
    }
    hits.sort((a, b) => b.item.stock - a.item.stock);
    return { hits, categoryHits: [] };
  }
  return { normalize, prepareIndex, lookup, byArtist };
}
