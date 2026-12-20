function cheRelated(rows, current, limit = 4) {
  if (!current || limit <= 0) return [];
  const path = url => url.split(/[?#]/)[0].replace(/^https?:\/\/[^/]+|\/+$/g, "");
  const normalize = text => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

  // El mismo vocabulario sirve para la serie y para el personaje de una variante.
  const names = [
    "Batman", "Superman", "Supergirl", "Wonder Woman", "Flash", "Green Lantern", "Green Arrow",
    "Catwoman", "Harley Quinn", "Justice League", "Swamp Thing", "Batgirl", "Poison Ivy", "Joker",
    "Spider-Man", "Spider-Gwen", "X-Men", "Wolverine", "Avengers", "Iron Man", "Captain America",
    "Hulk", "She-Hulk", "Thor", "Deadpool", "Punisher", "Ghost Rider", "Moon Knight", "Fantastic Four",
    "Silver Surfer", "Rogue", "Star Wars", "TMNT", "Spawn", "Black Cat", "Mary Jane", "Venom", "Silk",
    "Gambit", "Storm", "Psylocke", "Magik", "Daredevil", "Scarlet Witch", "Black Panther", "Thanos",
    "Miles Morales", "Spider-Ham", "Polaris", "Galactus", "Doctor Doom", "Sabretooth", "Black Widow",
  ];
  const canonical = text => normalize(text).replace(/\bdr doom\b/g, "doctor doom")
    .replace(/\bgambito\b/g, "gambit").replace(/\b(spider|iron)man\b/g, "$1 man").replace(/\bxmen\b/g, "x men");
  const labels = new Map(names.map(name => [canonical(name), name]));
  const character = new RegExp("\\b(?:" + [...labels.keys()].join("|") + ")\\b", "g");
  // Solo aceptar una referencia explícita a la tapa. Una mención en la trama no alcanza.
  function coverSubjects(text) {
    const subjects = new Set();
    const phrase = /\b(?:portada|tapa|variante)\s+(?:(?:variante|exclusiva|limitada|virgin|foil|moderna|doble|wraparound|aniversario)\s+)*(?:de|con|ilustrando a)\s+([^.;,:]+)/gi;
    for (const [, caption] of text.replace(/\bDr\.\s+/gi, "Doctor ").matchAll(phrase)) {
      const subject = canonical(caption).split(/\b(?:por|para|del|en|homenaje|con la|con el)\b/)[0];
      for (const name of subject.match(character) || []) subjects.add(name);
    }
    return [...subjects];
  }

  function profile([title, , , , , details = ""]) {
    const series = normalize(title.split(/#|\(| [–-] /)[0]).replace(/ annual$/, "");
    const issue = /\bannual\b/i.test(title) ? null : title.match(/#\s*(\d+)/)?.[1];
    const subject = series.replace(/detective comics|dark knight/g, "batman")
      .replace(/action comics/g, "superman").replace(/teenage mutant ninja turtles/g, "tmnt");
    const characters = canonical(subject).match(character) || [];
    if (/\b(?:doomquest|(?:dr\.?|doctor|bad guys:)\s+doom)\b/i.test(title)) characters.push("doctor doom");
    const caption = title.split(/ [–-] /).slice(1).join(" ");
    const fieldEnd = /(?:C[oó]mic\s*:|Año\s*:|Gui[oó]n(?:,\s*portada y arte| y arte)?\s*:|Portada(?: y arte)?\s*:|Arte\s*:|Key issue\s*:|Estado\b|Ver fotos\b|Todos los c[oó]mics\b)/i;
    const key = /Key issue\s*:/i.test(details)
      ? details.split(/Key issue\s*:/i)[1]?.split(fieldEnd)[0] || ""
      : /C[oó]mic\s*:/i.test(details)
        ? details.split(/C[oó]mic\s*:/i)[0]
        : "";
    const titleSubjects = coverSubjects(caption);
    const covers = titleSubjects.length ? titleSubjects : coverSubjects(key);
    const variant = /\bvariante\b/i.test(caption + " " + key);
    const volume = details.match(/C[oó]mic:[^(]*\((\d{4})/)?.[1];
    // El feed concatena las etiquetas de créditos sin saltos de línea, en cualquier orden.
    const artists = new Map(), coverArtists = new Set();
    for (const [, role, credit] of details.matchAll(/(portada(?: y arte)?|arte):\s*(.*?)(?=C[oó]mic\s*:|Año\s*:|Gui[oó]n(?:,\s*portada y arte| y arte)?\s*:|Portada(?: y arte)?\s*:|Arte\s*:|Key issue\s*:|Estado\b|Ver fotos\b|Todos los c[oó]mics\b|$)/gi)) {
      for (const part of credit.split(/,|\s+(?:and|y|&)\s+/i)) {
        const name = normalize(part);
        if (!name || /^(?:varios|various|entre otros|en otros|movie|jr)\b/.test(name)) continue;
        artists.set(name, part.trim());
        if (/^portada/i.test(role)) coverArtists.add(name);
      }
    }
    return { series, volume, issue, characters, covers, titleSubjects, variant, artists, coverArtists };
  }

  const base = profile(current);
  const artists = [...base.artists.keys()];
  const coverArtists = [...base.coverArtists];
  const seen = new Set([path(current[1])]);
  const matches = [];
  for (const row of rows) {
    if (!row[3]) continue;
    const key = path(row[1]);
    if (seen.has(key)) continue;
    seen.add(key);
    const item = profile(row);
    const series = base.series && item.series === base.series;
    let score = series ? 8 : 0;
    if (series && base.volume && base.volume === item.volume) {
      score += 4;
      if (base.issue && item.issue) score += 1 / (1 + Math.abs(base.issue - item.issue));
    }
    if (base.characters.some(name => item.characters.includes(name))) score += 2;
    const commonCover = base.covers.find(name => item.covers.includes(name));
    const subject = commonCover || (base.covers.length
      ? base.covers.find(name => item.characters.includes(name))
      : item.covers.find(name => base.characters.includes(name)));
    // Dos tapas del mismo personaje superan incluso a otro número del mismo volumen.
    if (subject) score += commonCover ? 20 : 5;
    if (item.titleSubjects.includes(subject)) score += 0.25;
    // En una variante, compartir solo dibujante interior no justifica la sugerencia.
    const credit = base.variant || item.variant
      ? coverArtists.find(name => item.coverArtists.has(name))
      : artists.find(name => item.artists.has(name));
    const artist = item.artists.get(credit);
    if (artist) score++;
    // Para cruces por artista únicamente, explicar el vínculo en la tarjeta.
    if (score) matches.push({
      row, score, artist: score === 1 ? artist : null,
      cover: item.covers.includes(subject) ? labels.get(subject) : null,
    });
  }
  return matches.sort((a, b) => b.score - a.score).slice(0, Math.min(4, limit));
}
