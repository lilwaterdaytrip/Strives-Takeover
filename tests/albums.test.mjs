// node --test tests/albums.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { trackNumber, mainReleases } from '../js/pages/albums.js';
test('track number comes from the end of the label', () => assert.deepEqual(['Album 9 · track 12', 'Soundtrack 4', null].map(trackNumber), [12, null, null]));
test('editions are left out unless their main release is missing; undated go last', () => {
  const r = (slug, date, editionOf = null) => ({ slug, editionOf, released: date && { date } });
  assert.deepEqual(mainReleases([r('x', null), r('a', '2018'), r('a2', '2019', 'a'), r('b', '2020-01-01'), r('lost', '2017', 'gone')]).map(x => x.slug), ['b', 'a', 'lost', 'x']);
});
