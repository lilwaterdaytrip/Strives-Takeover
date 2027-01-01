import { catalogue } from '../api.js';
import { h, pageHead, songRow, field, select, empty, plural } from '../ui.js';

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
  return { title: `${MONTHS[m - 1]} ${d}`, node: h('div', null,
    pageHead(`${MONTHS[m - 1]} ${d}`, hits.length ? `${plural(hits.length, 'thing')} happened on this day across ${plural(years.length, 'year')}.` : null),
    h('div', { class: 'daynav' },
      h('button', { class: 'btn quiet', type: 'button', onclick: () => step(-1) }, 'Day before'),
      field('Month', select(MONTHS.map((t, i) => [i + 1, t]), m, v => go(+v, d))),
      field('Day', select(Array.from({ length: new Date(2020, m, 0).getDate() }, (_, i) => [i + 1, i + 1]), d, v => go(m, +v))),
      h('button', { class: 'btn quiet', type: 'button', onclick: () => step(1) }, 'Day after')),
    years.length ? years.map(y => h('div', { class: 'year-group' }, h('h2', null, y),
      h('ul', { class: 'songs' }, hits.filter(x => x.year === y).map(x => songRow(x.song, { date: x.kind, note: x.verb })))))
      : h('section', null, empty('Nothing on this day', 'No song in the database has an exact date here. Try the day before or after.'))) };
}
