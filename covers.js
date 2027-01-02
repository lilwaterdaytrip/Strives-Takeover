// Real covers, read out of the mp3s in the owner's comp. Every cover is fetched once, songs on screen first, and small copies are kept on the device and in memory,
// so a row is drawn with its cover from the first frame.
// Songs that share a cover share one download. Shrinking happens in a worker, so it never holds up a frame.
(() => {
  const C = W.comp, td = new TextDecoder('latin1');
  let of = {}; // file id -> cover key, or 0 when that file has none
  const small = new Map(), big = new Map(), jobs = new Map(), tries = new Map(); // key -> object URL, key -> object URL, key -> download under way
  const ready = []; // holding on to each small picture keeps it loaded, so a new row never waits for it
  const addSmall = (key, blob) => { const u = URL.createObjectURL(blob), i = new Image(); i.src = u; ready.push(i); small.set(key, u); return i; };
  let images = null, imagesFor = null, dirty = false;

  const int = (b, i) => (b[i]<<24 | b[i+1]<<16 | b[i+2]<<8 | b[i+3]) >>> 0, safe = (b, i) => b[i]<<21 | b[i+1]<<14 | b[i+2]<<7 | b[i+3];
  async function read(file, at, n) { // a stretch of the file, across the 1 MB pieces it is stored in
    const out = new Uint8Array(n); let got = 0;
    while (got < n) { const b = await C.peek(file, at+got, n-got); if (!b.length) break; out.set(b.subarray(0, n-got), got); got += b.length; } return out.subarray(0, got);
  }
  const unsync = b => { const o = new Uint8Array(b.length); let n = 0; for (let i = 0; i < b.length; i++) { o[n++] = b[i]; if (b[i] === 255 && b[i+1] === 0) i++; } return o.subarray(0, n); };

  async function locate(file) { // where the picture sits inside the mp3's tag
    let base = 0, buf = await read(file, 0, 4096); if (td.decode(buf.subarray(0,3)) !== 'ID3') return null;
    const v = buf[3], flags = buf[5], end = 10 + safe(buf, 6), hl = v === 2 ? 6 : 10; let at = 10, any = null;
    const need = async (a, n) => { if (a < base || a+n > base+buf.length) { buf = await read(file, a, Math.min(4096, Math.max(n, end-a))); base = a; } return buf.subarray(a-base, a-base+n); };
    if (flags & 64 && v > 2) { const x = await need(10, 4); at += v === 4 ? safe(x, 0) : int(x, 0) + 4; }
    for (let guard = 0; at+hl < end && guard < 200; guard++) {
      const h = await need(at, hl), id = td.decode(h.subarray(0, v === 2 ? 3 : 4)); if (!/^[A-Z0-9]+$/.test(id)) break;
      const size = v === 2 ? h[3]<<16 | h[4]<<8 | h[5] : v === 4 ? safe(h, 4) : int(h, 4), ff = v === 4 ? h[9] : 0, from = at+hl; if (size <= 0 || from+size > end) break;
      if (id === 'APIC' || id === 'PIC') {
        const skip = ff & 1 ? 4 : 0, d = await need(from+skip, Math.min(600, size-skip)), enc = d[0]; let i = 1, mime = '';
        if (v === 2) { mime = td.decode(d.subarray(1,4)); i = 4; } else { while (i < d.length && d[i]) mime += String.fromCharCode(d[i++]); i++; }
        const type = d[i++]; if (enc === 1 || enc === 2) { while (i+1 < d.length && (d[i] || d[i+1])) i += 2; i += 2; } else { while (i < d.length && d[i]) i++; i++; }
        const pic = {at:from+skip+i, n:size-skip-i, un:v === 4 ? !!(ff & 2) : !!(flags & 128)};
        if (pic.n > 100 && mime !== '-->') { if (type === 3) return pic; any ||= pic; }
      }
      at = from+size;
    }
    return any;
  }
  const beside = f => { // no picture inside: a cover image in the same folder will do
    if (imagesFor !== C.files) { imagesFor = C.files; images = new Map(); for (const x of C.files) if (/\.(jpe?g|png|webp)$/i.test(x.name) && (!images.has(x.dir) || /cover|front|folder|art/i.test(x.name))) images.set(x.dir, x); } return images.get(f.dir);
  };

  /* ---------- shrinking, off the page's thread ---------- */
  const WORK = `onmessage = async ({data:{n, blob}}) => { try { const b = await createImageBitmap(blob), m = Math.min(b.width, b.height), out = [];
    for (const px of [112, 640]) { const s = Math.min(px, m), c = new OffscreenCanvas(s, s), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(b, (b.width-m)/2, (b.height-m)/2, m, m, 0, 0, s, s); out.push(await c.convertToBlob({type:'image/webp', quality:.84})); }
    b.close(); postMessage({n, out}); } catch (e) { postMessage({n, bad:1}); } }`;
  let worker, count = 0; const asked = new Map();
  const shrink = blob => new Promise((ok, no) => {
    if (!worker) { worker = new Worker(URL.createObjectURL(new Blob([WORK], {type:'text/javascript'}))); worker.onmessage = ({data}) => { const p = asked.get(data.n); asked.delete(data.n); data.bad ? p[1](Error('picture')) : p[0](data.out); }; worker.onerror = () => { asked.forEach(p => p[1](Error('worker'))); asked.clear(); }; }
    asked.set(++count, [ok, no]); worker.postMessage({n:count, blob});
  });

  // Every version has its own cover. f is the file a row stands for; without one it is the song as a whole:
  // its released version, or else its newest one from the era he recorded it in. Posthumous versions come last.
  // A file with no picture borrows from another version of the song, but a leak never borrows from the released one, or the other way round.
  const isSong = f => f?.kind === 'song' && /\.mp3$/i.test(f.name), isMp3 = f => isSong(f) || f?.kind === 'edit' && /\.mp3$/i.test(f.name), late = f => f.era === 'POST';
  const mp3 = s => { const l = (s?.files || []).filter(isSong); if (l.length < 2) return l[0] || null; const b = C.lenFile(s); if (b?.out) return b;
    return l.sort((a, b) => (b.era === s.recEra) - (a.era === s.recEra) || late(a) - late(b) || (b.ver||'').localeCompare(a.ver||'', 'en', {numeric:true}))[0]; };
  const kin = (s, f) => (s?.files || []).filter(x => x !== f && isSong(x) && !x.out === !f.out).sort((a, b) => (b.era === f.era) - (a.era === f.era) || late(a) - late(b));
  const fileFor = (s, f) => isMp3(f) ? f : f?.kind === 'og' ? null : f?.kind === 'song' || f?.kind === 'edit' ? kin(s, f)[0] || null : mp3(s); // original files have no cover
  const keyOf = (s, f) => { const p = fileFor(s, f); if (!p) return 0; if (of[p.id] !== 0) return of[p.id]; for (const x of kin(s, p)) if (of[x.id]) return of[x.id]; return 0; };
  let ids = null, idsFor = null; const fileOf = id => { if (!id) return undefined; if (idsFor !== C.files) { idsFor = C.files; ids = new Map(C.files.map(f => [f.id, f])); } return ids.get(id); };
  const img = (s, f, url) => `<img class="sleeve" src="${url}" alt="" decoding="sync" draggable="false" data-c="${s.id}"${f ? ` data-f="${f.id}"` : ''}>`;
  W.cover = (s, f) => { ask(); const k = C.connected && keyOf(s, f); return k && small.has(k) ? img(s, f, small.get(k)) : ''; };

  async function find(f) { // an mp3 -> cover key or 0
    if (!f) return 0; if (of[f.id] !== undefined) return of[f.id];
    const pic = await locate(f), pal = pic ? null : beside(f); if (!pic && !pal) { dirty = true; return of[f.id] = 0; }
    let key = pal ? 'file-'+pal.id : '';
    if (pic) { let h = 2166136261; for (const x of await read(f, pic.at, Math.min(1500, pic.n))) h = Math.imul(h ^ x, 16777619) >>> 0; key = pic.n+'-'+h.toString(36); } // same size and same opening bytes: same picture
    if (!small.has(key)) {
      if (!jobs.has(key)) jobs.set(key, (async () => { try {
        const raw = pal ? await C.load(pal) : await read(f, pic.at, pic.n).then(b => new Blob([pic.un ? unsync(b) : b])), [a, b] = await shrink(raw);
        await C.idb('readwrite', t => { t.put(b, 'cb:'+key); return t.put(a, 'cs:'+key); }).catch(() => {}); await addSmall(key, a).decode().catch(() => {}); keepBig(key, b);
      } finally { jobs.delete(key); } })());
      try { await jobs.get(key); } catch (e) { if (e.message !== 'picture') throw e; key = 0; } // a broken picture counts as none
    }
    dirty = true; return of[f.id] = key;
  }
  function keepBig(key, blob) { big.set(key, URL.createObjectURL(blob)); if (big.size > 16) { const [k, u] = big.entries().next().value; big.delete(k); setTimeout(() => URL.revokeObjectURL(u), 20000); } }
  async function large(key) { if (!big.has(key)) { const b = await C.idb('readonly', t => t.get('cb:'+key)).catch(() => null); if (!b) return ''; if (!big.has(key)) keepBig(key, b); } return big.get(key); }

  /* ---------- filling in what is on screen, once scrolling settles ---------- */
  let timer = 0, running = 0; const busy = new Set();
  function ask() { if (!timer) timer = setTimeout(pump, 90); }
  addEventListener('scroll', () => { clearTimeout(timer); timer = setTimeout(pump, 140); }, {passive:true});
  const onScreen = () => { const list = []; for (const e of document.querySelectorAll('.sleeve[data-c]')) { const r = e.getBoundingClientRect(); if (r.width && r.bottom > -200 && r.top < innerHeight+300) list.push([e, r.width]); } return list; };
  function pump() {
    timer = 0; if (!C.connected || document.hidden) return; const seen = onScreen().map(([e, w]) => [e, w, W.byId.get(e.dataset.c) || {id:e.dataset.c}, fileOf(e.dataset.f)]);
    for (const [e, w, s, file] of seen) {
      const k = keyOf(s, file), p = fileFor(s, file);
      if (k && small.has(k)) {
        if (e.tagName !== 'IMG' || e.dataset.apple !== undefined) { e.outerHTML = img(s, file, small.get(k)); if (w > 130) { ask(); dispatchEvent(new Event('covered')); } }
        else if (w > 130 && e.dataset.big !== k) { e.dataset.big = k; large(k).then(u => { if (!u || !e.isConnected) return; const p = new Image(); p.src = u; p.decode().then(() => { e.src = u; }, () => {}); }); }
      } else if (k !== 0 && p && running < 4 && !busy.has(p.id) && (tries.get(p.id) || 0) < 3) {
        running++; busy.add(p.id);
        find(p).catch(() => { tries.set(p.id, (tries.get(p.id) || 0) + 1); }).finally(() => { running--; busy.delete(p.id); ask(); if (!running) setTimeout(keep, 400); });
      }
    }
  }
  const store = () => { if (dirty) { dirty = false; C.idb('readwrite', t => t.put(of, 'covers')).catch(() => {}); } }, keep = () => { if (!running) store(); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) ask(); });

  C.covers = async () => { // what was saved before, ready before the first page is drawn
    const range = IDBKeyRange.bound('cs:', 'cs;'); of = await C.idb('readonly', t => t.get('covers')) || {};
    const keys = await C.idb('readonly', t => t.getAllKeys(range)), blobs = await C.idb('readonly', t => t.getAll(range)); const first = keys.map((k, i) => new Promise(r => { const p = addSmall(k.slice(3), blobs[i]); p.onload = p.onerror = r; }));
    await Promise.race([Promise.all(first), new Promise(r => setTimeout(r, 600))]);
    for (const f in of) if (of[f] && !small.has(of[f])) delete of[f];
  };
  let pass = 0;
  C.allCovers = async () => { // the one-time fetch of every cover. Stops for a song that is loading, and picks up where it left off next visit
    const run = ++pass, todo = [...new Set([...W.all.map(mp3), ...C.files.filter(isMp3)])].filter(f => f && of[f.id] === undefined), total = todo.length; if (!total) return; navigator.storage?.persist?.().catch(() => {});
    let n = 0, bad = 0, pct = -1;
    await Promise.all(Array.from({length:4}, async () => { while (n < total && run === pass && bad < 12) {
      while (W.songLoading?.() && run === pass) await new Promise(r => setTimeout(r, 400));
      const f = todo[n++]; if (!f) break; try { await find(f); bad = 0; } catch { bad++; }
      const p = Math.floor(n/total*100); if (p !== pct && run === pass) { pct = p; C.say(`Saving covers, ${p}%. This only happens once.`); ask(); } if (n % 25 === 0) store(); } }));
    if (run === pass) { C.say(''); store(); ask(); }
  };
  W.coverArt = async (s, f) => { if (keyOf(s, f) === undefined) await find(fileFor(s, f)).catch(() => 0); const k = keyOf(s, f); return k ? await large(k) : ''; }; // for the system's media controls
})();
