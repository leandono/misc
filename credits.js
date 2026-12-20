// El XML concatena los párrafos. Limitar las coincidencias a los créditos explícitos.
function cheCreditNames(text) {
  return text.split(/[,;/]|\s+(?:y|and|&)\s+/i)
    .map(name => name.trim())
    .filter(name => /\p{L}/u.test(name) && !/^(?:varios?|various|entre otros|en otros|otros|jr|sr|etc)\b/i.test(name));
}

// Hay fichas sin "Estado:" y el XML puede pegar el texto al apellido.
// Reconocer frases de condición, sin recortar nombres por "Sin" o "Marcas".
const cheConditionStart = /Estado\b|Sin (?:grandes defectos|tapa ni contratapa)\b|C[áa]psula en estado\b|Marcas(?:, dobleces| y desgastes)\b/i;

function cheCreditFields(details) {
  const labels = /(?:Gui[oó]n(?:,\s*portada y arte| y arte)?|Portada(?: y arte)?|Arte)\s*:/gi;
  const fieldEnd = /(?:C[oó]mic\s*:|Año\s*:|Key issue\s*:|Ver fotos\b|Todos los c[oó]mics\b)/i;
  const fields = [...details.matchAll(labels)];
  return fields.map((field, i) => {
    const role = field[0].slice(0, -1).trim();
    const value = details.slice(field.index + field[0].length, fields[i + 1]?.index)
      .split(fieldEnd)[0].split(cheConditionStart)[0];
    return [role, value];
  });
}

function cheCreditIndex(rows, normalize) {
  const credits = new Map();
  rows.forEach((row, id) => {
    for (const [role, value] of cheCreditFields(row[5])) {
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
