// Home, eras, people, songs and search.
(() => {
  const {esc, sleeve, row, era, date, time, heart} = W;
  const years = n => { const y = Math.floor(n/365), m = Math.round((n%365)/30.4); return [y && `${y} year${y>1?'s':''}`, m && `${m} month${m>1?'s':''}`].filter(Boolean).join(', ') || `${n} day${n===1?'':'s'}`; };
  const day = d => Date.UTC(+d.slice(0,4), d.slice(4,6)-1, +d.slice(6,8)) / 864e5;
  const waited = s => s.rec.length === 8 && s.rel.length === 8 && s.rel >= s.rec ? day(s.rel) - day(s.rec) : null;
  const isOut = s => s.status === 'released';
  const LABEL = {released:'Released', unreleased:'Unreleased'};
  const full = () => !!W.comp.connected, accent = s => full() ? !isOut(s) : s.rel > '20191208';

  // ---- Home: his whole recorded life as one waveform ----
  let pick = null, lucky = true; // the song in the band, remembered between visits. lucky: it was drawn at random
  const draft = L => { const p = full() ? L.filter(best) : L; return (p.length ? p : L)[Math.floor(Math.random()*(p.length || L.length))]; };
  W.page('home', {grows:true, render(root) {
    let at;
    const L = W.line, md = W.today().slice(4); if (!L.includes(pick)) { pick = draft(L); lucky = true; } at = L.indexOf(pick);
    root.innerHTML = `<section class="tape">
      <div class="band now"><a id="t-art" tabindex="-1" aria-hidden="true"></a><div><p class="kicker" id="t-kick"></p><h1 id="t-title"></h1><p id="t-meta"></p><p id="t-era"></p>
      <div class="acts"><button class="btn" id="t-play" type="button" hidden>Play</button><button class="btn alt" id="t-any" type="button">Another one</button><a class="btn alt" id="t-open">Song page</a><span id="t-save"></span><span class="step"><button class="btn alt" id="t-prev" type="button" aria-label="Song before">Back</button><button class="btn alt" id="t-next" type="button" aria-label="Song after">Next</button></span></div></div></div>
      <div class="wave" id="wave" role="slider" tabindex="0" aria-label="Songs in the order he recorded them" aria-valuemin="1" aria-valuemax="${L.length}"><canvas id="wave-c"></canvas><i id="head"></i></div>
      <p class="key">${L.length.toLocaleString()} ${full() ? '' : 'official '}songs in the order he recorded them. Taller means longer, and red means ${full() ? 'it was never officially released' : 'it came out after he passed'}. Drag across. <b id="full-note">${W.full?.note() || ''}</b></p>
    </section>
    ${newest().length ? `<section id="fresh"><div class="sh"><h2>Newest leaks</h2><a href="#leaks">See all leaks</a></div><div class="cols">${newest().map(x => fileRow(x, dayOf(x.added))).join('')}</div></section>` : ''}
    <div class="two">
      <section id="day"></section>
      <section><h2>Longest in the vault</h2><p class="sub">Recorded, then held the longest before release.</p><div id="vault"></div></section>
    </div>`;
    const $ = id => root.querySelector('#'+id), wave = $('wave'), cv = $('wave-c'), cx = cv.getContext('2d'), head = $('head');
    let w = 0, h = 0, drawn = '';
    function draw() { // full redraw only when size or colour changes
      const e = era(L[at].recEra), key = w+'x'+h+e.code+L.length+document.documentElement.dataset.theme; if (key === drawn || !w) return; drawn = key;
      const dpr = Math.min(devicePixelRatio||1, 2), ph = h - 26, k = Math.max(1, Math.ceil(2.6*L.length/w)), step = w / L.length, bw = Math.max(1, step*k*.62);
      if (cv.width !== Math.round(w*dpr) || cv.height !== Math.round(h*dpr)) { cv.width = Math.round(w*dpr); cv.height = Math.round(h*dpr); }
      cx.setTransform(dpr,0,0,dpr,0,0); cx.clearRect(0,0,w,h);
      const css = getComputedStyle(wave), ink = css.getPropertyValue('--wave'), hot = css.getPropertyValue('--hot'), word = css.getPropertyValue('--soft'); cx.font = '600 15px Atkinson, sans-serif'; let y = '', lastX = -99;
      for (let i = 0; i < L.length; i += k) { const g = L.slice(i, i+k), s = g[0], x = i*step, len = Math.max(...g.map(o => o.len)), bh = Math.max(6, Math.min(1, (len-10)/335)*ph);
        cx.fillStyle = g.filter(accent).length*2 > g.length ? hot : ink; cx.globalAlpha = s.recEra === e.code ? 1 : .5;
        cx.fillRect(x, (ph-bh)/2, bw, bh);
        const yr = s.rec.slice(0,4); if (yr && yr > y) { y = yr; if (x - lastX > 38) { cx.globalAlpha = 1; cx.fillStyle = word; cx.fillText(yr, Math.min(x, w-34), h-5); lastX = x; } }
      } cx.globalAlpha = 1;
    }
    function show(i) {
      at = Math.max(0, Math.min(L.length-1, i)); const s = pick = L[at], e = era(s.recEra);
      draw(); head.style.transform = `translateX(${(at+.31)*w/L.length}px)`;
      $('t-kick').textContent = lucky ? 'Random song' : `Song ${(at+1).toLocaleString()} of ${L.length.toLocaleString()}`; $('t-save').innerHTML = heart(s); $('t-title').textContent = s.short; $('t-art').innerHTML = sleeve(s); $('t-art').href = $('t-open').href = '#song-'+s.id;
      $('t-meta').textContent = `${s.rec ? 'Recorded ' + date(s.rec) : 'From the ' + era(s.era).name + ' folder'}${s.prod.length ? ', produced by ' + s.prod.slice(0,3).join(', ') : ''}`;
      $('t-era').textContent = `${e.name} era, ${status(s)}`;
      $('t-play').hidden = !best(s);
      wave.setAttribute('aria-valuenow', at+1); wave.setAttribute('aria-valuetext', `${s.short}, ${s.rec ? date(s.rec) : e.name}`);
    }
    let raf = 0, px = 0, box = null;
    const move = x => { px = x; if (!raf) raf = requestAnimationFrame(() => { raf = 0; const i = Math.floor((px-box.left)/box.width*L.length); if (i !== at) { lucky = false; show(i); } }); };
    wave.onpointerdown = ev => { box = wave.getBoundingClientRect(); try { wave.setPointerCapture(ev.pointerId); } catch {} move(ev.clientX); };
    wave.onpointermove = ev => { if (box && ev.buttons) move(ev.clientX); };
    wave.onpointerup = wave.onpointercancel = () => { box = box && {left:box.left,width:box.width}; };
    wave.onkeydown = ev => { const k = {ArrowRight:1,ArrowLeft:-1,ArrowUp:1,ArrowDown:-1,PageUp:10,PageDown:-10,Home:-999,End:999}[ev.key]; if (k) { ev.preventDefault(); lucky = false; show(at+k); } };
    $('t-prev').onclick = () => { lucky = false; show(at-1); }; $('t-next').onclick = () => { lucky = false; show(at+1); };
    $('t-play').onclick = () => playSongs(L, L[at]);
    $('t-any').onclick = () => { lucky = true; show(L.indexOf(draft(L))); if (best(L[at])) playSongs(L, L[at]); };
    const ro = new ResizeObserver(() => { w = wave.clientWidth; h = wave.clientHeight; show(at); }); ro.observe(wave);
    document.fonts?.ready.then(() => { drawn = ''; if (root.contains(wave)) draw(); });

    // On this day, or the closest day that has something
    const ev = []; for (const s of W.all) { if (s.rec.length===8) ev.push([s.rec,'Recorded',s]); if (s.rel.length===8) ev.push([s.rel,'Released',s]);  }
    const doy = m => day('2024'+m), gap = m => (doy(m) - doy(md) + 366) % 366;
    let soon = 999; for (const [d] of ev) soon = Math.min(soon, gap(d.slice(4)));
    const hits = ev.filter(([d]) => gap(d.slice(4)) === soon), dd = hits[0]?.[0].slice(4);
    if (dd) $('day').innerHTML = `<h2>${soon ? 'Next up, ' : 'On this day, '}${W.MON[dd.slice(0,2)-1]} ${+dd.slice(2)}</h2><p class="sub">${soon ? 'Nothing is dated today, so here is the next date with something.' : 'What he was doing on today’s date.'}</p>` + hits.slice(0,8).map(([d,k,s]) => row(s, `${k} ${d.slice(0,4)}`)).join('');
    $('vault').innerHTML = W.all.filter(s => waited(s) != null).sort((a,b) => waited(b)-waited(a)).slice(0,6).map(s => row(s, years(waited(s)))).join('') || '<p>No song here has both dates yet.</p>';
    const relen = () => { drawn = ''; draw(); }; W.onlens?.add(relen); addEventListener('themechange', draw);
    return () => { W.onlens?.delete(relen); removeEventListener('themechange', draw); ro.disconnect(); cancelAnimationFrame(raf); };
  }});

  const status = s => isOut(s) ? (s.rel ? 'released ' + date(s.rel) : 'released') : 'unreleased';
  const NONE = {name:'Unreleased'};

  // ---- Songs: every one, only the rows on screen exist ----
  // Each file is its own row, with its version in the name. Without a comp the rows are the official songs.
  const ROW = 64, sf = W.store.get('songs2', {q:'', st:'', era:'', by:'era', kind:'song'}), abc = new Intl.Collator('en', {numeric:true, sensitivity:'base'});
  const KINDS = [['song','Songs'],['og','Original files'],['session','Studio sessions'],['inst','Instrumentals and stems'],['all','Every file']];
  let items = [], sorted = new Map();
  const restock = () => { sorted.clear(); freshest = null; items = full() ? W.comp.files.map(f => { const x = {f, s:f.song, t:f.label, era:f.era, out:!!f.out, kind:f.kind}; x.added = f.kind === 'song' && !f.out ? addedOf(x) : ''; return x; }) : W.all.map(s => ({s, t:s.title, era:s.era, out:true, kind:'song'})); };
  // The day each leak was added to the archive (leaks.js), matched by name inside its era, then by name alone
  let days; const addedOf = x => { if (!days) { days = new Map(); for (const l of (window.LEAKS||'').split('\n')) { const [t, e, d] = l.split('|'), k = W.norm(t||''); for (const i of [k+'|'+(W.eras[e-1]?.code||''), k]) if (!(days.get(i) >= d)) days.set(i, d); } } const k = W.norm(x.t); return days.get(k+'|'+x.era) || days.get(k) || ''; };
  const dayOf = d => d ? `${W.MON[+d.slice(4,6)-1].slice(0,3)} ${+d.slice(6)}, ${d.slice(0,4)}` : '';
  let freshest; const newest = () => { if (!full()) return []; if (!freshest) { const seen = new Set(); freshest = stockOf('song').filter(x => !x.out && x.added).sort((a, b) => a.added > b.added ? -1 : a.added < b.added ? 1 : 0).filter(x => !seen.has(x.s) && seen.add(x.s)).slice(0, 10); } return freshest; }; // one row per song
  const eraNo = Object.fromEntries(W.eras.map((e, i) => [e.code, i])), place = x => eraNo[x.era] ?? 99;
  const byEra = (a, b) => place(a)-place(b) || abc.compare(a.t, b.t);
  const stockOf = kind => { if (!items.length) restock(); if (!sorted.has(kind)) sorted.set(kind, items.filter(x => kind === 'all' || x.kind === kind).sort(byEra)); return sorted.get(kind); }; // sorted once, then kept
  const textOf = x => x.text ??= W.norm([x.t, ...(x.s ? [x.s.title, ...x.s.prod, ...(x.s.studios||[]), ...(x.s.eng||[]), ...(x.s.keys||[])] : [])].join(' '));
  const lenOf = x => x.f ? x.f.len || 0 : x.s.len;
  W.onfull?.add(restock);
  const fileRow = (x, right) => `<${x.s ? `a href="#song-${x.s.id}"` : 'div'} class="row">${sleeve(x.s || {id:'f-'+x.f.id, recEra:x.era || 'GBGR'}, x.f)}<span class="t"><b>${esc(x.t)}</b><small>${x.f?.ver ? `<span class="s-ver">${esc(x.f.ver)}, </span>` : ''}${esc(x.s?.prod.slice(0,3).join(', ') || (x.f ? x.f.dir.split('/').pop().replace(/^\d+\.\s*/,'') : 'Producer unknown'))}</small></span><span class="n">${right}</span></${x.s ? 'a' : 'div'}>`;
  const allSongs = sf, leakSet = Object.assign(W.store.get('leaks', {q:'', era:'', by:'added'}), {st:'un', kind:'song'});
  const listPage = leaks => root => {
    const sf = leaks ? leakSet : allSongs, opt = (v, t, c) => `<option value="${v}"${v===c?' selected':''}>${esc(t)}</option>`;
    root.innerHTML = `<div class="sh"><h1>${leaks ? 'Leaks' : 'Songs'}</h1><p id="s-n" role="status"></p></div><div class="sbar"><input class="field" id="s-q" type="search" placeholder="Song, producer, studio or engineer" aria-label="Find a song, producer, studio or engineer" value="${esc(sf.q)}">${leaks ? '' : `<select class="field" id="s-st" aria-label="Status">${[['','Released or not'],['released','Released'],['un','Unreleased']].map(o => opt(o[0],o[1],sf.st)).join('')}</select>`}<select class="field" id="s-era" aria-label="Era">${opt('','Every era',sf.era)}${W.eras.map(e => opt(e.code,e.name,sf.era)).join('')}</select>${full() && !leaks ? `<select class="field" id="s-kind" aria-label="Kind of file">${KINDS.map(o => opt(o[0],o[1],sf.kind)).join('')}</select>` : ''}<select class="field" id="s-by" aria-label="Sort">${[...(leaks ? [['added','Newest leak']] : []),['era','By era, A to Z'],['rec','Recorded, oldest first'],...(leaks ? [] : [['new','Newest release']]),['az','A to Z'],['len','Longest first']].map(o => opt(o[0],o[1],sf.by)).join('')}</select></div><p><b id="full-note">${W.full.note()}</b>${W.comp.connected ? '' : ' <a href="#connect">Connect your comp</a> to see every song.'}</p>${full() ? '<div class="acts" style="margin-bottom:14px"><button class="btn" type="button" id="s-play">Play this list</button></div>' : ''}<div id="s-list"></div>`;
    const $ = i => root.querySelector('#'+i), box = $('s-list'); let L = [], from = -1, to = -1, raf = 0;
    const pad = d => (d||'').padEnd(8,'0'), last = s => pad(s.rel||s.sur), recOf = x => x.s?.rec || '', lastOf = x => x.out && x.s ? last(x.s) : '', sorts = {added:(a,b) => a.added > b.added ? -1 : a.added < b.added ? 1 : byEra(a,b), rec:(a,b) => !recOf(a)-!recOf(b) || (pad(recOf(a)) < pad(recOf(b)) ? -1 : pad(recOf(a)) > pad(recOf(b)) ? 1 : byEra(a,b)), new:(a,b) => lastOf(a) > lastOf(b) ? -1 : lastOf(a) < lastOf(b) ? 1 : byEra(a,b), az:(a,b) => abc.compare(a.t, b.t), len:(a,b) => lenOf(b)-lenOf(a)};
    const right = x => `${x.kind === 'song' ? `<span class="st">${leaks ? dayOf(x.added) : x.out ? 'Released' : 'Unreleased'}</span> ${x.f?.est ? 'About ' : ''}${time(lenOf(x))}` : mb(x.f.size)}`;
    const line = (x, i) => x.head ? `<h2 class="s-era">${esc(x.head)} <small>${x.n.toLocaleString()}</small></h2>` : fileRow(x, right(x)) + (x.f && PLAY.test(x.f.name) ? `<button type="button" class="s-go" data-i="${i}" aria-label="Play ${esc(x.t)}"></button>` : '') + (x.s && x.f ? heart(x.s) : '');
    function view() { raf = 0; const y = Math.max(0, -box.getBoundingClientRect().top), v0 = Math.floor(y/ROW), v1 = Math.min(L.length, Math.ceil((y+innerHeight)/ROW)); if (from >= 0 && v0 >= from && v1 <= to) return; const a = Math.max(0, v0-8), b = Math.min(L.length, v1+8), html = (i, j) => L.slice(i, j).map((x, n) => `<div style="transform:translateY(${(i+n)*ROW}px)">${line(x, i+n)}</div>`).join('');
      if (from < 0 || a >= to || b <= from) box.innerHTML = html(a, b); // otherwise keep the rows that stay and only draw the new ones
      else { for (let i = from; i < a; i++) box.firstChild.remove(); for (let i = to; i > b; i--) box.lastChild.remove(); if (a < from) box.insertAdjacentHTML('afterbegin', html(a, from)); if (b > to) box.insertAdjacentHTML('beforeend', html(to, b)); }
      from = a; to = b; }
    function run() { const ws = W.norm(sf.q).split(' ').filter(Boolean); const all0 = stockOf(full() ? sf.kind : 'song'), from0 = leaks ? all0.filter(x => !x.out) : all0; L = from0.filter(x => (!sf.st || x.out === (sf.st !== 'un')) && (!sf.era || x.era === sf.era) && (!ws.length || ws.every(w => textOf(x).includes(w)))); const n = L.length;
      if (sf.by !== 'era') L.sort(sorts[sf.by]); else { const g = []; let e = null, h; for (const x of L) { if (x.era !== e) { e = x.era; g.push(h = {head:W.eras[eraNo[e]]?.name || 'No era', n:0}); } h.n++; g.push(x); } L = g; }
      box.style.height = L.length*ROW + 'px'; $('s-n').textContent = n ? (n === from0.length ? n.toLocaleString() : `${n.toLocaleString()} of ${from0.length.toLocaleString()}`) + (full() ? ' files' : ' songs') : 'Nothing matches. Clear a filter or try one word from the title.'; from = -1; view(); W.store.set(leaks ? 'leaks' : 'songs2', sf); }
    if ($('s-play')) $('s-play').onclick = () => playFiles(L);
    box.onclick = ev => { const b = ev.target.closest('.s-go'); if (b) playFiles(L, L[b.dataset.i]); };
    W.onlens?.add(run);
    const sc = () => { if (!raf) raf = requestAnimationFrame(view); };
    $('s-q').oninput = e => { sf.q = e.target.value; run(); }; [['s-st','st'],['s-era','era'],['s-by','by'],['s-kind','kind']].filter(([i]) => $(i)).forEach(([i,k]) => { $(i).onchange = e => { sf[k] = e.target.value; run(); }; });
    addEventListener('scroll', sc, {passive:true}); addEventListener('resize', sc); addEventListener('settled', view); run();
    return () => { W.onlens?.delete(run); removeEventListener('scroll', sc); removeEventListener('resize', sc); removeEventListener('settled', view); cancelAnimationFrame(raf); };
  };
  W.page('songs', {grows:true, title:'Songs', render:listPage(false)}); W.page('leaks', {grows:true, title:'Leaks', render:listPage(true)});

  // ---- Albums ----
  const onAlbum = p => W.all.filter(s => s.project === p), albums = () => W.projects.filter(p => p.rel).map(p => [p, onAlbum(p)]).filter(x => x[1].length);
  const coverOf = l => sleeve(l.find(s => W.cover?.(s)) || l[0]), tile = (href, art, t, sub) => `<a href="${href}">${art}<b>${esc(t)}</b><small>${sub}</small></a>`;
  W.page('albums', {grows:true, title:'Albums', render(root) {
    const singles = W.all.filter(s => isOut(s) && s.project.slug === 'singles-and-features').sort((a, b) => a.rel > b.rel ? -1 : 1);
    root.innerHTML = `<div class="stack"><div class="top"><h1>Albums</h1></div><div class="tiles">${albums().sort((a, b) => a[0].rel > b[0].rel ? -1 : 1).map(([p, l]) => tile('#album-'+p.slug, coverOf(l), p.name, `${p.rel.slice(0,4)}, ${l.length} song${l.length > 1 ? 's' : ''}`)).join('')}</div>
      ${singles.length ? `<section><h2>Singles and features</h2><div class="tiles small">${singles.map(s => tile('#song-'+s.id, sleeve(s), s.short, s.rel.slice(0,4))).join('')}</div></section>` : ''}</div>`;
  }});
  const albumAt = a => W.projects.find(p => p.slug === a && p.rel);
  W.page('album', {grows:true, title:a => albumAt(a)?.name || 'Album', render(root, a) {
    const p = albumAt(a), l = p ? onAlbum(p) : []; if (!l.length) { root.innerHTML = '<h1>That album isn’t here</h1><p><a href="#albums">See every album</a></p>'; return; }
    const min = Math.round(l.reduce((n, s) => n + (s.len||0), 0)/60);
    root.innerHTML = `<div class="stack"><div class="band song"><div class="art">${coverOf(l)}</div><div class="top"><p class="kicker">Album</p><h1>${esc(p.name)}</h1><p>${date(p.rel)}, ${l.length} song${l.length > 1 ? 's' : ''}, ${min} min</p><div class="acts">${l.some(best) ? '<button class="btn" type="button" id="a-play">Play album</button>' : ''}<a class="btn alt" href="#era-${era(p.era).slug}">${esc(era(p.era).name)} era</a></div></div></div><div class="list">${l.map(s => row(s)).join('')}</div></div>`;
    const b = root.querySelector('#a-play'); if (b) b.onclick = () => playSongs(l);
  }});

  // ---- Saved ----
  W.page('saved', {grows:true, title:'Saved', render(root) {
    const l = W.saved().map(id => W.byId.get(id)).filter(Boolean);
    root.innerHTML = l.length ? `<div class="sh"><h1>Saved</h1><p>${l.length.toLocaleString()} song${l.length > 1 ? 's' : ''}</p></div>${l.some(best) ? '<div class="acts"><button class="btn" type="button" id="v-play">Play saved songs</button></div>' : ''}<div class="list hearts">${l.map(s => `<div>${row(s)}${heart(s)}</div>`).join('')}</div>` : '<div class="stack"><div class="top"><h1>Nothing saved yet</h1><p>Press the heart on any song to keep it here.</p><div class="acts"><a class="btn" href="#songs">See the songs</a></div></div></div>';
    const b = root.querySelector('#v-play'); if (b) b.onclick = () => playSongs(l);
  }});

  // A long list in blocks of 24, so the browser only lays out the blocks near the screen
  const blocks = rows => { let h = ''; for (let i = 0; i < rows.length; i += 24) h += `<div class="cols block" style="--k:${Math.min(24, rows.length-i)}">${rows.slice(i, i+24).join('')}</div>`; return h; };

  // ---- Eras ----
  const inEra = e => W.all.filter(s => s.era === e.code);
  const span = e => `${date(e.from)} to ${e.to ? date(e.to) : 'now'}`;
  W.page('eras', {grows:true, title:'Eras', render(root) {
    root.innerHTML = `<h1>Eleven eras</h1><div class="eras">${W.eras.map(e => `<a href="#era-${e.slug}" style="background:${e.bg};color:${e.ink}"><h2>${esc(e.name)}</h2><p>${esc(e.note)}</p><span>${span(e)}</span><b style="color:${e.hot}">${full() ? stockOf('song').filter(x => x.era === e.code).length.toLocaleString() + ' files' : inEra(e).length + ' songs'}</b></a>`).join('')}</div>`;
  }});
  const find = a => W.eras.find(e => e.slug === a) || W.eras[6];
  W.page('era', {grows:true, title:a => find(a).name, render(root, a) {
    const e = find(a), i = W.eras.indexOf(e); const g = new Map(), list = stockOf('song').filter(x => x.era === e.code);
    for (const x of list) { const pn = !x.out ? NONE : x.s?.project?.name ? x.s.project : {name:'Released'}, k = pn.name; if (!g.has(k)) g.set(k, [pn, []]); g.get(k)[1].push(x); } // files are already A to Z
    const link = (x, t) => x ? `<a class="btn alt" href="#era-${x.slug}">${t}: ${esc(x.name)}</a>` : '';
    root.innerHTML = `<div class="stack"><div class="band" style="${W.colors(e)}"><div class="top"><p class="kicker">Era</p><h1>${esc(e.name)}</h1><p>${esc(e.note)}</p><p>${span(e)}</p>${full() && g.size ? '<div class="acts"><button class="btn" type="button" id="e-play">Play this era</button></div>' : ''}</div></div>${[...g.values()].sort((a, b) => (a[0] === NONE)-(b[0] === NONE)).map(([p,l]) => `<section><h2>${esc(p.name)}</h2>${p.rel ? `<p class="sub">${date(p.rel)}</p>` : ''}${blocks(l.map(x => fileRow(x, (x.f?.est ? 'About ' : '') + time(lenOf(x)))))}</section>`).join('')}<div class="acts">${link(W.eras[i-1],'Before')}${link(W.eras[i+1],'After')}</div></div>`;
    const eb = root.querySelector('#e-play'); if (eb) eb.onclick = () => playFiles(list);
  }});

  // ---- People ----
  let folks; const sortFolks = () => { folks = [...W.people.values()].sort((a,b) => b.songs.length - a.songs.length || a.name.localeCompare(b.name)); }; sortFolks();
  W.page('people', {grows:true, title:'People', render(root) {
    if (!folks.length) { root.innerHTML = '<h1>People</h1><p>None of these songs has a known producer yet.</p>'; return; }
    const known = W.all.filter(s => s.prod.length).length, top = folks.slice(0,20), rest = folks.slice(20), max = top[0].songs.length;
    root.innerHTML = `<div class="stack"><div class="top"><h1>${esc(top[0].name)} produced ${max} ${full() ? `song${max > 1 ? 's' : ''} in your comp` : 'of his official songs'}</h1><p>${full() ? `Producers are known for ${known.toLocaleString()} of your ${W.all.length.toLocaleString()} songs, and only those are counted here.` : `That is ${Math.round(max/W.all.length*100)} in every 100. Here is everyone else who made the beats.`}</p></div>
      <div class="bars">${top.map(p => `<a href="#person-${p.id}"><span>${esc(p.name)}</span><i style="width:${p.songs.length/max*100}%"></i><b>${p.songs.length}</b></a>`).join('')}</div>
      ${rest.length ? `<section><h2>${rest.length} more producers</h2><p class="names">${rest.map(p => `<a href="#person-${p.id}">${esc(p.name)}</a>`).join('')}</p></section>` : ''}</div>`;
  }});
  const who = a => folks.find(p => p.id === a);
  W.page('person', {grows:true, title:a => who(a)?.name || 'People', render(root, a) {
    const p = who(a); if (!p) { root.innerHTML = '<h1>No producer by that name</h1><p><a href="#people">See everyone</a></p>'; return; }
    const l = [...p.songs].sort((x,y) => (x.rec||x.rel) < (y.rec||y.rel) ? -1 : 1);
    const mates = {}; l.forEach(s => s.prod.forEach(n => { if (n !== p.name) mates[n] = (mates[n]||0)+1; }));
    const m = Object.entries(mates).sort((x,y) => y[1]-x[1]).slice(0,8);
    root.innerHTML = `<div class="stack"><div class="top"><h1>${esc(p.name)}</h1><p>${l.length} song${l.length>1?'s':''} with Juice WRLD, in the order they were recorded.</p></div><div class="cols">${l.map(s => row(s, (s.rec||s.rel).slice(0,4))).join('')}</div>${m.length ? `<section><h2>Worked alongside</h2><p class="names">${m.map(([n,k]) => `<a href="#person-${W.slug(n)}">${esc(n)} (${k})</a>`).join('')}</p></section>` : ''}</div>`;
  }});

  // ---- Files from the comp, on each song page ----
  const mb = n => n > 1e9 ? (n/1e9).toFixed(1)+' GB' : Math.max(1,Math.round(n/1e6))+' MB', PLAY = /\.(mp3|wav|m4a|flac|ogg|opus|aiff?)$/i;
  const GROUPS = [['song','Versions'],['og','Original files'],['session','Studio sessions'],['inst','Loops and stems']];
  const track = f => ({id:f.id, title:f.label, sub:f.dir.split('/').pop().replace(/^\d+\.\s*/,''), song:f.song, cf:f, ext:f.name.split('.').pop().toLowerCase(), load:(p, part) => W.comp.load(f, p, part)});
  const best = s => (s.files||[]).filter(f => f.kind === 'song' && PLAY.test(f.name)).sort((a,b) => (b.out||0)-(a.out||0) || /extended/i.test(a.ver)-/extended/i.test(b.ver) || (b.ver||'').localeCompare(a.ver||'','en',{numeric:true}))[0] || (s.files||[]).find(f => PLAY.test(f.name));
  function playSongs(songs, from) { // plays the best version of each, starting at one of them
    const l = songs.map(s => [s, best(s)]).filter(x => x[1]); if (!l.length) return false;
    W.player?.play(l.map(x => track(x[1])), from ? Math.max(0, l.findIndex(x => x[0] === from)) : 0); return true;
  }
  function playFiles(l, from) { const p = l.filter(x => x.f && PLAY.test(x.f.name)); if (p.length) W.player?.play(p.map(x => track(x.f)), from ? Math.max(0, p.indexOf(from)) : 0); }
  W.best = best; W.playSongs = playSongs; W.playable = s => !!best(s);
  function fileList(s) { return GROUPS.map(([k,t]) => { const l = (s.files||[]).filter(f => f.kind === k); return l.length ? `<section><h2>${t}</h2><ul class="vers">${l.map(f => `<li>${k === 'song' ? `<b class="v-art">${sleeve(s, f)}<span>${esc(f.label)}</span></b>` : `<b>${esc(f.label)}</b>`}<span>${esc(f.dir.split('/').slice(k==='inst'?-2:-1)[0].replace(/^\d+\.\s*/,''))}</span><span>${mb(f.size)}</span><button class="btn alt" type="button" data-f="${f.id}">${PLAY.test(f.name) ? 'Play' : 'Save'}</button></li>`).join('')}</ul></section>` : ''; }).join(''); }
  function onFile(s, root) { root.onclick = async ev => { const b = ev.target.closest('[data-f]'); if (!b) return; const f = s.files.find(x => x.id === b.dataset.f);
      if (PLAY.test(f.name)) { const l = s.files.filter(x => x.kind === f.kind && PLAY.test(x.name)); W.player?.play(l.map(track), l.indexOf(f)); return; }
      b.disabled = true; try { const u = URL.createObjectURL(await W.comp.load(f, p => { b.textContent = Math.round(p*100)+'%'; })), a = document.createElement('a'); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 6e4); b.textContent = 'Saved'; } catch { b.textContent = 'Try again'; } b.disabled = false; }; }

  // ---- Connect ----
  const missing = () => { const l = W.known.filter(s => !s.files?.length); return l.length ? `<section><h2>${l.length} official song${l.length > 1 ? 's' : ''} not found in your comp</h2><p class="sub">Left out of the site. If you do have one, its file name didn’t match.</p><p class="names">${l.map(s => `<a href="#song-${s.id}">${esc(s.short)}</a>`).join('')}</p></section>` : ''; };
  W.page('connect', {title:'Connect my comp', render(root) {
    const C = W.comp, on = C.connected;
    root.innerHTML = `<div class="stack"><div class="top"><h1>${on ? 'Your comp is connected' : 'Connect my comp'}</h1><p>${on ? `${C.files.length.toLocaleString()} files and ${W.all.length.toLocaleString()} songs. New uploads to Filen show up here by themselves.` : 'Paste the Filen link to your compilation folder. You only do this once on each device.'}</p></div>
      <form id="c-form"><label for="c-link">${on ? 'Use a different link' : 'Filen folder link'}</label><div class="acts"><input class="field" id="c-link" type="password" autocomplete="off" placeholder="https://app.filen.io/#/f/..."><button class="btn" type="submit">Connect</button></div><p id="c-msg" role="status"></p></form>
      <p>The link is saved on this device only. Files go from Filen straight to your browser.</p>${on ? '<div class="acts"><a class="btn" href="#songs">See the songs</a><button class="btn alt" type="button" id="c-off">Remove from this device</button></div>' : ''}${on ? missing() : ''}</div>`;
    root.querySelector('#c-off')?.addEventListener('click', C.forget);
    root.querySelector('#c-form').onsubmit = async ev => { ev.preventDefault(); const b = ev.target.querySelector('button'), m = root.querySelector('#c-msg'); b.disabled = true; m.insertAdjacentHTML('afterend', Feel.LOOK); try { await C.connect(root.querySelector('#c-link').value); await Feel.lookDone(); if (W.now === 'connect') W.go('songs'); } catch (e) { root.querySelector('.look')?.remove(); m.textContent = e.message; b.disabled = false; } };
  }});

  // ---- Song ----
  W.page('song', {grows:true, title:a => W.byId.get(a)?.short || 'Song', render(root, a) {
    const s = W.byId.get(a); if (!s) { root.innerHTML = '<h1>That song isn’t here</h1><p>Press Search and try part of the title.</p>'; return; }
    const e = era(s.recEra), n = waited(s), q = encodeURIComponent('Juice WRLD ' + s.short), i = W.line.indexOf(s);
    const near = i < 0 ? [] : W.line.slice(Math.max(0,i-3), i+4).filter(x => x !== s);
    if (s.est) W.comp.measure?.(s).then(ok => { const d = root.querySelector('#s-len'); if (ok && d && W.byId.get(a) === s && location.hash === '#song-' + a) d.textContent = time(s.len); });
    const f = (k, v) => v ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : '';
    root.innerHTML = `<div class="stack"><div class="band song"><div class="art">${sleeve(s)}</div><div class="top"><p class="kicker">${isOut(s) ? 'Released' : 'Leak'}</p><h1>${esc(s.title)}</h1>
      <p>${n == null ? esc(status(s)[0].toUpperCase() + status(s).slice(1)) + '.' : n === 0 ? 'Recorded and released the same day.' : `He recorded it ${years(n)} before it came out.`}</p>
      <div class="acts"><button class="btn" id="play" type="button" hidden>Play</button><button class="btn alt" id="mine" type="button" hidden>Play from my files</button>${!isOut(s) ? '' : `<a class="btn${best(s) ? ' alt' : ''}" href="https://open.spotify.com/search/${q}" target="_blank" rel="noopener">Spotify</a><a class="btn alt" href="https://music.apple.com/us/search?term=${q}" target="_blank" rel="noopener">Apple Music</a><a class="btn alt" href="https://www.youtube.com/results?search_query=${q}" target="_blank" rel="noopener">YouTube</a>`}${heart(s)}</div></div></div>
      <dl>${f('Recorded', s.rec && date(s.rec))}${f('Released', s.rel && date(s.rel))}${f('Recorded in', `<a href="#era-${e.slug}">${esc(e.name)}</a>`)}${f('Came out on', s.project.rel && s.project.slug ? `<a href="#album-${s.project.slug}">${esc(s.project.name)}</a>` : esc(s.project.name))}${f('Studio', esc((s.studios||[]).join(' and ')))}${f('Engineer', esc((s.eng||[]).join(', ')))}${f('Length', s.len && `<span id="s-len">${s.est ? 'About ' : ''}${time(s.len)}</span>`)}${f('Tempo', s.bpm ? s.bpm + ' BPM' : '')}${f('Produced by', s.prod.map(p => `<a href="#person-${W.slug(p)}">${esc(p)}</a>`).join(', '))}</dl>
      ${fileList(s)}
      ${near.length ? `<section><h2>Recorded around the same time</h2><div class="cols">${near.map(x => row(x, x.rec ? date(x.rec) : time(x.len))).join('')}</div></section>` : ''}</div>`;
    const b = root.querySelector('#mine'), sync = () => { b.hidden = !W.files?.has?.(s); }; sync(); W.files?.onchange?.add(sync); b.onclick = () => W.files.playSong(s); onFile(s, root); const pb = root.querySelector('#play'), bf = best(s); if (bf) { pb.hidden = false; pb.onclick = () => W.player?.play([track(bf)], 0); }
    return () => { root.onclick = null; W.files?.onchange?.delete(sync); };
  }});

  // ---- Search ----
  const d = document.getElementById('find'), inp = document.getElementById('find-q'), hits = document.getElementById('find-hits');
  let index; const reindex = () => { sortFolks(); index = [...W.all.map(s => ({k:[W.norm(s.title), ...(s.keys||[])].join(' '), h:() => row(s, isOut(s) ? (s.rel||s.rec).slice(0,4) : LABEL[s.status]), r:isOut(s)?0:.5})),
    ...W.eras.map(e => ({k:W.norm(e.name), h:() => `<a class="row plain" href="#era-${e.slug}"><b>${esc(e.name)}</b><span class="n">Era</span></a>`, r:0})),
    ...folks.map(p => ({k:W.norm(p.name), h:() => `<a class="row plain" href="#person-${p.id}"><b>${esc(p.name)}</b><span class="n">${p.songs.length} song${p.songs.length>1?'s':''}</span></a>`, r:1}))]; }; reindex(); W.onfull?.add(reindex);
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
