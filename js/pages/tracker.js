import { catalogue } from '../api.js';
import { h, num, fold, plural, fmtDate, pagedList, songRow, pageHead, field, select, empty, icon, pill, saved, STATUS, ERAS } from '../ui.js';

/* value: [label, date the rows show and sort by, direction] */
const SORTS = { recorded: ['Recorded, newest first', 'recorded', -1], oldest: ['Recorded, oldest first', 'recorded', 1], surfaced: ['Surfaced, newest first', 'surfaced', -1], released: ['Released, newest first', 'released', -1], title: ['Title, A to Z'] };
const collator = new Intl.Collator('en', { numeric: true });

/** Read the page's filters from the address, dropping anything that is not a real option. */
export function readFilters(params) {
  const own = (o, v) => v && Object.hasOwn(o, v) ? v : '';
  const q = fold(params.get('q'));
  return { q, status: own(STATUS, params.get('status')), era: own(ERAS, params.get('era')), month: /^\d{4}-(0[1-9]|1[0-2])$/.test(params.get('month')) ? params.get('month') : '',
    saved: params.get('saved') === '1', sort: own(SORTS, params.get('sort')) || (q ? 'match' : 'recorded') };
}

/** Songs that pass every filter except status (the status chips count these). */
export function match(songs, f, savedIds) {
  const words = f.q.split(' ').filter(Boolean);
  return songs.filter(s => (!f.era || s.era === f.era) && (!f.month || s.dates?.recorded?.date?.startsWith(f.month)) && (!f.saved || savedIds.has(s.id))
    && (!words.length || (t => words.every(w => t.includes(w)))(fold(`${s.title} ${s.versionLabel ?? ''} ${ERAS[s.era] ?? ''}`))));
}

export function sortSongs(songs, { sort, q }) {
  const byTitle = (a, b) => collator.compare(a.title, b.title);
  if (sort === 'title') return [...songs].sort(byTitle);
  if (sort === 'match') {
    const rank = new Map(songs.map(s => { const t = fold(s.title); return [s, t === q ? 0 : t.startsWith(q) ? 1 : t.includes(q) ? 2 : 3]; }));
    return [...songs].sort((a, b) => rank.get(a) - rank.get(b) || byTitle(a, b));
  }
  const [, kind, dir] = SORTS[sort], at = s => s.dates?.[kind]?.date;
  return [...songs].sort((a, b) => !at(a) - !at(b) || (at(a) ? at(a).localeCompare(at(b)) * dir : 0) || byTitle(a, b));
}

export default async function tracker({ params }) {
  const songs = await catalogue();
  const f = readFilters(params), savedIds = saved.all();
  const href = changes => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) v ? p.set(k, v) : p.delete(k);
    return `#/songs${p.size ? `?${p}` : ''}`;
  };
  const go = changes => { location.hash = href(changes); };
  const base = match(songs, f, savedIds);
  const list = sortSongs(f.status ? base.filter(s => s.status === f.status) : base, f);
  const count = st => num(base.filter(s => s.status === st).length);
  const chip = (id, on, changes, ...kids) => h('a', { class: 'chip', id, href: href(changes), 'aria-current': on ? 'true' : null }, kids);
  const drop = (key, label) => h('a', { class: 'chip on', href: href({ [key]: '' }), 'aria-label': `Remove filter: ${label}` }, label, icon('close'));
  const kind = SORTS[f.sort]?.[1] || 'recorded';
  const active = [f.q && drop('q', `“${params.get('q').trim()}”`), f.month && drop('month', `Recorded ${fmtDate({ date: f.month })}`)].filter(Boolean);
  const sorts = Object.entries(SORTS).map(([v, [label]]) => [v, label]);
  return { title: 'Songs', wall: list[0]?.cover, node: h('div', null,
    pageHead('Songs', [plural(list.length, 'entry', 'entries'), h('span', { class: 'date-note' }, `. Dates show when each one was ${kind}.`)]),
    h('div', { class: 'filters' },
      h('nav', { class: 'chips', 'aria-label': 'Filter by status' },
        chip('st-all', !f.status, { status: '' }, 'All', h('b', null, num(base.length))),
        Object.keys(STATUS).map(st => chip(`st-${st}`, f.status === st, { status: st }, pill(st), h('b', null, count(st))))),
      h('div', { class: 'pickers' },
        field('Era', select([['', 'Every era'], ...Object.entries(ERAS)], f.era, v => go({ era: v }), 'era')),
        field('Sort', select(f.q ? [['match', 'Best match'], ...sorts] : sorts, f.sort, v => go({ sort: v === 'match' ? '' : v }), 'sort')),
        h('a', { class: 'btn quiet', id: 'saved', href: href({ saved: f.saved ? '' : '1' }), 'aria-current': f.saved ? 'true' : null }, icon('heart'), `Saved (${num(savedIds.size)})`)),
      active.length > 0 && h('div', { class: 'chips' }, active)),
    list.length ? h('section', { class: 'card' }, pagedList(list, s => songRow(s, { date: kind })))
      : f.saved && !savedIds.size ? empty('No saved songs yet', 'Use the heart on any song to keep it here. Saved songs stay in this browser.', h('a', { class: 'btn', href: '#/songs' }, 'Browse all songs'))
        : empty('No songs match', 'Try fewer words or remove a filter.', h('a', { class: 'btn', href: '#/songs' }, 'Clear filters'))) };
}
