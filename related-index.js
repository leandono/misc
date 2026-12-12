function cheRelated(rows, current, limit = 4) {
  if (!current || limit <= 0) return [];
  const path = url => url.split(/[?#]/)[0].replace(/^https?:\/\/[^/]+|\/+$/g, "");
  const normalize = text => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

  function profile([title, , , , , details = ""]) {
    const series = normalize(title.split(/#|\(| [–-] /)[0]).replace(/ annual$/, "");
    const issue = /\bannual\b/i.test(title) ? null : title.match(/#\s*(\d+)/)?.[1];
    const names = series.replace(/detective comics|dark knight/g, "batman")
      .replace(/action comics/g, "superman").replace(/teenage mutant ninja turtles/g, "tmnt")
      .replace(/she hulk/g, "shehulk").replace(/(spider|iron) man\b/g, "$1man").replace(/x men\b/g, "xmen");
    const characters = names.match(/\b(?:batman|superman|supergirl|wonder woman|flash|green lantern|green arrow|catwoman|harley quinn|justice league|swamp thing|spiderman|spider gwen|xmen|wolverine|avengers|ironman|captain america|hulk|shehulk|thor|deadpool|punisher|ghost rider|moon knight|fantastic four|silver surfer|rogue|star wars|tmnt|spawn)\b/g) || [];
    if (/\b(?:doomquest|(?:dr\.?|doctor|bad guys:)\s+doom)\b/i.test(title)) characters.push("doctor doom");
    const volume = details.match(/Comic:[^(]*\((\d{4})/)?.[1];
    // El feed concatena las etiquetas de créditos sin saltos de línea.
    const artists = new Map();
    for (const [, credit] of details.matchAll(/(?:portada(?: y arte)?|arte):\s*(.*?)(?=Arte:|Portada:|Key issue:|Estado|$)/gi)) {
      for (const part of credit.split(/,|\s+(?:and|y|&)\s+/i)) {
        const name = normalize(part);
        if (name && !/^(?:varios|various|entre otros|en otros|movie|jr)\b/.test(name)) artists.set(name, part.trim());
      }
    }
    return { series, volume, issue, characters, artists };
  }

  const base = profile(current);
  const artists = [...base.artists.keys()];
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
    const artist = item.artists.get(artists.find(name => item.artists.has(name)));
    if (artist) score++;
    // Para cruces por artista únicamente, explicar el vínculo en la tarjeta.
    if (score) matches.push({ row, score, artist: score === 1 ? artist : null });
  }
  return matches.sort((a, b) => b.score - a.score).slice(0, Math.min(4, limit));
}
