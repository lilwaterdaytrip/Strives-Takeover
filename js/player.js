import { h, icon, cover } from './ui.js';

/* One audio element for the whole site, so a preview keeps playing between pages. */
const audio = new Audio();
audio.preload = 'none';
let now = null;
const bar = document.getElementById('player');
const fill = h('i');
const safe = src => /^https:\/\/audio-ssl\.itunes\.apple\.com\//.test(src || '');

export const canPlay = song => safe(song.preview);
export function play(song) {
  if (!canPlay(song)) return;
  if (now?.id !== song.id) { now = song; audio.src = song.preview; show(); }
  audio.play().catch(e => { if (e.name !== 'AbortError') { bar.querySelector('.now-sub').textContent = 'This preview did not play'; } });
}
const toggle = song => now?.id === song.id && !audio.paused ? audio.pause() : play(song);

/** A play/pause button for one song. Every button on the page follows the player. */
export function playButton(song, { cls = 'play', label } = {}) {
  const b = h('button', { class: cls, type: 'button', 'data-play': song.id, onclick: () => toggle(song) });
  b.append(h('span', { class: 'glyph' }), label ? h('span', { class: 'word', 'data-word': label }, label) : '');
  b.title = `Preview ${song.title}`;
  paint(b);
  return b;
}
function paint(b) {
  const on = now?.id === b.dataset.play && !audio.paused;
  b.querySelector('.glyph').replaceChildren(icon(on ? 'pause' : 'play'));
  const word = b.querySelector('.word');
  if (word) word.textContent = on ? 'Pause' : word.dataset.word;
  b.setAttribute('aria-label', `${on ? 'Pause' : 'Play'} preview${b.title.slice(7)}`);
}
const paintAll = () => document.querySelectorAll('[data-play]').forEach(paint);

function show() {
  bar.hidden = false;
  document.body.classList.add('playing');
  fill.style.transform = 'scaleX(0)';
  bar.replaceChildren(h('div', { class: 'progress', 'aria-hidden': 'true' }, fill), playButton(now), cover(now.cover, 44),
    h('div', { class: 'now' }, h('a', { href: `#/song/${now.id}` }, now.title), h('span', { class: 'now-sub' }, now.artist)),
    /^https:\/\/(music|itunes)\.apple\.com\//.test(now.url || '') && h('a', { class: 'full', href: now.url, target: '_blank', rel: 'noopener' }, 'Full song on Apple Music'));
}
['play', 'pause', 'ended'].forEach(t => audio.addEventListener(t, paintAll));
audio.addEventListener('timeupdate', () => { fill.style.transform = `scaleX(${audio.duration ? audio.currentTime / audio.duration : 0})`; });
