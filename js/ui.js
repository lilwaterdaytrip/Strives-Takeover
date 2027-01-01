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

export const pill = s => h('span', { class: `pill ${s}` }, STATUS[s] || s);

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
  const b = h('button', { class: 'save', type: 'button' });
  const paint = on => { b.setAttribute('aria-pressed', on); b.textContent = on ? 'Saved' : 'Save'; b.setAttribute('aria-label', `${on ? 'Remove' : 'Save'} ${song.title}`); };
  paint(saved.has(song.id));
  b.addEventListener('click', e => { e.preventDefault(); paint(saved.toggle(song.id)); });
  return b;
}

/** The one song row used on every page. opts.date: which date to show ('recorded'|'released'|'surfaced'|'previewed'); opts.note: extra text; opts.lead: text before the cover (rank). */
export function songRow(s, { date, note, lead } = {}) {
  const d = date ? s.dates?.[date] : (s.dates?.recorded || s.dates?.released || s.dates?.surfaced);
  return h('li', { class: 'song' },
    lead != null && h('span', { class: 'lead' }, lead),
    cover(s.cover, 48),
    h('div', { class: 'song-main' },
      h('a', { class: 'song-title', href: `#/song/${encodeURIComponent(s.id)}` }, s.title),
      h('span', { class: 'sub' }, note ?? [ERAS[s.era], s.versionLabel].filter(Boolean).join(', '))),
    h('span', { class: 'song-date' }, fmtDate(d)),
    h('span', { class: 'song-len' }, s.duration?.text || ''),
    pill(s.status),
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
export function select(options, value, onchange) {
  const el = h('select', { onchange: e => onchange(e.target.value) }, options.map(([v, t]) => h('option', { value: v }, t)));
  el.value = value;
  return el;
}
