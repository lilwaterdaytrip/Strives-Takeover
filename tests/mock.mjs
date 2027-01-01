// Invented data in the API's shape, so the site can be tested without calling juicewrld.io.
const B = 'https://juicewrld.io';
let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const pick = a => a[Math.floor(R() * a.length)];
const D = (y, m, d) => ({ date: [y, m && String(m).padStart(2, '0'), d && String(d).padStart(2, '0')].filter(Boolean).join('-'), text: 'tracker text' });
const eraDef = [['JUTE','JUICED UP THE EP','2014','2016-01-31'],['AFF','affliction','2017-02-16','2017-04-12'],['HIH','Heartbroken In Hollywood 9 9 9','2017-02-17','2017-04-12'],['JW999','JuiceWRLD 9 9 9','2017-04-12','2017-06-15'],['BDM','BINGEDRINKINGMUSIC','2017-06-15','2017-10-19'],['ND',"NOTHING'S DIFFERENT </3",'2017-10-19','2017-12-22'],['GBGR','Goodbye & Good Riddance','2017-12-22','2018-05-23'],['WOD','WRLD ON DRUGS','2018-05-23','2018-10-19'],['DRFL','Death Race For Love','2018-10-19','2019-03-08'],['OUT','Outsiders','2019-03-08','2019-12-08'],['POST','Posthumous','2019-12-08',null]];
const W = ['Test','Sample','Mock','Demo','Night','Glass','River','Signal','Paper','Static'], X = ['Song','Take','Room','Tape','Road','Window','Light','Hour'];
const now = new Date();
export const songs = Array.from({ length: 900 }, (_, i) => {
  const e = pick(eraDef), f = Math.floor(i / 3), status = pick(['released','leaked','leaked','leaked','unsurfaced','session','misc']);
  const y = e[0] === 'JUTE' ? 2016 : Math.min(2019, 2017 + Math.floor(R() * 3));
  const t = `${W[f % 10]} ${X[f % 8]} ${f}${i === 4 ? ' <img src=x onerror=alert(1)>' : ''}${i === 7 ? ' (feat. Someone With A Very Long Name) [Alternate Session Edit v1.3]' : ''}`;
  return { id: `s-${i}`, title: t, url: `${B}/song/s-${i}`, status, era: i === 11 ? null : e[0], project: status === 'released' ? 'test-album' : null, family: `f-${f}`, versionLabel: i % 3 ? `v1.${i % 3}` : null,
    dates: { recorded: i % 9 ? D(y, 1 + Math.floor(R() * 12), i % 7 ? 1 + Math.floor(R() * 28) : null) : null, previewed: null, released: status === 'released' ? (i % 5 ? D(2018, 5, 23) : D(2020, now.getMonth() + 1, now.getDate())) : null, surfaced: status === 'leaked' ? (i % 50 ? D(2019 + Math.floor(R() * 7), 1 + Math.floor(R() * 12), 1 + Math.floor(R() * 28)) : { date: null, text: 'Sometime' }) : null },
    duration: i % 10 ? { seconds: 120 + i % 120, text: `${2 + Math.floor((i % 120) / 60)}:${String(i % 60).padStart(2, '0')}` } : null, cover: `${B}/art/${i % 12}.jpg`, hasAudio: true, hasLyrics: i % 2 === 0 };
});
const eras = eraDef.map(([code, name, s, e]) => { const l = songs.filter(x => x.era === code); const c = k => l.filter(x => x.status === k).length;
  return { code, slug: code.toLowerCase(), name, shortName: code, url: B, start: { date: s, text: s }, end: e && { date: e, text: e }, description: `Placeholder description of the ${name} era, long enough to wrap over a couple of lines on a phone.`, cover: `${B}/art/1.jpg`, counts: { songs: new Set(l.map(x => x.family)).size, versions: l.length, studioSessions: c('session'), byStatus: { released: c('released'), leaked: c('leaked'), unsurfaced: c('unsurfaced'), misc: c('misc') } }, plays: 1000 + l.length * 97, projects: ['test-album'] }; });
