import { get, getAll } from '../api.js';
import { h, num, plural, fmtDate, cover, pageHead, pagedList, songRow, empty, icon, ERAS } from '../ui.js';

const KIND = { album: 'Album', ep: 'EP', single: 'Single', collection: 'Collection', misc: 'Other' };
const GROUPS = { album: 'Albums', ep: 'EPs', single: 'Singles', collection: 'Collections', misc: 'Other releases' };
const about = r => [KIND[r.kind] || r.kind, fmtDate(r.released)].filter(Boolean).join(', ');
/* A disc stands in for covers that are missing or that juicewrld.io refuses to serve to other sites. */
function art(r, size) {
  const box = cover(r.cover, size), img = box.querySelector('img'), disc = () => box.append(icon('albums'));
  img ? img.addEventListener('error', disc) : disc();
  return box;
}

/** One release as a cover tile. Goes inside a .shelf or .tiles list. */
export const releaseTile = (r, extra) => h('li', null, h('a', { href: `#/albums/${encodeURIComponent(r.slug)}` }, art(r, 160), h('b', null, r.name),
  h('span', { class: 'sub' }, about(r)), h('span', { class: 'sub' }, extra || (r.trackCount > 0 && plural(r.trackCount, 'track')))));

/** 'Goodbye & Good Riddance · track 3' -> 3. Collections have no track numbers. */
export const trackNumber = label => Number(/\btrack (\d+)$/.exec(label || '')?.[1]) || null;

/** Newest first, undated last, with editions left to their main release's page. */
export function mainReleases(list) {
  const slugs = new Set(list.map(r => r.slug)), at = r => r.released?.date || '';
  return list.filter(r => !slugs.has(r.editionOf)).sort((a, b) => at(b).localeCompare(at(a)));
}

export default ({ id }) => id ? one(id) : all();

async function all() {
  const list = await getAll('/projects'), main = mainReleases(list);
  const extras = r => list.filter(x => x.editionOf === r.slug).length;
  return { title: 'Albums', wall: main.find(r => r.kind === 'album' && r.cover)?.cover, node: h('div', null,
    pageHead('Albums', `${num(main.length)} releases, newest first. Reissues and alternate editions are on each release's own page.`),
    h('div', { class: 'stack' }, Object.entries(GROUPS).map(([kind, title]) => {
      const of = main.filter(r => r.kind === kind);
      return of.length > 0 && h('section', { class: 'card' }, h('div', { class: 'head-row' }, h('h2', null, title)),
        h('ul', { class: 'tiles' }, of.map(r => releaseTile(r, [r.trackCount > 0 && plural(r.trackCount, 'track'), extras(r) > 0 && plural(extras(r), 'other edition')].filter(Boolean).join(', ')))));
    }))) };
}

async function one(slug) {
  const [{ data: r }, list] = await Promise.all([get(`/projects/${encodeURIComponent(slug)}`), getAll('/projects')]);
  const root = r.editionOf || r.slug;
  const editions = list.filter(x => x.slug !== r.slug && (x.slug === root || x.editionOf === root));
  const tracks = r.tracks || [], numbered = tracks.some(t => trackNumber(t.versionLabel));
  const minutes = tracks.length > 0 && tracks.every(t => t.duration?.seconds) && Math.round(tracks.reduce((n, t) => n + t.duration.seconds, 0) / 60);
  return { title: r.name, wall: r.cover || tracks[0]?.cover, node: h('div', { class: 'stack' },
    h('section', { class: 'card song-head era-head' }, art(r, 232),
      h('div', { class: 'song-id' }, h('p', { class: 'sub' }, about(r)), h('h1', null, r.name),
        h('div', { class: 'facts' }, tracks.length > 0 && h('span', null, plural(tracks.length, 'track')), minutes > 0 && h('span', null, `${num(minutes)} min`),
          ERAS[r.era] && h('a', { href: `#/eras/${r.era.toLowerCase()}` }, `${ERAS[r.era]} era`))),
      r.description && h('p', { class: 'about' }, r.description)),
    tracks.length ? h('section', { class: numbered ? 'card tracks' : 'card' }, h('div', { class: 'head-row' }, h('h2', null, 'Tracks')),
      pagedList(tracks, t => songRow(t, numbered ? { lead: trackNumber(t.versionLabel) ?? '', note: t.dates?.recorded ? `Recorded ${fmtDate(t.dates.recorded)}` : '' } : { date: 'released', note: t.versionLabel || '' })))
      : empty('No tracks listed', 'The database has no track list for this release.'),
    editions.length > 0 && h('section', { class: 'card' }, h('div', { class: 'head-row' }, h('h2', null, 'Other editions')), h('ul', { class: 'shelf' }, editions.map(x => releaseTile(x))))) };
}
