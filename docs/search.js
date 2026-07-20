/**
 * Otsinguloogika. Ei tohi viidata DOM-ile — see moodul peab
 * jooksma ka Node'is testide all.
 */

/**
 * Teisendab teksti otsinguks võrreldavale kujule.
 * Ainult väiketähed — täpitähti ega w/v vaheldumist EI normaliseerita,
 * sest bibliograafias on kirjapilt ise andmestik.
 */
export function normalizeForSearch(text) {
  if (text === null || text === undefined) return '';
  return String(text).toLowerCase();
}

/**
 * Väljad, mida vaba tekstiotsing läbib.
 *
 * `trükkimiskoht` on siin tahtlikult, kuigi fassetina kasutatakse `koht`i:
 * see hoiab transkribeeritud ajaloolist kuju ("Dorpat,", "[Reval :"),
 * mis on omaette uurimisandmestik ja peab olema leitav.
 */
export const SEARCH_FIELDS = [
  'pealkiri',
  'pealkiri_variant',
  'autor',
  'märksõna',
  'märksõna2',
  'trükkal',
  'trükkimiskoht',
];

/**
 * Parsib otsingusõnad. Jutumärkides osa on fraas (sõnad peavad olema
 * kõrvuti samas väljas), ülejäänud on eraldiseisvad sõnad, millest
 * igaüks peab esinema vähemalt ühes otsitavas väljas.
 */
export function parseQuery(queryString) {
  const normalized = normalizeForSearch(queryString);
  const terms = [];
  // Kaks alternatiivi: jutumärkides osa (sulgemata jutumärk lubatud
  // stringi lõpus) või jutumärkideta tühikuteta jupp.
  const pattern = /"([^"]*)"?|(\S+)/g;
  let match;
  while ((match = pattern.exec(normalized)) !== null) {
    if (match[1] !== undefined) {
      const text = match[1].trim();
      if (text) terms.push({ text, phrase: true });
    } else {
      const text = match[2].trim();
      if (text) terms.push({ text, phrase: false });
    }
  }
  return terms;
}

/**
 * Kas kirje vastab kõigile otsingusõnadele?
 *
 * Tavasõna: peab esinema osastringina vähemalt ühes otsitavas väljas.
 * Fraas: peab esinema tervikuna ÜHE välja sees (sõnad kõrvuti).
 * Mitu sõna: KÕIK peavad esinema (nagu järjestikused filter-käsud R-is).
 */
export function recordMatchesQuery(record, terms) {
  if (terms.length === 0) return true;
  const haystacks = SEARCH_FIELDS.map((field) => normalizeForSearch(record[field]));
  return terms.every((term) =>
    haystacks.some((haystack) => haystack.includes(term.text))
  );
}

/**
 * Levenshteini kaugus. Kasutatakse ainult siis, kui otsing ei andnud
 * ühtki vastet, seega jõudlus pole kriitiline.
 */
export function editDistance(a, b) {
  if (a === b) return 0;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        current[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] + cost
      );
    }
    previous = current;
  }
  return previous[b.length];
}

// Sõnaks loetakse tähtede ja numbrite jada; kirjavahemärgid eraldavad.
const WORD_PATTERN = /[\p{L}\p{N}]+/gu;

/**
 * Kui otsing ei andnud vasteid, pakub andmestikus TEGELIKULT esinevaid
 * lähedasi sõnu koos esinemisarvuga. Kirjapilti ei parandata automaatselt
 * — kontroll jääb kasutajale.
 */
export function suggestSimilar(records, term, limit = 5) {
  const needle = normalizeForSearch(term);
  if (!needle) return [];
  // Lubatud kaugus kasvab sõna pikkusega: lühikeste sõnade puhul
  // annaks kaugus 2 liiga palju juhuslikku müra.
  const maxDistance = needle.length <= 4 ? 1 : 2;

  const counts = new Map();
  for (const record of records) {
    for (const field of SEARCH_FIELDS) {
      const value = normalizeForSearch(record[field]);
      if (!value) continue;
      for (const word of value.match(WORD_PATTERN) ?? []) {
        // Täpne vaste ei ole soovitus — kui see esineks, poleks
        // otsing tulemusteta olnud.
        if (word === needle) continue;
        if (Math.abs(word.length - needle.length) > maxDistance) continue;
        if (editDistance(word, needle) > maxDistance) continue;
        counts.set(word, (counts.get(word) ?? 0) + 1);
      }
    }
  }

  return [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, 'et'))
    .slice(0, limit);
}

/**
 * Leiab otsingusõnade asukohad tekstis, et liides saaks need esile tõsta.
 *
 * Tagastab vahemikud ALGTEKSTI positsioonidena, kuigi võrdlus käib
 * väiketähtedel — nii saab esiletõstmisel säilitada algse kirjapildi,
 * mis vanas trükises on omaette andmestik.
 *
 * Kattuvad vahemikud liidetakse, et üks tähemärk ei satuks kahte
 * <mark>-elementi korraga.
 */
export function highlightRanges(text, terms) {
  const haystack = normalizeForSearch(text);
  if (!haystack || terms.length === 0) return [];

  const leitud = [];
  for (const term of terms) {
    if (!term.text) continue;
    let from = 0;
    for (;;) {
      const i = haystack.indexOf(term.text, from);
      if (i === -1) break;
      leitud.push({ start: i, end: i + term.text.length });
      // Edasi ühe tähemärgi võrra, et leida ka kattuvad esinemised.
      from = i + 1;
    }
  }
  if (leitud.length === 0) return [];

  leitud.sort((a, b) => a.start - b.start || a.end - b.end);
  const liidetud = [leitud[0]];
  for (const vahemik of leitud.slice(1)) {
    const eelmine = liidetud[liidetud.length - 1];
    if (vahemik.start <= eelmine.end) {
      eelmine.end = Math.max(eelmine.end, vahemik.end);
    } else {
      liidetud.push(vahemik);
    }
  }
  return liidetud;
}
