/**
 * Fassetiloendid ja märksõnapuu. Ei tohi viidata DOM-ile.
 */

const KEYWORD_FIELDS = ['märksõna', 'märksõna2'];
// Hierarhiate eraldaja: hüüfen-miinus, pika mõttekriips (en dash) või
// tuhmi mõttekriips (em dash), kõik tühikutega ümbritsetud.
const HIERARCHY_SEPARATOR = /\s+[-–—]\s+/;

/**
 * Lahutab märksõnavälja üksikuteks märksõnadeks.
 * Semikooloniga mitmikväärtusi on andmestikus 11 kirjes.
 * Lõpupunkt on MARC-pärand ja eemaldatakse.
 */
export function splitKeywords(value) {
  if (!value) return [];
  return String(value)
    .split(';')
    .map((part) => part.trim().replace(/\.+$/, '').trim())
    .filter((part) => part.length > 0);
}

/**
 * Lahutab märksõna hierarhiatasemeteks.
 * "Luule - juhuluule - ülistusluule" -> ["Luule", "juhuluule", "ülistusluule"]
 */
export function keywordPath(keyword) {
  return String(keyword)
    .split(HIERARCHY_SEPARATOR)
    .map((level) => level.trim())
    .filter((level) => level.length > 0);
}

/**
 * Kõik kirje märksõnad mõlemast väljast, duplikaatideta.
 * Vastab R-mustrile grepl(x, märksõna) | grepl(x, märksõna2).
 */
export function recordKeywords(record) {
  const all = [];
  for (const field of KEYWORD_FIELDS) {
    all.push(...splitKeywords(record[field]));
  }
  return [...new Set(all)];
}
