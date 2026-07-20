# ERB otsinguliidese teostusplaan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Staatiline otsinguliides GitHub Pages'il, millega saab Eesti rahvusbibliograafia kuni-1840 kirjeid (10 399) filtreerida autori, märksõna, pealkirja, koha, trükkali, keele, formaadi ja ajavahemiku järgi.

**Architecture:** Pythoni ettevalmistusskript `build.py` teisendab `erb_1840.csv` failiks `docs/data.json`, lisades `enb_books.tsv`-st digar-lingid. Brauseripoolne osa on puhas ES-moodulitega JavaScript: `search.js` (päringu parsimine ja sobitamine), `facets.js` (fassetiloendid ja märksõnapuu), `filters.js` (filtrite kuhjamine), `app.js` (DOM). Kogu andmestik laetakse korraga; filtreerimine käib mälus.

**Tech Stack:** Python 3.12 (ainult standardteek), ES2022 JavaScript ilma teekideta, GitHub Pages.

## Global Constraints

- **Mitte ühtki välist sõltuvust.** Ei `pip install`, ei `npm install`, ei CDN-i. Python kasutab ainult standardteeki, JavaScript ainult brauseri API-sid. Põhjus: leht peab töötama aastate pärast ilma keskkonda taastamata.
- **Testid ainult standardteekidega:** Python `python3 -m unittest`, JavaScript `node --test`.
- **Liidese keel on eesti keel.** Kõik kasutajale nähtav tekst eesti keeles.
- **`enb_books.tsv` ei lähe kunagi gitti** (185 MB, GitHubi piir 100 MB). See on `.gitignore`'is.
- **Ajapiir 1840** on `build.py` konstant `YEAR_LIMIT`, mitte laiali kirjutatud number.
- **Kirjapilti ei normaliseerita otsingul.** Täpitähti, `w`/`v` vaheldumist ei teisendata — bibliograafias on kirjapilt andmestik.
- **Andmestiku vead on nähtavad, mitte peidetud.** Kaetusprotsent kuvatakse iga tulemuse juures.
- Failikodeering kõikjal **UTF-8**, eksplitsiitselt määratud (mitte süsteemi vaikeväärtus).

## File Structure

| Fail | Vastutus |
|---|---|
| `build.py` | CSV → JSON, URL-ide vastendamine, `NA` puhastus |
| `tests/test_build.py` | `build.py` puhaste funktsioonide testid |
| `docs/index.html` | Lehe struktuur |
| `docs/style.css` | Kujundus |
| `docs/search.js` | Päringu parsimine, kirje sobitamine, sarnaste soovitamine |
| `docs/facets.js` | Fassetiloendid, märksõnapuu, keelenimed |
| `docs/filters.js` | Filtriseisund, kuhjuv rakendamine, kaetuse arvutus |
| `docs/app.js` | DOM, sündmused, URL-i seisund |
| `tests/search.test.js` | `search.js` testid |
| `tests/facets.test.js` | `facets.js` testid |
| `tests/filters.test.js` | `filters.js` testid |
| `package.json` | Ainult `{"type": "module"}` — võimaldab ES-mooduleid nii Node-testides kui brauseris. Sõltuvusi ei ole. |

`search.js`, `facets.js` ja `filters.js` on puhas loogika ilma DOM-viideteta — see teeb nad Node'is testitavaks. Kogu DOM-i puudutav kood on `app.js`-is.

---

### Task 1: Projekti alus ja moodulite laadimine

**Files:**
- Create: `package.json`
- Create: `docs/search.js`
- Create: `tests/search.test.js`

**Interfaces:**
- Produces: `normalizeForSearch(text) -> string` — väiketäheks teisendatud string; `null`/`undefined` → `''`

- [ ] **Step 1: Loo `package.json`**

```json
{
  "name": "erb-otsing",
  "version": "1.0.0",
  "type": "module",
  "private": true,
  "scripts": {
    "test": "node --test"
  }
}
```

Väli `"type": "module"` on ainus põhjus, miks see fail eksisteerib: ilma selleta ei loe Node `.js` faile ES-moodulitena. Sõltuvusi siia **ei lisata**.

- [ ] **Step 2: Kirjuta läbikukkuv test**

Fail `tests/search.test.js`:

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeForSearch } from '../docs/search.js';

test('normalizeForSearch teisendab väiketäheks', () => {
  assert.equal(normalizeForSearch('Samsonius'), 'samsonius');
});

test('normalizeForSearch säilitab täpitähed', () => {
  assert.equal(normalizeForSearch('Märksõna'), 'märksõna');
});

test('normalizeForSearch talub tühja väärtust', () => {
  assert.equal(normalizeForSearch(null), '');
  assert.equal(normalizeForSearch(undefined), '');
  assert.equal(normalizeForSearch(''), '');
});
```

- [ ] **Step 3: Käivita test ja veendu, et see kukub läbi**

Run: `node --test tests/search.test.js`
Expected: FAIL — `Cannot find module '../docs/search.js'`

- [ ] **Step 4: Kirjuta minimaalne teostus**

Fail `docs/search.js`:

```javascript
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
```

- [ ] **Step 5: Käivita test ja veendu, et see läheb läbi**

Run: `node --test tests/search.test.js`
Expected: PASS, 3 testi

- [ ] **Step 6: Commit**

```bash
git add package.json docs/search.js tests/search.test.js
git commit -m "Lisa projekti alus ja otsingu normaliseerimisfunktsioon"
```

---

### Task 2: Päringu parsimine

**Files:**
- Modify: `docs/search.js`
- Modify: `tests/search.test.js`

**Interfaces:**
- Consumes: `normalizeForSearch` (Task 1)
- Produces: `parseQuery(queryString) -> Array<{text: string, phrase: boolean}>` — `text` on juba normaliseeritud

- [ ] **Step 1: Kirjuta läbikukkuvad testid**

Lisa faili `tests/search.test.js` lõppu:

```javascript
import { parseQuery } from '../docs/search.js';

test('parseQuery eraldab üksikud sõnad', () => {
  assert.deepEqual(parseQuery('samson jutlus'), [
    { text: 'samson', phrase: false },
    { text: 'jutlus', phrase: false },
  ]);
});

test('parseQuery tunneb ära jutumärkides fraasi', () => {
  assert.deepEqual(parseQuery('"samson jutlus"'), [
    { text: 'samson jutlus', phrase: true },
  ]);
});

test('parseQuery lubab fraasi ja sõna koos', () => {
  assert.deepEqual(parseQuery('"vana testament" luule'), [
    { text: 'vana testament', phrase: true },
    { text: 'luule', phrase: false },
  ]);
});

test('parseQuery normaliseerib tõstu', () => {
  assert.deepEqual(parseQuery('Samson'), [{ text: 'samson', phrase: false }]);
});

test('parseQuery tagastab tühja massiivi tühja päringu korral', () => {
  assert.deepEqual(parseQuery(''), []);
  assert.deepEqual(parseQuery('   '), []);
});

test('parseQuery ignoreerib sulgemata jutumärki', () => {
  assert.deepEqual(parseQuery('"samson'), [{ text: 'samson', phrase: true }]);
});
```

- [ ] **Step 2: Käivita testid ja veendu, et need kukuvad läbi**

Run: `node --test tests/search.test.js`
Expected: FAIL — `parseQuery is not a function`

- [ ] **Step 3: Kirjuta teostus**

Lisa faili `docs/search.js`:

```javascript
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
```

- [ ] **Step 4: Käivita testid ja veendu, et need lähevad läbi**

Run: `node --test tests/search.test.js`
Expected: PASS, 9 testi

- [ ] **Step 5: Commit**

```bash
git add docs/search.js tests/search.test.js
git commit -m "Lisa otsingupäringu parsimine koos fraasitoega"
```

---

### Task 3: Kirje sobitamine päringuga

**Files:**
- Modify: `docs/search.js`
- Modify: `tests/search.test.js`

**Interfaces:**
- Consumes: `parseQuery`, `normalizeForSearch` (Task 1-2)
- Produces:
  - `SEARCH_FIELDS: string[]` — otsitavate väljade nimed
  - `recordMatchesQuery(record, terms) -> boolean` — `terms` tuleb `parseQuery`'st

- [ ] **Step 1: Kirjuta läbikukkuvad testid**

Lisa faili `tests/search.test.js`:

```javascript
import { recordMatchesQuery, SEARCH_FIELDS } from '../docs/search.js';

const kirje = {
  autor: 'Samson von Himmelstiern, Gustav',
  pealkiri: 'Jutlus surnute ülestõusmisest',
  pealkiri_variant: '',
  märksõna: 'Religioosne kirjandus - jutlused.',
  märksõna2: '',
  trükkal: 'J. C. Schünmann',
  trükkimiskoht: 'Dorpat,',
};

