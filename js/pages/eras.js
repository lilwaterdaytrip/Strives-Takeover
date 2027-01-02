import { get, catalogue } from '../api.js';
import { sortSongs } from './tracker.js';
import { h, num, plural, fmtDate, cover, pill, pageHead, pagedList, songRow, more, icon, STATUS } from '../ui.js';

const ORDER = ['released', 'session', 'leaked', 'misc', 'unsurfaced'];
const KIND = { album: 'Album', ep: 'EP', single: 'Single', collection: 'Collection', misc: 'Other' };
const span = e => `${fmtDate(e.start)} to ${e.end?.date ? fmtDate(e.end) : 'now'}`;
/* The API counts studio sessions apart from versions; together they are every entry in the era. */
const tally = e => ({ ...e.counts.byStatus, session: e.counts.studioSessions });
const sum = by => Object.values(by).reduce((a, b) => a + b, 0);

export default ({ id }) => id ? one(id) : all();

async function all() {
  const { data: eras } = await get('/eras');
  const most = Math.max(1, ...eras.map(e => sum(tally(e))));
  return { title: 'Eras', wall: eras.reduce((a, b) => b.plays > a.plays ? b : a, eras[0])?.cover, node: h('div', null,
    pageHead('Eras', 'His music in the order he made it. Longer bars mean more songs, versions and sessions on record.'),
    h('section', { class: 'card' },
      h('div', { class: 'legend' }, ORDER.map(pill)),
      h('ol', { class: 'eras' }, eras.map(e => {
        const by = tally(e), parts = ORDER.filter(st => by[st]);
        return h('li', null, h('a', { href: `#/eras/${e.slug}` },
          cover(e.cover, 72),
          h('div', { class: 'era-name' }, h('h2', null, e.name), h('span', { class: 'sub' }, span(e))),
          h('div', { class: 'era-bar', 'aria-hidden': 'true' }, h('div', { style: { width: sum(by) / most * 100 + '%' } }, parts.map(st => h('i', { class: st, style: { 'flex-grow': by[st] } })))),
          h('span', { class: 'era-count' }, h('b', null, num(sum(by))), ' entries', h('span', { class: 'sr' }, `: ${parts.map(st => `${STATUS[st].toLowerCase()} ${num(by[st])}`).join(', ')}`))));
      })))) };
}

async function one(slug) {
  const [{ data: e }, { data: eras }, songs] = await Promise.all([get(`/eras/${encodeURIComponent(slug)}`), get('/eras'), catalogue()]);
  const at = eras.findIndex(x => x.code === e.code), by = tally(e);
  const list = sortSongs(songs.filter(s => s.era === e.code), { sort: 'recorded' });
  const step = (x, label, dir) => x ? h('a', { class: `card era-step ${dir}`, href: `#/eras/${x.slug}` }, icon(dir), cover(x.cover, 48), h('span', null, h('span', { class: 'sub' }, label), h('b', null, x.name))) : h('span');
  return { title: e.name, wall: e.cover, node: h('div', { class: 'stack' },
    h('section', { class: 'card song-head era-head' }, cover(e.cover, 232),
      h('div', { class: 'song-id' }, h('p', { class: 'sub' }, span(e)), h('h1', null, e.name)),
      e.description && h('p', { class: 'about' }, e.description)),
    h('dl', { class: 'card totals' }, [[e.counts.songs, 'Songs'], ...['released', 'leaked', 'unsurfaced', 'session'].map(st => [by[st], st === 'session' ? 'Studio sessions' : STATUS[st], st]), [e.plays, 'Plays on juicewrld.io']]
      .map(([n, label, st]) => h('div', null, h('dt', { class: st && `pill ${st}` }, label), h('dd', null, num(n))))),
    e.releases?.length > 0 && h('section', { class: 'card' }, h('div', { class: 'head-row' }, h('h2', null, 'Releases')),
      h('ul', { class: 'shelf', tabindex: 0, 'aria-label': 'Releases' }, e.releases.map(r => h('li', null, h('div', null, cover(r.cover, 160), h('b', null, r.name),
        h('span', { class: 'sub' }, [KIND[r.kind] || r.kind, fmtDate(r.released)].filter(Boolean).join(', ')), r.trackCount > 0 && h('span', { class: 'sub' }, plural(r.trackCount, 'track'))))))),
    list.length > 0 && h('section', { class: 'card' }, h('div', { class: 'head-row' }, h('h2', null, 'Songs, newest first'), more(`#/songs?era=${e.code}`, 'Search and filter')),
      pagedList(list, s => songRow(s, { date: 'recorded', note: s.versionLabel || '' }), { step: 20 })),
    h('nav', { class: 'era-steps', 'aria-label': 'Other eras' }, step(eras[at - 1], 'Era before', 'left'), step(eras[at + 1], 'Era after', 'right'))) };
}
