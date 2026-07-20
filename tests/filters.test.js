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