test('SEARCH_FIELDS sisaldab ajaloolist trükkimiskohta', () => {
  assert.ok(SEARCH_FIELDS.includes('trükkimiskoht'));
  assert.ok(SEARCH_FIELDS.includes('autor'));
  assert.ok(SEARCH_FIELDS.includes('märksõna2'));
});

test('osastring leiab pikema nime seest', () => {
  assert.equal(recordMatchesQuery(kirje, parseQuery('samson')), true);
});

test('osastring leiab keset sõna', () => {
  // "juhuluule" sisaldab "luule" — tahtlik käitumine
  assert.equal(recordMatchesQuery(kirje, parseQuery('õusmis')), true);
});

test('otsing on tõsttundetu', () => {
  assert.equal(recordMatchesQuery(kirje, parseQuery('SAMSON')), true);
});

test('mitu sõna: kõik peavad esinema, eri väljades', () => {
  // "samson" on autoris, "jutlus" pealkirjas ja märksõnas
  assert.equal(recordMatchesQuery(kirje, parseQuery('samson jutlus')), true);
});

test('mitu sõna: puuduv sõna välistab kirje', () => {
  assert.equal(recordMatchesQuery(kirje, parseQuery('samson kalender')), false);
});

test('fraas nõuab sõnu kõrvuti samas väljas', () => {
  assert.equal(recordMatchesQuery(kirje, parseQuery('"jutlus surnute"')), true);
  // need kaks sõna on eri väljades, kõrvuti ei ole
  assert.equal(recordMatchesQuery(kirje, parseQuery('"samson jutlus"')), false);
});

test('tühi päring sobib kõigi kirjetega', () => {
  assert.equal(recordMatchesQuery(kirje, parseQuery('')), true);
});

test('puuduv väli ei põhjusta viga', () => {
  assert.equal(recordMatchesQuery({ pealkiri: 'Kalender' }, parseQuery('kalender')), true);
});
```

- [ ] **Step 2: Käivita testid ja veendu, et need kukuvad läbi**

Run: `node --test tests/search.test.js`
Expected: FAIL — `recordMatchesQuery is not a function`

- [ ] **Step 3: Kirjuta teostus**

Lisa faili `docs/search.js`:

```javascript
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
```

Fraas ja tavasõna kasutavad sama kontrolli: mõlemad nõuavad esinemist ühe välja sees. Erinevus tuleb `parseQuery`'st, mis fraasi puhul hoiab tühikud alles, nii et `"samson jutlus"` otsib tervikstringi, mida ükski üksik väli ei sisalda.

- [ ] **Step 4: Käivita testid ja veendu, et need lähevad läbi**

Run: `node --test tests/search.test.js`
Expected: PASS, 18 testi

- [ ] **Step 5: Commit**

```bash
git add docs/search.js tests/search.test.js
git commit -m "Lisa kirje sobitamine otsingupäringuga"
```

---

### Task 4: Sarnaste kirjapiltide soovitamine

**Files:**
- Modify: `docs/search.js`
- Modify: `tests/search.test.js`

**Interfaces:**
- Consumes: `SEARCH_FIELDS`, `normalizeForSearch` (Task 1, 3)
- Produces: `suggestSimilar(records, term, limit = 5) -> Array<{value: string, count: number}>` — kahanevas esinemisjärjekorras

- [ ] **Step 1: Kirjuta läbikukkuvad testid**

Lisa faili `tests/search.test.js`:

```javascript
import { suggestSimilar, editDistance } from '../docs/search.js';

test('editDistance loeb asendused ja lisamised', () => {
  assert.equal(editDistance('reval', 'rewal'), 1);
  assert.equal(editDistance('reval', 'revall'), 1);
  assert.equal(editDistance('reval', 'reval'), 0);
  assert.equal(editDistance('kass', 'koer'), 3);
});

test('suggestSimilar pakub andmestikus esinevaid lähedasi sõnu', () => {
  const records = [
    { trükkimiskoht: 'Rewal :' },
    { trükkimiskoht: 'Rewal,' },
    { trükkimiskoht: 'Revall :' },
    { trükkimiskoht: 'Dorpat,' },
  ];
  const soovitused = suggestSimilar(records, 'reval');
  assert.equal(soovitused[0].value, 'rewal');
  assert.equal(soovitused[0].count, 2);
  assert.ok(soovitused.some((s) => s.value === 'revall'));
  assert.ok(!soovitused.some((s) => s.value === 'dorpat'));
});

test('suggestSimilar tagastab tühja massiivi, kui midagi lähedast pole', () => {
  const records = [{ pealkiri: 'Kalender' }];
  assert.deepEqual(suggestSimilar(records, 'xyzzy'), []);
});

test('suggestSimilar ei paku sõna, mis on juba täpne vaste', () => {
  const records = [{ pealkiri: 'Kalender' }];
  assert.deepEqual(suggestSimilar(records, 'kalender'), []);
});
```

- [ ] **Step 2: Käivita testid ja veendu, et need kukuvad läbi**

Run: `node --test tests/search.test.js`
Expected: FAIL — `suggestSimilar is not a function`

- [ ] **Step 3: Kirjuta teostus**

Lisa faili `docs/search.js`:

```javascript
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
```

- [ ] **Step 4: Käivita testid ja veendu, et need lähevad läbi**

Run: `node --test tests/search.test.js`
Expected: PASS, 22 testi

- [ ] **Step 5: Commit**

```bash
git add docs/search.js tests/search.test.js
git commit -m "Lisa lähedaste kirjapiltide soovitamine tulemusteta otsingul"
```

---

### Task 5: Märksõnade lahutamine ja hierarhia

**Files:**
- Create: `docs/facets.js`
- Create: `tests/facets.test.js`

**Interfaces:**
- Produces:
  - `splitKeywords(value) -> string[]` — `;`-ga eraldatud märksõnad, lõpupunkt eemaldatud
  - `keywordPath(keyword) -> string[]` — ` - `-ga eraldatud hierarhiatasemed
  - `recordKeywords(record) -> string[]` — `märksõna` ja `märksõna2` kokku, duplikaadid eemaldatud

- [ ] **Step 1: Kirjuta läbikukkuvad testid**

Fail `tests/facets.test.js`:

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import { splitKeywords, keywordPath, recordKeywords } from '../docs/facets.js';

test('splitKeywords eemaldab lõpupunkti', () => {
  assert.deepEqual(splitKeywords('Metsandus.'), ['Metsandus']);
});

test('splitKeywords lahutab semikooloniga eraldatud väärtused', () => {
  assert.deepEqual(splitKeywords('keisrinnad.;sünnipäevad.'), [
    'keisrinnad',
    'sünnipäevad',
  ]);
});

test('splitKeywords tagastab tühja massiivi tühja väärtuse korral', () => {
  assert.deepEqual(splitKeywords(''), []);
  assert.deepEqual(splitKeywords(null), []);
  assert.deepEqual(splitKeywords('   '), []);
});

test('keywordPath lahutab hierarhiatasemed', () => {
  assert.deepEqual(keywordPath('Luule - juhuluule - ülistusluule'), [
    'Luule',
    'juhuluule',
    'ülistusluule',
  ]);
});

test('keywordPath tagastab ühetasemelise märksõna massiivina', () => {
  assert.deepEqual(keywordPath('Metsandus'), ['Metsandus']);
});

test('keywordPath talub nelja taset', () => {
  const path = keywordPath('Ülikoolid - Tartu - kutsed ja korraldused - ladinakeelsed');
  assert.equal(path.length, 4);
  assert.equal(path[3], 'ladinakeelsed');
});

test('recordKeywords liidab mõlemad märksõnaväljad', () => {
  const record = {
    märksõna: 'Luule - juhuluule.',
    märksõna2: 'sünnipäevad.',
  };
  assert.deepEqual(recordKeywords(record), ['Luule - juhuluule', 'sünnipäevad']);
});

test('recordKeywords eemaldab duplikaadid', () => {
  const record = { märksõna: 'Luule.', märksõna2: 'Luule.' };
  assert.deepEqual(recordKeywords(record), ['Luule']);
});

test('recordKeywords talub puuduvaid välju', () => {
  assert.deepEqual(recordKeywords({}), []);
});
```

- [ ] **Step 2: Käivita testid ja veendu, et need kukuvad läbi**

Run: `node --test tests/facets.test.js`
Expected: FAIL — `Cannot find module '../docs/facets.js'`

- [ ] **Step 3: Kirjuta teostus**

Fail `docs/facets.js`:

```javascript
/**
 * Fassetiloendid ja märksõnapuu. Ei tohi viidata DOM-ile.
 */

const KEYWORD_FIELDS = ['märksõna', 'märksõna2'];
const HIERARCHY_SEPARATOR = ' - ';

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
```

- [ ] **Step 4: Käivita testid ja veendu, et need lähevad läbi**

Run: `node --test tests/facets.test.js`
Expected: PASS, 9 testi

- [ ] **Step 5: Commit**

