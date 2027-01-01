// The song list and the audio come from the owner's own Filen folder.
// His link is typed in once and kept on his device only. It must never be written into this code.
(() => {
  W.onfull ??= new Set(); W.full = {note:() => C.state === 'loading' ? C.msg : ''};
  const GATE = 'https://gateway.filen.io', EGEST = ['https://egest.filen.io','https://egest.filen.net'], te = new TextEncoder, td = new TextDecoder;
  const C = W.comp = {files:[], connected:false, state:'idle', msg:'', load, connect, forget, start};
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2,'0')).join('');
  const unhex = h => new Uint8Array(h.match(/../g).map(x => parseInt(x,16)));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const rest = () => new Promise(r => setTimeout(r));
  const say = m => { C.msg = m; document.querySelectorAll('#full-note,#c-msg').forEach(e => e.textContent = m); };

  const idb = (mode, fn) => new Promise((ok, no) => { const o = indexedDB.open('wrld-comp', 1); o.onupgradeneeded = () => o.result.createObjectStore('c'); o.onerror = () => no(o.error);
    o.onsuccess = () => { const t = o.result.transaction('c', mode), r = fn(t.objectStore('c')); t.oncomplete = () => { ok(r.result); o.result.close(); }; t.onerror = () => no(t.error); }; });

  function parse(link) { const m = link.trim().match(/\/[fd]\/([0-9a-f-]{36})(?:#|%23)([^\s?&]+)/i); return m && {id:m[1], key:decodeURIComponent(m[2])}; }
  async function api(path, body) {
    let r; try { r = await fetch(GATE+path, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)}); } catch { throw Error('Couldn’t reach Filen. Check your connection and try again.'); }
    const j = await r.json(); if (!j.status) throw Error(j.code === 'wrong_password' ? 'That link has a password. Make one without a password and paste it here.' : 'Filen says this link isn’t available. Check that sharing is still on.'); return j.data;
  }
  const hash = async s => hex(await crypto.subtle.digest('SHA-1', te.encode(hex(await crypto.subtle.digest('SHA-512', te.encode(s))))));
  function opener(key) { // names and file keys are AES-GCM encrypted with the link's key
    const ks = {};
    const k = v => ks[v] ??= (async () => crypto.subtle.importKey('raw', v === '003' ? unhex(key) : await crypto.subtle.deriveBits({name:'PBKDF2', salt:te.encode(key), iterations:1, hash:'SHA-512'}, await crypto.subtle.importKey('raw', te.encode(key), 'PBKDF2', false, ['deriveBits']), 256), 'AES-GCM', false, ['decrypt']))();
    return async m => { const v = m.slice(0,3), n = v === '003' ? 27 : 15; return JSON.parse(td.decode(await crypto.subtle.decrypt({name:'AES-GCM', iv:v === '003' ? unhex(m.slice(3,27)) : te.encode(m.slice(3,15))}, await k(v), unb64(m.slice(n))))); };
  }

  async function pull({id, key}) {
    say('Opening your comp');
    const info = await api('/v3/dir/link/info', {uuid:id}); if (info.hasPassword) throw Error('That link has a password. Make one without a password and paste it here.');
    const tree = await api('/v3/dir/download/link', {uuid:id, parent:info.parent, password:await hash('empty')}), open = opener(key), dirs = new Map();
    try { for (let i = 0; i < tree.folders.length; i += 200) await Promise.all(tree.folders.slice(i,i+200).map(async d => dirs.set(d.uuid, {p:d.parent, n:(await open(d.name)).name.trim()}))); }
    catch { throw Error('The key at the end of that link is wrong. Copy the whole link again.'); }
    const path = {}, full = u => path[u] ??= !dirs.has(u) ? '' : (dirs.get(dirs.get(u).p) ? [full(dirs.get(u).p), dirs.get(u).n].filter(Boolean).join('/') : ''); // the shared folder itself is left off
    const out = [];
    for (let i = 0; i < tree.files.length; i += 250) { await Promise.all(tree.files.slice(i,i+250).map(async (f,j) => { const m = await open(f.metadata); out[i+j] = [f.uuid, m.name, full(f.parent), +m.size, f.chunks, f.region, f.bucket, m.key, f.version]; })); say(`Reading your comp, ${Math.round(Math.min(1,(i+250)/tree.files.length)*100)}%`); await rest(); }
    return out;
  }

  const MIME = {mp3:'audio/mpeg',wav:'audio/wav',m4a:'audio/mp4',flac:'audio/flac',ogg:'audio/ogg',opus:'audio/ogg',aif:'audio/aiff',aiff:'audio/aiff',caf:'audio/x-caf',mp4:'video/mp4',mov:'video/quicktime',zip:'application/zip'};
  async function load(file, onProgress) {
    const [id,,,, chunks, region, bucket, key, ver] = file.raw, parts = Array(chunks); let next = 0, done = 0;
    const k = await crypto.subtle.importKey('raw', ver === 3 ? unhex(key) : te.encode(key), 'AES-GCM', false, ['decrypt']);
    const one = async i => { for (let t = 0;; t++) { try { const r = await fetch(`${EGEST[t%2]}/${region}/${bucket}/${id}/${i}`); if (!r.ok) throw Error(r.status); const b = new Uint8Array(await r.arrayBuffer()); return await crypto.subtle.decrypt({name:'AES-GCM', iv:b.subarray(0,12)}, k, b.subarray(12)); } catch (e) { if (t >= 2) throw Error('Couldn’t get that file from Filen.'); await new Promise(r => setTimeout(r, 600*(t+1))); } } };
    await Promise.all(Array.from({length:Math.min(6,chunks)}, async () => { while (next < chunks) { const i = next++; parts[i] = await one(i); onProgress?.(++done/chunks); } }));
    return new Blob(parts, {type:MIME[file.name.split('.').pop().toLowerCase()] || ''});
  }

  // ---- Turning folders and file names into songs ----
  const ERA = [[/what is love|juiced up/i,'JUTE'],[/affliction/i,'AFF'],[/heartbroken/i,'HIH'],[/juicewrld 9 9 9/i,'JW999'],[/bingedrinking/i,'BDM'],[/nothing'?s different/i,'ND'],[/goodbye/i,'GBGR'],[/drugs|too soon|up next|kill's/i,'WOD'],[/death race/i,'DRFL'],[/outsiders/i,'OUT'],[/posthumous|legends never|fighting demons|party never|pre-party/i,'POST'],[/twilight zone/i,'AFF']];
  const eraOf = d => (ERA.find(([r]) => r.test(d)) || [,''])[1];
  const KIND = [[/^1\. Compilation/,'song'],[/^2\. Original Files/,'og'],[/^3\. Studio Sessions/,'session'],[/^4\. Instrumentals/,'inst']];
  // words in brackets that mean "another version of the same song"
  const VER = /\s*[\(\[{](?:v\d[\w.]*|extended(?: outro)?|sped up|slowed[^)\]}]*|preview|teaser|demo|live|lim|(?:tv|vinyl|cd) mix|pre-m(?:aster|ix)[^)\]}]*|instrumental|studio session|mix \d+|alt(?:ernate)?\b[^)\]}]*|(?:pro ?tools|logic|ableton)[^)\]}]*|(?:multi-track|melody|instrumental) stems?|trackouts?|album deliverables|audio files|melody)[\)\]}]|\s*\[\d+\]$/gi;
  const bare = n => n.replace(/\.[a-z0-9]{2,6}$/i,'').replace(/([\)\]}]) \d$/,'$1').replace(/_(?=\s*(?:$|[\(\[]))/g,'?').replace(/_ /g,': ').replace(/([a-z])_([a-z]{1,2})\b/gi,"$1'$2").trim();
  const key = t => W.norm(W.short(t.replace(VER,'').replace(/\bPt\.(?=\d)/gi,'Pt. ')).replace(/[.'’]/g,''));
  const split = t => ({title:t, clean:t.replace(VER,'').trim(), ver:(t.match(VER)||[]).map(x => x.trim().replace(/^[\(\[{]|[\)\]}]$/g,'')).join(', ')});

  async function build(raw) {
    const files = raw.map(r => ({id:r[0], name:r[1], dir:r[2], size:r[3], raw:r, song:null, kind:(KIND.find(([x]) => x.test(r[2]))||[,'extra'])[1]}));
    const byKey = new Map(), all = [...W.songs], ids = new Set(W.songs.map(s => s.id));
    W.songs.forEach(s => { s.files = []; const k = key(s.title); byKey.has(k) ? byKey.get(k).push(s) : byKey.set(k,[s]); });
    // Released folder first, so a song that came out is never filed as unreleased
    const main = files.filter(f => f.kind === 'song').sort((a,b) => (/Released Disc/.test(b.dir) && !/Unrel/.test(b.dir)) - (/Released Disc/.test(a.dir) && !/Unrel/.test(a.dir)) || (a.dir+a.name).localeCompare(b.dir+b.name, 'en', {numeric:true}));
    let n = 0;
    for (const f of main) {
      if (++n % 400 === 0) await rest();
      const out = /1\. Released Disc/.test(f.dir), full = bare(f.name), cut = full.replace(/^\d{2} (?=\S)/,''), x = split(cut !== full && !byKey.has(key(full)) && (out || /^0/.test(full) || byKey.has(key(cut))) ? cut : full), k = key(x.title), folder = f.dir.split('/').slice(2).join('/').replace(/^\d+\.\s*/,''), e = eraOf(folder); f.ver = x.ver; f.label = x.title; f.out = out; f.from = folder;
      if (!k) continue;
      const have = byKey.get(k) || []; let s = have.find(h => h.era === e) || have[0];
      if (!s) { let id = W.slug(W.short(x.clean)) || 'song-'+n; while (ids.has(id)) id += '-2'; ids.add(id); const sh = W.short(x.clean) || x.clean;
        s = {id, title:x.clean, short:sh, key:W.norm(sh), rec:'', rel:'', sur:'', len:0, prod:[], bpm:0, era:e||'POST', status:out?'released':'unreleased', project:{slug:'',name:out?folder:'',rel:''}, files:[], keys:[k]}; all.push(s); byKey.set(k,[s]); }
      s.files.push(f); f.song = s;
    }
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
    for (const s of all) if (!s.len || s.est) { const f = (s.files||[]).find(f => f.kind === 'song' && /\.mp3$/i.test(f.name)); if (f) { s.len = Math.round(f.size/40000); s.est = true; } } // 320 kbps, so size gives the length
    C.files = files; return all;
  }

  let src = [];
  async function use(raw) { src = raw; const all = await build(raw); W.index(all); C.connected = true; C.state = 'ready'; say(''); W.onfull.forEach(f => { try { f(); } catch (e) { console.error(e); } }); if (W.now !== 'connect' && scrollY < 40 && !document.querySelector('dialog[open]') && W.pages[W.now]?.grows) W.route(); }
  async function connect(link) {
    const l = parse(link); if (!l) throw Error('That isn’t a Filen folder link. It should look like app.filen.io/#/f/ followed by a long code.');
    C.state = 'loading'; try { const raw = await pull(l); await use(raw); try { await idb('readwrite', s => { s.put(raw,'list'); return s.put({link:l, at:Date.now()},'link'); }); } catch {} } catch (e) { C.state = 'idle'; say(''); throw e; }
  }
  async function forget() { try { await idb('readwrite', s => s.clear()); } catch {} location.reload(); }
  async function start() {
    let raw, l; try { l = await idb('readonly', s => s.get('link')); raw = l && await idb('readonly', s => s.get('list')); } catch {}
    if (!l) return; if (raw) await use(raw);
    if (Date.now() - l.at > 216e5 || !raw) try { const now = await pull(l.link); if (!raw || now.length !== raw.length || now.some((r,i) => r[0] !== raw[i][0])) await use(now); else say(''); await idb('readwrite', s => { s.put(now,'list'); return s.put({link:l.link, at:Date.now()},'link'); }); } catch { say(''); } // keep the saved list when offline
  }
})();
