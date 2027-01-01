import { API, CATALOGUE_MAX_AGE } from './config.js';

const memo = new Map();
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function request(url, tries = 2) {
  let res;
  try { res = await fetch(url, { signal: AbortSignal.timeout(20000) }); }
  catch (e) {
    if (tries > 0) { await sleep(800); return request(url, tries - 1); }
    throw new Error('The song database did not answer. Check your connection and try again.');
  }
  if (res.status === 429 && tries > 0) {
    await sleep(Math.min(60, Number(res.headers.get('Retry-After')) || 5) * 1000);
    return request(url, tries - 1);
  }
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) {
    const err = new Error(res.status === 404 ? 'That entry is not in the database.' : 'The song database returned an error. Try again in a minute.');
    err.status = res.status;
    throw err;
  }
  return body;
}

/** GET an API path such as '/eras'. Returns the whole body: { data, meta }. Kept in memory for the visit. */
export function get(path) {
  if (!memo.has(path)) {
    const p = request(API + path);
    memo.set(path, p);
    p.catch(() => memo.delete(path));
  }
  return memo.get(path);
}

/** GET every page of a list. Returns one flat array. */
export async function getAll(path, limit = 200) {
  const join = path.includes('?') ? '&' : '?';
  const first = await get(`${path}${join}limit=${limit}`);
  const out = [...first.data];
  const offsets = [];
  for (let o = limit; o < (first.meta?.total ?? 0); o += limit) offsets.push(o);
  for (let i = 0; i < offsets.length; i += 6) {
    const pages = await Promise.all(offsets.slice(i, i + 6).map(o => get(`${path}${join}limit=${limit}&offset=${o}`)));
    pages.forEach(p => out.push(...p.data));
  }
  return out;
}

/* The full song list is about 2 MB, so it is kept in IndexedDB between visits. */
const db = () => new Promise((ok, no) => {
  const r = indexedDB.open('songlog', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
const kv = async (mode, fn) => {
  const d = await db();
  return new Promise((ok, no) => {
    const r = fn(d.transaction('kv', mode).objectStore('kv'));
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
};

let cat;
/** Every song entry (see README for the shape). Array has .byId (Map) and .byFamily (Map of arrays). */
export function catalogue() {
  cat ??= load();
  cat.catch(() => { cat = undefined; });
  return cat;
}
async function load() {
  const saved = await kv('readonly', s => s.get('songs')).catch(() => null);
  if (saved && Date.now() - saved.at < CATALOGUE_MAX_AGE) return index(saved.songs);
  try {
    const songs = await getAll('/songs');
    kv('readwrite', s => s.put({ at: Date.now(), songs }, 'songs')).catch(() => {});
    return index(songs);
  } catch (e) {
    if (saved) return index(saved.songs);
    throw e;
  }
}
function index(songs) {
  const list = [...new Map(songs.map(s => [s.id, s])).values()];
  list.byId = new Map(list.map(s => [s.id, s]));
  list.byFamily = Map.groupBy ? Map.groupBy(list, s => s.family)
    : list.reduce((m, s) => m.set(s.family, [...(m.get(s.family) || []), s]), new Map());
  return list;
}