```bash
git add docs/facets.js tests/facets.test.js
git commit -m "Lisa märksõnade lahutamine ja hierarhia parsimine"
```

---

### Task 6: Fassetiloendid ja keelenimed

**Files:**
- Modify: `docs/facets.js`
- Modify: `tests/facets.test.js`

**Interfaces:**
- Consumes: `recordKeywords`, `keywordPath` (Task 5)
- Produces:
  - `LANGUAGE_NAMES: Record<string, string>` — ISO 639-2 kood → eestikeelne nimi
  - `languageName(code) -> string` — tundmatu kood tagastatakse muutmata
  - `countFacet(records, field) -> Array<{value: string, count: number}>` — kahanevas järjekorras
  - `buildKeywordTree(records) -> Array<{name: string, count: number, children: Array}>` — tipptasemed kahanevas järjekorras

- [ ] **Step 1: Kirjuta läbikukkuvad testid**

Lisa faili `tests/facets.test.js`:

```javascript
import { countFacet, buildKeywordTree, languageName, LANGUAGE_NAMES } from '../docs/facets.js';

test('languageName tõlgib ISO-koodid', () => {
  assert.equal(languageName('ger'), 'saksa');
  assert.equal(languageName('lat'), 'ladina');
  assert.equal(languageName('est'), 'eesti');
  assert.equal(languageName('swe'), 'rootsi');
  assert.equal(languageName('rus'), 'vene');
});

test('LANGUAGE_NAMES katab kõik 21 andmestikus esinevat koodi', () => {
  const koodid = ['ger', 'lat', 'est', 'swe', 'rus', 'fre', 'gre', 'nds', 'dut',
    'fin', 'lav', 'ita', 'eng', 'pol', 'dan', 'ato', 'zxx', 'reo', 'rco', 'heb', 'ero'];
  for (const kood of koodid) {
    assert.ok(LANGUAGE_NAMES[kood], `kood ${kood} puudub`);
  }
});

test('languageName tagastab tundmatu koodi muutmata', () => {
  assert.equal(languageName('xxx'), 'xxx');
});

test('countFacet loendab väärtused kahanevas järjekorras', () => {
  const records = [
    { koht: 'Tallinn' }, { koht: 'Tartu' }, { koht: 'Tallinn' }, { koht: '' },
  ];
  assert.deepEqual(countFacet(records, 'koht'), [
    { value: 'Tallinn', count: 2 },
    { value: 'Tartu', count: 1 },
  ]);
});

test('countFacet jätab tühjad väärtused välja', () => {
  const records = [{ autor: '' }, { autor: null }, { autor: 'Hezel' }];
  assert.deepEqual(countFacet(records, 'autor'), [{ value: 'Hezel', count: 1 }]);
});

test('buildKeywordTree koondab tipptasemed', () => {
  const records = [
    { märksõna: 'Luule - juhuluule - ülistusluule.' },
    { märksõna: 'Luule - juhuluule - pühendusluule.' },
    { märksõna: 'Metsandus.' },
  ];
  const tree = buildKeywordTree(records);
  assert.equal(tree[0].name, 'Luule');
  assert.equal(tree[0].count, 2);
  assert.equal(tree[0].children[0].name, 'juhuluule');
  assert.equal(tree[0].children[0].count, 2);
  assert.equal(tree[0].children[0].children.length, 2);
  assert.equal(tree[1].name, 'Metsandus');
  assert.equal(tree[1].children.length, 0);
});

test('buildKeywordTree loeb kirjet tipptasemel ainult korra', () => {
  // sama kirje kahe alamteemaga sama tipptaseme all
  const records = [{ märksõna: 'Luule - juhuluule.', märksõna2: 'Luule - oodid.' }];
  const tree = buildKeywordTree(records);
  assert.equal(tree[0].count, 1);
});
```

- [ ] **Step 2: Käivita testid ja veendu, et need kukuvad läbi**

Run: `node --test tests/facets.test.js`
Expected: FAIL — `countFacet is not a function`

- [ ] **Step 3: Kirjuta teostus**

Lisa faili `docs/facets.js`:

```javascript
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
```

- [ ] **Step 4: Käivita testid ja veendu, et need lähevad läbi**

Run: `node --test tests/facets.test.js`
Expected: PASS, 16 testi

- [ ] **Step 5: Commit**

```bash
git add docs/facets.js tests/facets.test.js
git commit -m "Lisa fassetiloendid, keelenimed ja märksõnapuu"
```

---

### Task 7: Filtrite kuhjamine ja kaetuse arvutus

**Files:**
- Create: `docs/filters.js`
- Create: `tests/filters.test.js`

**Interfaces:**
- Consumes: `parseQuery`, `recordMatchesQuery` (Task 2-3), `recordKeywords`, `keywordPath` (Task 5)
- Produces:
  - `emptyState() -> FilterState` kus `FilterState = {query: string, yearFrom: string, yearTo: string, keyword: string[], facets: Record<string, string[]>}`
  - `applyFilters(records, state) -> object[]`
  - `coverage(records, field) -> number` — täidetud kirjete osakaal 0-100, ümardatud täisarvuni
  - `FACET_FIELDS: Array<{field: string, label: string}>`

`keyword` on hierarhiatee massiivina (`['Luule', 'juhuluule']`), mitte string — nii saab filtreerida mis tahes tasemel ja alamteemad tulevad automaatselt kaasa.

- [ ] **Step 1: Kirjuta läbikukkuvad testid**

Fail `tests/filters.test.js`:

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, applyFilters, coverage, FACET_FIELDS } from '../docs/filters.js';

const records = [
  { pealkiri: 'Jutlus', autor: 'Hezel, Johann', aasta: '1790', koht: 'Tartu',
    põhikeel: 'ger', märksõna: 'Religioosne kirjandus - jutlused.' },
  { pealkiri: 'Ood', autor: 'Samson, Gustav', aasta: '1820', koht: 'Riia',
    põhikeel: 'lat', märksõna: 'Luule - juhuluule - ülistusluule.' },
  { pealkiri: 'Kalender', autor: '', aasta: '1750', koht: 'Tallinn',
    põhikeel: 'est', märksõna: 'Kalendrid.' },
  { pealkiri: 'Eleegia', autor: 'Samson, Otto', aasta: '1830', koht: 'Tartu',
    põhikeel: 'lat', märksõna: 'Luule - juhuluule - pühendusluule.' },
];

test('emptyState ei filtreeri midagi välja', () => {
  assert.equal(applyFilters(records, emptyState()).length, 4);
});

test('vaba otsing filtreerib', () => {
  const state = { ...emptyState(), query: 'samson' };
  assert.equal(applyFilters(records, state).length, 2);
});

test('aastavahemik piirab mõlemast otsast', () => {
  const state = { ...emptyState(), yearFrom: '1800', yearTo: '1825' };
  const tulemus = applyFilters(records, state);
  assert.equal(tulemus.length, 1);
  assert.equal(tulemus[0].pealkiri, 'Ood');
});

test('ainult alumine aastapiir töötab', () => {
  const state = { ...emptyState(), yearFrom: '1800' };
  assert.equal(applyFilters(records, state).length, 2);
});

test('ainult ülemine aastapiir töötab', () => {
  const state = { ...emptyState(), yearTo: '1790' };
  assert.equal(applyFilters(records, state).length, 2);
});

test('märksõnafilter tipptasemel haarab kõik alamteemad', () => {
  const state = { ...emptyState(), keyword: ['Luule'] };
  assert.equal(applyFilters(records, state).length, 2);
});

test('märksõnafilter alamtasemel kitsendab', () => {
  const state = { ...emptyState(), keyword: ['Luule', 'juhuluule', 'ülistusluule'] };
  const tulemus = applyFilters(records, state);
  assert.equal(tulemus.length, 1);
  assert.equal(tulemus[0].pealkiri, 'Ood');
});

test('fassetifilter valib väärtuse järgi', () => {
  const state = { ...emptyState(), facets: { koht: ['Tartu'] } };
  assert.equal(applyFilters(records, state).length, 2);
});

test('sama fasseti mitu väärtust on VÕI-seoses', () => {
  const state = { ...emptyState(), facets: { koht: ['Tartu', 'Riia'] } };
  assert.equal(applyFilters(records, state).length, 3);
});

test('eri fassetid on JA-seoses ja kuhjuvad', () => {
  const state = { ...emptyState(), facets: { koht: ['Tartu'], põhikeel: ['lat'] } };
  const tulemus = applyFilters(records, state);
  assert.equal(tulemus.length, 1);
  assert.equal(tulemus[0].pealkiri, 'Eleegia');
});

test('otsing ja fassetid kuhjuvad koos', () => {
  const state = { ...emptyState(), query: 'samson', facets: { koht: ['Tartu'] } };
  assert.equal(applyFilters(records, state).length, 1);
});

test('coverage arvutab täidetud väljade osakaalu', () => {
  assert.equal(coverage(records, 'autor'), 75);
  assert.equal(coverage(records, 'pealkiri'), 100);
});

