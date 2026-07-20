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

/**
 * ISO 639-2 koodid, mis andmestikus esinevad (21 tükki).
 * Kuvatakse alati eestikeelse nimena — koode ei pea pähe õppima.
 */
export const LANGUAGE_NAMES = {
  ger: 'saksa',
  lat: 'ladina',
  est: 'eesti',
  swe: 'rootsi',
  rus: 'vene',
  fre: 'prantsuse',
  gre: 'kreeka',
  nds: 'alamsaksa',
  dut: 'hollandi',
  fin: 'soome',
  lav: 'läti',
  ita: 'itaalia',
  eng: 'inglise',
  pol: 'poola',
  dan: 'taani',
  heb: 'heebrea',
  ato: 'mitmekeelne',
  zxx: 'keeleta',
  reo: 'muu',
  rco: 'muu',
  ero: 'muu',
};

export function languageName(code) {
  if (!code) return '';
  return LANGUAGE_NAMES[code] ?? code;
}

/**
 * Loendab välja väärtused. Tühjad jäetakse välja — need kajastuvad
 * kaetusnäidikus, mitte fassetiloendis.
 */
export function countFacet(records, field) {
  const counts = new Map();
  for (const record of records) {
    const value = (record[field] ?? '').trim();
    if (!value) continue;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, 'et'));
}

/**
 * Ehitab märksõnapuu. Iga sõlme count on ERISTUVATE KIRJETE arv,
 * mitte märksõnade arv: kui kirjel on kaks alamteemat sama tipptaseme
 * all, loetakse tipptasemel üks kord.
 */
export function buildKeywordTree(records) {
  const root = new Map();

  const ensureNode = (level, name) => {
    if (!level.has(name)) {
      level.set(name, { name, records: new Set(), children: new Map() });
    }
    return level.get(name);
  };

  records.forEach((record, index) => {
    for (const keyword of recordKeywords(record)) {
      let level = root;
      for (const name of keywordPath(keyword)) {
        const node = ensureNode(level, name);
        node.records.add(index);
        level = node.children;
      }
    }
  });

  const toArray = (level) =>
    [...level.values()]
      .map((node) => ({
        name: node.name,
        count: node.records.size,
        children: toArray(node.children),
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'et'));

  return toArray(root);
}
