import { catalogue } from '../api.js';
import { h, fold, band, fmtDate, fmtLength, saveButton, songRow, appleLink } from '../ui.js';
import { playButton, canPlay } from '../player.js';

/** 'Lucid Dreams (Remix) [feat. Lil Uzi Vert]' -> 'lucid dreams' */
export const family = title => fold(title.replace(/[([{][^)\]}]*[)\]}]/g, '')) || fold(title);

export default async function song({ id }) {
  const cat = await catalogue(), s = cat.byId.get(id);
  if (!s) throw Object.assign(new Error(cat.down ? 'Apple Music did not answer. Reload to try again.' : 'That song is not on the site.'), { status: cat.down ? 0 : 404 });
  const same = [...cat.released, ...cat.leaks].filter(x => x.id !== id && family(x.title) === family(s.title));
  const text = s.leak ? `${s.era} era. Added to the archive ${fmtDate(s.date)}. Listed by title only, there is no audio here.`
    : [s.artist, fmtDate(s.date), fmtLength(s.ms)].filter(Boolean).join(', ');
  return { title: s.title, node: h('div', null,
    band({ art: s.cover, kicker: s.leak ? 'Leak' : 'Released', title: s.title, text,
      actions: [canPlay(s) && playButton(s, { cls: 'btn red', label: 'Play preview' }), s.albumId && cat.albums.some(a => a.id === s.albumId || a.editions.some(e => e.id === s.albumId)) && h('a', { class: 'btn line', href: `#/albums/${s.albumId}` }, s.album),
        s.leak && h('a', { class: 'btn line', href: `#/leaks?era=${encodeURIComponent(s.era)}` }, 'More from this era'), appleLink(s.url), saveButton(s)] }),
    same.length > 0 && h('section', { class: 'wrap' }, h('div', { class: 'head' }, h('h2', null, 'Other versions')), h('ul', { class: 'songs' }, same.map(x => songRow(x))))) };
}
