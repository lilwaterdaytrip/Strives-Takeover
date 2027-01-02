import { catalogue, get } from '../api.js';
import { h, num, songList, fmtDate, pill, cover, plural, more, pageHead, saveButton, ERAS, STATUS } from '../ui.js';
import { onDay } from './today.js';

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const ORDER = ['released', 'session', 'leaked', 'misc', 'unsurfaced'];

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
  const info = h('p', { class: 'wave-info', 'aria-live': 'polite' });
  const idle = () => info.replaceChildren(h('b', null, num(total)), ' recordings with a known month. Pick one to see its songs.');
  idle();
  return h('section', { class: 'card wave' },
    h('div', { class: 'head-row' }, h('div', null, h('h2', null, 'Recordings by month'), info), h('div', { class: 'legend' }, ORDER.map(pill))),
    h('div', { class: 'bars', role: 'group', 'aria-label': 'Recordings per month, 2016 to 2019' }, cols.map(c => {
      const parts = ORDER.filter(st => c.by[st]);
      const text = plural(c.n, 'recording') + (c.n ? ` (${parts.map(st => `${STATUS[st].toLowerCase()} ${c.by[st]}`).join(', ')})` : '');
      const show = () => info.replaceChildren(h('b', null, c.label), `: ${text}`);
      return h(c.n ? 'a' : 'span', { class: 'col', href: c.n ? `#/songs?month=${c.key}` : null, role: c.n ? null : 'img', 'aria-label': `${c.label}, ${text}`,
        onmouseenter: show, onfocus: show, onmouseleave: idle, onblur: idle },
        h('span', { class: 'bar', style: { height: Math.sqrt(c.n / max) * 100 + '%' } },
          parts.map(st => h('i', { class: st, style: { 'flex-grow': c.by[st] } }))));
    })),
    h('div', { class: 'years', 'aria-hidden': 'true' }, [2016, 2017, 2018, 2019].map(y => h('span', null, y))));
}

const songHref = s => `#/song/${encodeURIComponent(s.id)}`;
const headRow = (title, href, label) => h('div', { class: 'head-row' }, h('h2', null, title), more(href, label));

function feature([top, ...rest]) {
  return h('section', { class: 'card feature' },
    h('div', { class: 'newest' },
      cover(top.cover, 232),
      h('div', { class: 'newest-text' },
        h('p', { class: 'sub' }, `Newest leak, ${fmtDate(top.dates.surfaced)}`),
        h('h2', null, top.title),
        h('div', { class: 'facts' }, pill(top.status), [ERAS[top.era], top.duration?.text].filter(Boolean).map(t => h('span', null, t)))),
      h('div', { class: 'acts' }, h('a', { class: 'btn', href: songHref(top) }, 'Open song page'), saveButton(top))),
    rest.length > 0 && h('div', { class: 'recent' },
      headRow('More new leaks', '#/songs?status=leaked&sort=surfaced', 'All leaks'),
      h('ul', null, rest.map(s => h('li', null, h('a', { href: songHref(s) }, cover(s.cover, 36), h('b', null, s.title), h('span', { class: 'sub' }, fmtDate(s.dates.surfaced))))))));
}

function totals(songs) {
  const count = st => songs.filter(s => s.status === st).length;
  return h('dl', { class: 'card totals' }, [
    [songs.byFamily.size, 'Songs'], [songs.length, 'Versions'],
    [count('released'), 'Released', 'released'], [count('leaked'), 'Leaked', 'leaked'], [count('unsurfaced'), 'Unsurfaced', 'unsurfaced'], [count('session'), 'Studio sessions', 'session']
  ].map(([n, label, st]) => h('div', null, h('dt', { class: st && `pill ${st}` }, label), h('dd', null, num(n)))));
}

export default async function home() {
  const [songs, eras, charts] = await Promise.all([catalogue(), get('/eras').catch(() => null), get('/charts?limit=6').catch(() => null)]);
  const now = new Date();
  const iso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const leaks = songs.filter(s => s.status === 'leaked' && s.dates?.surfaced?.date?.length === 10 && s.dates.surfaced.date <= iso)
    .sort((a, b) => b.dates.surfaced.date.localeCompare(a.dates.surfaced.date)).slice(0, 6);
  const today = onDay(songs, now.getMonth() + 1, now.getDate()).slice(0, 6);
  const chart = charts?.data.length ? charts.data : null;
  return { wall: leaks[0]?.cover, node: h('div', { class: 'home' },
    pageHead('Four years of Juice WRLD, month by month', `${num(songs.byFamily.size)} songs and ${num(songs.length)} versions, sessions and mixes, with the dates they were made and what happened to them after.`),
    h('div', { class: 'stack' },
      leaks.length > 0 && feature(leaks),
      totals(songs),
      waveform(songs),
      // Side by side only when both cards have enough rows to fill their half.
      h('div', { class: chart && today.length > 2 ? 'stack duo' : 'stack' },
        chart && h('section', { class: 'card' }, headRow('Most played this week', '#/stats', 'Full chart'),
          songList(chart.map(c => c.song), (s, i) => ({ lead: chart[i].rank, note: [`${num(chart[i].plays)} plays`, h('span', { class: 'src' }, ' on juicewrld.io')] }))),
        h('section', { class: 'card' }, headRow(`On ${MONTHS[now.getMonth()]} ${now.getDate()}`, '#/today', 'Pick another day'),
          today.length ? songList(today.map(x => x.song), (s, i) => ({ date: today[i].kind, note: `${today[i].verb} in ${today[i].year}` }))
            : h('p', { class: 'sub' }, 'Nothing is dated to this day.'))),
      eras && h('section', { class: 'card' }, headRow('Eras', '#/eras', 'Compare eras'),
        h('ul', { class: 'shelf' }, eras.data.map(e => h('li', null, h('a', { href: `#/eras/${e.slug}` }, cover(e.cover, 160), h('b', null, e.name), h('span', { class: 'sub' }, plural(e.counts.songs, 'song'))))))))) };
}
