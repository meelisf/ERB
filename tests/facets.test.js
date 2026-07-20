import test from 'node:test';
import assert from 'node:assert/strict';
import { splitKeywords, keywordPath, recordKeywords, countFacet, buildKeywordTree, languageName, LANGUAGE_NAMES } from '../docs/facets.js';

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

test('keywordPath lahutab pika mõttekriipsu (en dash) abil', () => {
  assert.deepEqual(keywordPath('Religioosne kirjandus – katekismus'), [
    'Religioosne kirjandus',
    'katekismus',
  ]);
});

test('keywordPath lahutab tuhmi mõttekriipsu (em dash) abil', () => {
  assert.deepEqual(keywordPath('Religioosne kirjandus — katekismus'), [
    'Religioosne kirjandus',
    'katekismus',
  ]);
});

test('keywordPath ei lahuta hüüfeneerimist (hüüfen ilma tühikuteta)', () => {
  assert.deepEqual(keywordPath('Ida-Virumaa'), ['Ida-Virumaa']);
  assert.deepEqual(keywordPath('Academia Gustavo-Carolina - disputatsioonid'), [
    'Academia Gustavo-Carolina',
    'disputatsioonid',
  ]);
});

test('keywordPath talub mitut tühikut eraldaja ümber', () => {
  assert.deepEqual(keywordPath('Academia Gustavo-Carolina -  disputatsioonid'), [
    'Academia Gustavo-Carolina',
    'disputatsioonid',
  ]);
});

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
