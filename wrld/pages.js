// Home, eras, people, songs and search.
(() => {
  const {esc, sleeve, row, era, date, time, paint} = W;
  const years = n => { const y = Math.floor(n/365), m = Math.round((n%365)/30.4); return [y && `${y} year${y>1?'s':''}`, m && `${m} month${m>1?'s':''}`].filter(Boolean).join(', ') || `${n} day${n===1?'':'s'}`; };
  const day = d => Date.UTC(+d.slice(0,4), d.slice(4,6)-1, +d.slice(6,8)) / 864e5;
  const waited = s => s.rec.length === 8 && s.rel.length === 8 && s.rel >= s.rec ? day(s.rel) - day(s.rec) : null;
  const relAfter = s => s.rel > '20191208';

  // ---- Home: his whole recorded life as one waveform ----
  let at = null; // remembered between visits to the page
  W.page('home', {render(root) {
    const L = W.line, md = W.today().slice(4);
    if (at == null) { const hit = L.findIndex(s => s.rec.slice(4) === md); at = hit >= 0 ? hit : L.findIndex(s => s.id === 'lean-wit-me'); }
    root.innerHTML = `<section class="tape">
      <div class="now"><a id="t-art" tabindex="-1" aria-hidden="true"></a><div><h1 id="t-title"></h1><p id="t-meta"></p><p id="t-era"></p>
      <div class="acts"><a class="btn" id="t-open">Open song</a><button class="btn alt" id="t-any" type="button">Random song</button></div></div></div>
      <div class="wave" id="wave" role="slider" tabindex="0" aria-label="Songs in the order he recorded them" aria-valuemin="1" aria-valuemax="${L.length}"><canvas id="wave-c"></canvas><i id="head"></i></div>
      <p class="key">${L.length} official songs in the order he recorded them. Taller means longer, and the accent colour means it came out after he passed. Drag across.</p>
    </section>
    <div class="two">
      <section id="day"></section>
      <section><h2>Longest in the vault</h2><p class="sub">Recorded, then held the longest before release.</p><div id="vault"></div></section>
    </div>`;
    const $ = id => root.querySelector('#'+id), wave = $('wave'), cv = $('wave-c'), cx = cv.getContext('2d'), head = $('head');
    let w = 0, h = 0, drawn = '';
    function draw() { // full redraw only when size or colour changes
      const e = era(L[at].recEra), key = w+'x'+h+e.code; if (key === drawn || !w) return; drawn = key;
      const dpr = Math.min(devicePixelRatio||1, 2), ph = h - 26, step = w / L.length, bw = Math.max(1, step*.62);
      if (cv.width !== Math.round(w*dpr) || cv.height !== Math.round(h*dpr)) { cv.width = Math.round(w*dpr); cv.height = Math.round(h*dpr); }
      cx.setTransform(dpr,0,0,dpr,0,0); cx.clearRect(0,0,w,h);
      cx.font = '600 14px Onest, sans-serif'; let y = '', lastX = -99;
      L.forEach((s,i) => { const x = i*step, bh = Math.max(6, (s.len-10)/335*ph);
        cx.fillStyle = relAfter(s) ? e.hot : e.ink; cx.globalAlpha = s.recEra === e.code ? 1 : .58;
        cx.fillRect(x, (ph-bh)/2, bw, bh);
        const yr = s.rec.slice(0,4); if (yr !== y) { y = yr; if (x - lastX > 38) { cx.globalAlpha = 1; cx.fillStyle = e.ink; cx.fillText(yr, Math.min(x, w-34), h-5); lastX = x; } }
      }); cx.globalAlpha = 1;
    }
    function show(i) {
      at = Math.max(0, Math.min(L.length-1, i)); const s = L[at], e = era(s.recEra);
      paint(s.recEra); draw(); head.style.transform = `translateX(${(at+.31)*w/L.length}px)`;
      $('t-title').textContent = s.short; $('t-art').innerHTML = sleeve(s); $('t-art').href = $('t-open').href = '#song-'+s.id;
      $('t-meta').textContent = `Recorded ${date(s.rec)}${s.prod.length ? ', produced by ' + s.prod.slice(0,3).join(', ') : ''}`;
      $('t-era').textContent = `${e.name} era, ${s.rel ? 'released ' + date(s.rel) : 'release date unknown'}`;
      wave.setAttribute('aria-valuenow', at+1); wave.setAttribute('aria-valuetext', `${s.short}, ${date(s.rec)}`);
    }
    let raf = 0, px = 0, box = null;
    const move = x => { px = x; if (!raf) raf = requestAnimationFrame(() => { raf = 0; const i = Math.floor((px-box.left)/box.width*L.length); if (i !== at) show(i); }); };
    wave.onpointerdown = ev => { box = wave.getBoundingClientRect(); try { wave.setPointerCapture(ev.pointerId); } catch {} move(ev.clientX); };
    wave.onpointermove = ev => { if (box && ev.buttons) move(ev.clientX); };
    wave.onpointerup = wave.onpointercancel = () => { box = box && {left:box.left,width:box.width}; };
    wave.onkeydown = ev => { const k = {ArrowRight:1,ArrowLeft:-1,ArrowUp:1,ArrowDown:-1,PageUp:10,PageDown:-10,Home:-999,End:999}[ev.key]; if (k) { ev.preventDefault(); show(at+k); } };
    $('t-any').onclick = () => show(Math.floor(Math.random()*L.length));
    const ro = new ResizeObserver(() => { w = wave.clientWidth; h = wave.clientHeight; show(at); }); ro.observe(wave);
    document.fonts?.ready.then(() => { drawn = ''; if (root.contains(wave)) draw(); });

    // On this day, or the closest day that has something
    const ev = []; for (const s of W.songs) { if (s.rec.length===8) ev.push([s.rec,'Recorded',s]); if (s.rel.length===8) ev.push([s.rel,'Released',s]); }
    const doy = m => day('2024'+m), gap = m => (doy(m) - doy(md) + 366) % 366;
    let best = 999; for (const [d] of ev) best = Math.min(best, gap(d.slice(4)));
    const hits = ev.filter(([d]) => gap(d.slice(4)) === best), dd = hits[0][0].slice(4);
    $('day').innerHTML = `<h2>${best ? 'Next up, ' : 'On this day, '}${W.MON[dd.slice(0,2)-1]} ${+dd.slice(2)}</h2><p class="sub">${best ? 'Nothing official is dated today, so here is the next date with something.' : 'What he was doing on today’s date.'}</p>` + hits.slice(0,6).map(([d,k,s]) => row(s, `${k} ${d.slice(0,4)}`)).join('');
    $('vault').innerHTML = W.songs.filter(s => waited(s) != null).sort((a,b) => waited(b)-waited(a)).slice(0,6).map(s => row(s, years(waited(s)))).join('');
    return () => { ro.disconnect(); cancelAnimationFrame(raf); };
  }});

  // ---- Eras ----
  const inEra = e => W.songs.filter(s => s.era === e.code);
  const span = e => `${date(e.from)} to ${e.to ? date(e.to) : 'now'}`;
  W.page('eras', {title:'Eras', render(root) {
    paint('GBGR');
    root.innerHTML = `<h1>Eleven eras</h1><div class="eras">${W.eras.map(e => `<a href="#era-${e.slug}" style="background:${e.bg};color:${e.ink}"><h2>${esc(e.name)}</h2><p>${esc(e.note)}</p><span>${span(e)}</span><b style="color:${e.hot}">${inEra(e).length} songs</b></a>`).join('')}</div>`;
  }});
  const find = a => W.eras.find(e => e.slug === a) || W.eras[6];
  W.page('era', {title:a => find(a).name, render(root, a) {
    const e = find(a), i = W.eras.indexOf(e); paint(e.code); const g = new Map(); inEra(e).forEach(s => { if (!g.has(s.project)) g.set(s.project, []); g.get(s.project).push(s); });
    const link = (x, t) => x ? `<a class="btn alt" href="#era-${x.slug}">${t}: ${esc(x.name)}</a>` : '';
    root.innerHTML = `<div class="stack"><div class="top"><h1>${esc(e.name)}</h1><p>${esc(e.note)}</p><p>${span(e)}</p></div>${[...g].map(([p,l]) => `<section><h2>${esc(p.name)}</h2>${p.rel ? `<p class="sub">${date(p.rel)}</p>` : ''}<div class="cols">${l.map(s => row(s)).join('')}</div></section>`).join('')}<div class="acts">${link(W.eras[i-1],'Before')}${link(W.eras[i+1],'After')}</div></div>`;
  }});

  // ---- People ----
  const folks = [...W.people.values()].sort((a,b) => b.songs.length - a.songs.length || a.name.localeCompare(b.name));
  W.page('people', {title:'People', render(root) {
    paint('OUT'); const top = folks.slice(0,20), rest = folks.slice(20), max = top[0].songs.length;
    root.innerHTML = `<div class="stack"><div class="top"><h1>Nick Mira produced ${max} of his official songs</h1><p>That is ${Math.round(max/W.songs.length*100)} in every 100. Here is everyone else who made the beats.</p></div>
      <div class="bars">${top.map(p => `<a href="#person-${p.id}"><span>${esc(p.name)}</span><i style="width:${p.songs.length/max*100}%"></i><b>${p.songs.length}</b></a>`).join('')}</div>
      <section><h2>${rest.length} more producers</h2><p class="names">${rest.map(p => `<a href="#person-${p.id}">${esc(p.name)}</a>`).join('')}</p></section></div>`;
  }});
  const who = a => folks.find(p => p.id === a);
  W.page('person', {title:a => who(a)?.name || 'People', render(root, a) {
    const p = who(a); if (!p) { root.innerHTML = '<h1>No producer by that name</h1><p><a href="#people">See everyone</a></p>'; return; }
    const l = [...p.songs].sort((x,y) => (x.rec||x.rel) < (y.rec||y.rel) ? -1 : 1), c = {}; l.forEach(s => c[s.recEra] = (c[s.recEra]||0)+1);
    paint(Object.keys(c).sort((x,y) => c[y]-c[x])[0]);
    const mates = {}; l.forEach(s => s.prod.forEach(n => { if (n !== p.name) mates[n] = (mates[n]||0)+1; }));
    const m = Object.entries(mates).sort((x,y) => y[1]-x[1]).slice(0,8);
    root.innerHTML = `<div class="stack"><div class="top"><h1>${esc(p.name)}</h1><p>${l.length} official song${l.length>1?'s':''} with Juice WRLD, in the order they were recorded.</p></div><div class="cols">${l.map(s => row(s, (s.rec||s.rel).slice(0,4))).join('')}</div>${m.length ? `<section><h2>Worked alongside</h2><p class="names">${m.map(([n,k]) => `<a href="#person-${W.slug(n)}">${esc(n)} (${k})</a>`).join('')}</p></section>` : ''}</div>`;
  }});

  // ---- Song ----
  W.page('song', {title:a => W.byId.get(a)?.short || 'Song', render(root, a) {
    const s = W.byId.get(a); if (!s) { root.innerHTML = '<h1>That song isn’t here</h1><p>Press Search and try part of the title.</p>'; return; }
    paint(s.recEra); const e = era(s.recEra), n = waited(s), q = encodeURIComponent('Juice WRLD ' + s.short), i = W.line.indexOf(s);
    const near = i < 0 ? [] : W.line.slice(Math.max(0,i-3), i+4).filter(x => x !== s);
    const f = (k, v) => v ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : '';
    root.innerHTML = `<div class="stack"><div class="song"><div class="art">${sleeve(s)}</div><div class="top"><h1>${esc(s.title)}</h1>
      <p>${n == null ? '' : n === 0 ? 'Recorded and released the same day.' : `He recorded it ${years(n)} before it came out.`}</p>
      <div class="acts"><button class="btn" id="mine" type="button" hidden>Play from my files</button><a class="btn" href="https://open.spotify.com/search/${q}" target="_blank" rel="noopener">Spotify</a><a class="btn alt" href="https://music.apple.com/us/search?term=${q}" target="_blank" rel="noopener">Apple Music</a><a class="btn alt" href="https://www.youtube.com/results?search_query=${q}" target="_blank" rel="noopener">YouTube</a></div></div></div>
      <dl>${f('Recorded', date(s.rec))}${f('Released', date(s.rel))}${f('Recorded in', `<a href="#era-${e.slug}">${esc(e.name)}</a>`)}${f('Came out on', esc(s.project.name))}${f('Length', time(s.len))}${f('Tempo', s.bpm ? s.bpm + ' BPM' : '')}${f('Produced by', s.prod.map(p => `<a href="#person-${W.slug(p)}">${esc(p)}</a>`).join(', '))}</dl>
      ${near.length ? `<section><h2>Recorded around the same time</h2><div class="cols">${near.map(x => row(x, date(x.rec))).join('')}</div></section>` : ''}</div>`;
    const b = root.querySelector('#mine'), sync = () => { b.hidden = !W.files?.has?.(s); }; sync(); W.files?.onchange?.add(sync); b.onclick = () => W.files.playSong(s);
    return () => W.files?.onchange?.delete(sync);
  }});

  // ---- Search ----
  const d = document.getElementById('find'), inp = document.getElementById('find-q'), hits = document.getElementById('find-hits');
  const index = [...W.songs.map(s => ({k:W.norm(s.title), h:() => row(s, (s.rel||s.rec).slice(0,4)), r:0})),
    ...W.eras.map(e => ({k:W.norm(e.name), h:() => `<a class="row plain" href="#era-${e.slug}"><b>${esc(e.name)}</b><span class="n">Era</span></a>`, r:0})),
    ...folks.map(p => ({k:W.norm(p.name), h:() => `<a class="row plain" href="#person-${p.id}"><b>${esc(p.name)}</b><span class="n">${p.songs.length} song${p.songs.length>1?'s':''}</span></a>`, r:1}))];
  let on = 0;
  const mark = () => [...hits.querySelectorAll('a')].forEach((a,i) => { a.toggleAttribute('data-on', i===on); if (i===on) a.scrollIntoView({block:'nearest'}); });
  function search() {
    const q = W.norm(inp.value), ws = q.split(' ');
    const r = !q ? [] : index.map(x => ({x, s: !ws.every(w => x.k.includes(w)) ? 0 : x.k === q ? 9 : x.k.startsWith(q) ? 6 - x.r : (' '+x.k).includes(' '+q) ? 4 - x.r : 2 - x.r})).filter(o => o.s > 0).sort((a,b) => b.s-a.s).slice(0,12);
    hits.innerHTML = r.length ? r.map(o => o.x.h()).join('') : `<p class="none">${q ? 'Nothing matches that. Try one word from the title.' : 'Type part of a song, producer or era.'}</p>`; on = 0; mark();
  }
  const open = () => { if (!d.open) { inp.value = ''; search(); d.showModal(); inp.focus(); } };
  document.getElementById('find-open').onclick = open;
  inp.oninput = search;
  d.onkeydown = ev => { const n = hits.querySelectorAll('a').length; if (!n) return; if (ev.key==='ArrowDown'||ev.key==='ArrowUp') { ev.preventDefault(); on = (on + (ev.key==='ArrowDown'?1:-1) + n) % n; mark(); } else if (ev.key==='Enter') { ev.preventDefault(); hits.querySelectorAll('a')[on].click(); } };
  d.onclick = ev => { if (ev.target === d || ev.target.closest('a')) d.close(); };
  addEventListener('keydown', ev => { if ((ev.ctrlKey||ev.metaKey) && ev.key.toLowerCase()==='k') { ev.preventDefault(); open(); } });
})();
