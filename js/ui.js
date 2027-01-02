/** Build a DOM node. h('a', {href, class, onclick}, 'text', node, [nodes]). Text is always safe: never uses innerHTML. */
export function h(tag, props, ...kids) {
  const svg = ['svg', 'path', 'rect', 'g', 'line', 'text', 'circle', 'title'].includes(tag);
  const el = svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k === 'value' || k === 'checked') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(Infinity).filter(k => k != null && k !== false).map(k => k instanceof Node ? k : String(k)));
  return el;
}

export const STATUS = { released: 'Released', leaked: 'Leaked', unsurfaced: 'Unsurfaced', session: 'Studio session', misc: 'Other' };
export const ERAS = { JUTE: 'JUICED UP THE EP', AFF: 'affliction', HIH: 'Heartbroken In Hollywood 9 9 9', JW999: 'JuiceWRLD 9 9 9', BDM: 'BINGEDRINKINGMUSIC', ND: "NOTHING'S DIFFERENT </3", GBGR: 'Goodbye & Good Riddance', WOD: 'WRLD ON DRUGS', DRFL: 'Death Race For Love', OUT: 'Outsiders', POST: 'Posthumous' };

export const num = n => Number(n ?? 0).toLocaleString('en-US');
export const money = n => '$' + num(n);
export const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’'‘`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export const plural = (n, one, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`;

/** API date {date:'2018-05-23'|'2018-05'|'2018'|null, text} -> 'May 23, 2018' */
export function fmtDate(d) {
  if (!d) return '';
  const [y, m, day] = (d.date || '').split('-').map(Number);
  if (!y) return d.text || '';
  if (!m) return String(y);
  return new Date(y, m - 1, day || 1).toLocaleDateString('en-US', day ? { month: 'short', day: 'numeric', year: 'numeric' } : { month: 'long', year: 'numeric' });
}

export const pill = s => h('span', { class: `pill ${s}` }, h('span', null, STATUS[s] || s));

/* Line icons from Lucide (ISC licence, lucide.dev), 24px grid. */
const ICONS = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
  calendar: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
  songs: 'M21 15V6M18.5 18a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM12 12H3M16 6H3M12 18H3',
  eras: 'M12 2 2 7l10 5 10-5zM2 12l10 5 10-5M2 17l10 5 10-5',
  albums: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 12a6 6 0 0 1 6-6',
  people: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  money: 'M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
  stats: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  game: 'M6 12h4M8 10v4M15 13h.01M18 11h.01M17.3 5H6.7a4 4 0 0 0-4 3.6L2 16a3 3 0 0 0 5 2l2-2h6l2 2a3 3 0 0 0 5-2l-.7-7.4a4 4 0 0 0-4-3.6z',
  menu: 'M4 6h16M4 12h16M4 18h16',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  heart: 'M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z',
  close: 'M18 6 6 18M6 6l12 12',
  left: 'm15 18-6-6 6-6', right: 'm9 18 6-6-6-6',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4',
  moon: 'M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z'
};
export const icon = name => h('svg', { class: 'icon', viewBox: '0 0 24 24', 'aria-hidden': 'true' }, h('path', { d: ICONS[name] }));
/** Quiet "see all" link for the right side of a card heading. */
export const more = (href, label) => h('a', { class: 'more', href }, label, icon('right'));

export function cover(src, size = 48, alt = '') {
  const box = h('span', { class: 'cover', style: { '--s': size + 'px' } });
  if (src && /^https:\/\/juicewrld\.io\//.test(src)) {
    box.append(h('img', { src, alt, loading: 'lazy', decoding: 'async', onerror: e => e.target.remove() }));
  }
  return box;
}

/* Songs the visitor saved, kept in this browser only. */
const read = () => { try { return new Set(JSON.parse(localStorage.getItem('saved') || '[]')); } catch { return new Set(); } };
export const saved = {
  all: read,
  has: id => read().has(id),
  toggle(id) { const s = read(); s.has(id) ? s.delete(id) : s.add(id); try { localStorage.setItem('saved', JSON.stringify([...s])); } catch {} return s.has(id); }
};
export function saveButton(song) {
  const b = h('button', { class: 'save', type: 'button' }, icon('heart'));
  const paint = on => { b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', `Save ${song.title}`); };
  paint(saved.has(song.id));
  b.addEventListener('click', e => { e.preventDefault(); paint(saved.toggle(song.id)); });
  return b;
}

/** The one song row used on every page. opts.date: which date to show ('recorded'|'released'|'surfaced'|'previewed'); opts.note: extra text; opts.lead: text before the cover (rank). */
export function songRow(s, { date, note, lead } = {}) {
  const d = date ? s.dates?.[date] : (s.dates?.recorded || s.dates?.released || s.dates?.surfaced);
  return h('li', { class: 'song' },
    lead != null && h('span', { class: 'lead' }, lead),
    cover(s.cover, 44),
    h('div', { class: 'song-main' },
      h('a', { class: 'song-title', href: `#/song/${encodeURIComponent(s.id)}` }, s.title),
      h('span', { class: 'sub' }, note ?? [ERAS[s.era], s.versionLabel].filter(Boolean).join(', '))),
    pill(s.status),
    h('span', { class: 'song-date' }, fmtDate(d)),
    h('span', { class: 'song-len' }, s.duration?.text || ''),
    saveButton(s));
}
export const songList = (songs, opts = {}) => h('ul', { class: 'songs' }, songs.map((s, i) => songRow(s, typeof opts === 'function' ? opts(s, i) : opts)));

/** A list that shows `step` items and a "Show more" button. make(item, i) returns a node. */
export function pagedList(items, make, { step = 60, cls = 'songs' } = {}) {
  const ul = h('ul', { class: cls });
  let n = 0;
  const btn = h('button', { class: 'btn', type: 'button', onclick: more });
  const wrap = h('div', { class: 'paged' }, ul, btn);
  function more() {
    ul.append(...items.slice(n, n + step).map((x, i) => make(x, n + i)));
    n += step;
    const left = items.length - n;
    btn.hidden = left <= 0;
    btn.textContent = `Show ${num(Math.min(step, left))} more`;
  }
  more();
  return wrap;
}

export const pageHead = (title, text, ...extra) => h('div', { class: 'page-head' }, h('h1', null, title), text && h('p', null, text), extra);
export const empty = (title, text, ...actions) => h('div', { class: 'empty' }, h('h2', null, title), h('p', null, text), actions);
export const field = (label, control) => h('label', { class: 'field' }, h('span', null, label), control);
export function select(options, value, onchange, id) {
  const el = h('select', { id, onchange: e => onchange(e.target.value) }, options.map(([v, t]) => h('option', { value: v }, t)));
  el.value = value;
  return el;
}
