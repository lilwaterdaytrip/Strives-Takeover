import { catalogue, songKey } from '../api.js';
import { h, fold, plural, pagedList, songRow, select, saved, empty, appleDown } from '../ui.js';

const SORTS = { newest: 'Newest first', oldest: 'Oldest first', title: 'Title, A to Z' };
const collator = new Intl.Collator('en', { numeric: true });

/** Every word must appear in the title, artist, album or era. */
export function search(songs, text) {
  const words = fold(text).split(' ').filter(Boolean);
  return words.length ? songs.filter(s => { const t = fold(`${s.title} ${s.artist ?? ''} ${s.album ?? ''} ${s.era ?? ''}`); return words.every(w => t.includes(w)); }) : songs;
}
export function sortSongs(songs, { sort, q = '' }) {
  const byTitle = (a, b) => collator.compare(a.title, b.title);
  if (sort === 'title') return [...songs].sort(byTitle);
  if (sort === 'match') {
    const want = fold(q), rank = s => { const t = songKey(s.title); return t === want ? 0 : t.startsWith(want) ? 1 : t.includes(want) ? 2 : 3; };
    return songs.map(s => [rank(s), s]).sort(([a, x], [b, y]) => a - b || !!x.leak - !!y.leak || byTitle(x, y)).map(([, s]) => s);
  }
  const dir = sort === 'oldest' ? 1 : -1;
  return [...songs].sort((a, b) => !a.date - !b.date || (a.date || '').localeCompare(b.date || '') * dir || byTitle(a, b));
}

const PAGES = {
  songs: { title: 'Songs', from: c => c.released, text: n => `${plural(n, 'released song')}. Press a cover to hear a preview.` },
  leaks: { title: 'Leaks', from: c => c.leaks, text: n => `${plural(n, 'leaked recording')}. Names only, there is no audio here. Dates show when each was added to the archive.` },
  search: { title: 'Search', from: c => [...c.released, ...c.leaks], text: n => plural(n, 'result') },
  saved: { title: 'Saved', from: c => { const ids = saved.all(); return [...ids].map(id => c.byId.get(id)).filter(Boolean); }, text: n => `${plural(n, 'song')} saved in this browser.` }
};

export default name => async ({ params }) => {
  const cat = await catalogue(), page = PAGES[name], q = (params.get('q') || '').trim(), era = params.get('era') || '';
  const sort = Object.hasOwn(SORTS, params.get('sort') || '') ? params.get('sort') : q ? 'match' : 'newest';
  const go = (k, v) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); location.hash = `#/${name}${p.size ? `?${p}` : ''}`; };
  const all = page.from(cat), list = sortSongs(search(era ? all.filter(s => s.era === era) : all, q), { sort, q });
  const title = name === 'search' && q ? `“${q}”` : page.title;
  return { title, node: h('div', { class: 'wrap' }, cat.down && name !== 'leaks' && appleDown(),
    h('div', { class: 'page-head' }, h('div', null, h('h1', null, title), h('p', null, page.text(list.length))),
      all.length > 0 && h('div', { class: 'pickers' }, name === 'leaks' && select('era', 'Era', [['', 'Every era'], ...cat.eras.map(e => [e, e])], era, v => go('era', v)),
        select('sort', 'Sort', [...(q ? [['match', 'Best match']] : []), ...Object.entries(SORTS)], sort, v => go('sort', v === 'match' ? '' : v)))),
    list.length ? pagedList(list, s => songRow(s, name === 'leaks' ? { note: s.era } : {}))
      : name === 'saved' ? empty('Nothing saved yet', 'Press the heart on any song to keep it here.', h('a', { class: 'btn red', href: '#/songs' }, 'Browse songs'))
        : empty('No songs found', 'Try fewer words, or check the spelling.', h('a', { class: 'btn red', href: '#/songs' }, 'Browse songs'))) };
};
