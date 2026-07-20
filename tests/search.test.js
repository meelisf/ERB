import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeForSearch, parseQuery } from '../docs/search.js';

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
