/**
 * Filtriseisund ja selle rakendamine. Ei tohi viidata DOM-ile.
 */
import { parseQuery, recordMatchesQuery } from './search.js';
import { recordKeywords, keywordPath } from './facets.js';

/**
 * Fassetid vasakpaneelil.
 *
 * `koht` on tahtlik valik `trükkimiskoht`i asemel: `koht` on
 * normaliseeritud tänapäevane kuju (Tallinn, Tartu, Riia), samas kui
 * `trükkimiskoht` hoiab transkribeeritud algkuju kirjavahemärkidega
 * ("Dorpat,", "Reval :", "[Reval :") ja laguneks fassetina kümneteks
 * variantideks samast linnast. Ajalooline kuju on leitav vaba otsinguga.
 */
export const FACET_FIELDS = [
  { field: 'koht', label: 'Trükkikoht' },
  { field: 'autor', label: 'Autor' },
  { field: 'trükkal', label: 'Trükkal' },
  { field: 'põhikeel', label: 'Keel' },
  { field: 'formaat', label: 'Formaat' },
];

export function emptyState() {
  return { query: '', yearFrom: '', yearTo: '', keyword: [], facets: {} };
}

/**
 * Järjestab kirjed ilmumisaasta järgi kasvavalt.
 *
 * Sama aasta sees autori, siis pealkirja järgi — nii nagu bibliograafias
 * tavaks. Autorita kirjeid on 36%, need lähevad sama aasta lõppu, et nad
 * ei trügiks nimeliste ette.
 *
 * Aasta võrreldakse arvuna, mitte tekstina: tekstivõrdluses oleks
 * "1000" < "999". Tagastab uue massiivi, algset ei muuda.
 */
export function sortByYear(records) {
  const aasta = (r) => {
    const n = Number.parseInt(r.aasta, 10);
    // Aastata kirje lõppu, mitte algusesse.
    return Number.isNaN(n) ? Number.POSITIVE_INFINITY : n;
  };
  const tekst = (v) => (v ?? '').trim();
  return [...records].sort((a, b) => {
    const vahe = aasta(a) - aasta(b);
    if (vahe !== 0) return vahe;
    const autorA = tekst(a.autor);
    const autorB = tekst(b.autor);
    if (!autorA !== !autorB) return autorA ? -1 : 1;
    return (
      autorA.localeCompare(autorB, 'et') ||
      tekst(a.pealkiri).localeCompare(tekst(b.pealkiri), 'et')
    );
  });
}

function matchesYear(record, yearFrom, yearTo) {
  if (!yearFrom && !yearTo) return true;
  const year = Number.parseInt(record.aasta, 10);
  // Aastata kirje ei saa vahemikku kuuluda. Andmestikus kuni 1840
  // on aasta alati olemas, aga uuema lõike puhul see muutub.
  if (Number.isNaN(year)) return false;
  if (yearFrom && year < Number.parseInt(yearFrom, 10)) return false;
  if (yearTo && year > Number.parseInt(yearTo, 10)) return false;
  return true;
}

function matchesKeyword(record, keywordFilter) {
  if (keywordFilter.length === 0) return true;
  // Kirje sobib, kui MÕNI ta märksõnadest algab valitud teega.
  // Nii haarab "Luule" ka kõik alamteemad.
  return recordKeywords(record).some((keyword) => {
    const path = keywordPath(keyword);
    if (path.length < keywordFilter.length) return false;
    return keywordFilter.every((level, i) => path[i] === level);
  });
}

function matchesFacets(record, facets) {
  // Sama fasseti sees VÕI, eri fassetite vahel JA.
  return Object.entries(facets).every(([field, values]) => {
    if (!values || values.length === 0) return true;
    return values.includes((record[field] ?? '').trim());
  });
}

/**
 * Rakendab kõik filtrid kuhjuvalt — vastab järjestikustele
 * filter-käskudele R-is.
 */
export function applyFilters(records, state) {
  const terms = parseQuery(state.query ?? '');
  const keywordFilter = state.keyword ?? [];
  const facets = state.facets ?? {};
  return records.filter(
    (record) =>
      recordMatchesQuery(record, terms) &&
      matchesYear(record, state.yearFrom, state.yearTo) &&
      matchesKeyword(record, keywordFilter) &&
      matchesFacets(record, facets)
  );
}

/**
 * Mitu protsenti kirjetest on see väli täidetud.
 * Arvutatakse AKTIIVSE tulemuse, mitte kogu andmestiku pealt —
 * see on kaitse vaikiva veatõlgenduse vastu.
 */
export function coverage(records, field) {
  if (records.length === 0) return 0;
  const filled = records.filter((r) => (r[field] ?? '').trim().length > 0).length;
  return Math.round((filled / records.length) * 100);
}
