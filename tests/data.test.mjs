import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
// The player touches the page when it loads, so give it just enough of one.
const el = () => ({ append() {}, setAttribute() {}, style: {} });
globalThis.Audio = class { addEventListener() {} };
globalThis.document = { getElementById: el, createElement: el };
const { baseAlbum, songKey, toSongs, toAlbums, toLeaks } = await import('../js/api.js');
const { search, sortSongs } = await import('../js/pages/list.js');
const { newest } = await import('../js/pages/home.js');

const track = (trackId, trackName, collectionName, more) => ({ kind: 'song', trackId, trackName, collectionName, collectionId: 1, artistName: 'Juice WRLD', releaseDate: '2020-07-10T07:00:00Z', artworkUrl100: '', discNumber: 1, trackNumber: trackId, ...more });

test('editions share one album name, and song keys ignore features but not remixes', () => {
  assert.equal(baseAlbum('Legends Never Die (5 Year Anniversary Edition)'), 'Legends Never Die');
  assert.equal(baseAlbum('The Party Never Ends 2.0'), 'The Party Never Ends');
  assert.equal(baseAlbum('Bandit - Single'), 'Bandit');
  assert.equal(songKey('Wasted (feat. Lil Uzi Vert)'), songKey('Wasted'));
  assert.notEqual(songKey('Hate Me (R3HAB Remix)'), songKey('Hate Me'));
});
test('a song on a single, a deluxe and an album appears once, from the album, with its first date', () => {
  const s = toSongs([track(1, 'Bandit', 'Bandit - Single', { releaseDate: '2019-10-04T00:00:00Z' }), track(2, 'Bandit', 'Rage (Deluxe)'), track(3, 'Bandit', 'Rage'), track(4, 'Bandit', 'Rage', { trackExplicitness: 'cleaned' }), track(5, 'Else', 'Rage', { artistName: 'Somebody' })]);
  assert.deepEqual(s.map(x => [x.id, x.album, x.date]), [['3', 'Rage', '2019-10-04']]);
});
test('albums: editions are grouped, and releases without tracks or cleaned copies are left out', () => {
  const c = (collectionId, collectionName, more) => ({ collectionId, collectionName, artistName: 'Juice WRLD', releaseDate: '2020-07-10T07:00:00Z', ...more });
  const a = toAlbums([c(1, 'Rage (Deluxe)'), c(2, 'Rage'), c(3, 'Rage', { collectionExplicitness: 'cleaned' }), c(4, 'Gone')], [track(1, 'A', '', { collectionId: 1 }), track(2, 'A', '', { collectionId: 2 }), track(3, 'A', '', { collectionId: 3 })]);
  assert.deepEqual(a.map(x => [x.id, x.editions.map(e => e.id)]), [['2', ['1']]]);
});
test('the leaks file is well formed and every leak gets its own address', async () => {
  const raw = JSON.parse(await readFile(new URL('../data/leaks.json', import.meta.url), 'utf8'));
  const leaks = toLeaks(raw);
  assert.ok(leaks.length > 1700);
  assert.ok(leaks.every(s => s.title && s.era && /^20\d\d-\d\d-\d\d$/.test(s.date)));
  assert.equal(new Set(leaks.map(s => s.id)).size, leaks.length);
  const top = newest(leaks, 10);
  assert.equal(top.filter(s => s.title.startsWith('MoshPit')).length, 1);
  assert.ok(top.every((s, i) => !i || s.date <= top[i - 1].date));
});
test('search needs every word, and exact titles come first', () => {
  const l = [{ title: 'Lucid Dreams (Remix)' }, { title: 'Lucid Dreams' }, { title: 'Dreams', era: 'Lucid' }, { title: 'Other' }];
  const got = sortSongs(search(l, 'lucid dreams'), { sort: 'match', q: 'lucid dreams' }).map(s => s.title);
  assert.deepEqual(got, ['Lucid Dreams', 'Lucid Dreams (Remix)', 'Dreams']);
  assert.equal(search(l, '  ').length, 4);
});