test('coverage tagastab tühja hulga korral 0', () => {
  assert.equal(coverage([], 'autor'), 0);
});

test('FACET_FIELDS kasutab normaliseeritud kohavälja', () => {
  const väljad = FACET_FIELDS.map((f) => f.field);
  assert.ok(väljad.includes('koht'), 'peab kasutama normaliseeritud koht-välja');
  assert.ok(!väljad.includes('trükkimiskoht'), 'trükkimiskoht laguneks variantideks');
});
```

- [ ] **Step 2: Käivita testid ja veendu, et need kukuvad läbi**

Run: `node --test tests/filters.test.js`
Expected: FAIL — `Cannot find module '../docs/filters.js'`

- [ ] **Step 3: Kirjuta teostus**

Fail `docs/filters.js`:

```javascript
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
```

- [ ] **Step 4: Käivita testid ja veendu, et need lähevad läbi**

Run: `node --test tests/filters.test.js`
Expected: PASS, 14 testi

- [ ] **Step 5: Käivita kõik testid koos**

Run: `node --test`
Expected: PASS, 52 testi kokku

Node 22 ei võta `--test` järel kaustanime (tõlgendab seda moodulina) — argumendita kuju leiab testid ise üles.

- [ ] **Step 6: Commit**

```bash
git add docs/filters.js tests/filters.test.js
git commit -m "Lisa kuhjuvad filtrid ja väljade kaetuse arvutus"
```

---

### Task 8: Andmete ettevalmistus — CSV lugemine ja puhastus

**Files:**
- Create: `build.py`
- Create: `tests/test_build.py`

**Interfaces:**
- Produces:
  - `YEAR_LIMIT: int = 1840`
  - `clean_value(value: str) -> str` — `"NA"` ja tühikud → `""`
  - `clean_record(record: dict) -> dict` — puhastab väärtused, eemaldab alati tühjad veerud
  - `EMPTY_COLUMNS: tuple[str, ...]` — veerud, mis on andmestikus 100% tühjad

- [ ] **Step 1: Kirjuta läbikukkuvad testid**

Fail `tests/test_build.py`:

```python
"""build.py puhaste funktsioonide testid. Käivita: python3 -m unittest discover tests"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from build import YEAR_LIMIT, clean_value, clean_record, normalize_title


class TestCleanValue(unittest.TestCase):
    def test_na_muutub_tuhjaks(self):
        self.assertEqual(clean_value("NA"), "")

    def test_tuhikutega_na_muutub_tuhjaks(self):
        self.assertEqual(clean_value("  NA  "), "")

    def test_tavaline_vaartus_sailib(self):
        self.assertEqual(clean_value("Tartu"), "Tartu")

    def test_umbritsevad_tuhikud_eemaldatakse(self):
        self.assertEqual(clean_value("  Tartu  "), "Tartu")

    def test_none_muutub_tuhjaks(self):
        self.assertEqual(clean_value(None), "")

    def test_na_sona_sees_sailib(self):
        # "Nathanael" ei tohi kaduda
        self.assertEqual(clean_value("Nathanael"), "Nathanael")


class TestCleanRecord(unittest.TestCase):
    def test_eemaldab_alati_tuhjad_veerud(self):
        record = {"pealkiri": "Jutlus", "X922.a": "", "X922.d": ""}
        self.assertEqual(clean_record(record), {"pealkiri": "Jutlus"})

    def test_puhastab_na_vaartused(self):
        record = {"pealkiri": "Jutlus", "autor": "NA"}
        self.assertEqual(clean_record(record), {"pealkiri": "Jutlus", "autor": ""})


class TestNormalizeTitle(unittest.TestCase):
    def test_teisendab_vaiketaheks_ja_eemaldab_kirjavahemargid(self):
        self.assertEqual(normalize_title("Jutlus, surnute :ülestõusmisest"),
                         "jutlus surnute ülestõusmisest")

    def test_surub_tuhikud_kokku(self):
        self.assertEqual(normalize_title("Jutlus    surnute"), "jutlus surnute")

    def test_piirab_60_tahemargini(self):
        self.assertEqual(len(normalize_title("a" * 100)), 60)

    def test_talub_tuhja_vaartust(self):
        self.assertEqual(normalize_title(""), "")
        self.assertEqual(normalize_title(None), "")


class TestConstants(unittest.TestCase):
    def test_aastapiir(self):
        self.assertEqual(YEAR_LIMIT, 1840)


if __name__ == "__main__":
    unittest.main()
```

- [ ] **Step 2: Käivita testid ja veendu, et need kukuvad läbi**

Run: `python3 -m unittest discover tests -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'build'`

- [ ] **Step 3: Kirjuta teostus**

Fail `build.py`:

```python
#!/usr/bin/env python3
"""
Valmistab ERB otsinguliidese andmefaili.

Loeb erb_1840.csv, lisab enb_books.tsv-st digiteeritud eksemplaride URL-id
ja kirjutab docs/data.json.

Kasutus:
    python3 build.py

