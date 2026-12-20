// El XML concatena los párrafos. Limitar las coincidencias a los créditos explícitos.
function cheCreditNames(text) {
  return text.split(/[,;/]|\s+(?:y|and|&)\s+/i)
    .map(name => name.trim())
    .filter(name => /\p{L}/u.test(name) && !/^(?:varios?|various|entre otros|en otros|otros|jr|sr|etc)\b/i.test(name));
}

function cheCreditIndex(rows, normalize) {
  const credits = new Map();
  const labels = /(?:Gui[oó]n(?:,\s*portada y arte| y arte)?|Portada(?: y arte)?|Arte)\s*:/gi;
  const fieldEnd = /(?:C[oó]mic\s*:|Año\s*:|Key issue\s*:|Estado\b|Ver fotos\b|Todos los c[oó]mics\b)/i;
  rows.forEach((row, id) => {
    const details = row[5];
    const fields = [...details.matchAll(labels)];
    for (const [i, field] of fields.entries()) {
      const role = field[0].slice(0, -1).trim();
      const value = details
        .slice(field.index + field[0].length, fields[i + 1]?.index)
        .split(fieldEnd)[0];
      for (const name of cheCreditNames(value)) {
        const key = normalize(name);
        if (!key) continue;
        if (!credits.has(key)) credits.set(key, new Map());
        const items = credits.get(key);
        if (!items.has(id)) items.set(id, new Set());
        items.get(id).add(role);
      }
    }
  });
  return credits;
}
