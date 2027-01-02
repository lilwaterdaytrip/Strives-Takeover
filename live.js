// Accounts, listening time, play counts and who is here right now. Everything talks to server/worker.js.
// SERVER is its address, used by a copy opened from a computer. A site hosted on workers.dev finds its own.
// With no address, all of this is switched off.
(() => {
  const SERVER = 'https://999-wrld.999wrld.workers.dev';
  const API = (window.API ?? (SERVER || (/\.workers\.dev$/.test(location.hostname) ? location.origin : ''))).replace(/\/$/, ''); if (!API) return;
  const {store, esc, time} = W, $$ = q => document.querySelectorAll(q), many = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`;
  let me = store.get('me', null); // {name, key} while signed in
  const who = store.get('who', '') || [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2,'0')).join(''); store.set('who', who); // a random number for this device, so two tabs count as one person

  async function ask(path, body, more) {
    let r; try { r = await fetch(`${API}/api/${path}`, {referrerPolicy:'no-referrer', credentials:'omit', ...(body && {method:'POST', body:JSON.stringify(body), headers:me ? {Authorization:'Bearer ' + me.key} : {}}), ...more}); } catch { throw Error('Can’t reach the server. Check your internet and try again.'); }
    const o = await r.json().catch(() => ({})); if (r.ok) return o;
    if (r.status === 401 && me && body && path !== 'signin') { signedOut(); }
    throw Object.assign(Error(o.error || 'Something went wrong. Try again.'), {status:r.status});
  }

  // ---- What still has to reach the server. It is kept on this device until it does. ----
  let owed = store.get('owed', null) || {listens:{}, saves:{}}, sending = false;
  const put = () => store.set('owed', owed), some = o => Object.keys(o).length > 0;
  async function send(leaving) {
    if (sending || !some(owed.listens) && !some(owed.saves)) return; sending = true;
    const now = owed, user = me?.key; owed = {listens:{}, saves:{}}; put();
    try { await ask('sync', {listens:Object.entries(now.listens).map(([s, l]) => ({s, t:Math.round(l.t), p:l.p})), saves:Object.entries(now.saves).map(([s, on]) => ({s, on}))}, {keepalive:!!leaving}); }
    catch (e) { if (user === me?.key && !(e.status >= 400 && e.status < 500 && e.status !== 429)) { for (const [s, l] of Object.entries(now.listens)) { const o = owed.listens[s] ||= {t:0, p:0}; o.t += l.t; o.p += l.p; } owed.saves = {...now.saves, ...owed.saves}; put(); } }
    sending = false;
  }

  // ---- Listening: only time the music really moves forward counts ----
  const audio = W.player.audio, COUNTS = ['song','og']; let song = '', heard = 0, unsent = 0, counted = false, at = 0, wall = 0;
  const songOf = t => t?.song && (!t.cf || COUNTS.includes(t.cf.kind)) ? t.song.id : ''; // extended edits, sessions and instrumentals never count for a song
  function note(p = 0) { if (!song || !unsent && !p) return; const o = owed.listens[song] ||= {t:0, p:0}; if (me) o.t += unsent; o.p += p; unsent = 0; put(); }
  function onto() { const id = songOf(W.player.current()); if (id === song) return; note(); send(); song = id; heard = 0; counted = false; }
  audio.addEventListener('timeupdate', () => {
    const c = audio.currentTime, w = performance.now(), d = c - at, real = (w - wall)/1000; at = c; wall = w; onto();
    if (!song || audio.paused || d <= 0 || d > real*1.1 + .5) return; // a jump is not listening
    heard += d; unsent += d;
    if (!counted && heard >= Math.min(30, (audio.duration > 1 ? audio.duration : 60)/2)) { counted = true; note(1); send(); } else if (unsent >= 60) { note(); send(); }
  });
  audio.addEventListener('ended', () => { note(); heard = 0; counted = false; });
  audio.addEventListener('pause', () => { note(); send(); });
  addEventListener('visibilitychange', () => { if (document.hidden) { note(); send(true); } else join(); });
  addEventListener('pagehide', () => { note(); send(true); });

  // ---- Who is here. The server tells us when a number changes, so nothing here runs on a timer. ----
  let ws, wait = 1000, retry = 0, told = '', soon = 0, on = 0, now = {}, plays = new Map();
  const mine = () => audio.paused ? '' : songOf(W.player.current());
  function join() {
    if (ws || retry || navigator.onLine === false) return;
    try { ws = new WebSocket(`${API.replace(/^http/, 'ws')}/api/live?who=${who}`); } catch { return; } const s = ws;
    s.onopen = () => { wait = 1000; told = ''; say(); };
    s.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.on != null) on = m.on; if (m.all) now = m.all; if (m.s) { if (m.n != null) m.n ? now[m.s] = m.n : delete now[m.s]; if (m.plays != null) plays.set(m.s, m.plays); } paint(); };
    s.onclose = () => { if (ws !== s) return; ws = null; on = 0; now = {}; paint(); if (document.hidden && audio.paused) return; retry = setTimeout(() => { retry = 0; join(); }, wait * (1 + Math.random())); wait = Math.min(wait * 2, 60000); }; // tries again less and less often
  }
  const say = () => { const s = mine(); if (ws?.readyState === 1 && s !== told) { told = s; ws.send(JSON.stringify({s})); } };
  W.player.onchange.add(() => { clearTimeout(soon); soon = setTimeout(say, 500); }); // skipping through songs only tells the last one
  addEventListener('online', join);

  // ---- The numbers on the pages: any element with data-live="all" or data-live="song-id" ----
  function paint() {
    for (const e of $$('[data-live]')) { const id = e.dataset.live; let t = '';
      if (id === 'all') { const l = Object.values(now).reduce((a, b) => a + b, 0); if (on) t = `${on === 1 ? '1 person is' : on.toLocaleString() + ' people are'} here right now${l ? `, ${l.toLocaleString()} listening` : ''}.`; }
      else { const p = plays.get(id), n = now[id] || 0; t = [p != null && (p ? `Played ${many(p, 'time')}` : 'No plays yet'), n && `${n.toLocaleString()} listening now`].filter(Boolean).join(', '); if (t) t += '.'; }
      if (e.textContent !== t) e.textContent = t; }
  }
  addEventListener('settled', () => { paint(); for (const e of $$('[data-live]')) { const id = e.dataset.live; if (id !== 'all') ask('song?id=' + id).then(o => { plays.set(id, o.plays); paint(); }, () => {}); } });

  // ---- Hearts follow the account ----
  addEventListener('kept', ({detail:{id, on}}) => { if (!me) return; owed.saves[id] = on; put(); send(); });
  async function refresh() { if (!me) return null; while (sending) await new Promise(r => setTimeout(r, 50)); await send(); const o = await ask('me', {}); if (!some(owed.saves)) W.setSaved(o.saved); return o; }
  async function signedIn(o) { me = {name:o.name, key:o.key}; store.set('me', me); label(); for (const id of W.saved().slice().reverse()) owed.saves[id] = true; put(); } // what was saved on this device joins the account
  function signedOut() { me = null; store.set('me', null); owed = {listens:{}, saves:{}}; put(); label(); if (W.now === 'account') W.route(); }
  const label = () => { const a = document.querySelector('nav a[href="#account"]'); if (a) a.textContent = me ? 'Account' : 'Sign in'; };

  // ---- The account page ----
  const long = s => s < 60 ? 'Under a minute' : s < 3600 ? many(Math.floor(s/60), 'minute') : `${many(Math.floor(s/3600), 'hour')}${Math.floor(s%3600/60) ? ` ${Math.floor(s%3600/60)} min` : ''}`, dash = c => c.match(/.{4}/g).join('-');
  function codePage(root, code, name) {
    root.innerHTML = `<div class="stack acct"><div class="top"><h1>Save your code</h1><p>This code is how you sign in as ${esc(name)}. It works like a password, and it’s only shown once. Without it, nobody can get the account back.</p></div><p class="code" id="a-code">${dash(code)}</p><div class="acts"><button class="btn" type="button" id="a-copy">Copy code</button><button class="btn alt" type="button" id="a-done">I saved it</button></div><p id="a-msg" role="status"></p></div>`;
    root.querySelector('#a-copy').onclick = async () => { const m = root.querySelector('#a-msg'); try { await navigator.clipboard.writeText(dash(code)); m.textContent = 'Copied. Paste it somewhere safe.'; } catch { getSelection().selectAllChildren(root.querySelector('#a-code')); m.textContent = 'Press copy on your keyboard, or write it down.'; } };
    root.querySelector('#a-done').onclick = () => W.route();
  }
  function form(root, id, path, done) {
    const f = root.querySelector(id), b = f.querySelector('button'), m = f.querySelector('[role=status]');
    f.onsubmit = async ev => { ev.preventDefault(); if (b.disabled) return; b.disabled = true; m.textContent = ''; try { const o = await ask(path, Object.fromEntries(new FormData(f))); await signedIn(o); if (W.now === 'account') done(o); } catch (e) { m.textContent = e.message; } b.disabled = false; };
  }
  W.page('account', {title:() => me ? 'Account' : 'Sign in', render(root) {
    if (!me) {
      root.innerHTML = `<div class="stack acct"><div class="top"><h1>Keep what you listen to</h1><p>With an account, your saved songs and listening time follow you to any device. You don’t need one to play music.</p></div><div class="two">
        <form id="a-up"><h2>Make an account</h2><label for="u-name">Pick a name</label><input class="field" id="u-name" name="name" autocomplete="username" autocapitalize="none" spellcheck="false" required minlength="3" maxlength="20"><p class="sub">You’ll get a code to sign in with. No email needed.</p><button class="btn" type="submit">Make my account</button><p role="status"></p></form>
        <form id="a-in"><h2>Sign in</h2><label for="i-name">Name</label><input class="field" id="i-name" name="name" autocomplete="username" autocapitalize="none" spellcheck="false" required><label for="i-code">Code</label><input class="field" id="i-code" name="code" type="password" autocomplete="current-password" required><button class="btn" type="submit">Sign in</button><p role="status"></p></form></div></div>`;
      form(root, '#a-up', 'signup', o => codePage(root, o.code, o.name)); form(root, '#a-in', 'signin', () => W.route()); return;
    }
    root.innerHTML = `<div class="stack acct"><div class="top"><h1>${esc(me.name)}</h1><p id="a-sum" role="status">Getting your listening time</p></div><div id="a-top"></div>
      <section><h2>Your account</h2><div class="acts"><button class="btn alt" type="button" id="a-out">Sign out</button><button class="btn alt" type="button" id="a-new">Get a new code</button><button class="btn alt" type="button" id="a-del">Delete account</button></div><p id="a-msg" role="status"></p></section></div>`;
    const $ = id => root.querySelector(id), msg = $('#a-msg'), mine = me; let alive = true; note();
    refresh().then(o => { if (!alive || !o) return; const l = o.top.map(t => [W.byId.get(t.song), t]).filter(x => x[0]);
      $('#a-sum').textContent = o.seconds || o.plays ? `${long(o.seconds)} of listening, ${many(o.plays, 'play')}, ${many(o.songs, 'song')}.` : 'Nothing yet. Play a song and your listening time shows up here.';
      if (l.length) $('#a-top').innerHTML = `<section><h2>Your most played</h2><div class="list">${l.map(([s, t]) => W.row(s, t.seconds < 60 ? many(t.plays, 'play') : long(t.seconds))).join('')}</div></section>`; }, e => { if (alive && $('#a-sum')) $('#a-sum').textContent = e.message; });
    const sure = (b, text, go) => { let armed = false; const was = b.textContent; b.onclick = async () => { if (!armed) { armed = true; b.textContent = text; return; } armed = false; b.textContent = was; b.disabled = true; try { await go(); } catch (e) { msg.textContent = e.message; } b.disabled = false; }; }; // asks once more first
    $('#a-out').onclick = async ev => { ev.target.disabled = true; note(); try { await send(); if (!some(owed.saves)) W.setSaved([]); await ask('signout', {}); } catch {} if (me === mine) signedOut(); }; // the hearts are in the account, so the next person here starts clean
    sure($('#a-new'), 'Yes, and sign out my other devices', async () => { const o = await ask('code', {}); if (alive) codePage(root, o.code, mine.name); });
    sure($('#a-del'), 'Yes, delete it for good', async () => { await ask('delete', {}); signedOut(); });
    return () => { alive = false; };
  }});

  W.live = {signedIn:() => !!me}; label(); document.documentElement.classList.add('live');
  (window.requestIdleCallback || (f => setTimeout(f, 800)))(() => { join(); refresh().catch(() => {}); }, {timeout:4000}); // the songs come first
})();
