import { get, catalogue } from '../api.js';
import { h, cover, pill, saveButton, songRow, fmtDate, icon, ERAS } from '../ui.js';

const KINDS = { recorded: 'Recorded', previewed: 'Previewed', released: 'Released', surfaced: 'Surfaced' };
const QUALITY = { cdq: 'CD quality', hq: 'High quality', lq: 'Low quality' };
/* The tracker writes [?] for the parts of an address nobody knows. */
const place = t => t?.replace(/\[\?\],?\s*/g, '').trim();
/* Ranges such as "August 4-5, 2018" exist only in the tracker's own text. */
const when = d => /^[A-Z].*\d-\d/.test(d.text || '') ? d.text : fmtDate(d);
const names = list => list?.map(p => p.name).join(', ');

export default async function song({ id }) {
  // The song list adds each other version's own cover, date and length. The page works without it.
  const [{ data: s }, all] = await Promise.all([get(`/songs/${encodeURIComponent(id)}`), catalogue().catch(() => null)]);
  const moments = Object.keys(KINDS).filter(k => s.dates?.[k]).map(k => [k, s.dates[k]])
    .sort(([, a], [, b]) => (a.date || '9').localeCompare(b.date || '9'));
  const facts = [['Producers', names(s.credits?.producers)], ['Engineers', names(s.credits?.engineers)], ['Recorded at', place(s.location)], ['Project', s.projectName && (s.project ? h('a', { href: `#/albums/${encodeURIComponent(s.project)}` }, s.projectName) : s.projectName)], ['Type', s.type],
    ['Length', s.duration?.text], ['Tempo', s.bpm && `${s.bpm} BPM`], ['Key', s.key], ['Quality', QUALITY[s.quality] || s.quality?.toUpperCase()], ['Also known as', s.altTitles?.join(', ')]].filter(([, v]) => v);
  const rows = list => h('ul', { class: 'songs' }, list.map(v => songRow({ ...all?.byId.get(v.id), ...v }, { note: v.label || v.roleLabel })));
  const group = (title, list) => list?.length > 0 && h('section', { class: 'card' }, h('div', { class: 'head-row' }, h('h2', null, title)), rows(list));
  const others = s.versions?.entries?.filter(v => v.id !== s.id), sessions = s.versions?.sessions?.filter(v => v.id !== s.id);
  return { title: s.title, wall: s.cover, node: h('div', { class: 'stack' },
    h('section', { class: 'card song-head' },
      cover(s.cover, 232),
      h('div', { class: 'song-id' },
        h('p', { class: 'sub' }, [s.artists, s.versionLabel].filter(Boolean).join(', ')),
        h('h1', null, s.title),
        h('div', { class: 'facts' }, pill(s.status), ERAS[s.era] && h('a', { href: `#/songs?era=${s.era}` }, ERAS[s.era]), s.duration?.text && h('span', null, s.duration.text))),
      h('div', { class: 'acts' }, h('a', { class: 'btn quiet', href: '#/songs' }, icon('songs'), 'All songs'), saveButton(s))),
    h('section', { class: 'card' }, h('div', { class: 'head-row' }, h('h2', null, 'What happened to it')),
      moments.length ? h('ol', { class: 'moments' }, moments.map(([k, d]) => h('li', { class: k }, h('b', null, KINDS[k]), h('span', null, when(d)))))
        : h('p', { class: 'sub' }, 'No dates are known for this one.')),
    h('div', { class: s.notes?.length ? 'stack song-info' : 'stack' },
      h('section', { class: 'card' }, h('div', { class: 'head-row' }, h('h2', null, 'Details')),
        facts.length ? h('dl', { class: 'details' }, facts.map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v)))) : h('p', { class: 'sub' }, 'Nothing else is known about this one.')),
      s.notes?.length > 0 && h('section', { class: 'card notes' }, h('div', { class: 'head-row' }, h('h2', null, 'Notes')), s.notes.map(n => h('p', null, n)))),
    group('Other versions', others), group('Studio sessions', sessions), group('Also in', s.versions?.alsoIn)) };
}