const kinds = ['album','ep','single','collection'];
const projects = Array.from({ length: 14 }, (_, i) => ({ slug: i ? `album-${i}` : 'test-album', name: i ? `Test Album ${i}` : 'Test Album', kind: kinds[i % 4], era: eraDef[i % 11][0], url: B, released: i % 6 ? D(2014 + i % 10, 5, 23) : null, description: i % 2 ? null : 'Placeholder album description.', cover: i % 5 ? `${B}/art/${i % 12}.jpg` : null, trackCount: 15, editionOf: i === 3 ? 'test-album' : null, editions: i ? [] : ['album-3'] }));
const people = Array.from({ length: 260 }, (_, i) => ({ slug: `p-${i}`, name: `Person ${i}`, url: B, songs: 260 - i, versions: 300 - i, produced: i % 3 ? 200 - Math.floor(i / 2) : 0, engineered: i % 3 ? 0 : 90, released: i % 20, firstEra: 'AFF', lastEra: 'POST' }));
const gbs = Array.from({ length: 230 }, (_, i) => ({ id: `gb-${i}`, title: `Group Buy ${i}`, altTitles: i % 4 ? [] : ['Other Name'], url: B, era: eraDef[i % 11][0], goal: i % 13 ? 500 + i * 37 : null, priceText: i % 13 ? '$' + (500 + i * 37) : null, start: i % 8 ? D(2018 + i % 9, 1 + i % 12, 1 + i % 28) : null, end: i % 8 ? D(2018 + i % 9, 1 + i % 12, 1 + i % 28) : null, outcome: ['finished','finished','failed','unknown'][i % 4], outcomeLabel: ['Finished','Finished','Failed','Unknown'][i % 4], surfacedWithOg: i % 2 === 0, blind: i % 9 === 0, fake: i % 50 === 3, note: i % 6 ? null : 'A note about it.', hosts: [{ slug: 'p-1', name: 'Person 1', url: B }], songs: i % 7 ? [songs[i]] : [], boughtVersion: null, alsoNamed: [], cover: `${B}/art/2.jpg` }));
const detail = s => ({ ...s, altTitles: ['Other Title'], statusLabel: s.status, artists: 'Juice WRLD', eraName: eraDef.find(e => e[0] === s.era)?.[1] ?? null, projectName: s.project && 'Test Album', type: 'Album Track', quality: 'cdq', bpm: s.id === 's-9' ? null : 84, key: 'F# Minor', credits: { producers: s.id === 's-9' ? [] : [{ name: 'Person 1', slug: 'p-1', url: B }], engineers: [{ name: 'Person 3', slug: 'p-3', url: B }] }, location: 'A studio, Chicago, IL.', notes: ['First placeholder note.', 'Second placeholder note.'], obtained: false, remaster: false, role: 'release', roleLabel: 'Release', main: true, snippets: 2, versions: { url: B, title: s.title, count: 3, entries: songs.filter(x => x.family === s.family).map(x => ({ id: x.id, title: x.title, label: x.versionLabel, role: 'release', roleLabel: 'Release', status: x.status, main: x.id === s.id, url: B })), sessions: [], alsoIn: [] } });
const page = (l, u) => { const n = +(u.searchParams.get('limit') || 50), o = +(u.searchParams.get('offset') || 0); return { data: l.slice(o, o + n), meta: { total: l.length, limit: n, offset: o, next: o + n < l.length ? 'x' : null, prev: null } }; };
export function answer(url) {
  const u = new URL(url), p = u.pathname.replace('/api/v1', ''), id = decodeURIComponent(p.split('/')[2] || ''), one = x => x ? { data: x } : null;
  if (p === '/songs') return page(songs, u);
  if (p === '/songs/random') return { data: detail(pick(songs)), meta: {} };
  if (p.startsWith('/songs/')) { const s = songs.find(x => x.id === id); return s && one(detail(s)); }
  if (p === '/eras') return { data: eras };
  if (p.startsWith('/eras/')) { const e = eras.find(x => x.slug === id.toLowerCase()); return e && one({ ...e, releases: projects.slice(0, 2) }); }
  if (p === '/projects') return { data: projects, meta: { total: projects.length } };
  if (p.startsWith('/projects/')) { const a = projects.find(x => x.slug === id); return a && one({ ...a, tracks: songs.filter(s => s.status === 'released').slice(0, 15) }); }
  if (p === '/people') return page(people, u);
  if (p.startsWith('/people/')) { const a = people.find(x => x.slug === id); return a && one({ ...a, credits: songs.slice(0, 130).map(s => ({ ...s, roles: ['producer'] })) }); }
  if (p === '/groupbuys/live') return { data: null };
  if (p === '/groupbuys/stats') return { data: { total: 230, byOutcome: { finished: 115, unknown: 57, failed: 58 }, raised: 812465, finishedRate: .66, surfacedWithOg: 115, blind: 26, fakes: 4, byYear: Array.from({ length: 9 }, (_, i) => ({ year: String(2018 + i), total: 25, byOutcome: { finished: 13 + i, unknown: 6, failed: 6 }, raised: 20000 + i * i * 4000, surfacedWithOg: 12 })) } };
  if (p === '/groupbuys') return page(gbs, u);
  if (p === '/charts') return page(songs.slice(20, 120).map((song, i) => ({ rank: i + 1, song, plays: 9389 - i * 71, listeners: 400, secondsListened: 1000, previousRank: i % 3 ? i + 2 : null })), u);
  if (p === '/stats') return { data: { songs: 300, versions: 900, studioSessions: 128, byStatus: { released: 128, leaked: 385, unsurfaced: 128, misc: 128 }, songsByReach: { released: 100, heard: 150, knownByName: 50 }, eras: 11, projects: 14, people: 260, playable: 700, withLyrics: 450, groupBuys: { total: 230, finished: 115, failed: 58, unknown: 57 }, snippets: { total: 90, uploaded: 80, byTag: {} }, plays: { site: 3366761, hoursListened: 125603, everywhere: 60408394154 }, updatedAt: now.toISOString() } };
  return null;
}
