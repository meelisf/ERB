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
