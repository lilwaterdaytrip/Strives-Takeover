import { catalogue, get } from '../api.js';
import { h, num, songList, fmtDate, pill, cover, plural } from '../ui.js';
import { onDay } from './today.js';

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const ORDER = ['released', 'leaked', 'session', 'misc', 'unsurfaced'];

/* Every dated recording, one bar per month from Jan 2016 to Dec 2019, drawn as a waveform. */
function waveform(songs) {
  const cols = [];
  for (let y = 2016; y < 2020; y++) for (let m = 1; m <= 12; m++) cols.push({ key: `${y}-${String(m).padStart(2, '0')}`, label: `${MONTHS[m - 1]} ${y}`, n: 0, by: {} });
  const at = new Map(cols.map(c => [c.key, c]));
  let total = 0;
  for (const s of songs) {
    const c = at.get(s.dates?.recorded?.date?.slice(0, 7));
    if (c) { c.n++; total++; c.by[s.status] = (c.by[s.status] || 0) + 1; }
  }
  const max = Math.max(1, ...cols.map(c => c.n));
  const info = h('span', { 'aria-live': 'polite' });
  const idle = () => info.replaceChildren(h('b', null, num(total)), ' recordings with a known month. Pick one to see its songs.');
  idle();
  const W = 10, H = 200;
  const svg = h('svg', { viewBox: `0 0 ${cols.length * W} ${H}`, preserveAspectRatio: 'none', role: 'group', 'aria-label': 'Recordings per month, 2016 to 2019' });
  cols.forEach((c, i) => {
    const show = () => info.replaceChildren(h('b', null, c.label), `: ${plural(c.n, 'recording')}`);
    const go = () => { if (c.n) location.hash = `#/songs?month=${c.key}`; };
    const g = h('g', { class: 'col', tabindex: c.n ? 0 : null, role: c.n ? 'link' : null, 'aria-label': `${c.label}, ${plural(c.n, 'recording')}`,
      onmouseenter: show, onfocus: show, onmouseleave: idle, onblur: idle, onclick: go,
      onkeydown: e => { if (e.key === 'Enter') go(); } });
    g.append(h('rect', { class: 'hit', x: i * W, y: 0, width: W, height: H }));
    const full = Math.max(1.5, Math.sqrt(c.n / max) * H);
    let y = (H - full) / 2;
    if (!c.n) g.append(h('rect', { class: 'unsurfaced', x: i * W + 1.5, y, width: 7, height: full }));
    ORDER.forEach(st => {
      const part = (c.by[st] || 0) / (c.n || 1) * full;
      if (part) { g.append(h('rect', { class: st, x: i * W + 1.5, y, width: 7, height: part })); y += part; }
    });
    svg.append(g);
  });
  return h('div', { class: 'wave' },
    h('div', { class: 'wave-info' }, info, h('span', { class: 'legend' }, ORDER.map(pill))),
    svg,
    h('div', { class: 'years' }, [2016, 2017, 2018, 2019].map((y, i) => h('span', { style: { left: i * 25 + '%' } }, y))));
}

export default async function home() {
  const [songs, eras, charts] = await Promise.all([catalogue(), get('/eras').catch(() => null), get('/charts?limit=6').catch(() => null)]);
  const now = new Date();
  const iso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const leaks = songs.filter(s => s.status === 'leaked' && s.dates?.surfaced?.date?.length === 10 && s.dates.surfaced.date <= iso)
    .sort((a, b) => b.dates.surfaced.date.localeCompare(a.dates.surfaced.date)).slice(0, 6);
  const today = onDay(songs, now.getMonth() + 1, now.getDate());
  return { node: h('div', null,
    h('div', { class: 'hero' },
      h('h1', null, 'Four years of Juice WRLD, month by month'),
      h('p', null, `${num(songs.byFamily.size)} songs and ${num(songs.length)} versions, sessions and mixes, with the dates they were made and what happened to them after.`),
      waveform(songs)),
    h('div', { class: 'two' },
      h('section', null, h('div', { class: 'head-row' }, h('h2', null, 'Latest to surface'), h('a', { href: '#/songs?status=leaked&sort=surfaced' }, 'All leaks')),
        songList(leaks, s => ({ note: `Surfaced ${fmtDate(s.dates.surfaced)}` }))),
      charts && h('section', null, h('div', { class: 'head-row' }, h('h2', null, 'Most played this week'), h('a', { href: '#/stats' }, 'Full chart')),
        songList(charts.data.map(c => c.song), (s, i) => ({ lead: charts.data[i].rank, note: `${num(charts.data[i].plays)} plays on juicewrld.io` })))),
    h('section', null, h('div', { class: 'head-row' }, h('h2', null, `On ${MONTHS[now.getMonth()]} ${now.getDate()}`), h('a', { href: '#/today' }, 'Pick another day')),
      today.length ? songList(today.slice(0, 5).map(x => x.song), (s, i) => ({ date: today[i].kind, note: `${today[i].verb} in ${today[i].year}` }))
        : h('p', null, 'Nothing is dated to this day.')),
    eras && h('section', null, h('div', { class: 'head-row' }, h('h2', null, 'Eras'), h('a', { href: '#/eras' }, 'Compare eras')),
      h('div', { class: 'era-strip' }, eras.data.map(e => h('a', { href: `#/eras/${e.slug}` }, cover(e.cover, 150), h('b', null, e.name), h('span', { class: 'sub' }, plural(e.counts.songs, 'song'))))))) };
}
