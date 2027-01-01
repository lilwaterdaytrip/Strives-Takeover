// Every known song, unreleased included. Loads from the two public APIs after the page is up,
// then keeps the list on this device so later visits open with it straight away.
(() => {
  W.all = W.songs; W.onfull ??= new Set(); W.full = {state:'idle', done:0, of:0};
  const IO = 'https://juicewrld.io/api/v1', JW = 'https://juicewrldapi.com/juicewrld', DAY = 864e5;
  const ERA = {jute:'JUTE',afflictions:'AFF','HIH 999':'HIH','jw 999':'JW999',bdm:'BDM',ND:'ND','GB&GR':'GBGR',WOD:'WOD',DRFL:'DRFL',OUT:'OUT',POST:'POST'};
  const CAT = {released:'released',leaked:'unreleased',unsurfaced:'unsurfaced',session:'recording_session'};
  const rest = () => new Promise(r => setTimeout(r));
  const key = t => W.norm(W.short(t).replace(/\s*[\(\[](v\d[^)\]]*|session edit|demo|og|solo)[\)\]]/gi,''));
  const d8 = d => d && d.date ? d.date.replace(/-/g,'') : '';
  const list = s => (s||'').replace(/\s*[\r\n]+\s*/g,', ');

  const idb = (mode, fn) => new Promise((ok, no) => { const o = indexedDB.open('wrld-catalog', 1); o.onupgradeneeded = () => o.result.createObjectStore('c'); o.onerror = () => no(o.error);
    o.onsuccess = () => { const t = o.result.transaction('c', mode), r = fn(t.objectStore('c')); t.oncomplete = () => { ok(r.result); o.result.close(); }; t.onerror = () => no(t.error); }; });

  async function get(u) { for (let i = 0;; i++) { try { const r = await fetch(u); if (r.ok) return await r.json(); if (r.status < 500 && r.status !== 429) throw Object.assign(Error('HTTP '+r.status), {stop:1}); throw Error('HTTP '+r.status); } catch (e) { if (i >= 2 || e.stop) throw e; await new Promise(r => setTimeout(r, 1500*(i+1))); } } }
  async function pool(urls, each) { let i = 0; await Promise.all([0,1,2,3].map(async () => { while (i < urls.length) { const n = i++; each(await get(urls[n]), n); W.full.done++; tell(); } })); }
  const tell = () => { const el = document.getElementById('full-note'); if (el) el.textContent = note(); };
  const note = () => W.full.state === 'loading' ? `Getting every unreleased song, ${Math.round(W.full.done/Math.max(1,W.full.of)*100)}%` : W.full.state === 'failed' ? 'Only official songs are showing. The full list couldn’t load here.' : '';
  W.full.note = note;

  async function download() {
    const first = await get(IO+'/songs?limit=200'), jf = await get(JW+'/songs/?page=1&page_size=100&omit=lyrics,synced_lyrics');
    const a = [], b = [], ua = [], ub = [];
    for (let o = 200; o < first.meta.total; o += 200) ua.push(`${IO}/songs?limit=200&offset=${o}`);
    for (let p = 2; p <= Math.ceil(jf.count/jf.results.length); p++) ub.push(`${JW}/songs/?page=${p}&page_size=100&omit=lyrics,synced_lyrics`);
    W.full.of = ua.length + ub.length;
    const slimA = d => d.data.map(s => [s.title, s.status, s.era, s.family, s.versionLabel||'', d8(s.dates.recorded), d8(s.dates.released), d8(s.dates.surfaced), s.duration?.seconds||0, s.project||'']);
    const slimB = d => d.results.map(s => [s.name, s.category, ERA[s.era?.name]||'', s.length||'', list(s.producers), list(s.engineers), +s.bpm||0, list(s.recording_locations), s.track_titles||[]]);
    a[0] = slimA(first); b[0] = slimB(jf);
    await Promise.all([pool(ua, (d,n) => { a[n+1] = slimA(d); }), pool(ub, (d,n) => { b[n+1] = slimB(d); })]);
    return {at:Date.now(), a:a.flat(), b:b.flat()};
  }

  async function build({a, b}) {
    const facts = new Map(); b.forEach(x => new Set([x[0], ...x[8]].map(key)).forEach(k => { if (k) facts.has(k) ? facts.get(k).push(x) : facts.set(k,[x]); }));
    const fact = v => { let best, bs = -1; for (const x of facts.get(key(v.title))||[]) { const sc = (x[2]===v.era?3:0) + (x[1]===CAT[v.status]?4:0) + (v.len && x[3]===W.time(v.len)?5:0) + (x[0]===v.title?1:0) + (x[4]?1:0); if (sc > bs) { bs = sc; best = x; } } return best; };
    const fam = new Map(); for (const [title,status,era,family,label,rec,rel,sur,len,project] of a) { if (/^untitled$/i.test(title) && !rec) continue; const v = {title,status,era,label,rec,rel,sur,len,project}; fam.has(family) ? fam.get(family).push(v) : fam.set(family,[v]); }
    const official = new Map(); W.songs.forEach(s => { const k = key(s.title); official.has(k) ? official.get(k).push(s) : official.set(k,[s]); });
    const out = new Set(W.songs), ids = new Set(W.songs.map(s => s.id)), rank = {released:3, leaked:2, misc:1, unsurfaced:1, session:0}; let n = 0;
    for (const [family, vs] of fam) {
      if (++n % 120 === 0) await rest();
      const keys = [...new Set(vs.map(v => key(v.title)))].filter(Boolean), off = new Set(vs.filter(v => v.status==='released').flatMap(v => official.get(key(v.title))||[]));
      if (off.size) { off.forEach(s => { const x = fact({title:s.title,era:s.era,status:'released',len:s.len}); Object.assign(s, {versions:vs, keys, studio:x?.[7]||'', eng:x?W.prods(x[5]):[]}); }); continue; }
      const m = [...vs].sort((p,q) => rank[q.status]-rank[p.status] || (q.len>0)-(p.len>0) || p.title.length-q.title.length)[0], x = fact(m) || {}, sh = W.short(m.title).replace(/\s*[\(\[]v\d[^)\]]*[\)\]]/gi,'') || m.title;
      let id = W.slug(family) || 'x'+n; while (ids.has(id)) id += '-u'; ids.add(id);
      const recs = vs.map(v => v.rec).filter(Boolean).sort();
      out.add({id, title:m.title, short:sh, key:W.norm(sh), keys, rec:m.rec||recs[0]||'', rel:m.status==='released'?m.rel:'', sur:m.sur, len:m.len, prod:W.prods(/^unknown$/i.test(x[4])?'':x[4]), eng:W.prods(x[5]), bpm:x[6]||0, studio:x[7]||'', era:m.era, status:m.status==='session'?'leaked':m.status, project:{slug:'',name:'',rel:''}, versions:vs});
    }
    return [...out];
  }

  async function use(data) { const all = await build(data); W.index(all); W.full.state = 'ready'; W.onfull.forEach(f => { try { f(); } catch (e) { console.error(e); } }); if (scrollY < 40 && !document.querySelector('dialog[open]') && W.pages[W.now]?.grows) W.route(); }
  W.loadFull = async () => {
    let old; try { old = await idb('readonly', s => s.get('list')); } catch {}
    if (old?.a?.length) { await use(old); if (Date.now() - old.at < DAY) return; }
    else { W.full.state = 'loading'; tell(); }
    try { const d = await download(); try { await idb('readwrite', s => s.put(d,'list')); } catch {} if (!old || d.a.length !== old.a.length) await use(d); }
    catch (e) { if (!old) { W.full.state = 'failed'; tell(); } }
  };
})();
