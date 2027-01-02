import { catalogue } from '../api.js';
import { h, pageHead, songList, select, empty, plural, icon, ERAS } from '../ui.js';

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const VERB = { recorded: 'Recorded', previewed: 'Previewed', released: 'Released', surfaced: 'Surfaced' };

/** Everything dated to a month and day, newest year first. One line per song family, year and kind. */
export function onDay(songs, month, day) {
  const tail = `-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const seen = new Set(), out = [];
  for (const song of songs) for (const kind of Object.keys(VERB)) {
    const d = song.dates?.[kind]?.date;
    if (d?.length !== 10 || !d.endsWith(tail)) continue;
    const key = `${song.family}|${d}|${kind}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ song, kind, verb: VERB[kind], year: d.slice(0, 4) });
  }
  return out.sort((a, b) => b.year - a.year || Object.keys(VERB).indexOf(a.kind) - Object.keys(VERB).indexOf(b.kind));
}

export default async function today({ params }) {
  const songs = await catalogue();
  const now = new Date();
  const [pm, pd] = (params.get('d') || '').split('-').map(Number);
  const valid = pm >= 1 && pm <= 12 && pd >= 1 && pd <= new Date(2020, pm, 0).getDate();
  const m = valid ? pm : now.getMonth() + 1, d = valid ? pd : now.getDate();
  const go = (mm, dd) => { location.hash = `#/today?d=${mm}-${Math.min(dd, new Date(2020, mm, 0).getDate())}`; };
  const step = n => { const x = new Date(2020, m - 1, d + n); go(x.getMonth() + 1, x.getDate()); };
  const hits = onDay(songs, m, d);
  const years = [...new Set(hits.map(x => x.year))];
  const arrow = (dir, label, n) => h('button', { class: 'btn quiet square', type: 'button', id: `day-${dir}`, 'aria-label': label, onclick: () => step(n) }, icon(dir));
  const labelled = (name, control) => h('label', null, h('span', { class: 'sr' }, name), control);
  return { title: `${MONTHS[m - 1]} ${d}`, wall: hits[0]?.song.cover, node: h('div', { class: 'stack' },
    h('div', { class: 'day-head' },
      pageHead(`${MONTHS[m - 1]} ${d}`, hits.length ? `${plural(hits.length, 'thing')} happened on this day across ${plural(years.length, 'year')}.` : null),
      h('div', { class: 'daynav', role: 'group', 'aria-label': 'Choose a day' },
        arrow('left', 'Day before', -1),
        labelled('Month', select(MONTHS.map((t, i) => [i + 1, t]), m, v => go(+v, d), 'month')),
        labelled('Day', select(Array.from({ length: new Date(2020, m, 0).getDate() }, (_, i) => [i + 1, i + 1]), d, v => go(m, +v), 'day')),
        arrow('right', 'Day after', 1))),
    years.length ? years.map(y => {
      const of = hits.filter(x => x.year === y);
      return h('section', { class: 'card year' },
        h('div', { class: 'year-head' }, h('h2', null, y), h('p', null, plural(of.length, 'entry', 'entries'))),
        songList(of.map(x => x.song), (s, i) => ({ note: [of[i].verb, ERAS[s.era]].filter(Boolean).join(', ') })));
    }) : empty('Nothing on this day', 'No song in the database has an exact date here. Try the day before or after.')) };
}
