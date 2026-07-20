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
