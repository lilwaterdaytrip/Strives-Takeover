// node --test tests/songs.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFilters, match, sortSongs } from '../js/pages/tracker.js';
const S = (id, title, status, era, recorded, surfaced) => ({ id, title, status, era, versionLabel: null, dates: { recorded: recorded && { date: recorded }, surfaced: surfaced && { date: surfaced } } });
const songs = [S('a', 'Paper Road', 'leaked', 'GBGR', '2018-06-02', '2020-01-01'), S('b', 'Road', 'released', 'GBGR', '2018-06'), S('c', "Don't Go", 'leaked', 'OUT', '2019-01-01', '2021-01-01'), S('d', 'Road Trip', 'session', null, null)];
const run = (query, ids = new Set()) => { const f = readFilters(new URLSearchParams(query)); const l = match(songs, f, ids); return sortSongs(f.status ? l.filter(s => s.status === f.status) : l, f).map(s => s.id).join(''); };
test('newest recorded first, undated last', () => assert.equal(run(''), 'cabd'));
test('oldest first still keeps undated last', () => assert.equal(run('sort=oldest'), 'bacd'));
test('search puts exact then prefix titles first', () => assert.equal(run('q=road'), 'bda'));
test('search ignores apostrophes and matches era names', () => { assert.equal(run('q=dont'), 'c'); assert.equal(run('q=outsiders'), 'c'); });
test('homepage links work', () => { assert.equal(run('status=leaked&sort=surfaced'), 'ca'); assert.equal(run('month=2018-06'), 'ab'); });
test('saved only', () => assert.equal(run('saved=1', new Set(['d'])), 'd'));
test('unknown values are ignored', () => assert.equal(run('status=toString&era=x&month=2018-13&sort=constructor'), 'cabd'));
