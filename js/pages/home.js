import { opening } from '../api.js';
import { h, band, icon, songRow, songHref, saveButton, fmtDate, num, appleDown, empty } from '../ui.js';
import { play, playButton, canPlay } from '../player.js';
import { sortSongs } from './list.js';
import { family } from './song.js';

/** One row per song: eight takes of one song added the same day would fill the whole list. */
export function newest(leaks, n) {
  const seen = new Set();
  return sortSongs(leaks, { sort: 'newest' }).filter(s => !seen.has(family(s.title)) && seen.add(family(s.title))).slice(0, n);
}

export default async function home() {
  const cat = await opening();
  const pool = cat.songs.filter(canPlay);
  const leaks = newest(cat.leaks, 10);
  let pick;
  const draw = () => { const rest = pool.filter(s => s !== pick); pick = (rest.length ? rest : pool)[Math.floor(Math.random() * (rest.length || pool.length))]; return pick; };
  const spot = h('div', { 'aria-live': 'polite' });
  const show = s => spot.replaceChildren(band({ art: s.cover, kicker: 'Random song', title: s.title, text: [s.artist, s.album, fmtDate(s.date)].filter(Boolean).join(', '),
    actions: [playButton(s, { cls: 'btn red', label: 'Play preview' }), h('button', { class: 'btn line', type: 'button', id: 'another', onclick: () => { show(draw()); play(pick); document.getElementById('another').focus(); } }, icon('shuffle'), 'Another one'), h('a', { class: 'btn line', href: songHref(s) }, 'Song page'), saveButton(s)] }));
  if (pool.length) show(draw());
  return { node: h('div', null, pool.length ? spot : appleDown(),
    leaks.length ? h('section', { class: 'wrap' }, h('div', { class: 'head' }, h('h2', null, 'Newest leaks'), h('a', { href: '#/leaks' }, `All ${num(cat.leaks.length)} leaks`)), h('ul', { class: 'songs two' }, leaks.map(s => songRow(s, { note: s.era }))))
      : !pool.length && empty('Nothing to show', 'Reload the page to try again.')) };
}
