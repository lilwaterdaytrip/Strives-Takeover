// How the app answers a touch, from the owner's "App feel kit". Timings and curves are the kit's own, so keep them.
// Two changes keep it from lagging: no blur or shadows, and pages move as pictures the browser takes (view transitions) instead of copies of the whole page.
window.Feel = (() => {
  const GLIDE = 'cubic-bezier(.32,.72,0,1)', SETTLE = 'cubic-bezier(.2,.8,.2,1)', html = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)');
  const calm = () => still.matches, page = document.getElementById('page'), esc = W.esc;
  const layer = (cls, css = '') => { const d = document.createElement('div'); d.className = cls; d.setAttribute('aria-hidden', 'true'); d.style.cssText = css; return d; };
  const play = (e, f, o) => e.animate(f, {fill:'both', ...o}).finished.catch(() => {});
  const buzz = (kind = 'tick') => navigator.vibrate?.({tick:8, hit:25, win:[20,40,60]}[kind]); // Android only: iPhone browsers ignore it
  let winning = false;

  /* ---------- every tap answers: a light click, a ring, and the icon's own move ---------- */
  const N = {transform:'none'}, nudge = x => [[N, {transform:`translateX(${x}px)`}, N], 260], spin = [[N, {transform:'rotate(230deg) scale(1.22)', offset:.6}, {transform:'rotate(360deg)'}], 420];
  const HOP = [[N, {transform:'translateY(-5px) scale(1.22) rotate(-9deg)', offset:.35}, {transform:'translateY(1px) scale(.95) rotate(4deg)', offset:.7}, N], 380];
  const MOVES = [['.f-prev', nudge(-6)], ['.f-next', nudge(6)], ['.theme,.f-repeat', spin], ['.f-shuffle', [[N, {transform:'rotate(-16deg) scale(1.1)', offset:.25}, {transform:'rotate(13deg) scale(1.1)', offset:.55}, {transform:'rotate(-5deg)', offset:.8}, N], 460]],
    ['.save', [[N, {transform:'scale(1.3,.7)', offset:.18}, {transform:'translateY(-5px) scale(1.15,1.4)', offset:.45}, {transform:'scale(1.12,.9)', offset:.75}, N], 460]]];
  const clear = c => /rgba\(0, 0, 0, 0\)|transparent/.test(c);
  document.addEventListener('click', ev => {
    const b = ev.target.closest('button,a.btn,nav a'); if (!b || b.disabled || winning) return;
    buzz(); if (calm()) return; const r = b.getBoundingClientRect(), st = getComputedStyle(b), edge = parseFloat(st.borderTopWidth) > 0 && !clear(st.borderTopColor), color = clear(st.backgroundColor) ? st.borderTopColor : st.backgroundColor;
    const ring = r.width >= 20 && r.height <= 130 && r.width < 420 && (edge || !clear(st.backgroundColor));
    requestAnimationFrame(() => { // after the button has done its job, which may swap its icon
      const icon = b.querySelector(':scope>svg'), [f, ms] = (MOVES.find(m => b.matches(m[0])) || [0, HOP])[1];
      if (icon) icon.animate(f, {duration:ms, easing:'ease-out'}); else if (b.matches('.s-go')) b.animate(f, {duration:ms, easing:'ease-out', pseudoElement:'::before'});
      if (!ring) return; const p = layer('ping', `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-color:${color}`); document.body.append(p);
      play(p, [{transform:'none', opacity:.85}, {transform:`scale(${1+18/r.width},${1+18/r.height})`, opacity:0}], {duration:340, easing:'cubic-bezier(.2,.7,.3,1)'}).then(() => p.remove());
    });
  }, true);

  /* ---------- pages: grow out of what was tapped, fold back into it, slide between tabs ---------- */
  history.scrollRestoration = 'manual';
  const trail = [], at = () => location.hash || '#home', tabs = [...document.querySelectorAll('nav a')]; let here = at(), tap = null, swiped = false, live = null;
  document.addEventListener('click', ev => { const a = ev.target.closest('a[href^="#"]'); if (!a || ev.ctrlKey || ev.metaKey || ev.shiftKey) return; tap = {nav:tabs.includes(a), i:tabs.indexOf(a), was:tabs.findIndex(t => t.hasAttribute('aria-current')), r:a.getBoundingClientRect(), when:performance.now()}; }, true);
  const inset = r => `inset(${Math.max(0, r.top)}px ${Math.max(0, innerWidth-r.right)}px ${Math.max(0, innerHeight-r.bottom)}px ${Math.max(0, r.left)}px)`, FULL = 'inset(0px 0px 0px 0px)';
  function travel() {
    const from = here, to = here = at(), t = tap && performance.now() - tap.when < 600 ? tap : null, last = trail.at(-1); tap = null; let kind = '', spot = t, y = 0;
    if (t) { trail.push({from, to, y:scrollY, ...t}); if (trail.length > 60) trail.shift(); kind = t.nav ? 'tab' : 'open'; }
    else if (last && last.from === to && last.to === from) { spot = trail.pop(); y = spot.y; kind = swiped ? 'swipe' : spot.nav ? 'tab' : 'back'; } // back to where he was, scrolled to the same place
    else trail.length = 0;
    swiped = false; const swap = () => { page.style.transform = page.style.opacity = ''; W.route(y); };
    if (!kind || calm() || document.hidden || !document.startViewTransition) return swap();
    html.dataset.vt = kind; const v = live = document.startViewTransition(swap), pic = (which, f, duration) => html.animate(f, {duration, easing:GLIDE, fill:'both', pseudoElement:`::view-transition-${which}(root)`});
    v.ready.then(() => {
      const on = spot.r.bottom > 0 && spot.r.top < innerHeight && spot.r.width;
      if (kind === 'tab') { const dir = Math.sign(spot.i - spot.was) * (t ? 1 : -1) || 1; pic('new', [{opacity:0, transform:`translateX(${dir*26}px)`}, {opacity:1, transform:'none'}], 240); }
      else if (kind === 'open') pic('new', on ? [{clipPath:inset(spot.r)}, {clipPath:FULL}] : [{opacity:0}, {opacity:1}], on ? 380 : 240);
      else if (kind === 'back') pic('old', on ? [{clipPath:FULL, opacity:1}, {clipPath:inset(spot.r), opacity:.35}] : [{opacity:1, transform:'none'}, {opacity:0, transform:'translateX(60px)'}], on ? 300 : 200);
      else pic('old', [{transform:'none', opacity:1}, {transform:`translateX(${innerWidth}px)`, opacity:.6}], 200);
    }).catch(() => {}); // a quicker second tap replaces it
    v.finished.catch(() => {}).then(() => { if (live === v) { live = null; delete html.dataset.vt; } });
  }

  /* ---------- swipe right to go back. touch-action in feel.css leaves up and down scrolling to the browser, so this never slows it ---------- */
  let s = null; const canBack = () => trail.length && trail.at(-1).to === here;
  page.addEventListener('pointerdown', ev => { s = null; if (ev.pointerType !== 'touch' || !ev.isPrimary || ev.clientX < 24 || winning || !canBack() || ev.target.closest('input,textarea,select,canvas,[role=slider],.g-grip')) return; s = {id:ev.pointerId, X:ev.clientX, Y:ev.clientY, x:0, t:performance.now(), on:false}; });
  addEventListener('pointermove', ev => {
    if (!s || ev.pointerId !== s.id) return; const x = ev.clientX - s.X, y = ev.clientY - s.Y;
    if (!s.on) { if (Math.abs(y) > 10 && Math.abs(y) > x) { s = null; return; } if (x < 12 || x < Math.abs(y)*1.6) return; s.on = true; }
    s.x = Math.max(0, x-12); if (!calm()) { page.style.transform = `translateX(${s.x}px)`; page.style.opacity = 1 - Math.min(.35, s.x/innerWidth*.5); }
  }, {passive:true});
  const lift = ev => {
    if (!s || ev.pointerId !== s.id) return; const {on, x, t} = s, v = x/(performance.now()-t); s = null; if (!on) return;
    const stop = e => { e.stopPropagation(); e.preventDefault(); }; addEventListener('click', stop, {capture:true, once:true}); setTimeout(() => removeEventListener('click', stop, true), 80); // lifting the finger must not press what is under it
    if (ev.type === 'pointerup' && canBack() && (x > innerWidth*.3 || x > 45 && v > .5)) { swiped = true; history.back(); return; }
    const from = {transform:page.style.transform || 'none', opacity:page.style.opacity || 1}; page.style.transform = page.style.opacity = ''; if (!calm()) page.animate([from, {transform:'none', opacity:1}], {duration:220, easing:GLIDE});
  };
  addEventListener('pointerup', lift); addEventListener('pointercancel', lift);

  /* ---------- numbers that roll like an odometer ---------- */
  function roll(el, to, delay = 0) {
    const from = el.dataset.now ?? el.textContent; to = String(to); el.dataset.now = to; if (from === to) return; if (!from || calm()) { el.textContent = to; return; }
    const val = t => +t.replace(/[^\d.]/g, '') || 0, up = val(to) >= val(from), old = from.padStart(to.length, ' ').slice(-to.length);
    el.innerHTML = [...to].map((c, i) => { if (!/\d/.test(c) || old[i] === c) return esc(c);
      const o = /\d/.test(old[i]) ? +old[i] : up ? 0 : 9, n = +c, steps = up ? (n-o+10)%10 : (o-n+10)%10, seq = Array.from({length:steps+1}, (_, k) => up ? (o+k)%10 : (o-k+10)%10); if (!up) seq.reverse();
      return `<span class="od" data-s="${steps}">${c}<i aria-hidden="true">${seq.map(x => `<b>${x}</b>`).join('')}</i></span>`; }).join('');
    Promise.all([...el.querySelectorAll('.od')].map((d, k) => { const h = 100*d.dataset.s/(+d.dataset.s+1); return d.lastChild.animate([{transform:`translateY(${up ? 0 : -h}%)`}, {transform:`translateY(${up ? -h : 0}%)`}], {duration:560+k*90, delay, easing:SETTLE, fill:'both'}).finished; }))
      .then(() => { if (el.dataset.now === to) el.textContent = to; }, () => {});
  }

  /* ---------- a cover flies in an arc to a total ---------- */
  function fly(a, art, to) {
    const z = 74, b = to.getBoundingClientRect(); if (calm() || !a.width || b.bottom < 0 || b.top > innerHeight) return false;
    const x0 = a.left+a.width/2-z/2, y0 = Math.max(40, Math.min(innerHeight-120, a.top+a.height/2-z/2)), x1 = b.left+b.width/2-z/2, y1 = b.top+b.height/2-z/2, cx = (x0+x1)/2+(x0 > x1 ? 70 : -70), cy = Math.max(y0, y1)+90, g = layer('fly'), n = 14;
    g.innerHTML = art; document.body.append(g);
    play(g, Array.from({length:n+1}, (_, i) => { const t = i/n, u = 1-t; return {transform:`translate(${u*u*x0+2*u*t*cx+t*t*x1}px,${u*u*y0+2*u*t*cy+t*t*y1}px) scale(${1-.72*t})`, opacity:t > .85 ? (1-t)/.15 : 1}; }), {duration:520, easing:'cubic-bezier(.45,.05,.55,.95)'}).then(() => g.remove());
    return true;
  }

  let timer;
  function toast(msg, undo) {
    document.querySelector('.toast')?.remove(); clearTimeout(timer); const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button">Undo</button>' : ''}`;
    if (undo) t.lastChild.onclick = () => { t.remove(); undo(); }; document.body.append(t); timer = setTimeout(() => t.remove(), undo ? 6000 : 3000);
  }

  /* ---------- hearts: the cover flies to Saved and the count rolls ---------- */
  const total = document.getElementById('saved-n'), count = delay => { const n = W.saved().length; if (!n) { total.textContent = total.dataset.now = ''; total.hidden = true; return; } total.hidden = false; roll(total, n, delay); }; count();
  addEventListener('kept', ({detail:{id, on, was, from}}) => {
    const song = W.byId.get(id); if (!from) return count(0); // Undo
    if (!on) { count(0); return toast(`${song?.short || 'Song'} removed from Saved`, () => W.keep(was, id)); }
    const art = from.parentElement.querySelector('.sleeve') || from.closest('.band')?.querySelector('.sleeve'); count(song && fly((art || from).getBoundingClientRect(), art?.outerHTML || W.sleeve(song), total.parentElement) ? 430 : 0);
  });

  /* ---------- full-screen win, for the daily song only ---------- */
  function win({title, big, unit = '', sub = '', from}) {
    if (winning) return; winning = true;
    const quiet = calm(), r = from?.getBoundingClientRect(), on = r && r.bottom > 0 && r.top < innerHeight, cx = on ? r.left+r.width/2 : innerWidth/2, cy = on ? r.top+r.height/2 : innerHeight/2, R = Math.hypot(innerWidth, innerHeight), was = document.activeElement, o = document.createElement('div');
    o.className = 'win'; o.tabIndex = -1; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', `${title}. ${big} ${unit}. ${sub}`);
    o.innerHTML = `<div class="wf"></div><div class="wc"><div class="wr"><i></i><i></i><i></i>${'<em></em>'.repeat(26)}<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/><circle class="f" cx="50" cy="50" r="44" pathLength="100" stroke-dasharray="100 100"/></svg><b><span>${esc(big)}</span><small>${esc(unit)}</small></b></div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div>`;
    document.body.append(o); o.focus({preventScroll:true}); const q = x => o.querySelector(x); let out = false, hold;
    const close = async () => {
      if (out) return; out = true; clearTimeout(hold); removeEventListener('hashchange', close);
      if (quiet) await play(o, [{opacity:1}, {opacity:0}], {duration:250});
      else { play(q('.wc'), [{opacity:1, transform:'none'}, {opacity:0, transform:'scale(.9)'}], {duration:260, easing:'ease-in'}); await play(q('.wf'), [{clipPath:`circle(${R}px at ${cx}px ${cy}px)`}, {clipPath:`circle(0px at ${cx}px ${cy}px)`}], {duration:560, delay:90, easing:'cubic-bezier(.6,0,.2,1)'}); }
      o.remove(); winning = false; if (was?.isConnected) was.focus({preventScroll:true}); if (on && !quiet && from.isConnected) from.animate([N, {transform:'scale(1.16)', offset:.4}, N], {duration:520, easing:'cubic-bezier(.3,1.4,.5,1)'});
    };
    addEventListener('hashchange', close); o.onkeydown = e => { if (['Escape','Enter',' '].includes(e.key)) { e.preventDefault(); close(); } }; setTimeout(() => { o.onclick = close; }, 500);
    if (quiet) { buzz('win'); hold = setTimeout(close, 2800); return; }
    (async () => {
      q('.wc').style.opacity = 0; await play(q('.wf'), [{clipPath:`circle(0px at ${cx}px ${cy}px)`}, {clipPath:`circle(${R}px at ${cx}px ${cy}px)`}], {duration:520, easing:'cubic-bezier(.5,0,.2,1)'}); if (out) return;
      q('.wc').style.opacity = ''; play(q('.wr'), [{transform:'scale(.7)', opacity:0}, {transform:'none', opacity:1}], {duration:320, easing:SETTLE}); const txt = [q('h1'), q('p')]; txt.forEach(e => { e.style.opacity = 0; });
      await play(q('.f'), [{strokeDasharray:'0 100'}, {strokeDasharray:'100 100'}], {duration:900, easing:'cubic-bezier(.3,0,.2,1)'}); if (out) return; buzz('win');
      play(q('.wr svg'), [{transform:'rotate(-90deg) scale(1)'}, {transform:'rotate(-90deg) scale(1.1)', offset:.35}, {transform:'rotate(-90deg) scale(1)'}], {duration:480, easing:'ease-out'});
      o.querySelectorAll('.wr i').forEach((e, i) => play(e, [{transform:'scale(.9)', opacity:.55}, {transform:`scale(${1.7+i*.45})`, opacity:0}], {duration:1300, delay:i*170, easing:'cubic-bezier(.1,.6,.3,1)'}));
      o.querySelectorAll('.wr em').forEach((e, i) => { const a = i/26*Math.PI*2+i%3*.09, d = 150+i*47%90, x = Math.cos(a), y = Math.sin(a); play(e, [{transform:`translate(${x*95}px,${y*95}px) scale(0)`, opacity:1}, {transform:`translate(${x*d}px,${y*d}px) scale(${.6+i%4*.3})`, opacity:1, offset:.45}, {transform:`translate(${x*d*1.12}px,${y*d*1.12+46}px) scale(0)`, opacity:1}], {duration:1500+i%5*120, easing:'cubic-bezier(.15,.7,.4,1)'}); });
      txt.forEach((e, i) => play(e, [{transform:'translateY(16px)', opacity:0}, {transform:'none', opacity:1}], {duration:460, delay:120+i*140, easing:SETTLE})); hold = setTimeout(close, 3100);
    })();
  }

  const LOOK = '<svg class="look" viewBox="0 0 72 72" aria-hidden="true"><circle class="bg" cx="36" cy="36" r="30"/><circle class="go1" cx="36" cy="36" r="30" pathLength="100"/><path d="M23 37l9 9 18-19" pathLength="100"/></svg>';
  const lookDone = async () => { const r = document.querySelector('.look'); if (!r || calm()) return; r.classList.add('ok'); buzz('hit'); await new Promise(f => setTimeout(f, 520)); };
  return {calm, buzz, travel, roll, fly, toast, win, LOOK, lookDone};
})();
