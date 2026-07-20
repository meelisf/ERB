import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeForSearch, parseQuery, recordMatchesQuery, SEARCH_FIELDS } from '../docs/search.js';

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
