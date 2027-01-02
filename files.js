// My files and the site-wide player. Music comes from a folder on this device (only ever read, never sent anywhere)
// or from the owner's own cloud folder through comp.js. Both are lists of tracks: {id, title, sub, song, load(onProgress)}.
(() => {
  const ROW = 64, OVER = 10;
  const MIME = {mp3:'audio/mpeg',m4a:'audio/mp4',aac:'audio/aac',wav:'audio/wav',flac:'audio/flac',ogg:'audio/ogg',oga:'audio/ogg',opus:'audio/ogg; codecs=opus',weba:'audio/webm',aif:'audio/aiff',aiff:'audio/aiff',caf:'audio/x-caf',wma:'audio/x-ms-wma',ape:'audio/x-ape'};
  const AUDIO = new RegExp(`\\.(${Object.keys(MIME).join('|')})$`, 'i');
  const audio = new Audio(); audio.preload = 'auto';
  const canPlay = {}; for (const k in MIME) canPlay[k] = audio.canPlayType(MIME[k]) !== '';

  const ICON = {
    play:'M7 4v16l13-8z', pause:'M6 4h4v16H6zM14 4h4v16h-4z', prev:'M5 4h3v16H5zM20 4v16L9 12z', next:'M16 4h3v16h-3zM4 4v16l11-8z',
    shuffle:'M16 3l5 4-5 4V8.200h-2.200l-8 9.800H3v-2.400h1.700l8-9.800H16zM3 6h2.800l2.700 3.300-1.600 1.900-2.200-2.800H3zM16 13l5 4-5 4v-3h-3.300l-2.500-3 1.600-1.900 2 2.500H16z',
    repeat:'M17 2l5 4-5 4V7.200H5.400V12H3V4.800h14zM7 22l-5-4 5-4v2.800h11.600V12H21v7.200H7z',
    one:'M17 2l5 4-5 4V7.200H5.400V12H3V4.800h14zM7 22l-5-4 5-4v2.800h11.600V12H21v7.200H7zM11 9h2.200v6.200H11z',
    note:'M9 4l11-2v14.500a3.500 3 0 1 1-2.400-2.800V7L11.400 8.200v10.300A3.500 3 0 1 1 9 15.700z', vol:'M3 9h4l6-5v16l-6-5H3zM16 8h2.200v8H16z',
    fold:'M3 5h7l2 2.500h9V19H3z', go:'M9 4l8 8-8 8-1.800-1.800L13.400 12 7.200 5.800z',
  };
  const svg = n => `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;
  const num = n => n.toLocaleString('en-US'), songsN = n => num(n) + (n === 1 ? ' song' : ' songs'), slashes = d => d.replaceAll('/', ' / ');
  const sizeOf = n => n >= 1e9 ? (n / 1e9).toFixed(1) + ' GB' : n >= 1e6 ? Math.round(n / 1e6) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB';

  /* ---------- keeping the main thread free ---------- */
  const chan = new MessageChannel(); const waiting = [];
  chan.port1.onmessage = () => waiting.shift()?.();
  const pause = () => new Promise(r => { waiting.push(r); chan.port2.postMessage(0); });
  let sliceEnd = 0;
  const due = () => performance.now() > sliceEnd;
  const breathe = async () => { await pause(); sliceEnd = performance.now() + 6; };

  async function sortBy(list, key) { // merge sort that stops for air, so 20,000 names never block a frame
    const cmp = (a, b) => a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0;
    let runs = [];
    for (let i = 0; i < list.length; i += 500) { runs.push(list.slice(i, i + 500).sort(cmp)); if (due()) await breathe(); }
    while (runs.length > 1) {
      const out = [];
      for (let r = 0; r < runs.length; r += 2) {
        const a = runs[r], b = runs[r+1]; if (!b) { out.push(a); continue; }
        const m = new Array(a.length + b.length); let i = 0, j = 0;
        for (let k = 0; k < m.length; k++) { m[k] = j >= b.length || (i < a.length && a[i][key] <= b[j][key]) ? a[i++] : b[j++]; if (!(k & 255) && due()) await breathe(); }
        out.push(m);
      }
      runs = out;
    }
    return runs[0] || [];
  }

  /* ---------- the saved folder ---------- */
  let dbp;
  const db = () => dbp ||= new Promise((ok, no) => { const r = indexedDB.open('wrld-files', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const kv = async (mode, fn) => { try { const s = (await db()).transaction('kv', mode).objectStore('kv'); return await new Promise((ok, no) => { const r = fn(s); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); } catch { return undefined; } };
  const saved = k => kv('readonly', s => s.get(k)), save = (k, v) => kv('readwrite', s => s.put(v, k)), forget = () => kv('readwrite', s => s.clear());

  /* ---------- names ---------- */
  const plain = s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const pad = s => s.replace(/\d+/g, d => d.padStart(6, '0'));
  const tight = s => plain(s).replace(/ /g, '');
  const NOTSONG = /\b(instrumental|acapella|a cappella|stems?|karaoke|type beat)\b/i;

  W.onfull ??= new Set();
  let songTurn = 0, mapFor = -1, mapJob = null; // the title index is rebuilt whenever the song list grows
  const songMap = () => {
    if (mapFor === songTurn) return mapJob; mapFor = songTurn;
    return mapJob = (async () => {
      const turn = songTurn, exact = new Map(), loose = new Map();
      const put = (m, k, s) => { if (!k) return; const a = m.get(k); a ? a.includes(s) || a.push(s) : m.set(k, [s]); };
      for (const s of W.known || W.songs) {
        put(exact, tight(s.title), s); for (const v of s.versions || []) put(exact, tight(v.title || ''), s);
        put(loose, tight(s.short || s.title), s); put(loose, (s.key || '').replace(/ /g, ''), s); for (const k of s.keys || []) put(loose, k.replace(/ /g, ''), s);
        if (due()) await breathe();
      }
      return {exact, loose, turn};
    })();
  };
  const unnum = s => s.replace(/^\s*(?:\d{1,2}-)?\d{1,3}\s*[.)\-–]\s*|^\s*0\d\s+/, '');
  const unart = s => s.replace(/^\s*juice\s*wrld\s*[-–]\s*/i, '').replace(/\s*[-–]\s*juice\s*wrld\s*$/i, '');
  const NONE = [null, 9, []];

  function match(base, folder, map) { // -> [song, rank, every song with that title]; a lower rank is a closer name
    const b = base.replace(/_/g, ' '), tries = new Set([b, unnum(unart(unnum(b))), b.replace(/^\s*\d{1,3}\s+/, '')]);
    if (/juice/i.test(b) && /\s[-–]\s/.test(b)) tries.add(unnum(b.split(/\s[-–]\s/).pop()));
    const ranks = NOTSONG.test(b) ? 1 : 4;
    for (let rank = 0; rank < ranks; rank++) for (const t of tries) {
      const v = rank < 2 ? t : rank === 2 ? W.short(t) : t.replace(/[\(\[{][^)\]}]*[)\]}]/g, ' ').replace(/\s(feat|ft|prod)\.?\s.*$/i, '').replace(/\s+v\d+(\.\d+)?\s*$/i, '');
      const k = tight(v), hits = k && (rank === 0 ? map.exact.get(k) : map.loose.get(k) || (rank > 1 && map.exact.get(k)));
      if (!hits) continue;
      if (hits.length === 1) return [hits[0], rank, hits];
      const at = tight(folder), near = at && hits.find(s => [s.project?.name, s.era && W.era(s.era).name].some(n => n && at.includes(tight(n))));
      if (near) return [near, rank, [near]];
      return hits.length > 3 ? NONE : [hits[0], rank, hits]; // a name like "Untitled" fits too many songs to guess
    }
    return NONE;
  }

  /* ---------- library ---------- */
  // M is the folder on this computer, C is the owner's comp, L is whichever one the page is showing.
  const shelf = () => ({tracks:[], order:{name:[], folder:[]}, folders:[], bad:[], view:[], q:'', inFolder:''});
  const M = shelf(), C = shelf(); let L = M;
  let rootName = '', dir = null, granted = false, mine = new Map(), sort = W.store.get('files.sort', 'name');
  let busy = '', note = '', job = 0, checked = false, noPicker = false, joined = '';
  class Local { constructor(o) { Object.assign(this, o); } get id() { return 'local:' + this.p; } get title() { return this.n; } get sub() { return slashes(this.d) || rootName; } load() { return fileOf(this); } }
  class Cloud { constructor(o) { Object.assign(this, o); } get title() { return this.n; } get sub() { return slashes(this.d) || 'My comp'; } get cf() { return this.f; } load(p, part) { return W.comp.load(this.f, p, part); } }
  const same = (a, b) => a === b || (!!a && !!b && a.id === b.id);
  let ui = null; // the page, while it is on screen
  const onchange = new Set();
  try { void window.top.location.href; } catch { noPicker = true; } // pickers are blocked inside another site's frame
  if (!window.showDirectoryPicker) noPicker = true;

  const link = (keys, t, hits) => { for (const s of hits) { const a = keys.get(s.id); a ? a.push(t) : keys.set(s.id, [t]); } };
  const tell = () => onchange.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });

  async function rematch() { // the full song list arrived, so names that meant nothing before may match now
    const turn = ++songTurn, list = M.tracks; if (!list.length) return;
    const map = await songMap(), got = new Array(list.length), keys = new Map();
    for (let i = 0; i < list.length; i++) { const t = list[i], m = got[i] = match(t.n, t.d, map); if (t.ok) link(keys, t, m[2]); if (due()) await breathe(); }
    if (turn !== songTurn || list !== M.tracks) return; // a newer list or scan does its own matching
    for (let i = 0; i < list.length; i++) { list[i].song = got[i][0]; list[i].rank = got[i][1]; if (!(i & 2047) && due()) await breathe(); }
    if (list !== M.tracks) return;
    mine = keys; paintBar(); ui?.rematched(); tell();
  }
  W.onfull.add(() => { rematch(); ui?.source(); });

  const above = (seen, d) => { for (let x = d; x && !seen.has(x); x = x.slice(0, Math.max(0, x.lastIndexOf('/')))) seen.add(x); };
  async function build(paths, files, my) {
    sliceEnd = performance.now() + 6;
    const list = [], seen = new Set(), keys = new Map(), un = new Map(), map = await songMap();
    for (let i = 0; i < paths.length; i++) {
      const p = paths[i], cut = p.lastIndexOf('/'), d = cut < 0 ? '' : p.slice(0, cut), file = p.slice(cut + 1), dot = file.lastIndexOf('.');
      const n = file.slice(0, dot), ext = file.slice(dot + 1).toLowerCase(), [song, rank, hits] = match(n, d, map), k = pad(plain(n)) || n;
      const t = new Local({p, d, n, ext, song, rank, ok:!!canPlay[ext], f:files ? files[i] : null, s:plain(n + ' ' + d + ' ' + ext), kn:k + '\u0001' + d, kf:pad(d.toLowerCase()) + '\u0001' + k});
      list.push(t);
      above(seen, d);
      if (!t.ok) un.set(ext, (un.get(ext) || 0) + 1);
      else link(keys, t, hits);
      if (due()) await breathe();
    }
    const name = await sortBy(list, 'kn'), folder = await sortBy(list, 'kf');
    if (my !== job) return false;
    mine = keys; M.bad = [...un]; stock(M, list, {name, folder}, seen); tell();
    if (map.turn !== songTurn) rematch();
    return true;
  }
  function stock(lib, list, order, seen) {
    lib.tracks = list; lib.order = order;
    let f = [...seen]; if (lib === M && f.length > 1500) f = f.filter(x => x.split('/').length < 3);
    const col = new Intl.Collator('en', {numeric:true}); lib.folders = f.sort(col.compare);
    if (lib.inFolder && !f.includes(lib.inFolder)) lib.inFolder = '';
    if (cur && queueOf === lib) { const now = list.find(t => same(t, cur)); if (now) cur = now; }
    filter(lib);
  }

  let compFrom = null, compBusy = false;
  async function buildComp() { // the comp's own list already says which song each file is
    const files = W.comp.files; if (files === compFrom) return; compFrom = files; compBusy = true; ui?.draw();
    const list = [], seen = new Set(); sliceEnd = performance.now() + 6;
    for (const f of files) {
      const dot = f.name.lastIndexOf('.'), n = dot > 0 ? f.name.slice(0, dot) : f.name, ext = dot > 0 ? f.name.slice(dot + 1).toLowerCase() : '', d = f.dir || '', k = pad(plain(n)) || n;
      list.push(new Cloud({id:f.id, f, d, n, ext, song:f.song, ok:!!canPlay[ext], s:plain(n + ' ' + d + ' ' + ext), kn:k + '\u0001' + d, kf:pad(d.toLowerCase()) + '\u0001' + k}));
      above(seen, d); if (due()) await breathe();
    }
    const name = await sortBy(list, 'kn'), folder = await sortBy(list, 'kf');
    if (files !== compFrom) return;
    const tree = new Map([['', {subs:[], files:0, size:0}]]); for (const d of seen) tree.set(d, {subs:[], files:0, size:0});
    for (const d of seen) { const up = tree.get(d.slice(0, Math.max(0, d.lastIndexOf('/')))); up.subs.push(d); }
    for (const t of list) for (let d = t.d;; d = d.slice(0, Math.max(0, d.lastIndexOf('/')))) { const x = tree.get(d); x.files++; x.size += t.f.size; if (!d) break; }
    const col = new Intl.Collator('en', {numeric:true}); for (const x of tree.values()) x.subs.sort(col.compare);
    C.tree = tree; compBusy = false; stock(C, list, {name, folder}, seen); ui?.draw();
  }

  function filter(lib) {
    const words = plain(lib.q).split(' ').filter(Boolean), all = lib.order[lib === C ? 'name' : sort], at = lib.inFolder, pre = at + '/';
    if (lib === C) { // the comp opens folder by folder, the way it is laid out. A search looks through everything inside the open one
      const under = t => !at || t.d === at || t.d.startsWith(pre), all_ = C.tree ? [...C.tree.keys()] : [];
      C.view = words.length ? all.filter(t => under(t) && words.every(w => t.s.includes(w))) : all.filter(t => t.d === at);
      C.subs = words.length ? all_.filter(d => d && (!at || d.startsWith(pre)) && words.every(w => plain(d.slice(d.lastIndexOf('/') + 1)).includes(w))).slice(0, 12) : C.tree?.get(at)?.subs || []; return; // what is playing keeps its own list
    }
    lib.view = !words.length && !at ? all : all.filter(t => (!at || t.d === at || t.d.startsWith(pre)) && words.every(w => t.s.includes(w)));
    if (queueOf !== lib) return; // what's playing came from somewhere else
    if (lib.view.some(t => t.ok)) { queue = lib.view; bag = null; }
    else if (queue.length && !lib.tracks.includes(queue[0])) { queue = all; bag = null; }
  }

  const collector = my => {
    const c = {paths:[], files:[], shown:0, async add(path, f) {
      const name = path.slice(path.lastIndexOf('/') + 1);
      if (name[0] !== '.' && AUDIO.test(name)) { c.paths.push(path); if (f) c.files.push(f); }
      if (due()) { await breathe(); if (my !== job) throw new DOMException('', 'AbortError'); c.say(); }
    }, say() { const now = performance.now(); if (now - c.shown > 200) { c.shown = now; busy = `Looking through ${rootName || 'your folder'}, ${songsN(c.paths.length)} so far`; ui?.status(); } }};
    return c;
  };

  async function load(name, walk, remember) { // walk(collector) fills in the paths
    const my = ++job, first = !M.tracks.length || name !== rootName || !remember;
    rootName = name; note = ''; busy = `Looking through ${name}`; ui?.draw();
    const c = collector(my); sliceEnd = performance.now() + 6;
    try {
      await walk(c, my); if (my !== job) return;
      const now = c.paths.join('\0');
      if (first || now !== joined) { joined = now; busy = `Sorting ${songsN(c.paths.length)}`; ui?.status(); if (!await build(c.paths, remember ? null : c.files, my)) return; }
      if (remember) save('list', joined);
    } catch (e) {
      if (my !== job) return;
      note = e.name === 'NotFoundError' ? `Can't find ${name}. If it is on another drive, plug it in and open it again.` : e.name === 'NotAllowedError' ? `The browser didn't allow ${name} to be read. Open it again and choose Allow.` : `Something stopped ${name} from being read. Try choosing it again.`;
      if (remember) { granted = false; }
    }
    busy = ''; ui?.draw();
  }

  // Scans in a worker: 20,000 file handles cost a 200ms clean-up pause on whichever thread made them.
  const SCAN = `onmessage = async ({data:[root, rx]}) => { const re = new RegExp(rx, 'i'), todo = [[root, '']]; let out = [], at = performance.now();
    const send = () => { postMessage(out); out = []; at = performance.now(); };
    try { while (todo.length) { const [h, p] = todo.pop();
      try { for await (const [n, k] of h.entries()) { if (n[0] === '.') continue; if (k.kind === 'directory') todo.push([k, p + n + '/']); else if (re.test(n)) out.push(p + n); if (performance.now() - at > 150) send(); } } catch (e) { if (!p) throw e; } }
      send(); postMessage('done'); } catch (e) { postMessage({fail:e.name}); } }`;
  const inWorker = (handle, c, my) => new Promise((ok, no) => { // false when this browser won't run it, so the page scans instead
    let w, src = '', late = 0; const end = (fn, v) => { clearTimeout(late); w?.terminate(); URL.revokeObjectURL(src); fn(v); };
    try {
      src = URL.createObjectURL(new Blob([SCAN], {type:'text/javascript'})); w = new Worker(src);
      w.onerror = w.onmessageerror = () => { c.paths.length = 0; end(ok, false); };
      w.onmessage = ({data}) => { clearTimeout(late); if (my !== job) return end(no, new DOMException('', 'AbortError')); if (data === 'done') return end(ok, true); if (data.fail) return end(no, new DOMException('', data.fail)); for (const p of data) c.paths.push(p); c.say(); };
      late = setTimeout(() => end(ok, false), 4000); w.postMessage([handle, AUDIO.source]);
    } catch { end(ok, false); }
  });

  const scanDir = handle => load(handle.name, async (c, my) => {
    if (await inWorker(handle, c, my) || my !== job) return;
    const todo = [[handle, '']];
    while (todo.length) {
      const [h, at] = todo.pop();
      try { for await (const [name, kid] of h.entries()) { if (kid.kind === 'directory') { if (name[0] !== '.') todo.push([kid, at + name + '/']); } else await c.add(at + name); } }
      catch (e) { if (!at || e.name === 'AbortError') throw e; } // one unreadable subfolder shouldn't end the scan
    }
  }, true);

  function reset() { ++job; Object.assign(M, shelf()); mine = new Map(); joined = ''; busy = note = ''; }
  async function useDir(handle) { reset(); dir = handle; granted = true; checked = true; await forget(); save('dir', handle); return scanDir(handle); }
  function useFiles(list) {
    if (!list.length) return; reset(); dir = null; granted = true; forget();
    const top = list[0].webkitRelativePath.split('/')[0];
    return load(top || 'your songs', async c => { for (let i = 0; i < list.length; i++) { const f = list[i], r = f.webkitRelativePath; await c.add(r ? r.slice(r.indexOf('/') + 1) : f.name, f); } }, false);
  }
  function useEntries(entries) {
    reset(); dir = null; granted = true; forget();
    const one = entries.length === 1 && entries[0].isDirectory;
    return load(one ? entries[0].name : 'your songs', async c => {
      const todo = entries.map(e => [e, one ? '' : e.isDirectory ? e.name + '/' : '']);
      while (todo.length) {
        const [e, at] = todo.pop();
        if (e.isFile) { await c.add(at + e.name, e); continue; }
        const r = e.createReader();
        for (;;) { const some = await new Promise((ok, no) => r.readEntries(ok, no)); if (!some.length) break; for (const k of some) k.isDirectory ? todo.push([k, at + k.name + '/']) : await c.add(at + k.name, k); }
      }
    }, false);
  }

  async function allowed() { // needs a click behind it the first time in a visit
    if (!dir || granted) return true;
    try { granted = await dir.queryPermission({mode:'read'}) === 'granted' || await dir.requestPermission({mode:'read'}) === 'granted'; } catch { granted = false; }
    if (granted && !checked) { checked = true; scanDir(dir); }
    return granted;
  }

  let booted;
  const boot = () => booted ||= (async () => {
    const my = job, [h, list] = await Promise.race([Promise.all([saved('dir'), saved('list')]), new Promise(r => setTimeout(r, 2000, []))]); // storage can hang in some frames
    if (!h || my !== job) return;
    dir = h; rootName = h.name;
    try { granted = await h.queryPermission({mode:'read'}) === 'granted'; } catch {}
    if (my !== job) return;
    if (list) { joined = list; await build(list.split('\0'), null, job); }
  })();

  async function choose(input) {
    if (!noPicker) {
      try { const h = await window.showDirectoryPicker({mode:'read', id:'music'}); return useDir(h); }
      catch (e) { if (e.name === 'AbortError') return; noPicker = true; ui?.draw(); }
    }
    input.click();
  }

  /* ---------- player ---------- */
  let cur = null, url = '', turn = 0, queue = [], queueOf = null, bag = null, bagAt = 0, bar = null, seeking = false, lastTick = 0;
  let told = '', err = '', loading = false, wants = false, aheadId = ''; // told: a line in the bar, err: why it failed, wants: play once loaded
  const heard = new Set(), cache = new Map(), loads = new Map();
  let shuffle = W.store.get('files.shuffle', false), repeat = W.store.get('files.repeat', 'off');
  audio.volume = Math.min(1, Math.max(0, W.store.get('files.volume', 1)));

  async function fileOf(t) {
    if (t.f instanceof File) return t.f;
    if (t.f) return new Promise((ok, no) => t.f.file(ok, no));
    if (!await allowed()) throw new DOMException('', 'NotAllowedError');
    const parts = t.p.split('/'), name = parts.pop(); let h = dir;
    for (const p of parts) h = await h.getDirectoryHandle(p);
    return (await h.getFileHandle(name)).getFile();
  }

  const needed = id => id === cur?.id || id === aheadId;
  function fetchTrack(t, on) { // one download per track, shared by playing and preloading; three finished ones are kept
    const id = t.id, had = cache.get(id); if (had) { cache.delete(id); cache.set(id, had); return Promise.resolve(had); }
    const busy = loads.get(id); if (busy && !busy.dead) { busy.on = on; if (busy.p) on?.(busy.p); return busy.promise; }
    const e = {on, p:0, dead:false, got:[], part:null}; loads.set(id, e);
    return e.promise = (async () => {
      try {
        let b = await t.load(p => { if (e.dead || !needed(id)) { e.dead = true; throw new DOMException('', 'AbortError'); } e.p = p; e.on?.(p); }, (i, piece) => { e.got[i] = piece; e.part?.(); }); // throwing stops a download nobody is waiting for
        if (!b.type && MIME[t.ext]) b = b.slice(0, b.size, MIME[t.ext]);
        if (needed(id)) { cache.set(id, b); for (const k of cache.keys()) { if (cache.size <= 3) break; if (k !== cur?.id) cache.delete(k); } }
        return b;
      } finally { if (loads.get(id) === e) loads.delete(id); }
    })();
  }
  const changed = () => { ui?.rows(); heard.forEach(fn => { try { fn(cur); } catch (e) { console.error(e); } }); };

  /* ---------- playing before the download is done ---------- */
  // An mp3 is fed to the browser piece by piece, starting from a small first read. A wav can't be fed that way, so its first 4 MB
  // play as a short file of their own and the whole one takes over at the same spot. st.want is a seek waiting for the full file.
  const MB = 1048576, FEED = !!window.MediaSource?.isTypeSupported?.('audio/mpeg'); let stream = null;
  const span = () => stream?.secs || audio.duration;
  const point = src => { const old = url; url = URL.createObjectURL(src); audio.src = url; if (old) URL.revokeObjectURL(old); };
  function whole(sec) { // carry on from the finished download
    const go = loading ? wants : !audio.paused, b = stream.blob; stream = null; loading = false; told = ''; point(b); if (sec > 0) audio.currentTime = sec; if (go) start(); paintBar(); changed();
  }
  function hold(sec) { const st = stream; if (st.blob) { st.want = sec; return whole(sec); } if (st.dead) return failed(st.dead); if (!loading) wants = !audio.paused || audio.ended; st.want = sec; loading = true; told = 'Loading'; audio.pause(); paintBar(); }
  function seekTo(sec) {
    const st = stream; if (!st) { audio.currentTime = sec; return; }
    let has = !!st.limit && sec < st.limit-.3; if (st.sb) for (let i = 0, b = st.sb.buffered; i < b.length; i++) if (sec >= b.start(i) && sec < b.end(i)-.3) has = true;
    if (has && st.want == null) { audio.currentTime = sec; feed(); } else hold(sec);
  }
  async function feed() { // keeps about 90 seconds ready, and lets go of what has played, so a long song never fills the browser's buffer
    const st = stream; if (!st?.sb || st.feeding || st.full) return; st.feeding = true; const sb = st.sb, settled = () => new Promise((ok, no) => { sb.onupdateend = ok; sb.onerror = no; });
    try {
      while (st === stream && !st.full) {
        const now = audio.currentTime, b = sb.buffered; if (b.length && b.end(b.length-1)-now > 90) break;
        let d = st.head; st.head = null;
        if (!d) { const i = Math.floor(st.at/MB), from = st.at-i*MB, p = st.blob ? st.blob.slice(st.at, st.at+MB/2) : st.load.got[i]?.slice(from, from+MB/2);
          if (!p?.size) { if (st.blob) { st.full = true; if (st.src.readyState === 'open') st.src.endOfStream(); } break; }
          d = new Uint8Array(await p.arrayBuffer()); if (st !== stream) return; }
        if (b.length && b.start(0) < now-40) { const s = settled(); sb.remove(0, now-20); await s; if (st !== stream) return; }
        const s = settled(); sb.appendBuffer(d); await s; st.at += d.length;
      }
    } catch { if (st === stream) hold(audio.currentTime); } finally { st.feeding = false; }
  }
  async function streamMp3(t, first, on) {
    const st = stream = {secs:first.secs, at:first.at, head:first.b, blob:null, want:null}, src = st.src = new MediaSource(), open = new Promise(r => src.addEventListener('sourceopen', r, {once:true}));
    point(src); loading = false; told = ''; session();
    fetchTrack(t, on).then(b => { st.blob = b; if (st !== stream) return; st.want == null ? feed() : whole(st.want); }, e => { if (st !== stream) return; st.dead = e.name; if (st.want != null || audio.readyState < 3) failed(e.name); });
    st.load = loads.get(t.id) || {got:[]}; st.load.part = feed;
    await open; if (st !== stream) return;
    st.sb = src.addSourceBuffer('audio/mpeg'); if (st.secs) src.duration = st.secs; feed(); if (wants) start(); paintBar(); changed();
  }
  async function wavStart(t, my, slow) { // true once the opening is playing
    const got = loads.get(t.id)?.got; const size = t.take?.size ?? t.cf.size, need = t.take ? 2 : 4; if (stream || !got || size < need*2*MB) return; for (let i = 0; i < need; i++) if (!got[i]) return;
    const st = {secs:0, limit:0, blob:null, want:null}, b = await new Blob(got.slice(0, need)).arrayBuffer(), d = new DataView(b), tag = i => String.fromCharCode(d.getUint8(i), d.getUint8(i+1), d.getUint8(i+2), d.getUint8(i+3));
    if (my !== turn || stream || cache.has(t.id) || tag(0) !== 'RIFF') return; let rate = 0, block = 1;
    for (let at = 12; at+8 < b.byteLength;) { const n = d.getUint32(at+4, true), id = tag(at);
      if (id === 'fmt ') { rate = d.getUint32(at+16, true); block = d.getUint16(at+20, true) || 1; }
      if (id === 'data') { if (!rate) return; const real = Math.min(n, size-at-8), have = Math.floor((b.byteLength-at-8)/block)*block; if (have >= real) return;
        d.setUint32(at+4, have, true); d.setUint32(4, at+have, true); st.secs = real/rate; st.limit = have/rate;
        clearTimeout(slow); stream = st; loading = false; told = ''; point(new Blob([b.slice(0, at+8+have)], {type:'audio/wav'})); session(); if (wants) start(); paintBar(); changed(); return; }
      at += 8+n+(n&1); }
  }

  function unload() { stream = null; const old = url; url = ''; audio.pause(); if (audio.hasAttribute('src')) { audio.removeAttribute('src'); audio.load(); } if (old) URL.revokeObjectURL(old); }
  function start() { audio.play().catch(e => { if (e.name === 'NotAllowedError') { told = 'Press play to start'; paintBar(); } }); } // bad files are caught by the error event

  async function play(t) {
    const my = ++turn; cur = t; stream = null; told = err = aheadId = ''; loading = false; wants = true; showBar(); paintBar(); changed();
    if (t.ok === false) return failed('NotSupportedError');
    const slow = setTimeout(() => { if (my !== turn) return; loading = true; told ||= 'Loading'; unload(); paintBar(); }, 120); // local files are ready sooner than this
    const on = p => { if (my !== turn || (stream && !loading)) return; const now = `Loading ${Math.round(p * 100)}%`; if (now !== told) { told = now; if (loading) bar.sub.textContent = told; } };
    let b; const ext = t.cf && !cache.has(t.id) ? t.ext : '';
    try {
      if (ext === 'mp3' && FEED) { const first = await W.comp.first(t.cf).catch(() => null); if (my !== turn) { clearTimeout(slow); return; } if (first && !cache.has(t.id)) { clearTimeout(slow); return void await streamMp3(t, first, on); } }
      const job = fetchTrack(t, on); if (ext === 'wav') { const e = loads.get(t.id); if (e) { e.part = () => wavStart(t, my, slow); e.part(); } } b = await job;
    } catch (e) { clearTimeout(slow); if (my !== turn) return; if (stream) { stream.dead = e.name; if (stream.want != null) failed(e.name); return; } return void failed(e.name); }
    clearTimeout(slow); if (my !== turn) return;
    if (stream) { stream.blob = b; return whole(stream.want ?? audio.currentTime); }
    loading = false; told = ''; const old = url; url = URL.createObjectURL(b); audio.src = url; if (old) URL.revokeObjectURL(old);
    session(); if (wants) start(); paintBar(); changed();
  }
  let lost = 0;
  function failed(why) {
    if (cur.part && navigator.onLine !== false && ++lost < 4) { cache.delete(cur.id); const n = pick(1, true); if (n) return void play(n.t); } // one broken take doesn't end a session
    loading = wants = false; told = ''; cache.delete(cur.id);
    err = why === 'NotSupportedError' ? `This browser can't play this ${cur.ext ? cur.ext + ' ' : ''}file.` : why === 'NotFoundError' ? 'This file has moved or been deleted.' : why === 'NotAllowedError' ? `The browser needs your OK to read ${rootName}.` : cur instanceof Local ? "This file couldn't be read." : navigator.onLine === false ? "You're offline, so this song can't load." : "This song didn't load.";
    unload(); paintBar(); changed();
  }
  function toggle() {
    if (!cur) return;
    if (loading) { wants = !wants; playing(); return; }
    if (!url) return void play(cur);
    audio.paused ? start() : audio.pause();
  }
  const good = t => t.ok !== false;
  function pick(by, auto) { // what comes next, without going there
    let list = queue, i;
    if (shuffle && !queue.inOrder) { // a studio session always plays in the order it was recorded
      if (!bag) { bag = queue.filter(good); for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
        const at = bag.findIndex(t => same(t, cur)); if (at >= 0) { const t = bag[at]; bag[at] = bag[0]; bag[0] = t; } bagAt = at >= 0 ? 0 : -1; }
      else if (!same(bag[bagAt], cur)) { const at = bag.findIndex(t => same(t, cur)); if (at >= 0) { bag.splice(at, 1); if (at <= bagAt) bagAt--; } bag.splice(++bagAt, 0, cur); }
      list = bag; i = bagAt;
    } else i = list.findIndex(t => same(t, cur));
    if (i < 0 && by < 0) i = 0;
    for (let n = 0; n < list.length; n++) {
      i += by; if (list.growing && (i < 0 || i >= list.length)) return null;
      if (i >= list.length || i < 0) { if (auto && repeat === 'off') return null; i = (i + list.length) % list.length; }
      if (good(list[i])) return {t:list[i], i};
    }
    return null;
  }
  function step(by, auto) {
    if (!cur) return;
    if (by < 0 && audio.currentTime > 3) { seekTo(0); return; }
    const n = pick(by, auto);
    if (!n && by > 0 && queue.growing) { const q = queue, was = cur; told = 'Loading'; paintBar(); q.growing.then(() => { if (queue !== q || cur !== was) return; told = ''; step(by, auto); }); return; } // the next take is still being looked up
    if (!n) return paintBar();
    if (shuffle && !queue.inOrder) bagAt = n.i;
    if (same(n.t, cur) && url) { seekTo(0); if (!loading) start(); } else play(n.t);
  }
  function ahead() { // five seconds in, get the next one ready
    if (aheadId || (stream && !stream.blob) || audio.currentTime < (cur?.part ? .1 : 5) || repeat === 'one' || !url) return;
    const n = pick(1, true); aheadId = n && !same(n.t, cur) ? n.t.id : 'none';
    if (aheadId !== 'none') fetchTrack(n.t).catch(() => {});
  }
  function playFrom(lib, t) { if (queueOf !== lib || queue !== lib.view) { queueOf = lib; queue = lib.view; bag = null; } play(t); }

  const ms = navigator.mediaSession;
  function session() {
    if (!ms || !window.MediaMetadata) return;
    ms.metadata = new MediaMetadata({title:cur.title, artist:cur.song ? 'Juice WRLD' : cur.sub || '', album:cur.song?.project?.name || cur.sub || ''});
    const t = cur, m = ms.metadata; if (t.song) W.coverArt?.(t.song, t.cf).then(u => { if (u && cur === t && ms.metadata === m) m.artwork = [{src:u, sizes:'640x640', type:'image/webp'}]; });
  }
  function where() { try { const d = span(); if (isFinite(d) && d > 0) ms?.setPositionState?.({duration:d, position:Math.min(audio.currentTime, d), playbackRate:1}); } catch {} }
  function handlers() {
    if (!ms) return;
    const on = {play:toggle, pause:() => audio.pause(), previoustrack:() => step(-1), nexttrack:() => step(1), seekto:d => seekTo(d.seekTime), seekbackward:d => seekTo(Math.max(0, audio.currentTime - (d.seekOffset || 10))), seekforward:d => seekTo(Math.min(span() || 0, audio.currentTime + (d.seekOffset || 10)))};
    for (const k in on) try { ms.setActionHandler(k, on[k]); } catch {}
  }

  function showBar() {
    if (bar) return;
    const el = document.getElementById('player'), b = (k, label) => `<button type="button" class="f-ib f-${k}" data-do="${k}" aria-label="${label}">${svg(k)}</button>`;
    el.className = 'f-bar'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Music player');
    el.innerHTML = `<div class="f-now"><span class="f-tile"></span><span class="f-txt"><a class="f-name"></a><small class="f-sub"></small></span></div>
      <div class="f-keys">${b('prev','Previous')}${b('play','Play')}${b('next','Next')}</div>
      <div class="f-seek">${b('shuffle','Shuffle')}<span class="f-t0">0:00</span><input type="range" class="f-range" min="0" max="1" step="1" value="0" aria-label="Seek" disabled><span class="f-t1">0:00</span>${b('repeat','Repeat')}</div>
      <div class="f-fail"><span role="status"></span><button type="button" class="btn" data-do="again">Try again</button></div>
      <label class="f-vol">${svg('vol')}<input type="range" class="f-range" min="0" max="100" step="1" aria-label="Volume"></label>`;
    const $ = s => el.querySelector(s);
    bar = {el, tile:$('.f-tile'), name:$('.f-name'), sub:$('.f-sub'), play:$('.f-play'), shuffle:$('.f-shuffle'), repeat:$('.f-repeat'), seek:$('.f-seek input'), t0:$('.f-t0'), t1:$('.f-t1'), vol:$('.f-vol input'), fail:$('.f-fail span'), again:$('.f-fail button')};
    el.addEventListener('click', e => {
      const k = e.target.closest('[data-do]')?.dataset.do;
      if (k === 'play') toggle(); else if (k === 'prev') step(-1); else if (k === 'next') step(1); else if (k === 'again') play(cur);
      else if (k === 'shuffle') { shuffle = !shuffle; bag = null; aheadId = ''; W.store.set('files.shuffle', shuffle); modes(); }
      else if (k === 'repeat') { repeat = {off:'all', all:'one', one:'off'}[repeat] || 'off'; aheadId = ''; W.store.set('files.repeat', repeat); modes(); }
    });
    bar.seek.addEventListener('input', () => { seeking = true; fill(bar.seek); bar.t0.textContent = W.time(+bar.seek.value) || '0:00'; });
    bar.seek.addEventListener('change', () => { seeking = false; seekTo(+bar.seek.value); where(); });
    for (const e of ['pointerup', 'pointercancel', 'blur']) bar.seek.addEventListener(e, () => setTimeout(() => { seeking = false; })); // dragging back to where it started sends no change event
    bar.vol.value = Math.round(audio.volume * 100); fill(bar.vol);
    bar.vol.addEventListener('input', () => { audio.volume = bar.vol.value / 100; fill(bar.vol); });
    bar.vol.addEventListener('change', () => W.store.set('files.volume', audio.volume));
    modes(); handlers(); el.hidden = false; document.body.classList.add('f-on');
  }
  const fill = r => r.style.setProperty('--p', (r.max > 0 ? r.value / r.max * 100 : 0) + '%');
  function modes() {
    bar.shuffle.setAttribute('aria-pressed', shuffle);
    bar.repeat.setAttribute('aria-pressed', repeat !== 'off'); bar.repeat.setAttribute('aria-label', {off:'Repeat, off', all:'Repeat, all songs', one:'Repeat, this song'}[repeat]); bar.repeat.innerHTML = svg(repeat === 'one' ? 'one' : 'repeat');
  }
  function paintBar() {
    if (!bar || !cur) return;
    bar.name.textContent = bar.name.title = cur.title;
    cur.song ? bar.name.href = '#song-' + cur.song.id : bar.name.removeAttribute('href');
    bar.sub.textContent = told || cur.sub || '';
    bar.el.classList.toggle('f-bad', !!err); if (bar.fail.textContent !== err) bar.fail.textContent = err; bar.again.hidden = cur.ok === false;
    bar.tile.innerHTML = cur.song ? W.sleeve(cur.song, cur.cf) : svg('note');
    playing();
  }
  function playing() {
    if (!bar) return;
    const on = loading ? wants : !audio.paused; if (bar.on !== on) { bar.on = on; bar.play.innerHTML = svg(on ? 'pause' : 'play'); bar.play.setAttribute('aria-label', on ? 'Pause' : 'Play'); }
    W.spin(audio.paused ? '' : cur?.song?.id || '');
    if (ms) ms.playbackState = audio.paused ? 'paused' : 'playing';
  }
  function tick(force) {
    const now = performance.now(); if (!bar || seeking || stream?.want != null || (force !== true && (now - lastTick < 230 || document.hidden))) return; lastTick = now - lastTick < 500 ? lastTick + 250 : now; // averages 4 a second at most
    bar.seek.value = audio.currentTime; fill(bar.seek); bar.t0.textContent = W.time(audio.currentTime) || '0:00';
    bar.seek.setAttribute('aria-valuetext', bar.t0.textContent);
  }
  audio.addEventListener('timeupdate', () => { ahead(); tick(); feed(); });
  audio.addEventListener('waiting', () => { if (!stream || loading) return; if (stream.dead) return failed(stream.dead); told = 'Loading'; paintBar(); }); // the music caught up with the download
  audio.addEventListener('playing', () => { lost = 0; if (told === 'Loading' && !loading) { told = ''; paintBar(); } });
  audio.addEventListener('error', () => { if (!url) return; stream ? hold(audio.currentTime) : failed('NotSupportedError'); });
  audio.addEventListener('seeked', () => { tick(true); where(); });
  audio.addEventListener('durationchange', () => { const d = span(), ok = isFinite(d) && d > 0; bar.seek.disabled = !ok; bar.seek.max = ok ? Math.ceil(d) : 1; bar.t1.textContent = ok ? W.time(d) || '0:00' : '0:00'; tick(true); where(); });
  audio.addEventListener('emptied', () => tick(true));
  for (const e of ['play', 'pause']) audio.addEventListener(e, () => { if (e === 'play' && told) { told = ''; paintBar(); } playing(); changed(); });
  audio.addEventListener('ended', () => { if (stream?.limit) return hold(audio.currentTime); if (repeat === 'one') { seekTo(0); if (!loading) start(); } else step(1, true); });
  document.addEventListener('keydown', e => {
    if (e.key !== ' ' || !cur || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (e.target.closest?.('input:not([type=range]),select,textarea,button,summary,[contenteditable],[role=button]')) return;
    e.preventDefault(); if (!e.repeat) toggle();
  });

  const saves = new Map(); // id -> what its Save button says
  async function keepFile(t) {
    if (/%$/.test(saves.get(t.id))) return; const say = m => { if (saves.get(t.id) !== m) { m ? saves.set(t.id, m) : saves.delete(t.id); ui?.rows(); } };
    say('0%');
    try { const u = URL.createObjectURL(await t.load(p => say(Math.round(p * 100) + '%'))), a = document.createElement('a'); a.href = u; a.download = t.f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); say(''); }
    catch { say('Try again'); }
  }

  /* ---------- page ---------- */
  const hashOf = d => '#files' + (d ? '-' + encodeURIComponent(d) : ''), leaf = d => d.slice(d.lastIndexOf('/') + 1);
  const isZip = t => t instanceof Cloud && t.f.kind === 'session' && t.ext === 'zip';
  function render(root, arg = '') {
    root.innerHTML = `<div class="flag"><h1>My files</h1></div><div class="f-head">
      <div class="f-src" role="group" aria-label="Where the music comes from" hidden><button type="button" class="btn alt" data-src="comp">My comp</button><button type="button" class="btn alt" data-src="mine">This computer</button></div>
      <p class="f-about"></p>
      <div class="acts f-acts"><button type="button" class="btn f-open"></button><button type="button" class="btn alt f-pick">Choose another folder</button><button type="button" class="btn alt f-forget">Forget this folder</button></div>
      <p class="f-hint"></p><p class="f-status" role="status"></p></div>
      <input type="file" class="f-input" multiple hidden aria-label="Music folder">
      <div class="f-tools" hidden><input class="field f-q" type="search" placeholder="Search your files" aria-label="Search your files" autocomplete="off" spellcheck="false">
      <select class="field f-dir" aria-label="Folder"></select><select class="field f-sort" aria-label="Sort by"><option value="name">Sort by name</option><option value="folder">Sort by folder</option></select></div>
      <div class="f-path" role="navigation" aria-label="Folders" hidden></div><div class="f-folds" hidden></div>
      <p class="f-count" role="status"></p><div class="f-list" role="list" aria-label="Songs"></div><div class="f-none" hidden><h2></h2><p></p></div>`;
    const $ = s => root.querySelector(s), list = $('.f-list'), tools = $('.f-tools'), input = $('.f-input'), search = $('.f-q'), folderSel = $('.f-dir'), sortSel = $('.f-sort'), openB = $('.f-open'), none = $('.f-none');
    input.webkitdirectory = true; if (!('webkitdirectory' in HTMLInputElement.prototype)) input.accept = 'audio/*';
    let pool = [], frame = 0, cursor = 0, shownFolders = null, ready = false, alive = true;

    function makeRow() {
      const el = document.createElement('div'); el.className = 'f-row'; el.setAttribute('role', 'listitem');
      el.innerHTML = `<button type="button" class="f-hit"><span class="f-tile"></span><span class="f-txt"><b></b><small></small></span></button><span class="f-ext"></span><button type="button" class="f-save" hidden></button><a class="f-link"><span>Song page</span>${svg('go')}</a>`;
      const [hit, ext, save, link] = el.children;
      return {el, hit, ext, save, link, saved:'', tile:hit.firstChild, name:hit.querySelector('b'), sub:hit.querySelector('small'), i:-1, t:null, song:undefined};
    }
    function put(r, i) {
      const t = L.view[i], el = r.el;
      if (r.i !== i) { if (el.contains(document.activeElement)) document.activeElement.blur(); if (r.i < 0) el.style.display = ''; el.style.transform = `translateY(${i * ROW}px)`; el.setAttribute('aria-posinset', i + 1); r.i = i; }
      if (r.t !== t) {
        r.t = t; const keep = !t.ok && t instanceof Cloud;
        r.name.textContent = t.n; r.sub.textContent = isZip(t) ? `Studio session, ${sizeOf(t.f.size)}. Press to play every take in order` : t.ok ? L === C && !L.q.trim() ? sizeOf(t.f.size) : t.sub : keep ? sizeOf(t.f.size) + ' in ' + t.sub : `This browser can't play ${t.ext} files`;
        r.save.hidden = !keep; if (keep) { r.save.setAttribute('aria-label', 'Save ' + t.f.name); isZip(t) ? r.hit.removeAttribute('aria-disabled') : r.hit.setAttribute('aria-disabled', 'true'); } else r.hit.removeAttribute('aria-disabled'); r.ext.textContent = t.ext;
        el.classList.toggle('f-off', !t.ok && !isZip(t));
        if (r.song !== t.song || t.cf) { r.song = t.song; r.tile.innerHTML = t.song || t.cf?.kind === 'session' ? W.sleeve(t.song, t.cf) : svg('note'); r.link.hidden = !t.song; if (t.song) { r.link.href = '#song-' + t.song.id; r.link.setAttribute('aria-label', 'Song page for ' + t.song.title); } }
      }
      if (!r.save.hidden) { const now = saves.get(t.id) || 'Save'; if (r.saved !== now) r.save.textContent = r.saved = now; }
      const on = same(t, cur) || !!cur?.part && cur.cf === t.f; if (r.on !== on) { r.on = on; el.classList.toggle('f-cur', on); on ? r.hit.setAttribute('aria-current', 'true') : r.hit.removeAttribute('aria-current'); }
    }
    function rows() {
      frame = 0; if (!alive) return;
      const top = -list.getBoundingClientRect().top, h = innerHeight, need = Math.min(L.view.length, Math.ceil(h / ROW) + 1 + OVER * 2);
      if (need > pool.length) { const f = document.createDocumentFragment(); while (pool.length < need) { const r = makeRow(); r.el.style.display = 'none'; pool.push(r); f.append(r.el); } for (const r of pool) { r.i = -1; r.el.style.display = 'none'; } list.append(f); }
      const a = Math.max(0, Math.min(Math.floor(top / ROW) - OVER, L.view.length - pool.length)), z = Math.min(L.view.length, a + pool.length), seen = Math.max(0, Math.ceil(top / ROW));
      const tab = cursor >= a && cursor < z ? cursor : Math.min(seen, z - 1);
      for (const r of pool) if (r.i >= 0 && (r.i < a || r.i >= z) && z - a < pool.length) { r.i = -1; r.el.style.display = 'none'; }
      for (let i = a; i < z; i++) { const r = pool[i % pool.length]; put(r, i); const ti = i === tab ? 0 : -1; if (r.ti !== ti) { r.ti = ti; r.hit.tabIndex = r.save.tabIndex = r.link.tabIndex = ti; } }
    }
    const ask = () => { if (!frame) frame = requestAnimationFrame(rows); };

    function status() {
      const comp = L === C, on = !!W.comp?.connected;
      $('.f-src').hidden = !on;
      for (const b of root.querySelectorAll('[data-src]')) b.setAttribute('aria-pressed', (b.dataset.src === 'comp') === comp);
      $('.f-about').textContent = comp ? 'Plays from your own cloud folder. Songs are unlocked in this browser, and nothing in the folder is changed.' : 'Play the music already on this device. Files are only read, never changed, and nothing is uploaded or sent anywhere.';
      $('.f-about').hidden = comp; $('.f-acts').hidden = comp; search.placeholder = !comp ? 'Search your files' : L.inFolder ? 'Search in ' + leaf(L.inFolder) : 'Search your comp'; tools.classList.toggle('f-one', comp); folderSel.hidden = sortSel.hidden = comp;
      $('.f-status').textContent = comp ? (compBusy && !C.tracks.length ? 'Sorting your comp' : '') : busy || note;
      if (comp) { $('.f-hint').hidden = true; return; }
      const waitingOk = dir && !granted;
      openB.hidden = !!busy || (!waitingOk && L.tracks.length > 0 && !note);
      openB.textContent = waitingOk || (dir && note) ? 'Open ' + rootName : 'Choose your music folder';
      $('.f-pick').hidden = !!busy || !(dir || L.tracks.length) || (!dir && !openB.hidden); $('.f-forget').hidden = !dir || !!busy;
      const hint = $('.f-hint');
      hint.textContent = busy || !ready ? '' : waitingOk ? `The browser asks once per visit before it lets this page read ${rootName}.` : L.tracks.length && !dir ? "This browser can't remember the folder, so you'll choose it again next visit." : L.tracks.length || dir ? '' : noPicker ? 'Or drop the folder here. The browser may call this an upload, but the files stay on this device.' : 'Or drop the folder here. You only have to choose it once.';
      hint.hidden = !hint.textContent;
    }
    let drawn = '';
    function folders() { // where he is, and the folders in here
      const path = $('.f-path'), box = $('.f-folds'), on = L === C && !!C.tree, at = C.inFolder; path.hidden = !on; box.hidden = !on || !C.subs.length; if (!on) { drawn = ''; return; }
      const now = at + '\n' + C.subs.join('\n') + C.tracks.length; if (now === drawn) return; drawn = now;
      const ups = at ? at.split('/').map((n, i, l) => [n, l.slice(0, i + 1).join('/')]) : [], esc = W.esc;
      path.innerHTML = [['My comp', ''], ...ups].map(([n, d], i, l) => i < l.length - 1 ? `<a href="${hashOf(d)}">${esc(n)}</a>` : `<h2 aria-current="true">${esc(n)}</h2>`).join('');
      box.innerHTML = C.subs.map(d => { const x = C.tree.get(d); return `<a class="f-fold" href="${hashOf(d)}"><span class="f-tile">${svg('fold')}</span><span class="f-txt"><b>${esc(leaf(d))}</b><small>${x.subs.length ? `${num(x.subs.length)} folder${x.subs.length === 1 ? '' : 's'}, ` : ''}${num(x.files)} file${x.files === 1 ? '' : 's'}, ${sizeOf(x.size)}</small></span></a>`; }).join('');
    }
    function draw() {
      status(); folders(); tools.hidden = !L.tracks.length; list.style.height = L.view.length * ROW + 'px'; list.hidden = !L.view.length;
      if (shownFolders !== L.folders) {
        shownFolders = L.folders; const f = document.createDocumentFragment(); f.append(new Option('All folders', ''));
        for (const d of L.folders) f.append(new Option(d.replaceAll('/', ' / '), d)); folderSel.replaceChildren(f);
      }
      folderSel.value = L.inFolder; sortSel.value = sort; if (document.activeElement !== search) search.value = L.q;
      const n = L.bad.reduce((a, b) => a + b[1], 0);
      const many = n => L === C ? num(n) + (n === 1 ? ' file' : ' files') : songsN(n);
      $('.f-count').textContent = !L.tracks.length || L === C && !L.view.length ? '' : L === C ? many(L.view.length) + (L.q.trim() ? ' found' : '') : (L.view.length === L.tracks.length ? many(L.tracks.length) : `${num(L.view.length)} of ${many(L.tracks.length)}`) + (n ? `. ${num(n)} can't play in this browser (${L.bad.map(b => b[0]).join(', ')}).` : '');
      const empty = !L.view.length && (L === C ? !compBusy && !C.subs?.length : ready && !busy && (L.tracks.length || (rootName && granted && !note)));
      none.hidden = !empty;
      if (empty) {
        none.firstChild.textContent = L.tracks.length ? 'Nothing matches' : L === C ? 'Your comp is empty' : `No music in ${rootName}`;
        none.lastChild.textContent = L.tracks.length ? `No file${L.inFolder ? ' in ' + L.inFolder.replaceAll('/', ' / ') : ''} has ${L.q.trim() ? `"${L.q.trim()}" in its name` : 'a name to show'}. Try fewer words${L.inFolder ? ' or all folders' : ''}.` : L === C ? 'Add files to the folder in Filen and they will show up here.' : 'This looks for mp3, m4a, wav, flac and ogg files, in every folder inside. Choose a folder that has some.';
      }
      for (const r of pool) { if (r.i >= L.view.length) { r.i = -1; r.el.style.display = 'none'; } }
      for (const r of pool) r.el.setAttribute('aria-setsize', L.view.length);
      rows();
    }
    function refilter() { cursor = 0; filter(L); const top = list.getBoundingClientRect().top, under = tools.getBoundingClientRect().bottom; if (top < 0 && !list.hidden) scrollBy(0, top - under - 40); draw(); }

    let typing = 0;
    search.addEventListener('input', () => { L.q = search.value; if (!typing) typing = requestAnimationFrame(() => { typing = 0; if (alive) refilter(); }); });
    folderSel.addEventListener('change', () => { L.inFolder = folderSel.value; refilter(); });
    sortSel.addEventListener('change', () => { sort = sortSel.value; W.store.set('files.sort', sort); refilter(); });
    openB.addEventListener('click', async () => {
      if (dir && (!granted || note)) { const had = checked; if (await allowed()) { if (had) scanDir(dir); } else { note = `The browser didn't allow ${rootName} to be read. Open it again and choose Allow.`; draw(); } }
      else choose(input);
    });
    $('.f-pick').addEventListener('click', () => choose(input));
    $('.f-forget').addEventListener('click', async () => { reset(); dir = null; granted = false; rootName = ''; await forget(); if (queueOf === M) { queue = []; bag = null; } tell(); draw(); });
    input.addEventListener('change', () => { const files = [...input.files]; input.value = ''; useFiles(files); });
    const rowOf = e => { const el = e.target.closest('.f-row'); return el && pool.find(r => r.el === el); };
    list.addEventListener('click', e => {
      const r = rowOf(e); if (!r) return; cursor = r.i;
      if (e.target.closest('.f-save')) keepFile(r.t);
      else if (e.target.closest('.f-hit') && (r.t.ok || L === M)) same(r.t, cur) && (url || loading) ? toggle() : playFrom(L, r.t);
      else if (e.target.closest('.f-hit') && isZip(r.t)) { if (cur?.part && cur.cf === r.t.f) return toggle(); const t = r.t, say = m => { if (r.t === t) r.sub.textContent = m; }; say('Opening the session'); W.session.play(t.f).then(() => say(`Studio session, ${sizeOf(t.f.size)}. Press to play every take in order`), x => say(x.message)); }
    });
    $('.f-src').addEventListener('click', e => { const to = e.target.closest('[data-src]')?.dataset.src; if (to) { W.store.set('files.src', to); source(true); } });
    list.addEventListener('focusin', e => { const r = rowOf(e); if (r) cursor = r.i; });
    list.addEventListener('keydown', e => {
      const by = {ArrowDown:1, ArrowUp:-1}[e.key], r = by && rowOf(e); if (!r) return; e.preventDefault();
      const i = r.i + by; if (i < 0 || i >= L.view.length) return; cursor = i;
      const y = list.getBoundingClientRect().top + i * ROW, lo = tools.getBoundingClientRect().bottom > 0 ? Math.max(tools.getBoundingClientRect().bottom, 110) : 110, hi = innerHeight - (bar ? bar.el.offsetHeight : 0) - ROW;
      if (y < lo) scrollBy(0, y - lo); else if (y > hi) scrollBy(0, y - hi);
      rows(); pool[i % pool.length].hit.focus({preventScroll:true});
    });
    const over = e => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } };
    const drop = async e => {
      if (!e.dataTransfer?.types.includes('Files')) return; e.preventDefault();
      const items = [...e.dataTransfer.items].filter(i => i.kind === 'file'), loose = [...e.dataTransfer.files];
      const entries = items.map(i => i.webkitGetAsEntry?.()).filter(Boolean); // both must be read before the first await
      const h = items.length === 1 && items[0].getAsFileSystemHandle ? items[0].getAsFileSystemHandle().catch(() => null) : null;
      W.store.set('files.src', 'mine'); source();
      const got = await h; if (got?.kind === 'directory') return useDir(got);
      entries.length ? useEntries(entries) : useFiles(loose);
    };
    const size = () => { root.style.setProperty('--f-top', (getComputedStyle(document.querySelector('header')).position === 'sticky' ? document.querySelector('header').offsetHeight : 0) + 'px'); ask(); };
    addEventListener('scroll', ask, {passive:true}); addEventListener('resize', size, {passive:true}); addEventListener('settled', rows);
    document.addEventListener('dragover', over); document.addEventListener('drop', drop);
    let hoping = false; // he connected before, so wait a moment for it instead of flashing the connect button
    function source(jump) {
      const on = !!W.comp?.connected, was = L; if (on) { hoping = false; W.store.set('files.comp', true); }
      L = on && W.store.get('files.src', 'comp') === 'comp' ? C : M; if (L === C) { if (C.inFolder !== arg) { C.inFolder = arg; C.q = ''; } if (C.tree && !C.tree.has(C.inFolder)) C.inFolder = ''; filter(C); } if (was !== L) { cursor = 0; filter(L); if (document.activeElement === search) search.blur(); if (jump) scrollTo(0, 0); }
      draw(); if (L === C) buildComp();
    }
    if (W.comp && !W.comp.connected && W.store.get('files.comp', false)) { hoping = true; setTimeout(() => { if (hoping) { hoping = false; W.store.set('files.comp', false); if (alive) draw(); } }, 2500); }
    ui = {draw, status, source, rows:ask, rematched() { for (const r of pool) r.t = null; ask(); }}; size(); source(); openB.hidden = !L.tracks.length || openB.hidden;
    boot().then(() => { if (!alive) return; ready = true; draw(); if (dir && granted && !checked) { checked = true; scanDir(dir); } });
    const own = ui;
    return () => { alive = false; if (ui === own) ui = null; cancelAnimationFrame(frame); cancelAnimationFrame(typing); removeEventListener('scroll', ask); removeEventListener('settled', rows); removeEventListener('resize', size); document.removeEventListener('dragover', over); document.removeEventListener('drop', drop); root.style.removeProperty('--f-top'); };
  }

  W.page('files', {title:'My files', render});
  W.files = {
    has: song => mine.has(song.id),
    playSong(song) { const a = mine.get(song.id); if (!a) return false; playFrom(M, a.reduce((x, y) => y.rank < x.rank ? y : x)); return true; },
    onchange,
  };
  W.songLoading = () => loads.size > 0;
  W.player = {
    play(tracks, index = 0) { const t = tracks[index]; if (!t) return; queue = tracks; queueOf = null; bag = null; if (same(t, cur) && url) { cur = t; paintBar(); if (audio.paused) start(); } else play(t); },
    current: () => cur, queue: () => queue, onchange:heard, audio,
  };
  (window.requestIdleCallback || (f => setTimeout(f, 300)))(boot); // so song pages know about his files without opening this page
})();
