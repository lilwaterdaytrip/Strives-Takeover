// Shared pieces: data, helpers, routing. Pages register with W.page(name, fn).
window.W = (() => {
  const SITE = '999 WRLD';
  const eras = [
    ['JUTE','JUICED UP THE EP','jute','2014','20160131','#f2b705','#1b1405','#b3240c','Recording as JuiceTheKidd, posting to SoundCloud from Chicago.'],
    ['AFF','affliction','affliction','20160131','20170217','#3a2352','#f8f0ff','#ffb0d9','Dorien Theus and Nick Mira arrive, and the sound tightens up.'],
    ['HIH','Heartbroken In Hollywood 9 9 9','hollywood','20170217','20170412','#b81f48','#ffffff','#ffd9a0','Two months where the emo side takes over.'],
    ['JW999','JuiceWRLD 9 9 9','juicewrld-999','20170412','20170615','#55100f','#ffeadf','#ff8a5c','The EP that had Lucid Dreams on it first.'],
    ['BDM','BINGEDRINKINGMUSIC','bingedrinkingmusic','20170615','20171029','#70380f','#fff3e0','#ffb95e','Darker beats, mostly Nick Mira.'],
    ['ND',"NOTHING'S DIFFERENT </3",'nothings-different','20171029','20171222','#454a54','#ffffff','#ff9dba','The last SoundCloud stretch before the album.'],
    ['GBGR','Goodbye & Good Riddance','goodbye','20171222','20180523','#1a5aa6','#ffffff','#ffe04a','The debut album. Heartbreak, and the whole world listening.'],
    ['WOD','WRLD ON DRUGS','wrld-on-drugs','20180523','20181019','#f5c3d4','#2d0d2c','#a80f5f','A summer of sessions and a full tape with Future.'],
    ['DRFL','Death Race For Love','death-race','20181019','20190308','#e5541d','#1a0700','#fff0c4','22 songs, a lot of them made in a few January days.'],
    ['OUT','Outsiders','outsiders','20190308','20191208','#0b6a74','#ffffff','#ffd166','The album for the oddballs, and his last year of recording.'],
    ['POST','Posthumous','posthumous','20191208','','#bfd9f0','#10203d','#b8235a','Everything released since December 8, 2019.'],
  ].map(([code,name,slug,from,to,bg,ink,hot,note]) => ({code,name,slug,from,to,bg,ink,hot,note}));
  const era = c => eras.find(e => e.code === c) || eras[6];

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const slug = s => s.toLowerCase().replace(/&/g,'and').replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const norm = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,' ').trim();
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
  function index(known) {
    const inComp = known.filter(s => s.files?.length), all = inComp.length ? inComp : known;
    W.known = known; W.all = all; line.length = 0; people.clear(); byId.clear();
    const live = eras.slice(0,10), pad = d => d.padEnd(8,'0');
    for (const s of known) {
      byId.set(s.id, s);
      s.recEra = s.rec ? (live.filter(e => pad(e.from) <= pad(s.rec)).pop() || live[0]).code : s.era;
    }
    for (const s of all) {
      if (s.rec || s.files?.length) line.push(s);
      for (const p of s.prod) { const k = slug(p); if (!k) continue; if (!people.has(k)) people.set(k,{name:p,id:k,songs:[]}); const l = people.get(k).songs; if (l[l.length-1] !== s) l.push(s); }
    }
    // no known date: it sits in the middle of the era whose folder it is in
    const mid = Object.fromEntries(eras.map(e => [e.code, e.code === 'POST' ? '20191209' : e.from.slice(0,4) === (e.to||'').slice(0,4) ? e.from.slice(0,4) + String(Math.round((+e.from.slice(4).padEnd(4,'0') + +e.to.slice(4))/2)).padStart(4,'0') : pad(e.to || e.from)])); const at = new Map(line.map(s => [s, s.rec ? pad(s.rec) : mid[s.era]]));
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
  function sleeve(s, f) { // the real cover when the comp has one (covers.js). f: the file, when it is for one version
    if (f?.kind === 'og') return PLAIN; const real = W.cover?.(s, f); if (real) return real; if (f) return sleeve0(s).replace('data-c=', `data-f="${f.id}" data-c=`); return sleeve0(s);
  }
  function sleeve0(s) {
    if (sleeveCache.has(s.id)) return sleeveCache.get(s.id);
    const e = era(s.recEra), r = rng(s.id), k = Math.floor(r()*5), f = n => n.toFixed(1); let g = '';
    const flip = r() < .5, back = flip ? e.hot : e.ink, a = e.bg, b = flip ? e.ink : e.hot, n = 3 + Math.floor(r()*5), rot = Math.floor(r()*360);
    if (k === 0) for (let i=n;i>0;i--) g += `<circle cx="${f(30+r()*40)}" cy="${f(30+r()*40)}" r="${f(i*9)}" fill="${i%2?a:b}"/>`;
    if (k === 1) for (let i=0;i<n+2;i++) g += `<rect x="-20" y="${i*100/(n+2)}" width="140" height="${f(4+r()*9)}" fill="${i%3?b:a}" transform="rotate(${rot%50-25} 50 50)"/>`;
    if (k === 2) { const p=[]; const c=5+n; for(let i=0;i<c*2;i++){const R=i%2?18+r()*8:44,t=Math.PI*i/c;p.push(f(50+R*Math.cos(t))+','+f(50+R*Math.sin(t)))} g=`<polygon points="${p.join(' ')}" fill="${a}"/><circle cx="50" cy="50" r="${f(7+r()*9)}" fill="${b}"/>`; }
    if (k === 3) g = `<path d="M50 86C8 56 14 18 36 18c9 0 14 8 14 13 0-5 5-13 14-13 22 0 28 38-14 68z" fill="${a}" transform="rotate(${rot%40-20} 50 50)"/><path d="M54 14 42 42l14 8-12 40" fill="none" stroke="${back}" stroke-width="5"/>`;
    if (k === 4) for (let i=0;i<9;i++) { const h = 12+r()*70; g += `<rect x="${9+i*9.4}" y="${f(50-h/2)}" width="5.6" height="${f(h)}" fill="${i===n?a:b}"/>`; }
    const svg = `<svg class="sleeve" data-c="${s.id}" viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="${back}"/>${g}</svg>`;
    sleeveCache.set(s.id, svg); return svg;
  }

  // Dark or light, remembered on this device. The head of index.html sets it before anything is drawn.
  const html = document.documentElement, themeBtn = document.getElementById('theme');
  const theme = () => { const light = html.dataset.theme === 'light'; themeBtn.setAttribute('aria-label', `Switch to ${light ? 'dark' : 'light'} mode`);
    themeBtn.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="${light ? 'M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z' : 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.900l1.4 1.400M17.7 17.700l1.4 1.400M2 12h2M20 12h2M6.3 17.700l-1.4 1.400M19.1 4.900l-1.4 1.4'}"/></svg>`;
    document.querySelector('meta[name=theme-color]').content = light ? '#ffffff' : '#0b1621'; };
  themeBtn.onclick = () => { html.dataset.theme = html.dataset.theme === 'light' ? 'dark' : 'light'; store.set('theme', html.dataset.theme); theme(); dispatchEvent(new Event('themechange')); }; theme();
  const colors = e => `--bg:${e.bg};--ink:${e.ink};--hot:${e.hot};--on-hot:${e.bg}`; // a band in an era's own colours

  // Hearts: saved songs, newest first, kept on this device
  let kept = store.get('saved', []);
  const heart = s => `<button type="button" class="save" data-save="${s.id}" aria-pressed="${kept.includes(s.id)}" aria-label="Save ${esc(s.title)}"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M19 14c1.5-1.5 3-3.2 3-5.500A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.500c0 2.3 1.5 4 3 5.500l7 7z"/></svg></button>`;
  document.addEventListener('click', ev => { const b = ev.target.closest('[data-save]'); if (!b) return; const id = b.dataset.save; keep(kept.includes(id) ? kept.filter(x => x !== id) : [id, ...kept], id, b); });
  function keep(list, id, from) { const was = kept, on = list.includes(id); kept = list; store.set('saved', kept); for (const x of document.querySelectorAll('[data-save]')) if (x.dataset.save === id) x.setAttribute('aria-pressed', on); dispatchEvent(new CustomEvent('kept', {detail:{id, on, was, from}})); }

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
  return {SITE,pages,eras,era,songs,projects,byId,line,people,index,prods,esc,slug,norm,short,date,time,rng,today,store,sleeve,colors,heart,keep,saved:() => kept,row,versions,page,route,go,MON};
})();
W.index(W.songs);
