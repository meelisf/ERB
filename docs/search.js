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
