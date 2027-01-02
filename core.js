// Shared pieces: data, helpers, routing. Pages register with W.page(name, fn).
window.W = (() => {
  const SITE = '999 WRLD';
  const eras = [
    ['JUTE','JUICED UP THE EP','jute','2014','20160131','#1a1508','#ece8e1','#cfa23a','Recording as JuiceTheKidd, posting to SoundCloud from Chicago.'],
    ['AFF','affliction','affliction','20160131','20170217','#160f1e','#ece8e1','#a688c4','Dorien Theus and Nick Mira arrive, and the sound tightens up.'],
    ['HIH','Heartbroken In Hollywood 9 9 9','hollywood','20170217','20170412','#1f0b12','#ece8e1','#d8647f','Two months where the emo side takes over.'],
    ['JW999','JuiceWRLD 9 9 9','juicewrld-999','20170412','20170615','#1b0b09','#ece8e1','#d9735a','The EP that had Lucid Dreams on it first.'],
    ['BDM','BINGEDRINKINGMUSIC','bingedrinkingmusic','20170615','20171029','#1a1209','#ece8e1','#c68d4c','Darker beats, mostly Nick Mira.'],
    ['ND',"NOTHING'S DIFFERENT </3",'nothings-different','20171029','20171222','#141519','#ece8e1','#a4abba','The last SoundCloud stretch before the album.'],
    ['GBGR','Goodbye & Good Riddance','goodbye','20171222','20180523','#0b1322','#ece8e1','#6d9ad6','The debut album. Heartbreak, and the whole world listening.'],
    ['WOD','WRLD ON DRUGS','wrld-on-drugs','20180523','20181019','#1c0e19','#ece8e1','#cc76ab','A summer of sessions and a full tape with Future.'],
    ['DRFL','Death Race For Love','death-race','20181019','20190308','#1d0f09','#ece8e1','#e57d45','22 songs, a lot of them made in a few January days.'],
    ['OUT','Outsiders','outsiders','20190308','20191208','#081718','#ece8e1','#5aada9','The album for the oddballs, and his last year of recording.'],
    ['POST','Posthumous','posthumous','20191208','','#0f1217','#ece8e1','#94a3bd','Everything released since December 8, 2019.'],
  ].map(([code,name,slug,from,to,bg,ink,hot,note]) => ({code,name,slug,from,to,bg,ink,hot,note}));
  const era = c => eras.find(e => e.code === c) || eras[6];

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const slug = s => s.toLowerCase().replace(/&/g,'and').replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const norm = s => s.toLowerCase().normalize('NFKD').replace(/['’‘ʼ`]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const short = t => t.replace(/\s*[\(\[{][^)\]}]*(feat\.|with |ft\.)[^)\]}]*[\)\]}]/gi,'').trim();
  const prods = s => s ? s.replace('The Monsters & Strangerz','The Monsters + Strangerz').split(/,\s*|\s+&\s+/).map(p => p.replace(' + ',' & ').trim()).filter(Boolean) : [];

  const songs = [], projects = []; const byId = new Map();
  let pr;
  for (const line of window.RAW.split('\n')) {
    if (line[0] === '@') { const [s,name,rel,e] = line.slice(1).split('|'); pr = {slug:s,name,rel,era:e}; projects.push(pr); continue; }
    const [title,rec,len,pd,bpm,rel,er] = line.split('|');
    const s = {title, short:short(title), rec, rel: rel || (er ? '' : pr.rel), len:+len, prod:prods(pd), bpm:+bpm||0, era:er||pr.era, project:pr};
    let id = slug(s.short); if (byId.has(id)) id += '-' + s.era.toLowerCase(); if (byId.has(id)) id += '-2';
    s.id = id; s.key = norm(s.short); byId.set(id, s); songs.push(s);
  }
  songs.forEach(s => { s.status = 'released'; s.studios = []; s.eng = []; });
  // Called again when the full list arrives (comp.js). recEra is the era he was in when he recorded it.
  const line = [], people = new Map();
  // Once the comp is in, every list is only what the comp has. Official songs it lacks stay in W.known, for links and matching.
  const alive = f => f.kind === 'song' && !f.out && !!f.era && f.era !== 'POST'; // a version from when he was here
  function index(known) {
    const inComp = known.filter(s => s.files?.length), all = inComp.length ? inComp : known;
    W.known = known; W.all = all; line.length = 0; people.clear(); byId.clear();
    const live = eras.slice(0,10), pad = d => d.padEnd(8,'0');
    for (const s of known) {
      byId.set(s.id, s);
      s.recEra = s.rec ? (live.filter(e => pad(e.from) <= pad(s.rec)).pop() || live[0]).code : s.era === 'POST' && s.files?.find(alive)?.era || s.era;
      const homes = live.filter(e => s.files?.some(f => alive(f) && f.era === e.code)); if (homes.length && !homes.some(e => e.code === s.recEra)) s.recEra = homes[0].code; // the comp's own folder decides when a date disagrees
    }
    for (const s of all) {
      if (s.rec || s.files?.length) line.push(s);
      for (const p of s.prod) { const k = slug(p); if (!k) continue; if (!people.has(k)) people.set(k,{name:p,id:k,songs:[]}); const l = people.get(k).songs; if (l[l.length-1] !== s) l.push(s); }
    }
    // no known date: it sits in the middle of the era whose folder it is in
    const mid = Object.fromEntries(eras.map(e => [e.code, e.code === 'POST' ? '20191209' : e.from.slice(0,4) === (e.to||'').slice(0,4) ? e.from.slice(0,4) + String(Math.round((+e.from.slice(4).padEnd(4,'0') + +e.to.slice(4))/2)).padStart(4,'0') : pad(e.to || e.from)])); const at = new Map(line.map(s => [s, s.rec ? pad(s.rec) : mid[s.recEra]]));
    line.sort((a,b) => at.get(a) < at.get(b) ? -1 : at.get(a) > at.get(b) ? 1 : 0);
  }

  const MON = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const date = d => !d ? 'Unknown' : d.length === 4 ? d : d.length === 6 ? `${MON[+d.slice(4)-1]} ${d.slice(0,4)}` : `${MON[+d.slice(4,6)-1]} ${+d.slice(6)}, ${d.slice(0,4)}`;
  const time = s => s ? `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}` : '';
  const rng = seed => { let a = 0; for (const c of String(seed)) a = Math.imul(a ^ c.charCodeAt(0), 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const today = () => { const d = new Date(); return `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`; };
  const store = {
    get(k, def) { try { const v = localStorage.getItem('wrld.'+k); return v == null ? def : JSON.parse(v); } catch { return def; } },
    set(k, v) { try { localStorage.setItem('wrld.'+k, JSON.stringify(v)); } catch {} },
  };

  // Original sleeve art, drawn from the song's own numbers. One small inline SVG, no images to download.
  const sleeveCache = new Map();
  const PLAIN = '<svg class="sleeve plain" viewBox="0 0 48 48" aria-hidden="true"><path d="M19 14l14-2.500v17a4 3.500 0 1 1-2.700-3.300V17L21.700 18.500v12.500A4 3.500 0 1 1 19 27.700z"/></svg>'; // original files: no cover
  const ZIP = '<svg class="sleeve plain" viewBox="0 0 48 48" aria-hidden="true"><path d="M12 7h17l8 8v26H12z"/><path d="M29 7v8h8z" fill="var(--ink)"/><path d="M20 8h3v3h-3zM23 11h3v3h-3zM20 14h3v3h-3zM23 17h3v3h-3zM20 20h3v3h-3zM20 25h6v9h-6z" fill="var(--bg)"/><path d="M22 29h2v3h-2z"/></svg>'; // studio sessions: a zip file
  function sleeve(s, f) { // the real cover when the comp has one (covers.js). f: the file, when it is for one version
    if (f?.kind === 'og') return PLAIN; if (f?.kind === 'session') return ZIP; const real = W.cover?.(s, f); if (real) return real; const a = (!f || f.out) && official(s) || sleeve0(s); // a leak never borrows the released cover
    return f ? a.replace('data-c=', `data-f="${f.id}" data-c=`) : a;
  }
  // The cover it came out with (art.js). Used until the comp's own cover is read
  const official = s => { if (s.status !== 'released') return ''; const u = ART.singles[s.key] || ART.albums[s.project?.slug]; return u ? `<img class="sleeve" src="${u}/160x160bb.jpg" alt="" loading="lazy" decoding="async" draggable="false" referrerpolicy="no-referrer" data-apple data-c="${s.id}">` : ''; };
  const large = h => h.replace('/160x160bb.jpg" alt="" loading="lazy"', '/640x640bb.jpg" alt=""');
  addEventListener('error', ev => { const i = ev.target; if (i.dataset?.apple === undefined) return; const s = byId.get(i.dataset.c); i.outerHTML = s ? sleeve0(s) : ''; }, true); // offline
  // The cover again, huge and dim behind a page's top. A tiny copy stretched out is already soft, so there is no blur to pay for
  function backdrop() { for (const b of document.querySelectorAll('.back')) { const i = b.parentElement.querySelector('.lp img.sleeve'), u = i ? i.dataset.apple === undefined ? i.src : i.src.replace(/\/\d+x\d+bb/, '/40x40bb') : ''; if (b.dataset.u !== u) { b.dataset.u = u; b.style.backgroundImage = u && `url("${u}")`; } } }
  addEventListener('covered', backdrop);
  function sleeve0(s) {
    if (sleeveCache.has(s.id)) return sleeveCache.get(s.id);
    const e = era(s.recEra), r = rng(s.id), k = Math.floor(r()*4), f = n => n.toFixed(1); let g = '';
    if (k === 0) { const y = 42+r()*16; g = `<circle cx="50" cy="${f(y)}" r="24" fill="${e.hot}"/>`; for (let i = 0; i < 6; i++) g += `<rect y="${f(y+2+i*5)}" width="100" height="${f(1+i*.7)}" fill="${e.bg}"/>`; } // a low sun
    const draw = (d, w) => `<path d="${d}" fill="none" stroke="${e.hot}" stroke-width="${w}"/>`; let d = ''; // one path each: lists hold dozens of these
    if (k === 1) { for (let i = 0; i < 24; i++) { const h = 6+r()*r()*74; d += `M${15+i*3} ${f(50-h/2)}v${f(h)}`; } g = draw(d, 1.4); } // a waveform
    if (k === 2) { const x = 30+r()*40, y = 30+r()*40; for (let i = 7; i < 80; i += 8) d += `M${f(x-i)} ${f(y)}a${i} ${i} 0 1 0 ${2*i} 0a${i} ${i} 0 1 0 ${-2*i} 0`; g = draw(d, .9); } // rings
    if (k === 3) { const x = 30+r()*40; for (let i = 0; i < 13; i++) d += `M${f(x)} 46L${-90+i*23} 100`; g = draw(d + 'M0 46h100', 1); } // a road at night
    const svg = `<svg class="sleeve" data-c="${s.id}" viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="${e.bg}"/>${g}</svg>`;
    sleeveCache.set(s.id, svg); return svg;
  }

  // The record behind a sleeve, its label in the era's colours. It turns while that song plays (files.js calls spin).
  let turning = '';
  const disc = s => { const e = era(s.recEra || s.era); return `<span class="disc${turning === s.id ? ' on' : ''}" data-disc="${s.id}" style="--lab:${e.bg};--mark:${e.hot}" aria-hidden="true"></span>`; };
  const spin = id => { if (id === turning) return; turning = id; for (const d of document.querySelectorAll('.disc')) d.classList.toggle('on', d.dataset.disc === id); };
  const fit = t => `--t:${/\S{16}/.test(t) ? .5 : t.length < 9 ? 1 : t.length < 15 ? .8 : t.length < 24 ? .62 : t.length < 40 ? .48 : .4}`; // short names are set bigger, one very long word smaller

  const colors = e => `--bg:${e.bg};--ink:${e.ink};--hot:${e.hot};--on-hot:${e.bg}`; // a band in an era's own colours

  // Hearts: saved songs, newest first, kept on this device
  let kept = store.get('saved', []);
  const heart = s => `<button type="button" class="save" data-save="${s.id}" aria-pressed="${kept.includes(s.id)}" aria-label="Save ${esc(s.title)}"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M19 14c1.5-1.5 3-3.2 3-5.500A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.500c0 2.3 1.5 4 3 5.500l7 7z"/></svg></button>`;
  document.addEventListener('click', ev => { const b = ev.target.closest('[data-save]'); if (!b) return; const id = b.dataset.save; keep(kept.includes(id) ? kept.filter(x => x !== id) : [id, ...kept], id, b); });
  function keep(list, id, from) { const was = kept, on = list.includes(id); kept = list; store.set('saved', kept); for (const x of document.querySelectorAll('[data-save]')) if (x.dataset.save === id) x.setAttribute('aria-pressed', on); dispatchEvent(new CustomEvent('kept', {detail:{id, on, was, from}})); }

  const setSaved = list => { if (list.join() === kept.join()) return; kept = list; store.set('saved', kept); for (const x of document.querySelectorAll('[data-save]')) x.setAttribute('aria-pressed', kept.includes(x.dataset.save)); if (W.now === 'saved') route(scrollY); }; // the account's own list
  const versions = s => (s.files || []).filter(f => f.kind === 'song').length;
  const under = s => { const n = versions(s); return n ? `${esc(era(s.era).name)}, ${n} version${n > 1 ? 's' : ''}` : 'Producer unknown'; };
  const row = (s, extra) => `<a class="row" href="#song-${s.id}">${sleeve(s)}<span class="t"><b>${esc(s.title)}</b><small>${esc(s.prod.slice(0,3).join(', ')) || under(s)}</small></span><span class="n">${extra ?? time(s.len)}</span></a>`;

  const pages = {}; let cleanup, root;
  const page = (name, def) => { pages[name] = def; };
  function route(y = 0) { // y: where to scroll to, when going back
    let h = decodeURIComponent(location.hash.slice(1)) || 'home', name = h, arg = '';
    if (!pages[name]) { const i = h.indexOf('-'); name = h.slice(0,i); arg = h.slice(i+1); }
    if (!pages[name]) { name = 'home'; arg = ''; }
    W.now = name;
    if (typeof cleanup === 'function') cleanup(); cleanup = null;
    root = root || document.getElementById('page');
    root.className = 'page-' + name; root.textContent = '';
    cleanup = pages[name].render(root, arg);
    const t = typeof pages[name].title === 'function' ? pages[name].title(arg) : pages[name].title;
    document.title = t ? `${t} | ${SITE}` : SITE;
    const top = ({song:'songs',album:'albums',era:'eras',person:'people',play:'games'})[name] || name;
    document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === '#'+top ? a.setAttribute('aria-current','page') : a.removeAttribute('aria-current'));
    scrollTo(0, y); dispatchEvent(new Event('settled')); // long lists draw the rows for that spot right away
  }
  const go = h => { location.hash = h; };
  return {SITE,pages,eras,era,songs,projects,byId,line,people,index,prods,esc,slug,norm,short,date,time,rng,today,store,sleeve,disc,spin,fit,large,backdrop,colors,heart,keep,alive,saved:() => kept,setSaved,row,versions,page,route,go,MON};
})();
W.index(W.songs);
