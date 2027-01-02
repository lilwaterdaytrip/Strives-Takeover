import { ARTIST_ID, CATALOGUE_MAX_AGE } from './config.js';
import { fold } from './ui.js';

const APPLE = 'https://itunes.apple.com';
const EDITION = /\s*[([][^)\]]*\b(edition|anniversary|deluxe|version|versions|extended|sped up|slowed|instrumental)\b[^)\]]*[)\]]/gi;

const plainAlbum = name => name.replace(/ - (Single|EP)$/, '');
/** 'Legends Never Die (5 Year Anniversary Edition)' -> 'Legends Never Die' */
export const baseAlbum = name => plainAlbum(name).replace(EDITION, '').replace(/ 2\.0$/, '').trim();
/** Same recording under different feature credits gives the same key; remixes stay apart. */
export const songKey = title => fold(title.replace(/[([](feat\.?|with|ft\.?) [^)\]]*[)\]]/gi, ''));

async function apple(path) {
  const res = await fetch(`${APPLE}/${path}`, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`Apple Music answered ${res.status}`);
  return (await res.json()).results;
}

const byHim = x => /\bjuice wrld\b/i.test(x.artistName) && !/tribute|karaoke/i.test(x.artistName);

/** Apple track rows -> one song per recording, keeping the explicit copy from the main album. */
export function toSongs(tracks) {
  const rank = x => (x.trackExplicitness === 'cleaned' ? 10 : 0) + (/ - Single$/.test(x.collectionName) ? 3 : / - EP$/.test(x.collectionName) ? 2 : baseAlbum(x.collectionName) !== x.collectionName ? 1 : 0);
  const best = new Map(), first = new Map();
  for (const x of tracks) {
    if (x.kind !== 'song' || !byHim(x)) continue;
    const k = songKey(x.trackName), date = x.releaseDate?.slice(0, 10) || '';
    if (!best.has(k) || rank(x) < rank(best.get(k))) best.set(k, x);
    if (!first.has(k) || date < first.get(k)) first.set(k, date);
  }
  return [...best].map(([k, x]) => ({ id: String(x.trackId), title: x.trackName, artist: x.artistName, album: baseAlbum(x.collectionName), albumId: String(x.collectionId), cover: x.artworkUrl100,
    preview: x.previewUrl, date: first.get(k), ms: x.trackTimeMillis, url: x.trackViewUrl }));
}

/** Apple collections and tracks -> releases, newest first. Other editions hang off the main one. */
export function toAlbums(collections, tracks) {
  const on = new Map();
  for (const x of tracks) if (x.kind === 'song') on.set(x.collectionId, [...(on.get(x.collectionId) || []), x]);
  const groups = new Map();
  for (const c of collections) {
    const list = on.get(c.collectionId);
    if (!list || c.collectionExplicitness === 'cleaned') continue; // Apple lists some releases it will not give tracks for.
    const k = fold(baseAlbum(c.collectionName));
    const a = { id: String(c.collectionId), name: plainAlbum(c.collectionName), artist: c.artistName, kind: / - Single$/.test(c.collectionName) ? 'single' : / - EP$/.test(c.collectionName) ? 'ep' : 'album', cover: c.artworkUrl100, date: c.releaseDate.slice(0, 10), url: c.collectionViewUrl,
      tracks: [...list].sort((p, q) => p.discNumber - q.discNumber || p.trackNumber - q.trackNumber).map(x => ({ id: String(x.trackId), n: x.trackNumber, title: x.trackName, artist: x.artistName, cover: x.artworkUrl100, preview: x.previewUrl, ms: x.trackTimeMillis, url: x.trackViewUrl, date: x.releaseDate?.slice(0, 10) })) };
    const g = groups.get(k) || [];
    if (!g.some(o => fold(o.name) === fold(a.name) && o.tracks.length === a.tracks.length)) g.push(a);
    groups.set(k, g);
  }
  return [...groups.values()].map(g => { g.sort((a, b) => a.name.length - b.name.length || b.tracks.length - a.tracks.length); return { ...g[0], editions: g.slice(1) }; })
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** data/leaks.json -> songs. Titles only: there is no audio behind them. */
export function toLeaks({ eras, songs }) {
  const used = new Map();
  return songs.map(([title, era, added]) => {
    const slug = `leak-${fold(`${eras[era]} ${title}`).replace(/ /g, '-')}`, n = (used.get(slug) || 0) + 1;
    used.set(slug, n);
    return { id: n > 1 ? `${slug}-${n}` : slug, title, leak: true, era: eras[era], date: added };
  });
}

const key = 'apple2';
function stored() { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }
const isFresh = old => old && Date.now() - old.at < CATALOGUE_MAX_AGE;
/** Run fn once and share the answer. A failure is forgotten, so the next page asks again. */
const once = fn => { let p; return () => p ??= fn().catch(e => { p = undefined; throw e; }); };
const searchSongs = once(() => apple('search?term=juice+wrld&entity=song&attribute=artistTerm&limit=200'));
const leakFile = once(() => fetch('data/leaks.json').then(r => r.json()));
const noLeaks = () => ({ eras: [], songs: [] });

/** Just enough for the home page. Apple's first answer already holds most songs, so a first visit does not wait for every album. */
export async function opening() {
  const old = stored();
  const [songs, raw] = await Promise.all([old ? old.songs : searchSongs().then(toSongs).catch(() => []), leakFile().catch(noLeaks)]);
  catalogue();
  return { songs, leaks: toLeaks(raw) };
}

async function fetchApple() {
  const old = stored();
  if (isFresh(old)) return old;
  try {
    const [collections, features] = await Promise.all([apple(`lookup?id=${ARTIST_ID}&entity=album&limit=200`), searchSongs()]);
    const albums = collections.filter(c => c.wrapperType === 'collection' && c.collectionExplicitness !== 'cleaned');
    const ids = albums.map(c => c.collectionId), half = Math.ceil(ids.length / 2);
    const tracks = (await Promise.all([ids.slice(0, half), ids.slice(half)].filter(x => x.length).map(x => apple(`lookup?id=${x.join(',')}&entity=song&limit=200`)))).flat();
    const fresh = { at: Date.now(), songs: toSongs([...tracks, ...features]), found: toSongs(features), albums: toAlbums(albums, tracks) };
    try { localStorage.setItem(key, JSON.stringify(fresh)); } catch {}
    return fresh;
  } catch (e) {
    console.warn(e);
    return old || { songs: [], albums: [], found: [], down: true };
  }
}

let cat;
/** { released, leaks, eras, albums, byId, down }. Leaks still load when Apple Music does not answer. */
export function catalogue() {
  cat ??= (async () => {
    const [a, raw] = await Promise.all([fetchApple(), leakFile().catch(noLeaks)]);
    const leaks = toLeaks(raw);
    if (a.down) cat = undefined; // Ask again on the next page.
    return { released: a.songs, albums: a.albums, leaks, eras: raw.eras, down: a.down, byId: new Map([...a.found, ...a.albums.flatMap(x => [x, ...x.editions]).flatMap(x => x.tracks.map(t => ({ ...t, album: baseAlbum(x.name), albumId: x.id }))), ...a.songs, ...leaks].map(s => [s.id, s])) };
  })();
  return cat;
}
