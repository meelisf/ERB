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
