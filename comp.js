// The song list and the audio come from the owner's own Filen folder. The link is in link.js.
(() => {
  W.onfull ??= new Set(); W.full = {note:() => C.msg}; W.onlens = new Set();
  const GATE = 'https://gateway.filen.io', EGEST = ['https://egest.filen.io','https://egest.filen.net'], te = new TextEncoder, td = new TextDecoder;
  const C = W.comp = {files:[], connected:false, msg:'', load, start};
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2,'0')).join('');
  const unhex = h => new Uint8Array(h.match(/../g).map(x => parseInt(x,16)));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const rest = () => new Promise(r => setTimeout(r));
  const say = m => { C.msg = m; document.querySelectorAll('#full-note').forEach(e => e.textContent = m); };

  const idb = (mode, fn) => new Promise((ok, no) => { const o = indexedDB.open('wrld-comp', 1); o.onupgradeneeded = () => o.result.createObjectStore('c'); o.onerror = () => no(o.error);
    o.onsuccess = () => { const t = o.result.transaction('c', mode), r = fn(t.objectStore('c')); t.oncomplete = () => { ok(r.result); o.result.close(); }; t.onerror = () => no(t.error); }; });

  function parse(link) { const m = link.trim().match(/\/[fd]\/([0-9a-f-]{36})(?:#|%23)([^\s?&]+)/i); return m && {id:m[1], key:decodeURIComponent(m[2])}; }
  async function api(path, body) {
    let r; try { r = await fetch(GATE+path, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)}); } catch { throw Error('Couldn’t reach Filen. Check your connection and try again.'); }
    const j = await r.json(); if (!j.status) throw Error(j.code === 'wrong_password' ? 'That link has a password. Make one without a password and put it in link.js.' : 'Filen says this link isn’t available. Check that sharing is still on.'); return j.data;
  }
  const hash = async s => hex(await crypto.subtle.digest('SHA-1', te.encode(hex(await crypto.subtle.digest('SHA-512', te.encode(s))))));
  function opener(key) { // names and file keys are AES-GCM encrypted with the link's key
    const ks = {};
    const k = v => ks[v] ??= (async () => crypto.subtle.importKey('raw', v === '003' ? unhex(key) : await crypto.subtle.deriveBits({name:'PBKDF2', salt:te.encode(key), iterations:1, hash:'SHA-512'}, await crypto.subtle.importKey('raw', te.encode(key), 'PBKDF2', false, ['deriveBits']), 256), 'AES-GCM', false, ['decrypt']))();
    return async m => { const v = m.slice(0,3), n = v === '003' ? 27 : 15; return JSON.parse(td.decode(await crypto.subtle.decrypt({name:'AES-GCM', iv:v === '003' ? unhex(m.slice(3,27)) : te.encode(m.slice(3,15))}, await k(v), unb64(m.slice(n))))); };
  }

  async function pull({id, key}) {
    say('Opening your comp');
    const info = await api('/v3/dir/link/info', {uuid:id}); if (info.hasPassword) throw Error('That link has a password. Make one without a password and put it in link.js.');
    const tree = await api('/v3/dir/download/link', {uuid:id, parent:info.parent, password:await hash('empty')}), open = opener(key), dirs = new Map();
    try { for (let i = 0; i < tree.folders.length; i += 200) await Promise.all(tree.folders.slice(i,i+200).map(async d => dirs.set(d.uuid, {p:d.parent, n:(await open(d.name)).name.trim()}))); }
    catch { throw Error('The key at the end of that link is wrong. Copy the whole link again.'); }
    const path = {}, full = u => path[u] ??= !dirs.has(u) ? '' : (dirs.get(dirs.get(u).p) ? [full(dirs.get(u).p), dirs.get(u).n].filter(Boolean).join('/') : ''); // the shared folder itself is left off
    const out = [];
    for (let i = 0; i < tree.files.length; i += 250) { await Promise.all(tree.files.slice(i,i+250).map(async (f,j) => { const m = await open(f.metadata); out[i+j] = [f.uuid, m.name, full(f.parent), +m.size, f.chunks, f.region, f.bucket, m.key, f.version]; })); say(`Reading your comp, ${Math.round(Math.min(1,(i+250)/tree.files.length)*100)}%`); await rest(); }
    return out;
  }

  const MIME = {mp3:'audio/mpeg',wav:'audio/wav',m4a:'audio/mp4',flac:'audio/flac',ogg:'audio/ogg',opus:'audio/ogg',aif:'audio/aiff',aiff:'audio/aiff',caf:'audio/x-caf',mp4:'video/mp4',mov:'video/quicktime',zip:'application/zip'};
  async function load(file, onProgress, onPart) { // onPart hands over each decrypted 1 MB piece as it lands
    const [id,,,, chunks, region, bucket, key, ver] = file.raw, parts = Array(chunks); let next = 0, done = 0;
    const k = await crypto.subtle.importKey('raw', ver === 3 ? unhex(key) : te.encode(key), 'AES-GCM', false, ['decrypt']);
    const one = async i => { for (let t = 0;; t++) { try { const r = await fetch(`${EGEST[t%2]}/${region}/${bucket}/${id}/${i}`); if (!r.ok) throw Error(r.status); const b = new Uint8Array(await r.arrayBuffer()); return await crypto.subtle.decrypt({name:'AES-GCM', iv:b.subarray(0,12)}, k, b.subarray(12)); } catch (e) { if (t >= 2) throw Error('Couldn’t get that file from Filen.'); await new Promise(r => setTimeout(r, 600*(t+1))); } } };
    await Promise.all(Array.from({length:Math.min(6,chunks)}, async () => { while (next < chunks) { const i = next++; parts[i] = new Blob([await one(i)]); onPart?.(i, parts[i]); onProgress?.(++done/chunks); } }));
    return new Blob(parts, {type:MIME[file.name.split('.').pop().toLowerCase()] || ''});
  }

  // ---- Real song lengths ----
  // An mp3 says how long it is in its first frame, after any cover art. Reading just those bytes takes two tiny requests a song, once.
  const MB = 1048576, ivs = new Map(); let lens = {}, lensRun = 0;
  async function bytes(file, chunk, a, b, priority = 'low') { // part of one stored piece, still encrypted
    const [id,,,,, region, bucket] = file.raw;
    for (let t = 0;; t++) try {
      const r = await fetch(`${EGEST[t%2]}/${region}/${bucket}/${id}/${chunk}`, {headers:{Range:`bytes=${a}-${b}`}, priority}); if (!r.ok) throw Error(r.status);
      if (r.status === 206) return new Uint8Array(await r.arrayBuffer());
      const rd = r.body.getReader(), out = new Uint8Array(b+1); let n = 0; // the range was ignored, so stop the download once we have enough
      while (n <= b) { const {done, value} = await rd.read(); if (done) break; out.set(value.subarray(0, b+1-n), n); n += value.length; }
      rd.cancel().catch(() => {}); return out.slice(a, Math.min(n, b+1));
    } catch (e) { if (t) throw e; }
  }
  async function peek(file, at, n, rush) { // GCM is counter mode underneath, so any stretch can be opened without the rest
    const key = file.raw[7], ver = file.raw[8], c = Math.floor(at/MB), off = at % MB, from = off - off%16, to = Math.min(off+n, MB), first = !from;
    const [b, far] = await Promise.all([bytes(file, c, first ? 0 : 12+from, 11+to, rush), first ? null : ivs.get(file.id+c) || bytes(file, c, 0, 11, rush)]), iv = first ? b.slice(0,12) : far; if (first) ivs.set(file.id+c, iv);
    const ctr = new Uint8Array(16); ctr.set(iv); new DataView(ctr.buffer).setUint32(12, 2 + from/16);
    const k = await crypto.subtle.importKey('raw', ver === 3 ? unhex(key) : te.encode(key), 'AES-CTR', false, ['decrypt']);
    return new Uint8Array(await crypto.subtle.decrypt({name:'AES-CTR', counter:ctr, length:32}, k, first ? b.subarray(12) : b)).subarray(off-from);
  }
  const KBPS = [[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320],[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160]], HZ = {3:[44100,48000,32000],2:[22050,24000,16000],0:[11025,12000,8000]};
  function frame(b, i) { // the mp3 frame header at i, if there is one
    if (b[i] !== 255 || (b[i+1] & 0xE6) !== 0xE2) return null; const v = b[i+1]>>3 & 3, kbps = KBPS[v === 3 ? 0 : 1][b[i+2]>>4], hz = HZ[v]?.[b[i+2]>>2 & 3]; if (!kbps || !hz) return null;
    const per = v === 3 ? 1152 : 576, mono = b[i+3]>>6 === 3; return {kbps, hz, per, side:v === 3 ? (mono ? 17 : 32) : mono ? 9 : 17, size:Math.floor(per/8*kbps*1000/hz) + (b[i+2]>>1 & 1)};
  }
  async function opening(file, want) { // the first bytes of sound, where they start, and how long the song is
    let b = await peek(file, 0, 4096), tag = 0;
    if (b[0] === 73 && b[1] === 68 && b[2] === 51) tag = (b[6]<<21 | b[7]<<14 | b[8]<<7 | b[9]) + (b[5] & 16 ? 20 : 10);
    if (tag >= file.size) return null;
    if (want > 3000 || tag >= 2500) { b = await peek(file, tag, want); if (b.length < Math.min(want, file.size-tag)) { const more = await peek(file, tag+b.length, want-b.length), all = new Uint8Array(b.length+more.length); all.set(b); all.set(more, b.length); b = all; } } else b = b.subarray(tag);
    ivs.delete(file.id+0); ivs.delete(file.id+Math.floor(tag/MB));
    for (let i = 0; i+4 < b.length && i < 3000; i++) { const f = frame(b, i); if (!f || (i+f.size+4 < b.length && !frame(b, i+f.size))) continue;
      const d = new DataView(b.buffer, b.byteOffset, b.length), at = i+4+f.side, name = at+12 <= b.length ? td.decode(b.subarray(at, at+4)) : '';
      if ((name === 'Xing' || name === 'Info') && d.getUint32(at+4) & 1) return {secs:d.getUint32(at+8)*f.per/f.hz, at:tag+i, b:b.subarray(i)};
      if (i+54 <= b.length && td.decode(b.subarray(i+36, i+40)) === 'VBRI') return {secs:d.getUint32(i+50)*f.per/f.hz, at:tag+i, b:b.subarray(i)};
      return {secs:(file.size-tag-i)/(f.kbps*125), at:tag+i, b:b.subarray(i)};
    }
    return null;
  }
  const seconds = async file => (await opening(file, 3000))?.secs || 0; // 0 when the file doesn't say
  C.first = file => opening(file, 262144); // about six seconds of music, enough to start on
  const lenFile = s => { const ok = f => f?.kind === 'song' && /\.mp3$/i.test(f.name), b = W.best?.(s); return ok(b) ? b : (s.files||[]).find(ok); }; // the version Play uses
  const setLen = (s, n) => { if (n) { s.len = Math.floor(n); s.est = false; } };
  async function measureFile(f) { lens[f.id] ??= await seconds(f); setLen(f, lens[f.id]); if (f.song?.est && lenFile(f.song) === f) setLen(f.song, lens[f.id]); }
  async function measure(s) { const f = s.est && lenFile(s); if (!f) return false; await measureFile(f); return !s.est; }
  Object.assign(C, {peek, lenFile, idb, say});
  C.measure = s => measure(s).catch(() => false);
  async function measureAll() { // songs already read come from the saved list; the rest are read quietly, a few at a time
    const run = ++lensRun, todo = C.files.filter(f => f.est && lens[f.id] === undefined), total = todo.length; if (!total) return;
    let n = 0, bad = 0, pct = -1; const keep = () => idb('readwrite', s => s.put(lens,'lens')).catch(() => {}), tell = () => W.onlens.forEach(f => { try { f(); } catch (e) { console.error(e); } });
    await Promise.all(Array.from({length:6}, async () => { while (n < total && run === lensRun && bad < 12) { if (W.songLoading?.()) { await new Promise(r => setTimeout(r, 400)); continue; } const f = todo[n++]; // music comes first
      try { await measureFile(f); bad = 0; } catch { bad++; }
      const p = Math.floor(n/total*100); if (p !== pct) { pct = p; say(`Reading song lengths, ${p}%`); } if (n % 150 === 0) { keep(); tell(); } } }));
    if (run !== lensRun) return; say(''); await keep(); tell();
  }

  // ---- Turning folders and file names into songs ----
  const ERA = [[/what is love|juiced up/i,'JUTE'],[/affliction/i,'AFF'],[/heartbroken/i,'HIH'],[/juicewrld 9 9 9/i,'JW999'],[/bingedrinking/i,'BDM'],[/nothing'?s different/i,'ND'],[/goodbye/i,'GBGR'],[/drugs|too soon|up next|kill's/i,'WOD'],[/death race/i,'DRFL'],[/outsiders/i,'OUT'],[/posthumous|legends never|fighting demons|party never|pre-party/i,'POST'],[/twilight zone/i,'AFF']];
  const eraOf = d => (ERA.find(([r]) => r.test(d)) || [,''])[1];
  const KIND = [[/^1\. Compilation/,'song'],[/^2\. Original Files/,'og'],[/^3\. Studio Sessions/,'session'],[/^4\. Instrumentals/,'inst']];
  // words in brackets that mean "another version of the same song"
  // Extended versions are session edits of real songs, so they never become songs themselves. An "Extended Edition" is a released album.
  const EXT = /\bextended\b(?! edition)|[\(\[{]ext\.?[\)\]}]/i, isEdit = f => EXT.test(f.name) || !/1\. Released Disc/.test(f.dir) && EXT.test(f.dir);
  const VER = /\s*[\(\[{](?:v\d[\w.]*|ext(?:ended[^)\]}]*|\.)?|sped up|slowed[^)\]}]*|preview|teaser|demo|live|lim|(?:tv|vinyl|cd) mix|pre-m(?:aster|ix)[^)\]}]*|instrumental|studio session|mix \d+|alt(?:ernate)?\b[^)\]}]*|(?:pro ?tools|logic|ableton)[^)\]}]*|(?:multi-track|melody|instrumental) stems?|trackouts?|album deliverables|audio files|melody)[\)\]}]|\s*\[\d+\]$|(?:\s+-)?\s+extended(?: (?:outro|version|mix|cut))?$/gi;
  const bare = n => n.replace(/\.[a-z0-9]{2,6}$/i,'').replace(/([\)\]}]) \d$/,'$1').replace(/_(?=\s*(?:$|[\(\[]))/g,'?').replace(/_ /g,': ').replace(/([a-z])_([a-z]{1,2})\b/gi,"$1'$2").trim();
  const key = t => W.norm(W.short(t.replace(VER,'').replace(/\bPt\.(?=\d)/gi,'Pt. ')).replace(/[.'’]/g,''));
  const split = t => ({title:t, clean:t.replace(VER,'').trim(), ver:(t.match(VER)||[]).map(x => x.trim().replace(/^[\(\[{]|[\)\]}]$/g,'')).join(', ')});

  // facts.js knows most comp files by name: when, where and with whom each was recorded. The same title can sit in two eras.
  let facts, bySong; const plainName = n => n.replace(/\.[a-z0-9]{2,6}$/i,'').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'');
  function loadFacts() {
    facts = new Map(); bySong = new Map(); const list = t => t ? t.split(';') : [], put = (k, f) => facts.set(k, facts.has(k) && facts.get(k) !== f ? null : f); // null: two files share it, so it says nothing
    for (const l of (window.FACTS||'').split('\n')) { const [path, rec, len, prod, bpm, studio, eng] = l.split('|'); if (!eng && eng !== '') continue; const at = path.lastIndexOf('/'), k = plainName(path.slice(at+1)), f = {rec:rec.replace('?','') > '20191208' ? '' : rec.replace('?',''), unsure:rec[0] === '?', ver:/[\(\[{]v\d/.test(path), len:+len||0, prod:W.prods(prod), bpm:+bpm||0, studios:list(studio), eng:list(eng)}; put(k+'|'+eraOf(path.slice(0,at)), f); put(k, f); const t = key(path[0] === '1' ? bare(path.slice(at+1)).replace(/^\d{2} (?=\S)/,'') : bare(path.slice(at+1)))+'|'+eraOf(path.slice(0,at)); bySong.has(t) ? bySong.get(t).push(f) : bySong.set(t, [f]); }
  }
  const factOf = f => { const k = plainName(f.name), cut = plainName(f.name.replace(/^\d{2} (?=\S)/,'')), e = '|'+eraOf(f.dir); return facts.get(k+e) || facts.get(cut+e) || facts.get(k) || facts.get(cut); };
  // Many songs go by several names (the comp's Rebel is also My Year). Searches know them all, and facts filed under another name still count.
  function nameAll(byKey) {
    for (const l of (window.ALTS||'').split('\n')) { const [e, t] = l.split('|'); if (!t) continue; const names = t.split(';');
      for (const a of names) { const s = (byKey.get(key(a)) || []).find(h => h.files.some(f => f.kind === 'song' && f.era === e)); if (!s) continue;
        const own = new Set(s.keys), more = names.filter(x => !own.has(key(x))); s.aka = [...new Set([...s.aka||[], ...more])]; break; } }
  }
  function applyFacts(s) {
    const mp3 = lenFile(s), main = mp3 && factOf(mp3), own = [main, ...(s.files||[]).filter(f => f.kind === 'song' && f !== mp3).map(factOf)].filter(Boolean);
    const all = [...own, ...[...new Set((s.files||[]).filter(f => f.kind === 'song').map(f => key(f.label)+'|'+f.era))].flatMap(k => bySong.get(k) || []).filter(f => !own.length || own.some(m => !other(m, f)))];
    if (!all.length && s.aka) { const e = new Set((s.files||[]).filter(f => f.kind === 'song').map(f => f.era)); all.push(...s.aka.flatMap(a => [...e].flatMap(x => bySong.get(key(a)+'|'+x) || []))); } // files get renamed (Miracle became Miracle (v1)), so the same title in the same era fills what is missing
    const first = k => all.find(f => f[k]?.length || f[k] > 0)?.[k]; // the version that plays speaks first, the others fill gaps
    if (!s.rec) s.rec = all.filter(f => !f.unsure).map(f => f.rec).sort((a, b) => (b.length === 8) - (a.length === 8) || (a < b ? -1 : 1)).find(Boolean) || '';
    if (!s.prod.length) s.prod = first('prod') || []; if (!s.bpm) s.bpm = first('bpm') || 0; s.studios = first('studios') || []; s.eng = first('eng') || [];
    if (main?.len && (!s.len || s.est)) { s.len = main.len; s.est = false; }
  }

  // Two different songs can share a title, like the two Paranoids. They are told apart when the day, the producers and the tempo all differ;
  // a new version of one song keeps at least one of them.
  const other = (a, b) => !!a.rec && !!b.rec && !a.rec.startsWith(b.rec) && !b.rec.startsWith(a.rec) && a.bpm > 0 && b.bpm > 0 && ![1, 2, .5].includes(a.bpm/b.bpm) && a.prod.length > 0 && b.prod.length > 0 && !a.prod.some(p => b.prod.includes(p));
  const sure = m => m && m.rec && m.bpm > 0 && m.prod.length > 0; // enough is known to tell songs apart
  async function build(raw) {
    if (!facts) loadFacts();
    const files = raw.map(r => ({id:r[0], name:r[1], dir:r[2], size:r[3], raw:r, song:null, kind:(KIND.find(([x]) => x.test(r[2]))||[,'extra'])[1]}));
    for (const f of files) if (f.kind === 'song' && isEdit(f)) f.kind = 'edit';
    const byKey = new Map(), all = [...W.songs], ids = new Set(W.songs.map(s => s.id));
    const same = new Map((window.SAME||'').split('\n').map(l => l.split('|')).filter(l => l[2]).flatMap(([e, main, ...rest]) => rest.map(r => [key(r)+'|'+e, main])));
    const marks = new Map(W.songs.map(s => [s, [{rec:s.rec, bpm:s.bpm, prod:s.prod}].filter(sure)])); // what is known about each song's own recordings
    W.songs.forEach(s => { s.files = []; s.aka = null; const k = key(s.title); byKey.has(k) ? byKey.get(k).push(s) : byKey.set(k,[s]); });
    // Released folder first, so a song that came out is never filed as unreleased
    const main = files.filter(f => f.kind === 'song').sort((a,b) => (/Released Disc/.test(b.dir) && !/Unrel/.test(b.dir)) - (/Released Disc/.test(a.dir) && !/Unrel/.test(a.dir)) || (a.dir+a.name).localeCompare(b.dir+b.name, 'en', {numeric:true}));
    const second = f => same.has(key(split(bare(f.name)).title)+'|'+eraOf(f.dir.split('/').slice(2).join('/'))); main.sort((a, b) => second(a) - second(b)); // the song's own file comes before its other one
    let n = 0;
    for (const f of main) {
      if (++n % 400 === 0) await rest();
      const out = /1\. Released Disc/.test(f.dir), full = bare(f.name), cut = full.replace(/^\d{2} (?=\S)/,''), x = split(cut !== full && !byKey.has(key(full)) && (out || /^0/.test(full) || byKey.has(key(cut))) ? cut : full), k0 = key(x.title), folder = f.dir.split('/').slice(2).join('/').replace(/^\d+\.\s*/,''), e = eraOf(folder); f.ver = x.ver; f.label = x.title; f.out = out; f.from = folder; f.era = e;
      if (!k0) continue;
      const one = same.get(k0+'|'+e), k = one ? key(one) : k0; if (one) x.clean = one; // the same song under its other name
      const all_ = byKey.get(k) || [], mark = factOf(f) || (l => l.find(m => m.ver === !!x.ver) || l[0])((bySong.get(k0+'|'+e)||[]).filter(sure)), have = sure(mark) ? all_.filter(h => !marks.get(h).length || marks.get(h).some(m => !other(m, mark))) : all_; let s = have.find(h => h.era === e) || have.find(h => marks.get(h).some(m => mark?.prod.some(p => m.prod.includes(p)))) || have[0];
      if (!s) { let id = W.slug(W.short(x.clean)) || 'song-'+n; if (all_.length && ids.has(id)) id += '-' + (e || 'post').toLowerCase(); while (ids.has(id)) id += '-2'; ids.add(id); const sh = W.short(x.clean) || x.clean;
        s = {id, title:x.clean, short:sh, key:W.norm(sh), rec:'', rel:'', sur:'', len:0, prod:[], bpm:0, era:e||'POST', status:out?'released':'unreleased', project:{slug:'',name:out?folder:'',rel:''}, files:[], keys:[k]}; all.push(s); marks.set(s, []); all_.length ? all_.push(s) : byKey.set(k,[s]); }
      if (sure(mark)) marks.get(s).push(mark);
      if (one && !byKey.has(k0)) byKey.set(k0, [s]); // so its sessions and original files find it
      s.files.push(f); f.song = s;
    }
    for (const f of files) if (f.kind === 'edit') { const x = split(bare(f.name)), e = eraOf(f.dir), h = (byKey.get(key(x.title)) || []).filter(s => s.files.length); f.label = x.title; f.ver = x.ver; f.out = false; f.from = f.dir.split('/').pop().replace(/^\d+\.\s*/,''); f.era = e;
      const s = h.find(q => q.era === e) || h[0]; if (s) { s.files.push(f); f.song = s; } }
    nameAll(byKey);
    // Sessions, loops and stems are named after the song. Two songs can share one ("A + B").
    const link = (f, t) => { for (const p of t.split(' + ')) { const h = byKey.get(key(p)); if (h) { const e = eraOf(f.dir), s = h.find(q => q.era === e) || h[0]; s.files.push(f); f.song ??= s; } } };
    for (const f of files) { if (f.kind === 'session') link(f, bare(f.name)); else if (f.kind === 'inst' && /Loops|Stems/.test(f.dir)) link(f, f.dir.split('/')[2]||''); f.label ??= bare(f.name); }
    // Original files carry engineers' names, so look for the longest song title inside the file name
    const first = new Map(), tight = new Map(); [...byKey.keys()].sort((a,b) => b.length-a.length).forEach(k => { const c = k.replace(/ /g,''); if (c.length > 4 && !tight.has(c)) tight.set(c,k); if (k.length < 3) return; const w = k.split(' ')[0]; first.has(w) ? first.get(w).push(k) : first.set(w,[k]); });
    const loose = t => W.norm(t.replace(/_/g,' ').replace(/[.'’]/g,''));
    n = 0;
    for (const f of files) { if (f.kind !== 'og') continue; if (++n % 300 === 0) await rest();
      const t = loose(f.name.replace(/\.[a-z0-9]{2,6}$/i,'')).replace(/^(?:\d+ )?(?:juice ?w?r?l?d?|jw|juerce)(?: wrld)? (?=\S)/,''), ws = t.split(' '), e = eraOf(f.dir); let best, bl = 0;
      ws.forEach((w,i) => { for (const k of first.get(w)||[]) { const at = i === 0; if (k.length + (at?4:0) <= bl) break; if (!at && k.indexOf(' ') < 0 && k.length < 6) continue; if ((' '+ws.slice(i).join(' ')+' ').startsWith(' '+k+' ')) { const h = byKey.get(k), s = h.find(q => q.era === e) || h[0]; const sc = k.length + (at?4:0) + (s.era === e ? 3 : 0); if (sc > bl) { bl = sc; best = s; } } } });
      if (!best) { const c = loose(f.name.replace(/\.[a-z0-9]{2,6}$/i,'').replace(/^.*?\b(?:wrld|juice)\s*-\s*/i,'').replace(/\s*(?:\(|v ?\d).*$/i,'')).replace(/ /g,''), h = byKey.get(tight.get(c)); if (h) best = h.find(q => q.era === e) || h[0]; }
      if (best) { best.files.push(f); f.song = best; } }
    n = 0; for (const s of all) { if (++n % 300 === 0) await rest(); if (s.files?.length) applyFacts(s); }
    for (const s of all) if (!s.len || s.est) { const f = lenFile(s); if (f) { s.len = Math.round(f.size/40000); s.est = true; setLen(s, lens[f.id]); } } // a guess from the size until the file itself is read
    for (const f of files) { f.era ||= (f.kind === 'inst' ? '' : eraOf(f.dir)) || f.song?.era || '';
      if ((f.kind === 'song' || f.kind === 'edit') && /\.mp3$/i.test(f.name)) { const known = factOf(f)?.len || (f.out && f.song && !f.song.est && lenFile(f.song) === f ? f.song.len : 0); f.len = known || Math.round(f.size/40000); f.est = !known; if (!known) setLen(f, lens[f.id]); } }
    C.extended = [...files.reduce((m, f) => f.kind === 'edit' && EXT.test(f.dir) ? m.set(f.dir, [...m.get(f.dir) || [], f]) : m, new Map())].map(([d, l]) => ({name:d.split('/').pop().replace(/^\d+\.\s*/,''), files:l.sort((a, b) => (a.song ? all.indexOf(a.song) : 1e9) - (b.song ? all.indexOf(b.song) : 1e9))})); // extended albums: to listen to, never counted as songs or albums
    C.files = files; return all;
  }

  let src = [], opened; C.ready = new Promise(r => { opened = r; }); // settles once the saved comp is in
  async function use(raw) { src = raw; const all = await build(raw); W.index(all); C.connected = true; say(''); W.onfull.forEach(f => { try { f(); } catch (e) { console.error(e); } }); if (scrollY < 40 && !document.querySelector('dialog[open]') && W.pages[W.now]?.grows) W.route(); opened(); W.store.set('has-comp', true); measureAll().catch(() => {}).then(() => C.allCovers?.()); }
  async function start() {
    const l = parse(window.FILEN || ''); if (!l) return opened();
    let raw, at = 0; try { await C.covers?.().catch(() => {}); lens = await idb('readonly', s => s.get('lens')) || {}; const was = await idb('readonly', s => s.get('link')); if (was?.link.id === l.id) { at = was.at; raw = await idb('readonly', s => s.get('list')); } } catch {}
    if (raw) await use(raw);
    if (Date.now() - at > 216e5 || !raw) try { const now = await pull(l); if (!raw || now.length !== raw.length || now.some((r,i) => r[0] !== raw[i][0])) await use(now); else say(''); await idb('readwrite', s => { s.put(now,'list'); return s.put({link:l, at:Date.now()},'link'); }).catch(() => {}); } catch (e) { say(raw ? '' : e.message); opened(); } // keep the saved list when offline
  }
})();
