import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeForSearch, parseQuery, recordMatchesQuery, SEARCH_FIELDS, suggestSimilar, editDistance } from '../docs/search.js';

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

import { highlightRanges } from '../docs/search.js';

test('highlightRanges leiab otsingusõna asukoha', () => {
  assert.deepEqual(highlightRanges('Jutlus surnutest', parseQuery('jutlus')),
    [{ start: 0, end: 6 }]);
});

test('highlightRanges on tõsttundetu, aga säilitab algteksti positsioonid', () => {
  assert.deepEqual(highlightRanges('Samson von Himmelstiern', parseQuery('SAMSON')),
    [{ start: 0, end: 6 }]);
});

test('highlightRanges leiab kõik esinemised', () => {
  assert.deepEqual(highlightRanges('luule ja juhuluule', parseQuery('luule')),
    [{ start: 0, end: 5 }, { start: 13, end: 18 }]);
});

test('highlightRanges märgib mitu otsingusõna', () => {
  const r = highlightRanges('Samson jutlus', parseQuery('samson jutlus'));
  assert.deepEqual(r, [{ start: 0, end: 6 }, { start: 7, end: 13 }]);
});

test('highlightRanges liidab kattuvad vahemikud kokku', () => {
  // "juhuluule": "juhu" on 0-4, "uluu" on 3-7 — kattuvad, liidetakse 0-7
  const r = highlightRanges('juhuluule', parseQuery('juhu uluu'));
  assert.deepEqual(r, [{ start: 0, end: 7 }]);
});

test('highlightRanges märgib fraasi tervikuna', () => {
  assert.deepEqual(highlightRanges('vana testament siin', parseQuery('"vana testament"')),
    [{ start: 0, end: 14 }]);
});

test('highlightRanges tagastab tühja massiivi ilma vasteta', () => {
  assert.deepEqual(highlightRanges('Kalender', parseQuery('jutlus')), []);
  assert.deepEqual(highlightRanges('Kalender', parseQuery('')), []);
  assert.deepEqual(highlightRanges('', parseQuery('jutlus')), []);
  assert.deepEqual(highlightRanges(null, parseQuery('jutlus')), []);
});

test('highlightRanges tagastab vahemikud järjekorras', () => {
  const r = highlightRanges('bbb aaa', parseQuery('aaa bbb'));
  assert.deepEqual(r, [{ start: 0, end: 3 }, { start: 4, end: 7 }]);
});