Sõltuvused: ainult Pythoni standardteek.
"""
import csv
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

# Ajapiir. Ainus koht, kus see number esineb — piiri nihutamiseks
# muuda ainult siin.
YEAR_LIMIT = 1840

ROOT = Path(__file__).resolve().parent
ERB_CSV = ROOT / "erb_1840.csv"
ENB_TSV = ROOT / "enb_books.tsv"
OUTPUT_JSON = ROOT / "docs" / "data.json"

# Veerud, mis on erb_1840.csv-s 100% tühjad — ballast.
EMPTY_COLUMNS = ("X922.a", "X922.d")

# Mitu tähemärki pealkirjast vastendusvõtmesse.
TITLE_KEY_LENGTH = 60

_PUNCTUATION = re.compile(r"[^a-zäöüõšžßåæœ0-9 ]")
_WHITESPACE = re.compile(r"\s+")


def clean_value(value):
    """'NA' on CSV-s tekstina — see tähendab puuduvat väärtust, mitte sisu."""
    if value is None:
        return ""
    stripped = str(value).strip()
    return "" if stripped == "NA" else stripped


def clean_record(record):
    """Puhastab väärtused ja eemaldab alati tühjad veerud."""
    return {
        key: clean_value(value)
        for key, value in record.items()
        if key not in EMPTY_COLUMNS
    }


def normalize_title(title):
    """
    Pealkirja vastendusvõti: väiketähed, kirjavahemärgid eemaldatud,
    tühikud kokku surutud, esimesed 60 tähemärki.

    60 on kompromiss: vanade trükiste barokk-pealkirjad algavad tihti
    sarnaselt, aga transkriptsioonierinevused kuhjuvad pikemas tekstis.
    """
    if not title:
        return ""
    lowered = str(title).lower()
    without_punctuation = _PUNCTUATION.sub(" ", lowered)
    collapsed = _WHITESPACE.sub(" ", without_punctuation).strip()
    return collapsed[:TITLE_KEY_LENGTH]


def read_erb(path=ERB_CSV):
    """Loeb erb_1840.csv puhastatud kirjetena."""
    with open(path, encoding="utf-8", newline="") as handle:
        return [clean_record(row) for row in csv.DictReader(handle)]


def main():
    if not ERB_CSV.exists():
        sys.exit(f"Puudub {ERB_CSV}")
    records = read_erb()
    print(f"Loetud {len(records)} kirjet failist {ERB_CSV.name}")
    OUTPUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    with open(OUTPUT_JSON, "w", encoding="utf-8") as handle:
        json.dump(records, handle, ensure_ascii=False)
    print(f"Kirjutatud {OUTPUT_JSON}")


if __name__ == "__main__":
    main()
```

- [ ] **Step 4: Käivita testid ja veendu, et need lähevad läbi**

Run: `python3 -m unittest discover tests -v`
Expected: PASS, 13 testi

- [ ] **Step 5: Commit**

```bash
git add build.py tests/test_build.py
git commit -m "Lisa andmete ettevalmistusskript CSV lugemise ja puhastusega"
```

---

### Task 9: URL-ide vastendamine enb_books.tsv-st

**Files:**
- Modify: `build.py`
- Modify: `tests/test_build.py`

**Interfaces:**
- Consumes: `normalize_title`, `clean_value`, `YEAR_LIMIT` (Task 8)
- Produces:
  - `build_url_index(enb_rows) -> dict[tuple[str, str], set[str]]` — võti `(normaliseeritud pealkiri, aasta)`, väärtus URL-ide hulk
  - `resolve_url(index, title, year) -> str` — tühi string, kui vastet pole või kui vasted on vastuolulised
  - `add_urls(records, index) -> int` — muudab kirjeid kohapeal, tagastab lisatud URL-ide arvu

- [ ] **Step 1: Kirjuta läbikukkuvad testid**

Lisa faili `tests/test_build.py` enne `if __name__`-plokki:

```python
from build import build_url_index, resolve_url, add_urls


class TestUrlIndex(unittest.TestCase):
    def _index(self):
        rows = [
            {"title": "Jutlus surnute ülestõusmisest",
             "publication_date_cleaned": "1790",
             "access_uri": "https://digar.ee/1"},
            {"title": "Ood keisrinnale", "publication_date_cleaned": "1820",
             "access_uri": ""},
            # kaks kirjet sama võtmega, sama URL
            {"title": "Kalender", "publication_date_cleaned": "1750",
             "access_uri": "https://digar.ee/2"},
            {"title": "Kalender", "publication_date_cleaned": "1750",
             "access_uri": "https://digar.ee/2"},
            # kaks kirjet sama võtmega, ERINEVAD URL-id
            {"title": "Eleegia", "publication_date_cleaned": "1830",
             "access_uri": "https://digar.ee/3"},
            {"title": "Eleegia", "publication_date_cleaned": "1830",
             "access_uri": "https://digar.ee/4"},
        ]
        return build_url_index(rows)

    def test_uhene_vaste_annab_urli(self):
        url = resolve_url(self._index(), "Jutlus surnute ülestõusmisest", "1790")
        self.assertEqual(url, "https://digar.ee/1")

    def test_kirjavahemargid_ei_takista_vastendust(self):
        url = resolve_url(self._index(), "Jutlus, surnute :ülestõusmisest", "1790")
        self.assertEqual(url, "https://digar.ee/1")

    def test_sama_url_mitmel_vastel_lubatud(self):
        self.assertEqual(resolve_url(self._index(), "Kalender", "1750"),
                         "https://digar.ee/2")

    def test_vastuolulised_urlid_jaetakse_lisamata(self):
        # Vale link skanni juurde on halvem kui link puudu.
        self.assertEqual(resolve_url(self._index(), "Eleegia", "1830"), "")

    def test_vaste_puudumisel_tuhi(self):
        self.assertEqual(resolve_url(self._index(), "Olematu teos", "1700"), "")

    def test_vale_aasta_ei_vastendu(self):
        self.assertEqual(
            resolve_url(self._index(), "Jutlus surnute ülestõusmisest", "1791"), "")

    def test_tuhi_access_uri_ei_lahe_indeksisse(self):
        self.assertEqual(resolve_url(self._index(), "Ood keisrinnale", "1820"), "")


class TestAddUrls(unittest.TestCase):
    def test_lisab_url_valja_koigile_kirjetele(self):
        index = build_url_index([
            {"title": "Jutlus", "publication_date_cleaned": "1790",
             "access_uri": "https://digar.ee/1"},
        ])
        records = [
            {"pealkiri": "Jutlus", "aasta": "1790"},
            {"pealkiri": "Kalender", "aasta": "1750"},
        ]
        count = add_urls(records, index)
        self.assertEqual(count, 1)
        self.assertEqual(records[0]["url"], "https://digar.ee/1")
        # Väli on olemas ka siis, kui väärtust pole — nii on JSON ühtlane
        self.assertEqual(records[1]["url"], "")
```

- [ ] **Step 2: Käivita testid ja veendu, et need kukuvad läbi**

Run: `python3 -m unittest discover tests -v`
Expected: FAIL — `ImportError: cannot import name 'build_url_index'`

- [ ] **Step 3: Kirjuta teostus**

Lisa faili `build.py` enne `main()`-funktsiooni:

```python
def build_url_index(enb_rows):
    """
    Indeks võtmega (normaliseeritud pealkiri, aasta) -> URL-ide hulk.

    Hulk, mitte üksik väärtus: sama võtmega võib olla mitu kirjet ja
    peame teadma, kas nad on omavahel nõus.
    """
    index = defaultdict(set)
    for row in enb_rows:
        url = clean_value(row.get("access_uri"))
        if not url:
            continue
        key = (normalize_title(row.get("title")),
               clean_value(row.get("publication_date_cleaned")))
        index[key].add(url)
    return index


def resolve_url(index, title, year):
    """
    URL ainult siis, kui vastus on üheselt selge.

    Kui sama võtmega kirjed viitavad ERINEVATELE URL-idele, ei saa me
    teada, milline neist on õige — sel juhul jääb väli tühjaks.
    Vale link skanni juurde on halvem kui link puudu.
    """
    urls = index.get((normalize_title(title), clean_value(year)))
    if not urls or len(urls) > 1:
        return ""
    return next(iter(urls))


def add_urls(records, index):
    """Lisab igale kirjele 'url' välja. Tagastab lisatud URL-ide arvu."""
    added = 0
    for record in records:
        url = resolve_url(index, record.get("pealkiri"), record.get("aasta"))
        record["url"] = url
        if url:
            added += 1
    return added


def read_enb(path=ENB_TSV):
    """
    Loeb enb_books.tsv kuni-YEAR_LIMIT kirjed.

    Fail on 185 MB ja seetõttu .gitignore'is — loeme voona, mitte mällu.
    csv.field_size_limit on vajalik, sest mõned väljad on väga pikad.
    """
    csv.field_size_limit(10 ** 9)
    with open(path, encoding="utf-8", newline="") as handle:
        for row in csv.DictReader(handle, delimiter="\t"):
            try:
                year = int(row["publication_date_cleaned"])
            except (ValueError, TypeError, KeyError):
                continue
            if year <= YEAR_LIMIT:
                yield row
```

Asenda `main()` funktsioon:

```python
def main():
    if not ERB_CSV.exists():
        sys.exit(f"Puudub {ERB_CSV}")
    records = read_erb()
    print(f"Loetud {len(records)} kirjet failist {ERB_CSV.name}")

    if ENB_TSV.exists():
        index = build_url_index(read_enb())
        added = add_urls(records, index)
        print(f"Lisatud {added} URL-i ({added / len(records) * 100:.1f}%)")
    else:
        # enb_books.tsv on .gitignore'is — leht peab ehituma ka ilma selleta,
        # lihtsalt ilma linkideta digiteeritud eksemplaridele.
        for record in records:
            record["url"] = ""
        print(f"HOIATUS: {ENB_TSV.name} puudub, URL-e ei lisata.")
        print("Laadi alla: https://doi.org/10.5281/zenodo.14083326")

    OUTPUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    with open(OUTPUT_JSON, "w", encoding="utf-8") as handle:
        json.dump(records, handle, ensure_ascii=False)
    size_mb = OUTPUT_JSON.stat().st_size / 1e6
    print(f"Kirjutatud {OUTPUT_JSON} ({size_mb:.1f} MB)")
```

- [ ] **Step 4: Käivita testid ja veendu, et need lähevad läbi**

Run: `python3 -m unittest discover tests -v`
Expected: PASS, 21 testi

- [ ] **Step 5: Käivita skript päris andmetel**

Run: `python3 build.py`
Expected:
```
Loetud 10399 kirjet failist erb_1840.csv
Lisatud 2671 URL-i (25.7%)
Kirjutatud .../docs/data.json (12.8 MB)
```

Kui URL-ide arv erineb oluliselt 2671-st, on vastendusloogika muutunud — uuri enne edasiminekut.

- [ ] **Step 6: Lisa `docs/data.json` gitti**

Fail on 12,8 MB — alla GitHubi 100 MB piiri, aga üle 50 MB hoiatuspiiri ei lähe. Ta **peab** repos olema, sest GitHub Pages serveerib staatilisi faile ja `build.py` ei jookse serveris.

```bash
git add build.py tests/test_build.py docs/data.json
git commit -m "Lisa digar-linkide vastendamine enb_books.tsv-st"
```

---

### Task 10: Lehe struktuur ja kujundus

**Files:**
- Create: `docs/index.html`
- Create: `docs/style.css`

**Interfaces:**
- Produces: DOM-elemendid ID-dega, mida `app.js` (Task 11) kasutab:
  `#otsing`, `#aasta-alates`, `#aasta-kuni`, `#fassetid`, `#marksonapuu`,
  `#tulemused`, `#kokkuvõte`, `#aktiivsed-filtrid`, `#soovitused`, `#laadimine`

- [ ] **Step 1: Loo `docs/index.html`**

```html
<!DOCTYPE html>
<html lang="et">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>ERB otsing — eesti rahvusbibliograafia kuni 1840</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header>
    <h1>Eesti rahvusbibliograafia kuni 1840</h1>
    <p class="alapealkiri">10 399 kirjet</p>
  </header>

  <div class="otsinguriba">
    <input type="search" id="otsing" placeholder="Otsi pealkirjast, autorist, märksõnast, trükkalist…"
           autocomplete="off" spellcheck="false">
    <label class="aastad">
      Aastad
      <input type="number" id="aasta-alates" placeholder="1535" min="1400" max="1840">
      <span>–</span>
      <input type="number" id="aasta-kuni" placeholder="1840" min="1400" max="1840">
    </label>
  </div>

  <p class="vihje">
    Otsing leiab osalisi sõnu: <code>samson</code> annab ka <code>Samsonius</code>.
    Mitu sõna tähendab, et kõik peavad esinema. Täpne fraas käib jutumärkides:
    <code>"vana testament"</code>.
  </p>

  <div id="aktiivsed-filtrid" class="aktiivsed-filtrid" hidden></div>

  <main>
    <aside id="fassetid" class="fassetid">
      <section class="fassett">
        <h2>Märksõna</h2>
        <div id="marksonapuu"></div>
      </section>
    </aside>

    <section class="tulemuste-ala">
      <p id="laadimine" class="laadimine">Laen andmeid…</p>
      <div id="kokkuvõte" class="kokkuvõte" hidden></div>
      <div id="soovitused" class="soovitused" hidden></div>
      <ol id="tulemused" class="tulemused"></ol>
    </section>
  </main>

  <script type="module" src="app.js"></script>
</body>
</html>
```

Märkus: `id="marksonapuu"` on tahtlikult ilma täpitähtedeta, sest seda ID-d loetakse ka CSS-selektorist. `#kokkuvõte` on täpitähega ja seda kasutatakse ainult JavaScriptist — see töötab, kuid uusi täpitähtedega ID-sid ei tasu juurde teha.

- [ ] **Step 2: Loo `docs/style.css`**

```css
:root {
  --tekst: #1a1a1a;
  --hall: #666;
  --joon: #ddd;
  --taust: #fff;
  --esile: #7a1f1f;
  --taust-hele: #f7f5f2;
}

* { box-sizing: border-box; }

body {
  margin: 0;
  padding: 1.5rem;
  max-width: 1400px;
  font: 16px/1.5 Georgia, "Times New Roman", serif;
  color: var(--tekst);
  background: var(--taust);
}

header h1 { margin: 0 0 .25rem; font-size: 1.6rem; }
.alapealkiri { margin: 0 0 1.25rem; color: var(--hall); }

.otsinguriba {
  display: flex;
  flex-wrap: wrap;
  gap: .75rem;
  align-items: center;
}

#otsing {
  flex: 1 1 24rem;
  padding: .6rem .8rem;
  font: inherit;
  border: 1px solid var(--joon);
  border-radius: 3px;
}

.aastad { display: flex; align-items: center; gap: .4rem; color: var(--hall); }
.aastad input { width: 5.5rem; padding: .6rem .5rem; font: inherit;
                border: 1px solid var(--joon); border-radius: 3px; }

.vihje { margin: .6rem 0 1rem; font-size: .85rem; color: var(--hall); }
.vihje code { background: var(--taust-hele); padding: .1rem .3rem; border-radius: 2px; }

.aktiivsed-filtrid { display: flex; flex-wrap: wrap; gap: .4rem; margin-bottom: 1rem; }
.filtrisilt {
  display: inline-flex; gap: .4rem; align-items: center;
  padding: .2rem .5rem; background: var(--taust-hele);
  border: 1px solid var(--joon); border-radius: 3px; font-size: .85rem;
}
.filtrisilt button {
  border: 0; background: none; cursor: pointer; color: var(--hall);
  font: inherit; padding: 0; line-height: 1;
}
.filtrisilt button:hover { color: var(--esile); }

main { display: grid; grid-template-columns: 17rem 1fr; gap: 2rem; align-items: start; }
@media (max-width: 800px) { main { grid-template-columns: 1fr; } }

.fassett { margin-bottom: 1.5rem; }
.fassett h2 { font-size: .8rem; text-transform: uppercase; letter-spacing: .05em;
              color: var(--hall); margin: 0 0 .5rem; }

.fassetivalik {
  display: flex; justify-content: space-between; gap: .5rem;
  padding: .15rem 0; cursor: pointer; font-size: .9rem;
}
.fassetivalik:hover { color: var(--esile); }
.fassetivalik.valitud { font-weight: bold; color: var(--esile); }
.fassetivalik .arv { color: var(--hall); font-size: .8rem; font-variant-numeric: tabular-nums; }

.puu-sole { list-style: none; margin: 0; padding-left: 0; }
.puu-sole .puu-sole { padding-left: .9rem; border-left: 1px solid var(--joon); }
.puu-nupp { border: 0; background: none; cursor: pointer; color: var(--hall);
            width: 1rem; padding: 0; font: inherit; }

.kokkuvõte { margin-bottom: 1rem; padding-bottom: .5rem; border-bottom: 1px solid var(--joon); }
.kokkuvõte strong { font-size: 1.1rem; }
.kaetus { color: var(--hall); font-size: .85rem; }

.soovitused { padding: .75rem; background: var(--taust-hele); border-radius: 3px; margin-bottom: 1rem; }
.soovitused button { border: 0; background: none; color: var(--esile);
                     cursor: pointer; font: inherit; text-decoration: underline; padding: 0; }

.tulemused { list-style: none; margin: 0; padding: 0; }
.kirje { padding: .8rem 0; border-bottom: 1px solid var(--joon); }
.kirje-pealkiri { cursor: pointer; margin: 0 0 .2rem; font-size: 1rem; font-weight: normal; }
.kirje-pealkiri:hover { color: var(--esile); }
.kirje-meta { color: var(--hall); font-size: .85rem; }
.kirje-marksona { color: var(--hall); font-size: .82rem; font-style: italic; }

.kirje-detail { margin-top: .6rem; padding: .6rem; background: var(--taust-hele); font-size: .85rem; }
.kirje-detail dl { display: grid; grid-template-columns: 11rem 1fr; gap: .25rem .8rem; margin: 0; }
.kirje-detail dt { color: var(--hall); }
.kirje-detail dd { margin: 0; }

.laadimine { color: var(--hall); }
.tyhi-tulemus { color: var(--hall); padding: 1.5rem 0; }
```

- [ ] **Step 3: Kontrolli, et leht avaneb**

Run: `python3 -m http.server 8000 --directory docs`
Ava brauseris `http://localhost:8000`.
Expected: pealkiri, otsingukast ja tekst "Laen andmeid…". Konsoolis viga `app.js` puudumise kohta — see on ootuspärane, `app.js` tuleb järgmises ülesandes.

Peata server `Ctrl+C`.

- [ ] **Step 4: Commit**

```bash
git add docs/index.html docs/style.css
git commit -m "Lisa lehe struktuur ja kujundus"
```

---

### Task 11: Liidese kokkupanek

**Files:**
- Create: `docs/app.js`

**Interfaces:**
- Consumes: kõik eelnevad moodulid — `applyFilters`, `emptyState`, `coverage`, `FACET_FIELDS` (Task 7); `countFacet`, `buildKeywordTree`, `languageName`, `recordKeywords` (Task 5-6); `parseQuery`, `suggestSimilar` (Task 2, 4)

- [ ] **Step 1: Loo `docs/app.js`**

```javascript
/**
 * Liidese kokkupanek: andmete laadimine, DOM, sündmused, URL-i seisund.
 * Kogu loogika elab moodulites — siin on ainult ühendused.
 */
import { applyFilters, emptyState, coverage, FACET_FIELDS } from './filters.js';
import { countFacet, buildKeywordTree, languageName, recordKeywords } from './facets.js';
import { parseQuery, suggestSimilar } from './search.js';

const TULEMUSTE_SAMM = 100;

let kõikKirjed = [];
let seisund = emptyState();
let näidatavaid = TULEMUSTE_SAMM;

const el = (id) => document.getElementById(id);

// --- Kuvamine ---------------------------------------------------------

function kuvaKokkuvõte(tulemused) {
  const sihtmärk = el('kokkuvõte');
  sihtmärk.hidden = false;
  const märksõnaKate = coverage(tulemused, 'märksõna');
  const autoriKate = coverage(tulemused, 'autor');
  sihtmärk.innerHTML = '';

  const arv = document.createElement('strong');
  arv.textContent = `${tulemused.length.toLocaleString('et')} kirjet`;
  sihtmärk.append(arv);

  const koguarv = document.createElement('span');
  koguarv.textContent = ` ${kõikKirjed.length.toLocaleString('et')}-st`;
  sihtmärk.append(koguarv);

  if (tulemused.length > 0) {
    const kaetus = document.createElement('div');
    kaetus.className = 'kaetus';
    // Tahtlik: kui märksõnafilter annab 12 kirjet, peab kasutaja teadma,
    // kas ülejäänud puuduvad või on lihtsalt märksõnastamata.
    kaetus.textContent =
      `${märksõnaKate}% neist on märksõnastatud · ${autoriKate}%-l on autor teada`;
    sihtmärk.append(kaetus);
  }
}

function kuvaSoovitused(tulemused) {
  const sihtmärk = el('soovitused');
  sihtmärk.hidden = true;
  sihtmärk.innerHTML = '';
  if (tulemused.length > 0 || !seisund.query.trim()) return;

  const terms = parseQuery(seisund.query);
  if (terms.length !== 1) return;
  const soovitused = suggestSimilar(kõikKirjed, terms[0].text);
  if (soovitused.length === 0) return;

  sihtmärk.hidden = false;
  sihtmärk.append(`Vasteid ei leitud. Andmestikus esinevad lähedased kujud: `);
  soovitused.forEach((soovitus, i) => {
    if (i > 0) sihtmärk.append(', ');
    const nupp = document.createElement('button');
    nupp.textContent = soovitus.value;
    nupp.addEventListener('click', () => {
      seisund.query = soovitus.value;
      el('otsing').value = soovitus.value;
      uuenda();
    });
    sihtmärk.append(nupp, ` (${soovitus.count})`);
  });
}

function kirjeElement(kirje) {
  const li = document.createElement('li');
  li.className = 'kirje';

  const pealkiri = document.createElement('h3');
  pealkiri.className = 'kirje-pealkiri';
  pealkiri.textContent = kirje.pealkiri || '(pealkirjata)';
  li.append(pealkiri);

  const meta = document.createElement('div');
  meta.className = 'kirje-meta';
  const osad = [kirje.autor, kirje.koht, kirje.aasta, languageName(kirje.põhikeel)]
    .filter((osa) => osa);
  meta.textContent = osad.join(' · ');
  li.append(meta);

  const märksõnad = recordKeywords(kirje);
  if (märksõnad.length > 0) {
    const rida = document.createElement('div');
    rida.className = 'kirje-marksona';
    rida.textContent = märksõnad.join(' | ');
    li.append(rida);
  }

  let detail = null;
  pealkiri.addEventListener('click', () => {
    if (detail) {
      detail.remove();
      detail = null;
      return;
    }
    detail = document.createElement('div');
    detail.className = 'kirje-detail';
    const dl = document.createElement('dl');
    for (const [võti, väärtus] of Object.entries(kirje)) {
      if (!väärtus) continue;
      const dt = document.createElement('dt');
      dt.textContent = võti;
      const dd = document.createElement('dd');
      if (võti === 'url') {
        const link = document.createElement('a');
        link.href = väärtus;
        link.textContent = 'Digiteeritud eksemplar';
        link.target = '_blank';
        link.rel = 'noopener';
        dd.append(link);
      } else {
        dd.textContent = väärtus;
      }
      dl.append(dt, dd);
    }
    detail.append(dl);
    li.append(detail);
  });

  return li;
}

function kuvaTulemused(tulemused) {
  const sihtmärk = el('tulemused');
  sihtmärk.innerHTML = '';

  if (tulemused.length === 0) {
    const tühi = document.createElement('li');
    tühi.className = 'tyhi-tulemus';
    tühi.textContent = 'Ühtki kirjet ei leitud.';
    sihtmärk.append(tühi);
    return;
  }

  for (const kirje of tulemused.slice(0, näidatavaid)) {
    sihtmärk.append(kirjeElement(kirje));
  }

  if (tulemused.length > näidatavaid) {
    const li = document.createElement('li');
    const nupp = document.createElement('button');
    nupp.textContent = `Näita veel (${(tulemused.length - näidatavaid).toLocaleString('et')} veel)`;
    nupp.addEventListener('click', () => {
      näidatavaid += TULEMUSTE_SAMM;
      uuenda({ säilitaNäidatavaid: true });
    });
    li.append(nupp);
    sihtmärk.append(li);
  }
}

function kuvaFassetid(tulemused) {
  const sihtmärk = el('fassetid');
  // Märksõnapuu sektsioon on HTML-is olemas — muud fassetid lisatakse siia.
  [...sihtmärk.querySelectorAll('.fassett')]
    .filter((sektsioon) => !sektsioon.contains(el('marksonapuu')))
    .forEach((sektsioon) => sektsioon.remove());

  for (const { field, label } of FACET_FIELDS) {
    const väärtused = countFacet(tulemused, field);
    if (väärtused.length === 0) continue;

    const sektsioon = document.createElement('section');
    sektsioon.className = 'fassett';
    const pealkiri = document.createElement('h2');
    pealkiri.textContent = label;
    sektsioon.append(pealkiri);

    const valitud = seisund.facets[field] ?? [];
    for (const { value, count } of väärtused.slice(0, 15)) {
      const rida = document.createElement('div');
      rida.className = 'fassetivalik' + (valitud.includes(value) ? ' valitud' : '');
      const nimi = document.createElement('span');
      nimi.textContent = field === 'põhikeel' ? languageName(value) : value;
      const arv = document.createElement('span');
      arv.className = 'arv';
      arv.textContent = count.toLocaleString('et');
      rida.append(nimi, arv);
      rida.addEventListener('click', () => lülitaFassett(field, value));
      sektsioon.append(rida);
    }
    sihtmärk.append(sektsioon);
  }
}

function puuElement(sõlmed, tee) {
  const ul = document.createElement('ul');
  ul.className = 'puu-sole';
  for (const sõlm of sõlmed) {
    const praeguneTee = [...tee, sõlm.name];
    const li = document.createElement('li');
    const rida = document.createElement('div');
    const onValitud =
      seisund.keyword.length === praeguneTee.length &&
      seisund.keyword.every((osa, i) => osa === praeguneTee[i]);
    rida.className = 'fassetivalik' + (onValitud ? ' valitud' : '');

    const nimi = document.createElement('span');
    nimi.textContent = sõlm.name;
    const arv = document.createElement('span');
    arv.className = 'arv';
    arv.textContent = sõlm.count.toLocaleString('et');
    rida.append(nimi, arv);
    rida.addEventListener('click', () => {
      seisund.keyword = onValitud ? [] : praeguneTee;
      uuenda();
    });
    li.append(rida);

    // Alamteemad avatakse ainult valitud haru all — muidu oleks
    // puu kohe algusest peale loetamatu.
    const onValitudTeel =
      seisund.keyword.length >= praeguneTee.length &&
      praeguneTee.every((osa, i) => osa === seisund.keyword[i]);
    if (sõlm.children.length > 0 && onValitudTeel) {
      li.append(puuElement(sõlm.children, praeguneTee));
    }
    ul.append(li);
  }
  return ul;
}

function kuvaMärksõnapuu(tulemused) {
  const sihtmärk = el('marksonapuu');
  sihtmärk.innerHTML = '';
  const puu = buildKeywordTree(tulemused);
  sihtmärk.append(puuElement(puu.slice(0, 20), []));
}

function kuvaAktiivsedFiltrid() {
  const sihtmärk = el('aktiivsed-filtrid');
  sihtmärk.innerHTML = '';
  const sildid = [];

  if (seisund.keyword.length > 0) {
    sildid.push({
      tekst: `Märksõna: ${seisund.keyword.join(' - ')}`,
      eemalda: () => { seisund.keyword = []; },
    });
  }
  for (const [field, väärtused] of Object.entries(seisund.facets)) {
    const label = FACET_FIELDS.find((f) => f.field === field)?.label ?? field;
    for (const väärtus of väärtused) {
      sildid.push({
        tekst: `${label}: ${field === 'põhikeel' ? languageName(väärtus) : väärtus}`,
        eemalda: () => lülitaFassett(field, väärtus, { uuenda: false }),
      });
    }
  }
  if (seisund.yearFrom || seisund.yearTo) {
    sildid.push({
      tekst: `Aastad: ${seisund.yearFrom || '…'}–${seisund.yearTo || '…'}`,
      eemalda: () => {
        seisund.yearFrom = '';
        seisund.yearTo = '';
        el('aasta-alates').value = '';
        el('aasta-kuni').value = '';
      },
    });
  }

  sihtmärk.hidden = sildid.length === 0;
  for (const silt of sildid) {
    const span = document.createElement('span');
    span.className = 'filtrisilt';
    span.append(silt.tekst);
    const nupp = document.createElement('button');
    nupp.textContent = '×';
    nupp.title = 'Eemalda filter';
    nupp.addEventListener('click', () => { silt.eemalda(); uuenda(); });
    span.append(nupp);
    sihtmärk.append(span);
  }
}

// --- Seisund ----------------------------------------------------------

function lülitaFassett(field, value, { uuenda: kasUuenda = true } = {}) {
  const praegused = seisund.facets[field] ?? [];
  const uued = praegused.includes(value)
    ? praegused.filter((v) => v !== value)
    : [...praegused, value];
  if (uued.length === 0) delete seisund.facets[field];
  else seisund.facets[field] = uued;
  if (kasUuenda) uuenda();
}

function seisundUrli() {
  const params = new URLSearchParams();
  if (seisund.query) params.set('q', seisund.query);
  if (seisund.yearFrom) params.set('alates', seisund.yearFrom);
  if (seisund.yearTo) params.set('kuni', seisund.yearTo);
  if (seisund.keyword.length > 0) params.set('marksona', seisund.keyword.join(' - '));
  for (const [field, väärtused] of Object.entries(seisund.facets)) {
    params.set(field, väärtused.join('|'));
  }
  const query = params.toString();
  history.replaceState(null, '', query ? `?${query}` : location.pathname);
}

function seisundUrlist() {
  const params = new URLSearchParams(location.search);
  seisund = emptyState();
  seisund.query = params.get('q') ?? '';
  seisund.yearFrom = params.get('alates') ?? '';
  seisund.yearTo = params.get('kuni') ?? '';
  const märksõna = params.get('marksona');
  seisund.keyword = märksõna ? märksõna.split(' - ') : [];
  for (const { field } of FACET_FIELDS) {
    const väärtus = params.get(field);
    if (väärtus) seisund.facets[field] = väärtus.split('|');
  }
  el('otsing').value = seisund.query;
  el('aasta-alates').value = seisund.yearFrom;
  el('aasta-kuni').value = seisund.yearTo;
}

function uuenda({ säilitaNäidatavaid = false } = {}) {
  if (!säilitaNäidatavaid) näidatavaid = TULEMUSTE_SAMM;
  const tulemused = applyFilters(kõikKirjed, seisund);
  kuvaKokkuvõte(tulemused);
  kuvaSoovitused(tulemused);
  kuvaAktiivsedFiltrid();
  kuvaMärksõnapuu(tulemused);
  kuvaFassetid(tulemused);
  kuvaTulemused(tulemused);
  seisundUrli();
}

// --- Käivitus ---------------------------------------------------------

function seoSündmused() {
  let ajastaja;
  el('otsing').addEventListener('input', (sündmus) => {
    // Väike viivitus, et iga klahvivajutus ei käivitaks täisfiltreerimist.
    clearTimeout(ajastaja);
    ajastaja = setTimeout(() => {
      seisund.query = sündmus.target.value;
      uuenda();
    }, 150);
  });
  for (const [id, väli] of [['aasta-alates', 'yearFrom'], ['aasta-kuni', 'yearTo']]) {
    el(id).addEventListener('input', (sündmus) => {
      seisund[väli] = sündmus.target.value;
      uuenda();
    });
  }
}

async function käivita() {
  try {
    const vastus = await fetch('data.json');
    if (!vastus.ok) throw new Error(`HTTP ${vastus.status}`);
    kõikKirjed = await vastus.json();
  } catch (viga) {
    el('laadimine').textContent =
      `Andmete laadimine ebaõnnestus: ${viga.message}. Kas build.py on käivitatud?`;
    return;
  }
  el('laadimine').hidden = true;
  seisundUrlist();
  seoSündmused();
  uuenda();
}

käivita();
```

- [ ] **Step 2: Käivita leht ja kontrolli käsitsi**

Run: `python3 -m http.server 8000 --directory docs`
Ava `http://localhost:8000` ja kontrolli järgemööda:

1. Kirjete arv on **10 399**.
2. Otsi `samson` — tulemustes on nii `Samson` kui `Samsonius`.
3. Otsi `SAMSON` — sama tulemus (tõsttundetu).
4. Otsi `reval` — kui vasteid pole, pakutakse `rewal` vms.
5. Klõpsa märksõnapuus `Luule` — arv umbes 1518, avanevad alamteemad.
6. Klõpsa `juhuluule`, siis `ülistusluule` — arv väheneb kummalgi sammul.
7. Lisa aastavahemik `1700`–`1750` — arv väheneb, filtrisilt ilmub.
8. Klõpsa fassetis `Tartu` — kuhjub eelmiste filtritega.
9. Eemalda üks filtrisilt `×`-ga — ainult see kaob, teised jäävad.
10. Ava kirje pealkirjale klõpsates — kõik väljad on näha.
11. Leia kirje, millel on `url` — link avaneb uues aknas.
12. Kopeeri lehe URL, ava uues sakis — samad filtrid on aktiivsed.
13. Kontrolli, et kaetusrida kuvab kaks protsenti.

Peata server `Ctrl+C`.

- [ ] **Step 3: Käivita kõik automaattestid**

Run: `node --test && python3 -m unittest discover tests`
Expected: mõlemad PASS

- [ ] **Step 4: Commit**

```bash
git add docs/app.js
git commit -m "Lisa liidese kokkupanek: fassetid, märksõnapuu, tulemused, URL-i seisund"
```

---

### Task 12: Dokumentatsioon ja avaldamine

**Files:**
- Create: `README.md`
- Modify: `.gitignore` (kui vaja)

- [ ] **Step 1: Loo `README.md`**

````markdown
# ERB otsing

Otsinguliides Eesti rahvusbibliograafia kuni 1840 ilmunud trükistele (10 399 kirjet).

**Leht:** https://meelisf.github.io/ERB/

## Miks

Korduvad käsitsi kirjutatud R-skriptid (`filter(grepl("Luule", märksõna))`) asendatud
püsiva liidesega, kus filtrid kuhjuvad ja andmestiku sisu on nähtav ilma päringut
kirjutamata.

## Otsimine

- **Osastring:** `samson` leiab ka `Samsonius`
- **Tõsttundetu:** `luule` = `Luule`
- **Mitu sõna:** kõik peavad esinema, võivad olla eri väljades
- **Täpne fraas:** `"vana testament"` nõuab sõnu kõrvuti samas väljas
- **Kirjapilti ei normaliseerita** — `Reval` ja `Rewal` on eri asjad, sest vanas
  trükises on kirjapilt ise andmestik. Tulemusteta otsingul pakutakse andmestikus
  tegelikult esinevaid lähedasi kujusid.

## Andmed

Aluseks `erb_1840.csv` — puhastatud väljavõte Eesti rahvusbibliograafiast, mis säilitab
vana ERB hierarhilise märksõnastiku (`Luule - juhuluule - ülistusluule`). Digiteeritud
eksemplaride lingid pärinevad RaRa curated-andmestikust
[enb_books](https://doi.org/10.5281/zenodo.14083326).

**Andmestikus on lünki.** Autor on teada 64%, märksõna 78% kirjetest. Need on
algallika puudujäägid. Liides kuvab iga tulemuse juures kaetusprotsendi, et
filtritulemust ei tõlgendataks valesti: kui märksõnaotsing annab 12 kirjet, ei tähenda
see tingimata, et rohkem ei ole — osa on lihtsalt märksõnastamata.

## Andmefaili uuendamine

`docs/data.json` on genereeritud fail. Uuendamiseks:

```bash
python3 build.py
```

Skript loeb `erb_1840.csv` ja — kui see on olemas — `enb_books.tsv`, millest tuleb
`url` väli. `enb_books.tsv` on 185 MB ja seetõttu `.gitignore`'is; laadi see vajadusel
[Zenodost](https://doi.org/10.5281/zenodo.14083326). Ilma selleta ehitub leht samuti,
lihtsalt ilma digar-linkideta.

Ajapiiri muutmiseks: konstant `YEAR_LIMIT` failis `build.py`.

## Testid

```bash
node --test                           # JavaScripti loogika
python3 -m unittest discover tests    # build.py
```

Sõltuvusi ei ole — ei `pip install` ega `npm install`. Kasutatakse ainult Pythoni
standardteeki ja Node'i sisseehitatud testijooksutajat.

## Kohalik käivitamine

```bash
python3 -m http.server 8000 --directory docs
```

Seejärel http://localhost:8000

## Struktuur

| Fail | Vastutus |
|---|---|
| `build.py` | CSV → JSON, URL-ide vastendamine |
| `docs/search.js` | Päringu parsimine, kirje sobitamine |
| `docs/facets.js` | Fassetiloendid, märksõnapuu, keelenimed |
| `docs/filters.js` | Kuhjuvad filtrid, kaetuse arvutus |
| `docs/app.js` | DOM ja sündmused |
````

- [ ] **Step 2: Commit**

```bash
git add README.md
git commit -m "Lisa README"
```

- [ ] **Step 3: Lükka GitHubi**

```bash
git push -u origin main
```

- [ ] **Step 4: Lülita GitHub Pages sisse**

```bash
gh api -X POST repos/meelisf/ERB/pages -f 'source[branch]=main' -f 'source[path]=/docs'
```

Kui käsk annab `409 Conflict`, on Pages juba sisse lülitatud — kontrolli seadistust:

```bash
gh api repos/meelisf/ERB/pages --jq '.html_url, .source'
```

Expected: `https://meelisf.github.io/ERB/` ja allikas `main` / `/docs`.

- [ ] **Step 5: Kontrolli avaldatud lehte**

Esimene ehitus võtab 1-2 minutit. Seejärel ava https://meelisf.github.io/ERB/ ja
korda Task 11 Step 2 kontrollnimekirja punkte 1, 2, 5, 7 ja 11.

Kui leht näitab "Andmete laadimine ebaõnnestus", kontrolli, et `docs/data.json` on
päriselt repos: `git ls-files docs/data.json`.

- [ ] **Step 6: Lõppkontroll**

```bash
node --test && python3 -m unittest discover tests && git status --short
```

Expected: kõik testid läbivad, töökataloog puhas.
