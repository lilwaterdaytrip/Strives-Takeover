import { playButton, canPlay } from './player.js';

/** Build a DOM node. h('a', {href, class, onclick}, 'text', node, [nodes]). Text is always safe: never uses innerHTML. */
export function h(tag, props, ...kids) {
  const el = ['svg', 'path'].includes(tag) ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(Infinity).filter(k => k != null && k !== false).map(k => k instanceof Node ? k : String(k)));
  return el;
}

export const num = n => Number(n ?? 0).toLocaleString('en-US');
export const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’'‘`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export const plural = (n, one, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`;
/** '2018-05-23' -> 'May 23, 2018' */
export function fmtDate(d) {
  const [y, m, day] = (d || '').split('-').map(Number);
  return y && m && day ? new Date(y, m - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
}
export const fmtLength = ms => ms ? `${Math.floor(Math.round(ms / 1000) / 60)}:${String(Math.round(ms / 1000) % 60).padStart(2, '0')}` : '';

/* Line icons from Lucide (ISC licence, lucide.dev), 24px grid. */
const ICONS = {
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  heart: 'M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z',
  play: 'M7 4v16l13-8z', pause: 'M7 4h3v16H7zM14 4h3v16h-3z',
  shuffle: 'm18 14 4 4-4 4M18 2l4 4-4 4M2 18h2a4 4 0 0 0 3.3-1.7l5.4-8.6A4 4 0 0 1 16 6h6M2 6h2a4 4 0 0 1 3.6 2.2M22 18h-6a4 4 0 0 1-3.3-1.8l-.4-.5',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4',
  moon: 'M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z'
};
export const icon = name => h('svg', { class: `icon i-${name}`, viewBox: '0 0 24 24', 'aria-hidden': 'true' }, h('path', { d: ICONS[name] }));

/** Artwork from Apple at the size asked for. Leaks have none, so they get a star from the Chicago flag. */
export function cover(src, size = 48) {
  const box = h('span', { class: 'cover', style: { '--s': size + 'px' } });
  const star = () => box.append(h('span', { class: 'star' }));
  if (/^https:\/\/[\w-]+\.mzstatic\.com\//.test(src || '')) {
    const px = Math.min(1000, size * 2);
    box.append(h('img', { src: src.replace(/\d+x\d+bb/, `${px}x${px}bb`), alt: '', loading: 'lazy', decoding: 'async', onerror: e => { e.target.remove(); star(); } }));
  } else star();
  return box;
}

/* Songs the visitor saved, kept in this browser only. */
const KEY = 'saved-songs';
const read = () => { try { return new Set(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch { return new Set(); } };
export const saved = {
  all: read,
  toggle(id) { const s = read(); s.has(id) ? s.delete(id) : s.add(id); try { localStorage.setItem(KEY, JSON.stringify([...s])); } catch {} return s.has(id); }
};
export function saveButton(song) {
  const b = h('button', { class: 'save', type: 'button', 'aria-label': `Save ${song.title}` }, icon('heart'));
  b.setAttribute('aria-pressed', read().has(song.id));
  b.addEventListener('click', () => b.setAttribute('aria-pressed', saved.toggle(song.id)));
  return b;
}

export const songHref = s => `#/song/${encodeURIComponent(s.id)}`;
/** The one song row used on every page. opts.lead: a number shown first; opts.note: replaces the second line. */
export function songRow(s, { lead, note } = {}) {
  return h('li', { class: 'song' },
    lead != null && h('span', { class: 'lead' }, lead),
    canPlay(s) ? h('span', { class: 'art' }, cover(s.cover, 52), playButton(s, { cls: 'play over' })) : cover(s.cover, 52),
    h('div', { class: 'song-main' }, h('a', { class: 'song-title', href: songHref(s) }, s.title), h('span', { class: 'sub' }, note ?? (s.leak ? `Leak, ${s.era}` : [s.artist, s.album].filter(Boolean).join(', ')))),
    h('span', { class: 'song-date' }, fmtDate(s.date)),
    h('span', { class: 'song-len' }, fmtLength(s.ms)),
    saveButton(s));
}

/** A list that shows `step` items and a "Show more" button. make(item, i) returns a node. */
export function pagedList(items, make, { step = 60, cls = 'songs' } = {}) {
  const ul = h('ul', { class: cls });
  let n = 0;
  const btn = h('button', { class: 'btn', type: 'button', onclick: more });
  function more() {
    ul.append(...items.slice(n, n + step).map((x, i) => make(x, n + i)));
    n += step;
    const left = items.length - n;
    btn.hidden = left <= 0;
    btn.textContent = `Show ${num(Math.min(step, left))} more`;
  }
  more();
  return h('div', { class: 'paged' }, ul, btn);
}

/** The flag-blue band that opens the home, song and album pages. */
export const band = ({ art, kicker, title, text, actions }) => h('section', { class: 'band' }, h('div', { class: 'band-in' }, cover(art, 420),
  h('div', { class: 'band-text' }, kicker && h('p', { class: 'kicker' }, kicker), h('h1', { class: title.length > 34 ? 'long' : null }, title), text && h('p', null, text), h('div', { class: 'acts' }, actions))));
export const appleLink = url => /^https:\/\/(music|itunes)\.apple\.com\//.test(url || '') && h('a', { class: 'btn line', href: url, target: '_blank', rel: 'noopener' }, 'Open in Apple Music');
export const empty = (title, text, ...actions) => h('div', { class: 'empty' }, h('h2', null, title), h('p', null, text), actions);
export const appleDown = () => h('p', { class: 'notice', role: 'status' }, 'Apple Music did not answer, so released songs are missing right now. Reload to try again.');
export function select(id, label, options, value, onchange) {
  const el = h('select', { id, onchange: e => onchange(e.target.value) }, options.map(([v, t]) => h('option', { value: v }, t)));
  el.value = value;
  return h('label', { class: 'field' }, h('span', null, label), el);
}
