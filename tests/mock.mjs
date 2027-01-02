// Invented data in the shape Apple's search API returns, so the site can be tested offline.
const art = n => `https://is1-ssl.mzstatic.com/art/${n}/100x100bb.jpg`;
const names = ['Test Album', 'Test Album (Deluxe)', 'Another Record With A Much Longer Name Than Most', 'Glass River - EP', 'Paper Signal - Single', 'Night Window (feat. Someone With A Long Name) - Single', 'Static Road - Single'];
const count = [17, 20, 22, 4, 1, 1, 1];
export const collections = names.map((collectionName, i) => ({ wrapperType: 'collection', collectionId: 100 + i, collectionName, artistName: i === 6 ? 'Someone & Juice WRLD' : 'Juice WRLD', artworkUrl100: art(i), releaseDate: `20${18 + i}-05-23T07:00:00Z`, trackCount: count[i], collectionExplicitness: 'explicit', collectionViewUrl: 'https://music.apple.com/us/album/test/1' }));
export const tracks = collections.flatMap((c, i) => Array.from({ length: count[i] }, (_, n) => ({ wrapperType: 'track', kind: 'song', trackId: c.collectionId * 100 + n, collectionId: c.collectionId, collectionName: c.collectionName, artistName: c.artistName, artworkUrl100: c.artworkUrl100, discNumber: 1, trackNumber: n + 1, trackExplicitness: 'explicit',
  trackName: count[i] === 1 ? c.collectionName.replace(' - Single', '') : n === 3 ? `Markup <img src=x onerror=alert(1)> ${i}` : `${['Night', 'Glass', 'River', 'Signal'][n % 4]} Song ${i < 2 ? n : `${i} ${n}`}`, releaseDate: c.releaseDate, trackTimeMillis: 150000 + n * 3100, previewUrl: n === 5 ? undefined : 'https://audio-ssl.itunes.apple.com/test.m4a', trackViewUrl: 'https://music.apple.com/us/album/test/1' })));
export function answer(url) {
  const u = new URL(url), ids = (u.searchParams.get('id') || '').split(',').map(Number);
  const results = u.pathname === '/search' ? tracks.slice(0, 9) : u.searchParams.get('entity') === 'album' ? collections : tracks.filter(t => ids.includes(t.collectionId));
  return { resultCount: results.length, results };
}
