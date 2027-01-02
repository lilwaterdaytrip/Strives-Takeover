import { catalogue } from '../api.js';
import { h, band, cover, plural, fmtDate, songRow, appleLink, appleDown, empty } from '../ui.js';

const KINDS = { album: 'Albums', ep: 'EPs', single: 'Singles' };
const tile = a => h('li', null, h('a', { href: `#/albums/${a.id}` }, cover(a.cover, 220), h('b', null, a.name), h('span', { class: 'sub' }, `${a.date.slice(0, 4)}, ${plural(a.tracks.length, 'track')}`)));

export default ({ id }) => id ? one(id) : all();

async function all() {
  const cat = await catalogue();
  return { title: 'Albums', node: h('div', { class: 'wrap' }, h('div', { class: 'page-head' }, h('h1', null, 'Albums')),
    cat.down ? appleDown() : !cat.albums.length && empty('No albums', 'Reload the page to try again.'),
    Object.entries(KINDS).map(([kind, title]) => { const of = cat.albums.filter(a => a.kind === kind); return of.length > 0 && h('section', null, kind !== 'album' && h('div', { class: 'head' }, h('h2', null, title)), h('ul', { class: `tiles ${kind}` }, of.map(tile))); })) };
}

async function one(id) {
  const cat = await catalogue(), main = cat.albums.find(a => a.id === id || a.editions.some(e => e.id === id));
  if (!main) throw Object.assign(new Error(cat.down ? 'Apple Music did not answer. Reload to try again.' : 'That album is not on the site.'), { status: cat.down ? 0 : 404 });
  const family = [main, ...main.editions], a = family.find(x => x.id === id), others = family.filter(x => x !== a);
  const min = Math.round(a.tracks.reduce((n, t) => n + (t.ms || 0), 0) / 60000);
  return { title: a.name, node: h('div', null,
    band({ art: a.cover, kicker: KINDS[a.kind].slice(0, -1), title: a.name, text: `${a.artist}, ${fmtDate(a.date)}, ${plural(a.tracks.length, 'track')}, ${min} min`, actions: [appleLink(a.url)] }),
    h('section', { class: 'wrap' }, h('ul', { class: 'songs' }, a.tracks.map(t => songRow({ ...t, date: '' }, { lead: t.n, note: t.artist })))),
    others.length > 0 && h('section', { class: 'wrap' }, h('div', { class: 'head' }, h('h2', null, 'Other editions')), h('ul', { class: 'tiles' }, others.map(tile)))) };
}
