// Accounts, listening time, play counts and who is here right now. Everything talks to server/worker.js.
// SERVER is its address, used by a copy opened from a computer. A site hosted on workers.dev finds its own.
// With no address, all of this is switched off.
(() => {
  const SERVER = 'https://999-wrld.999wrld.workers.dev';
  const API = (window.API ?? (SERVER || (/\.workers\.dev$/.test(location.hostname) ? location.origin : ''))).replace(/\/$/, ''); if (!API) return;
  const {store, esc, time} = W, $$ = q => document.querySelectorAll(q), many = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`;
  let me = store.get('me', null); // {username, name, color, key} while signed in
  const who = store.get('who', '') || [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2,'0')).join(''); store.set('who', who); // a random number for this device, so two tabs count as one person

  async function ask(path, body, more) {
    let r; try { r = await fetch(`${API}/${/^(sync|song)/.test(path) ? 'api' : 'v1'}/${path}`, {referrerPolicy:'no-referrer', credentials:'omit', ...(body && {method:'POST', body:JSON.stringify(body), }), ...(me && (body || path === 'me') && {headers:{Authorization:'Bearer ' + me.key}}), ...more}); } catch { throw Error('Can’t reach the server. Check your internet and try again.'); }
    const o = await r.json().catch(() => ({})); if (r.ok) return o;
    if (r.status === 401 && me && path !== 'verify') { signedOut(); }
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
  async function refresh() { if (!me) return null; while (sending) await new Promise(r => setTimeout(r, 50)); await send(); const o = await ask('me'); keep(o); if (!some(owed.saves)) W.setSaved(o.saved); return o; }
  const keep = o => { me = {username:o.username, name:o.name, color:o.color, key:o.key || me.key}; store.set('me', me); };
  function signedIn(o) { keep(o); label(); for (const id of W.saved().slice().reverse()) owed.saves[id] = true; put(); } // what was saved on this device joins the account
  function signedOut() { me = null; store.set('me', null); owed = {listens:{}, saves:{}}; put(); label(); if (W.now === 'account') W.route(); }
  const label = () => { const a = document.querySelector('nav a[href="#account"]'); if (a) a.textContent = me ? 'Account' : 'Sign in'; };

  // ---- The account page ----
  const long = s => s < 60 ? 'Under a minute' : s < 3600 ? many(Math.floor(s/60), 'minute') : `${many(Math.floor(s/3600), 'hour')}${Math.floor(s%3600/60) ? ` ${Math.floor(s%3600/60)} min` : ''}`;
  const COLORS = {'#ff8a3d':'Orange', '#ffd03a':'Yellow', '#8cc8ff':'Blue', '#ff9fa5':'Pink', '#c9e88f':'Green', '#d9b8ff':'Purple'};
  const face = o => `<span class="face" style="background:${COLORS[o.color] ? o.color : '#ff8a3d'}" aria-hidden="true">${esc([...(o.name || '?')][0].toUpperCase())}</span>`;
  const fields = (o, p) => `<label for="${p}-user">Username</label><input class="field" id="${p}-user" name="username" value="${esc(o.username || '')}" autocomplete="username" autocapitalize="none" spellcheck="false" required maxlength="21" aria-describedby="${p}-free"><p class="sub" id="${p}-free" role="status">3 to 20 letters, numbers, dots or underscores.</p>
    <label for="${p}-name">Display name</label><input class="field" id="${p}-name" name="name" value="${esc(o.name || '')}" autocomplete="nickname" required maxlength="60"><fieldset class="tints"><legend>Color</legend>${Object.entries(COLORS).map(([c, n], i) => `<label style="--c:${c}"><input type="radio" name="color" value="${c}" aria-label="${n}"${(o.color ? o.color === c : !i) ? ' checked' : ''}></label>`).join('')}</fieldset>`;
  function free(root, p, own) { // says if a username is free once you leave the box
    const i = root.querySelector(`#${p}-user`), m = root.querySelector(`#${p}-free`);
    i.onchange = async () => { const u = i.value.trim(); if (!u || u.replace(/^@/, '').toLowerCase() === own) { m.textContent = ''; return; } try { const o = await ask('check?u=' + encodeURIComponent(u)); if (i.value.trim() === u) m.textContent = o.free ? `@${o.username} is free.` : o.error; } catch (e) { m.textContent = e.message; } };
  }
  function form(f, go) { // one press at a time, and what went wrong under the button
    const b = f.querySelector('[type=submit]'), m = f.querySelector('.says');
    f.onsubmit = async ev => { ev.preventDefault(); if (b.disabled) return; b.disabled = true; m.textContent = ''; try { await go(Object.fromEntries(new FormData(f)), m); } catch (e) { m.textContent = e.message; } b.disabled = false; };
  }
  // Asks for the code that was just emailed. Sending again repeats the same request.
  function codePage(root, path, body, ticket, done) {
    root.innerHTML = `<div class="stack acct"><div class="top"><h1>Check your email</h1><p>${path === 'signin' ? `If ${esc(body.email)} has an account, a 6-digit code is on its way there.` : `We sent a 6-digit code to ${esc(body.email)}.`} It works for 10 minutes. If you don’t see it, look in your spam folder.</p></div>
      <form id="a-code"><label for="c-code">Code</label><input class="field six" id="c-code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="9" required><div class="acts"><button class="btn" type="submit">Continue</button><button class="btn alt" type="button" id="a-again">Send a new code</button><button class="btn alt" type="button" id="a-back">Go back</button></div><p class="says" role="status"></p></form></div>`;
    const $ = q => root.querySelector(q), m = $('.says'), again = $('#a-again'); $('#c-code').focus();
    form($('#a-code'), async v => { const o = await ask('verify', {ticket, code:v.code}); if (o.key) signedIn(o); if (W.now === 'account') done(o); });
    again.onclick = async () => { again.disabled = true; m.textContent = ''; try { ticket = (await ask(path, body)).ticket; m.textContent = 'Sent. Use the newest code.'; } catch (e) { m.textContent = e.message; } again.disabled = false; };
    $('#a-back').onclick = () => { draft = path === 'signup' ? body : null; W.route(); };
  }
  // Google: this tab keeps a ticket, and the code it comes back with only works together with that ticket
  const G = `<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>`;
  const LATE = 'That took too long. Press Continue with Google again.', BACK = {no:'Google sign-in was cancelled.', late:LATE, bad:'Google couldn’t sign you in. Try again, or use your email.'};
  const here = location.origin === new URL(API).origin; // Google only sends people back to the site itself, not to a copy on a computer
  async function toGoogle() { const o = await ask('google', {}); sessionStorage.setItem('wrld.google', o.ticket); location.assign(o.url); }
  W.page('google', {title:'Sign in', render(root, code) {
    const ticket = sessionStorage.getItem('wrld.google'); sessionStorage.removeItem('wrld.google'); history.replaceState(null, '', '#account');
    const stop = m => { hello = m; if (W.now === 'google') W.route(); };
    root.innerHTML = '<div class="stack acct"><div class="top"><h1>Signing you in</h1></div></div>';
    if (me) return void queueMicrotask(() => stop('')); if (BACK[code] || !ticket) return void queueMicrotask(() => stop(BACK[code] || LATE));
    ask('verify', {google:true, ticket, code}).then(o => {
      if (o.key) { signedIn(o); stop(''); return; } if (W.now !== 'google') return;
      root.innerHTML = `<div class="stack acct"><div class="top"><h1>Pick a username</h1><p>You’re using ${esc(o.email)}. You can change all of this later.</p></div><form id="a-pick" class="one">${fields({}, 'p')}<p class="sub">By making an account you agree to the <a href="terms.html">terms</a> and <a href="privacy.html">privacy policy</a>.</p><button class="btn" type="submit">Make my account</button><p class="says" role="status"></p></form></div>`;
      free(root, 'p'); form(root.querySelector('#a-pick'), async v => { signedIn(await ask('finish', {...v, ticket, code})); stop(''); });
    }, e => stop(e.message));
  }});
  let ways = store.get('ways', null) || {email:true, google:false}; // what the server has switched on
  let draft = null, hello = ''; // what was typed, so going back doesn't lose it
  W.page('account', {title:() => me ? 'Account' : 'Sign in', render(root) {
    if (!me) {
      const d = draft || {}; draft = null;
      root.innerHTML = `<div class="stack acct"><div class="top"><h1>Keep what you listen to</h1><p>With an account, your saved songs and listening time follow you to any device. You don’t need one to play music.</p></div><p class="says" id="a-hello" role="status">${esc(hello)}</p>
        <div id="a-g" hidden><button class="btn g" type="button">${G}Continue with Google</button><p class="sub">We only see your email address. We never get your password, and we can’t see anything else in your Google account.</p><p class="says" role="status"></p></div><div class="two" id="a-e">
        <form id="a-in"><h2>Sign in</h2><label for="i-mail">Email</label><input class="field" id="i-mail" name="email" type="email" autocomplete="email" required maxlength="254"><p class="sub">We’ll email you a code. There’s no password.</p><button class="btn" type="submit">Email me a code</button><p class="says" role="status"></p></form>
        <form id="a-up"><h2>Make an account</h2><label for="u-mail">Email</label><input class="field" id="u-mail" name="email" type="email" value="${esc(d.email || '')}" autocomplete="email" required maxlength="254"><p class="sub">Only used to sign you in. Nobody else sees it.</p>${fields(d, 'u')}<p class="sub">By making an account you agree to the <a href="terms.html">terms</a> and <a href="privacy.html">privacy policy</a>.</p><button class="btn" type="submit">Make my account</button><p class="says" role="status"></p></form></div></div>`;
      const go = (id, path) => form(root.querySelector(id), async v => { const o = await ask(path, v); if (W.now === 'account') codePage(root, path, v, o.ticket, r => { hello = r.had ? 'You already had an account with this email, so you’re signed in to that one.' : ''; W.route(); }); });
      hello = ''; const show = () => { const g = root.querySelector('#a-g'), e = root.querySelector('#a-e'); if (!g || !e) return; g.hidden = !(ways.google && here); e.hidden = !ways.email; if (g.hidden && e.hidden) root.querySelector('#a-hello').textContent = 'Signing in isn’t switched on yet. Check back soon.'; };
      show(); ask('ways').then(o => { ways = o; store.set('ways', o); show(); }, () => {});
      root.querySelector('.g').onclick = async ev => { const b = ev.currentTarget; if (b.disabled) return; b.disabled = true; try { await toGoogle(); } catch (e) { root.querySelector('#a-g .says').textContent = e.message; } b.disabled = false; };
      go('#a-in', 'signin'); go('#a-up', 'signup'); free(root, 'u'); return;
    }
    root.innerHTML = `<div class="stack acct"><div class="top"><div class="who">${face(me)}<div><h1>${esc(me.name)}</h1><p>@${esc(me.username || me.name.toLowerCase())}</p></div></div><p id="a-sum" role="status">Getting your listening time</p></div><div id="a-top"></div>
      <div class="two"><form id="a-edit"><h2>Your profile</h2>${fields({...me, username:me.username || me.name.toLowerCase()}, 'e')}<button class="btn" type="submit">Save changes</button><p class="says" role="status"></p></form>
      <div><form id="a-mail"><h2>Your email</h2><p id="a-has"></p><label for="m-mail">New email</label><input class="field" id="m-mail" name="email" type="email" autocomplete="email" required maxlength="254"><button class="btn alt" type="submit">Email me a code</button><p class="says" role="status"></p></form>
      <section><h2>This account</h2><div class="acts"><button class="btn alt" type="button" id="a-out">Sign out</button><button class="btn alt" type="button" id="a-others">Sign out my other devices</button><button class="btn alt" type="button" id="a-del">Delete account</button></div><p id="a-msg" role="status">${hello}</p></section></div></div></div>`; hello = '';
    const $ = id => root.querySelector(id), msg = $('#a-msg'), mine = me.key; let alive = true, was = {}; note();
    const show = all => { // also when another device changed the profile, without undoing what is being typed
      $('.who').innerHTML = `${face(me)}<div><h1>${esc(me.name)}</h1><p>@${esc(me.username)}</p></div>`; free(root, 'e', me.username);
      for (const k of ['user','name']) { const i = $('#e-' + k), v = k === 'user' ? me.username : me.name; if (all || i.value === (was[k] ?? i.defaultValue)) i.value = was[k] = v; }
      const c = $(`.tints [value="${me.color}"]`); if (c && (all || $('.tints :checked')?.defaultChecked)) c.checked = true; if (all) $('#e-free').textContent = '';
    };
    refresh().then(o => { if (!alive || !o) return; show(); const l = o.top.map(t => [W.byId.get(t.song), t]).filter(x => x[0]);
      $('#a-sum').textContent = o.seconds || o.plays ? `${long(o.seconds)} of listening, ${many(o.plays, 'play')}, ${many(o.songs, 'song')}.` : 'Nothing yet. Play a song and your listening time shows up here.'; $('#a-has').textContent = o.email ? `Codes go to ${o.email}.` : 'Add an email, or you won’t be able to sign in again.';
      if (l.length) $('#a-top').innerHTML = `<section><h2>Your most played</h2><div class="list">${l.map(([s, t]) => W.row(s, t.seconds < 60 ? many(t.plays, 'play') : long(t.seconds))).join('')}</div></section>`; }, e => { if (alive && $('#a-sum')) $('#a-sum').textContent = e.message; });
    form($('#a-edit'), async (v, m) => { keep(await ask('me', v)); if (!alive) return; show(true); m.textContent = 'Saved.'; });
    form($('#a-mail'), async v => { const o = await ask('email', v); if (alive) codePage(root, 'email', v, o.ticket, () => { hello = 'Your email is changed.'; W.route(); }); });
    const sure = (b, text, go) => { let armed = false; const was = b.textContent; b.onclick = async () => { if (!armed) { armed = true; b.textContent = text; return; } armed = false; b.textContent = was; b.disabled = true; try { await go(); } catch (e) { msg.textContent = e.message; } b.disabled = false; }; }; // asks once more first
    $('#a-out').onclick = async ev => { ev.target.disabled = true; note(); try { await send(); if (!some(owed.saves)) W.setSaved([]); await ask('signout', {}); } catch {} if (me?.key === mine) signedOut(); }; // the hearts are in the account, so the next person here starts clean
    $('#a-others').onclick = async ev => { ev.target.disabled = true; try { await ask('signout', {others:true}); msg.textContent = 'Every other device is signed out.'; } catch (e) { msg.textContent = e.message; } ev.target.disabled = false; };
    sure($('#a-del'), 'Yes, delete it for good', async () => { await ask('delete', {}); signedOut(); });
    return () => { alive = false; };
  }});

  W.live = {signedIn:() => !!me}; label(); document.documentElement.classList.add('live');
  (window.requestIdleCallback || (f => setTimeout(f, 800)))(() => { join(); refresh().catch(() => {}); }, {timeout:4000}); // the songs come first
})();
