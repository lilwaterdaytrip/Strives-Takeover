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
  function sleeve(s) { // the real cover when the comp has one (covers.js)
    const real = W.cover?.(s); if (real) return real;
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

  let paintCode;
  function paint(code) { // the whole site takes the colour of the era on screen
    if (code === paintCode) return; paintCode = code;
    const e = era(code), st = document.documentElement.style;
    st.setProperty('--bg', e.bg); st.setProperty('--ink', e.ink); st.setProperty('--hot', e.hot);
    st.colorScheme = e.ink < '#5' ? 'light' : 'dark';
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = e.bg;
  }

  const versions = s => (s.files || []).filter(f => f.kind === 'song').length;
  const under = s => { const n = versions(s); return n ? `${esc(era(s.era).name)}, ${n} version${n > 1 ? 's' : ''}` : 'Producer unknown'; };
  const row = (s, extra) => `<a class="row" href="#song-${s.id}">${sleeve(s)}<span class="t"><b>${esc(s.title)}</b><small>${esc(s.prod.slice(0,3).join(', ')) || under(s)}</small></span><span class="n">${extra ?? time(s.len)}</span></a>`;

  const pages = {}; let cleanup, root;
  const page = (name, def) => { pages[name] = def; };
  function route() {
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
    const top = ({song:'home',era:'eras',person:'people',play:'games'})[name] || name;
    document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === '#'+top ? a.setAttribute('aria-current','page') : a.removeAttribute('aria-current'));
    scrollTo(0,0);
  }
  const go = h => { location.hash = h; };
  return {SITE,pages,eras,era,songs,projects,byId,line,people,index,prods,esc,slug,norm,short,date,time,rng,today,store,sleeve,paint,row,versions,page,route,go,MON};
})();
W.index(W.songs);
