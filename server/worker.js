// The 999 WRLD server: accounts, listening time, play counts and who is on the site right now.
// It runs on Cloudflare (Workers, free plan) and keeps everything in one Durable Object with its own small database.
// It shares nothing with any other app on the same Cloudflare account. Setup steps are in HANDOFF.md.
// People sign in with Google or with a code sent to their email. Emails, codes, sign-in keys and network addresses are only stored hashed.

const CORS = {'Access-Control-Allow-Origin':'*', 'Access-Control-Allow-Headers':'authorization, content-type', 'Access-Control-Allow-Methods':'GET, POST', 'Access-Control-Max-Age':'86400'}; // no cookies are used, so any page may ask
const json = (o, status = 200) => Response.json(o, {status, headers:{...CORS, 'Cache-Control':'no-store'}});
const no = (status, error) => json({error}, status);

export default {
  fetch(req, env) {
    const {pathname} = new URL(req.url);
    if (!/^\/(api|v1)\//.test(pathname)) return env.ASSETS ? env.ASSETS.fetch(req) : no(404, 'Not found');
    if (req.method === 'OPTIONS') return new Response(null, {status:204, headers:CORS});
    return env.HUB.get(env.HUB.idFromName('main')).fetch(req);
  }
};

const SONG = {test:s => typeof s === 'string' && /^[a-z0-9-]{1,120}$/.test(s)}, WHO = /^[a-z0-9]{8,40}$/, ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no I, L, O, 0 or 1, so an invite code can't be misread
const hash = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2,'0')).join('');
const random = n => crypto.getRandomValues(new Uint8Array(n));
const invite = () => [...random(8)].map(b => ABC[b % ABC.length]).join(''), newKey = () => [...random(32)].map(b => b.toString(16).padStart(2,'0')).join('');
const sixDigits = () => { let n; do n = crypto.getRandomValues(new Uint32Array(1))[0]; while (n >= 4294e6); return String(n % 1e6).padStart(6, '0'); };

// ---- Names ----
const COLORS = ['#ff8a3d','#ffd03a','#8cc8ff','#ff9fa5','#c9e88f','#d9b8ff'], RESERVED = ['admin','999wrld','support','help','official','moderator','staff','root','api'];
const USERNAME = /^(?=.{3,20}$)[a-z0-9]+(?:[._][a-z0-9]+)*$/; // starts and ends with a letter or number, no two dots or underscores in a row
const unrot = t => t.replace(/[a-z]/g, c => String.fromCharCode((c.charCodeAt(0) - 84) % 26 + 97)).split(' ');
// Blocked words, scrambled so nobody has to read them here. ANY is blocked wherever it appears, WORD only as a word by itself (so Scunthorpe and raccoon are fine).
const ANY = unrot('nffubyr shpx avttre avttn snttbg ovgpu juber chffl cbea uvgyre pbpxfhpx cravf intvan oybjwbo phzfubg genaal ergneq jrgonpx fvrturvy juvgrcbjre zbgures qvpxurnq puvyqzbyrfg crqbcuvy cnrqbcuvy encvfg tnfgurwrjf xvyylbhefrys urvyu wvmm ohggfrk znfgheong'), WORD = new Set(unrot('phag phagf fyhg fyhgf anmv anmvf xvxr xvxrf puvax puvaxf fcvp fcvpf tbbx tbbxf pbba pbbaf cnxv cnxvf snt sntf encr encre xxx xlf phz gvgf qvyqb nany nahf nffubyr pbpx pbpxf avtf'));
const letters = s => s.replace(/[013457@$!]/g, c => ({0:'o',1:'i',3:'e',4:'a',5:'s',7:'t','@':'a',$:'s','!':'i'})[c]);
function blocked(name) {
  const low = name.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase(), plain = low.replace(/[^a-z0-9]/g,''), real = letters(low), all = real.replace(/[^a-z]/g,'').replace(/(.)\1\1+/g,'$1$1');
  return RESERVED.includes(plain) || ANY.some(w => all.includes(w)) || WORD.has(all) || real.split(/[^a-z]+/).some(w => WORD.has(w))
    || real.split(/[^a-z]+/).some(w => /^(official|admin|administrator|moderator|mod|staff|support)$/.test(w)) || /^(official|admin|moderator)|(official|admin|administrator|moderator)$/.test(all) || plain.includes('999wrld');
}
const plainUser = u => String(u ?? '').trim().replace(/^@/, '').toLowerCase();
const userWrong = u => !USERNAME.test(u) ? 'Use 3 to 20 letters, numbers, dots or underscores. Start and end with a letter or number.' : blocked(u) ? 'That username isn’t allowed. Try another one.' : '';
const plainName = n => typeof n === 'string' ? n.replace(/[\p{Cc}\u061c\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/gu, '').trim() : ''; // no invisible characters that flip or hide text
const nameWrong = n => [...n].length > 30 || !/[\p{L}\p{N}\p{P}\p{S}]/u.test(n) ? 'Use 1 to 30 characters for your display name.' : blocked(n) ? 'That display name isn’t allowed. Try another one.' : '';
const plainMail = e => { const m = typeof e === 'string' ? e.trim().toLowerCase() : ''; return m.length <= 254 && /^[^\s@<>()",:;\\[\]]{1,64}@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]+$/.test(m) ? m : ''; };

const hintOf = m => m[0] + '•••' + m.slice(m.indexOf('@'));

// ---- Email, sent through Brevo. MAIL_KEY and MAIL_FROM are secrets in Cloudflare's settings, never in this file. ----
async function post(env, to, code) {
  const text = `Your 999 WRLD code is ${code}. It works for 10 minutes.\n\nIf you didn’t ask for it, ignore this email. Nobody can get in without the code.`;
  const r = await fetch(env.MAIL_URL || 'https://api.brevo.com/v3/smtp/email', {method:'POST', headers:{'api-key':env.MAIL_KEY, 'content-type':'application/json', accept:'application/json'}, signal:AbortSignal.timeout(10e3),
    body:JSON.stringify({sender:{name:'999 WRLD', email:env.MAIL_FROM}, to:[{email:to}], subject:`${code} is your 999 WRLD code`, textContent:text, htmlContent:`<p>Your 999 WRLD code is</p><p style="font-size:32px;font-weight:bold;letter-spacing:4px">${code}</p><p>It works for 10 minutes. If you didn’t ask for it, ignore this email. Nobody can get in without the code.</p>`})});
  if (!r.ok) throw Error('mail ' + r.status);
}

const HOUR = 3600e3, KEYS = 10, SAVES = 5000, TAKEN = 'That username is taken. Try another one.', BADMAIL = 'That email doesn’t look right. Check it and try again.';

// ---- Google. GOOGLE_ID and GOOGLE_SECRET are secrets in Cloudflare's settings too. Only the email address is asked for. ----
async function googleSays(env, code, back) { // trades the code Google sent along for who it was. This comes straight from Google, so it can be believed
  const r = await fetch(env.GOOGLE_TOKEN || 'https://oauth2.googleapis.com/token', {method:'POST', body:new URLSearchParams({code, client_id:env.GOOGLE_ID, client_secret:env.GOOGLE_SECRET, redirect_uri:back, grant_type:'authorization_code'}), signal:AbortSignal.timeout(10e3)});
  if (!r.ok) throw Error('google ' + r.status);
  const part = (await r.json()).id_token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'), o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part), c => c.charCodeAt(0))));
  if (o.aud !== env.GOOGLE_ID || !/^(https:\/\/)?accounts\.google\.com$/.test(o.iss) || !(o.exp * 1000 > Date.now()) || !o.sub) throw Error('google token'); return o;
}

export class Hub {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env; this.sql = (q, ...v) => ctx.storage.sql.exec(q, ...v).toArray();
    this.sql(`CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, low TEXT NOT NULL UNIQUE, code TEXT NOT NULL, made INTEGER NOT NULL, synced INTEGER NOT NULL)`);
    const has = this.sql(`PRAGMA table_info(users)`).map(c => c.name); // low is the username and name the display name. code is no longer used
    if (!has.includes('google')) {
      for (const c of [`color TEXT NOT NULL DEFAULT '${COLORS[0]}'`, `findable INTEGER NOT NULL DEFAULT 1`, `invite TEXT`, `inviter INTEGER`, `email TEXT`, `hint TEXT`, `google TEXT`]) if (!has.includes(c.split(' ')[0])) this.sql(`ALTER TABLE users ADD COLUMN ${c}`);
      this.sql(`UPDATE users SET code = ''`);
    }
    this.sql(`CREATE UNIQUE INDEX IF NOT EXISTS users_email ON users (email)`); this.sql(`CREATE UNIQUE INDEX IF NOT EXISTS users_invite ON users (invite)`); this.sql(`CREATE UNIQUE INDEX IF NOT EXISTS users_google ON users (google)`);
    this.sql(`CREATE TABLE IF NOT EXISTS codes (ticket TEXT PRIMARY KEY, code TEXT NOT NULL, kind TEXT NOT NULL, user INTEGER, email TEXT NOT NULL, hint TEXT NOT NULL, data TEXT NOT NULL, tries INTEGER NOT NULL, until INTEGER NOT NULL) WITHOUT ROWID`);
    this.sql(`CREATE TABLE IF NOT EXISTS keys (key TEXT PRIMARY KEY, user INTEGER NOT NULL, made INTEGER NOT NULL) WITHOUT ROWID`);
    this.sql(`CREATE INDEX IF NOT EXISTS keys_user ON keys (user)`);
    this.sql(`CREATE TABLE IF NOT EXISTS listens (user INTEGER NOT NULL, song TEXT NOT NULL, seconds INTEGER NOT NULL, plays INTEGER NOT NULL, last INTEGER NOT NULL, PRIMARY KEY (user, song)) WITHOUT ROWID`);
    this.sql(`CREATE TABLE IF NOT EXISTS saves (user INTEGER NOT NULL, song TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user, song)) WITHOUT ROWID`);
    this.sql(`CREATE TABLE IF NOT EXISTS plays (song TEXT PRIMARY KEY, n INTEGER NOT NULL) WITHOUT ROWID`);
    this.sql(`CREATE TABLE IF NOT EXISTS limits (k TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL) WITHOUT ROWID`);
  }

  async fetch(req) {
    const url = new URL(req.url), path = url.pathname.split('/').slice(2).join('/');
    try {
      if (path === 'live') return this.join(req, url);
      if (path === 'song' && req.method === 'GET') { const id = url.searchParams.get('id') || ''; return SONG.test(id) ? json({plays:this.playsOf(id)}) : no(400, 'No such song'); }
      const get = req.method === 'GET', ip = (await hash('ip ' + (req.headers.get('cf-connecting-ip') || ''))).slice(0, 24);
      if (path === 'ways' && get) return json({email:this.canMail(), google:this.canGoogle()}); if (path === 'google/back' && get) return this.googleBack(url);
      if (path === 'check' && get) return this.check(url.searchParams.get('u'), ip);
      if (!get && req.method !== 'POST' || get && path !== 'me') return no(405, 'Wrong method');
      if (+req.headers.get('content-length') > 6e5) return no(413, 'Too much at once');
      const text = await req.text(); if (text.length > 6e5) return no(413, 'Too much at once');
      let b; try { b = JSON.parse(text || '{}'); } catch { return no(400, 'Bad request'); } if (!b || typeof b !== 'object') return no(400, 'Bad request');
      if (path === 'signup') return this.signup(b, ip); if (path === 'signin') return this.signin(b, ip); if (path === 'verify') return this.verify(b);
      if (path === 'google') return this.google(url, ip); if (path === 'finish') return this.finish(b, ip);
      const sent = (req.headers.get('authorization') || '').replace(/^Bearer /, ''), key = sent && await hash(sent), me = key && this.sql(`SELECT users.* FROM keys JOIN users ON users.id = keys.user WHERE keys.key = ?`, key)[0];
      if (sent && !me) return no(401, 'Signed out');
      if (me && this.over('me ' + me.id, 1500, HOUR)) return no(429, 'Too much at once. Try again in an hour.');
      if (path === 'sync') return this.sync(b, me, ip);
      if (!me) return no(401, 'Sign in first');
      if (path === 'me') return get ? json(this.about(me)) : this.change(me, b);
      if (path === 'email') return this.newMail(b, me);
      if (path === 'signout') { b.others === true ? this.sql(`DELETE FROM keys WHERE user = ? AND key <> ?`, me.id, key) : this.sql(`DELETE FROM keys WHERE key = ?`, key); return json({ok:true}); }
      if (path === 'delete') { for (const t of ['keys','listens','saves','codes']) this.sql(`DELETE FROM ${t} WHERE user = ?`, me.id); this.sql(`DELETE FROM users WHERE id = ?`, me.id); return json({ok:true}); }
      return no(404, 'Not found');
    } catch (e) { console.error(e); return no(500, 'Something went wrong'); }
  }

  // true when this key has been used too often. Old counters are cleared as new ones are made.
  over(k, max, ms, add = 1) {
    const now = Date.now(), r = this.sql(`SELECT n, until FROM limits WHERE k = ?`, k)[0];
    if (!r || r.until < now) { this.sql(`DELETE FROM limits WHERE until < ?`, now); this.sql(`INSERT INTO limits VALUES (?, ?, ?)`, k, add, now + ms); return add > max; }
    if (r.n + add > max) return true; this.sql(`UPDATE limits SET n = n + ? WHERE k = ?`, add, k); return false;
  }

  // ---- Accounts ----
  taken(u, not = 0) { return this.sql(`SELECT 1 FROM users WHERE low = ? AND id <> ?`, u, not).length > 0; }
  check(name, ip) {
    if (this.over('check ' + ip, 120, HOUR / 6)) return no(429, 'Too many checks. Wait ten minutes.');
    const u = plainUser(name), error = userWrong(u) || (this.taken(u) ? TAKEN : ''); return json({username:u, free:!error, ...(error && {error})});
  }
  canMail() { return !!(this.env.MAIL_KEY && this.env.MAIL_FROM); }
  canGoogle() { return !!(this.env.GOOGLE_ID && this.env.GOOGLE_SECRET); }
  // What someone picked for a new account, or what is wrong with it
  picked(b) {
    const username = plainUser(b.username), name = plainName(b.name), color = b.color ?? COLORS[0], from = String(b.invite || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
    const wrong = userWrong(username) || nameWrong(name) || (!COLORS.includes(color) ? 'Pick one of the colors.' : ''); if (wrong) return {error:no(400, wrong)};
    if (this.taken(username)) return {error:no(409, TAKEN)}; if (from && !this.sql(`SELECT 1 FROM users WHERE invite = ?`, from).length) return {error:no(400, 'That invite code isn’t right. You can leave it empty.')};
    return {username, name, color, from};
  }
  create(d, email, hint, google = null) {
    const now = Date.now(), from = d.from ? this.sql(`SELECT id FROM users WHERE invite = ?`, d.from)[0]?.id ?? null : null;
    return this.sql(`INSERT INTO users (name, low, code, made, synced, color, invite, inviter, email, hint, google) VALUES (?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`, d.name, d.username, now, now, d.color, this.newInvite(), from, email, hint, google)[0].id;
  }
  async open(id, more) { const u = this.sql(`SELECT * FROM users WHERE id = ?`, id)[0]; return json({...this.profile(u), key:await this.newKeyFor(id), ...more}); }
  async signup(b, ip) {
    const d = this.picked(b), email = plainMail(b.email); if (d.error) return d.error; if (!email) return no(400, BADMAIL);
    if (this.over('up ' + ip, 10, HOUR)) return no(429, 'Too many new accounts from here. Try again in an hour.');
    return this.sendCode('signup', email, null, d);
  }
  async signin(b, ip) {
    const email = plainMail(b.email); if (!email) return no(400, BADMAIL);
    if (this.over('in ' + ip, 10, HOUR)) return no(429, 'Too many tries. Try again in an hour.');
    const user = this.sql(`SELECT id FROM users WHERE email = ?`, await hash('mail ' + email))[0]?.id ?? null;
    return this.sendCode('signin', email, user, {}, user === null);
  }
  newMail(b, me) { const email = plainMail(b.email); return email ? this.sendCode('email', email, me.id, {}) : no(400, BADMAIL); }

  // Emails a code. Only the browser that asked gets the ticket that goes with it, so nobody else can try codes or spoil them.
  // With quiet, no email goes out but the answer is the same, so this can't be used to find out who has an account.
  async sendCode(kind, email, user, data, quiet) {
    if (!this.canMail()) return no(503, 'Signing in by email isn’t switched on yet. Check back soon.');
    const ticket = newKey(), code = sixDigits(), th = await hash(ticket), ch = await hash(ticket + ' ' + code), eh = await hash('mail ' + email), now = Date.now();
    if (this.over('mail ' + eh, 5, HOUR)) return no(429, 'That email was sent too many codes. Try again in an hour.');
    if (!quiet && this.over('mail', 290, 24 * HOUR)) return no(503, this.canGoogle() ? 'No more codes can be sent today. Continue with Google instead, or try again tomorrow.' : 'Too many people are signing in today. Try again tomorrow.'); // the free plan sends 300 a day
    this.sql(`DELETE FROM codes WHERE until < ?`, now);
    this.sql(`INSERT INTO codes VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`, th, ch, kind, user, eh, hintOf(email), JSON.stringify(data), now + 10 * 60e3);
    if (!quiet) try { await post(this.env, email, code); } catch (e) { console.error(String(e)); this.sql(`DELETE FROM codes WHERE ticket = ?`, th); return no(502, 'The email couldn’t be sent. Try again in a minute.'); }
    return json({ticket});
  }
  // Google: the browser that asks keeps a ticket, Google sends the person back to googleBack, and that hands the browser a code.
  // Signing in takes both, so a link made by somebody else can't sign anyone in. Google only sees the ticket's hash.
  async google(url, ip) {
    if (!this.canGoogle()) return no(503, 'Signing in with Google isn’t switched on yet.'); if (this.over('google ' + ip, 20, HOUR)) return no(429, 'Too many tries. Try again in an hour.');
    const ticket = newKey(), th = await hash(ticket), now = Date.now(); this.sql(`DELETE FROM codes WHERE until < ?`, now);
    this.sql(`INSERT INTO codes VALUES (?, '', 'google', NULL, '', '', '{}', 0, ?)`, th, now + 10 * 60e3);
    return json({ticket, url:`${this.env.GOOGLE_AUTH || 'https://accounts.google.com/o/oauth2/v2/auth'}?${new URLSearchParams({client_id:this.env.GOOGLE_ID, redirect_uri:url.origin + '/v1/google/back', response_type:'code', scope:'openid email', state:th, prompt:'select_account'})}`});
  }
  async googleBack(url) {
    const to = a => new Response(null, {status:302, headers:{Location:`${url.origin}/#google-${a}`, 'Cache-Control':'no-store', 'Referrer-Policy':'no-referrer'}}), th = url.searchParams.get('state') || '', code = url.searchParams.get('code');
    if (url.searchParams.get('error') || !code) return to('no');
    const asked = () => this.sql(`SELECT 1 FROM codes WHERE ticket = ? AND kind = 'google' AND code = '' AND until > ?`, th, Date.now()).length; if (!asked()) return to('late');
    let o; try { o = await googleSays(this.env, code, url.origin + '/v1/google/back'); } catch (e) { console.error(String(e)); return to('bad'); }
    const email = plainMail(o.email); if (!email || String(o.email_verified) !== 'true') return to('bad');
    const sure = /@(gmail|googlemail)\.com$/.test(email) || !!o.hd, mine = newKey(), ch = await hash(th + ' ' + mine), eh = await hash('mail ' + email), g = await hash('google ' + o.sub); if (!asked()) return to('late');
    this.sql(`UPDATE codes SET code = ?, email = ?, hint = ?, data = ?, until = ? WHERE ticket = ?`, ch, eh, hintOf(email), JSON.stringify({g, sure}), Date.now() + 30 * 60e3, th); return to(mine);
  }
  // Who came back from Google: {c: the row, id: their account if they have one} or {error}
  async fromGoogle(b) {
    const th = await hash(String(b.ticket || '')), ch = await hash(th + ' ' + String(b.code || '')), c = this.sql(`SELECT * FROM codes WHERE ticket = ? AND kind = 'google' AND code = ? AND until > ?`, th, ch, Date.now())[0];
    if (!c) return {error:no(410, 'That took too long. Press Continue with Google again.')};
    const {g, sure} = JSON.parse(c.data); let id = this.sql(`SELECT id FROM users WHERE google = ?`, g)[0]?.id;
    if (!id) { // an account made with the same email joins up, but only when Google itself runs that email
      const u = this.sql(`SELECT id, google FROM users WHERE email = ?`, c.email)[0];
      if (u && (!sure || u.google)) { this.sql(`DELETE FROM codes WHERE ticket = ?`, th); return {error:no(409, 'That email already has an account. Sign in with an emailed code instead.')}; }
      if (u) { id = u.id; this.sql(`UPDATE users SET google = ? WHERE id = ?`, g, id); }
    }
    return {c, g, id};
  }
  async finish(b, ip) { // a new person from Google picked a username
    const f = await this.fromGoogle(b); if (f.error) return f.error; let id = f.id;
    if (!id) { const d = this.picked(b); if (d.error) return d.error; if (this.over('up ' + ip, 10, HOUR)) return no(429, 'Too many new accounts from here. Try again in an hour.'); id = this.create(d, f.c.email, f.c.hint, f.g); }
    this.sql(`DELETE FROM codes WHERE ticket = ?`, f.c.ticket); return this.open(id);
  }
  async verify(b) {
    if (b.google === true) { const f = await this.fromGoogle(b); if (f.error) return f.error; if (!f.id) return json({pick:true, email:f.c.hint}); this.sql(`DELETE FROM codes WHERE ticket = ?`, f.c.ticket); return this.open(f.id); }
    const ticket = String(b.ticket || ''), th = await hash(ticket), ch = await hash(ticket + ' ' + String(b.code || '').replace(/\D/g, ''));
    const c = this.sql(`SELECT * FROM codes WHERE ticket = ? AND kind <> 'google' AND until > ?`, th, Date.now())[0];
    if (!c || c.tries >= 5) return no(410, 'That code has run out. Ask for a new one.');
    if (c.code !== ch || c.kind === 'signin' && c.user === null) { this.sql(`UPDATE codes SET tries = tries + 1 WHERE ticket = ?`, th); return no(401, 'That code isn’t right. Check the email and try again.'); }
    this.sql(`DELETE FROM codes WHERE ticket = ?`, th); const own = this.sql(`SELECT id FROM users WHERE email = ?`, c.email)[0]?.id;
    if (c.kind === 'email') {
      if (own && own !== c.user) return no(409, 'That email already has its own account.');
      this.sql(`UPDATE users SET email = ?, hint = ? WHERE id = ?`, c.email, c.hint, c.user); return json({email:c.hint});
    }
    let id = own; // signing up with an email that has an account opens that account
    if (!id) {
      if (c.kind === 'signin') return no(410, 'That code has run out. Ask for a new one.');
      const d = JSON.parse(c.data); if (this.taken(d.username)) return no(409, 'Someone just took that username. Go back and pick another one.');
      id = this.create(d, c.email, c.hint);
    }
    return this.open(id, {had:!!own && c.kind === 'signup'});
  }
  newInvite() { let i; do i = invite(); while (this.sql(`SELECT 1 FROM users WHERE invite = ?`, i).length); return i; }
  profile(u) { return {username:u.low, name:u.name, color:u.color, findable:!!u.findable, invite:u.invite, email:u.hint, made:u.made}; }
  change(me, b) { // only what was sent changes
    const u = {low:me.low, name:me.name, color:me.color, findable:me.findable, invite:me.invite}; let wrong = '';
    if (b.username != null && plainUser(b.username) !== me.low) { u.low = plainUser(b.username); wrong ||= userWrong(u.low); }
    if (b.name != null && plainName(b.name) !== me.name) { u.name = plainName(b.name); wrong ||= nameWrong(u.name); }
    if (b.color != null) { u.color = b.color; if (!COLORS.includes(u.color)) wrong ||= 'Pick one of the colors.'; }
    if (b.findable != null) u.findable = b.findable ? 1 : 0; if (b.newInvite === true) u.invite = this.newInvite();
    if (wrong) return no(400, wrong); if (this.taken(u.low, me.id)) return no(409, TAKEN);
    this.sql(`UPDATE users SET low = ?, name = ?, color = ?, findable = ?, invite = ? WHERE id = ?`, u.low, u.name, u.color, u.findable, u.invite, me.id);
    return json(this.profile(this.sql(`SELECT * FROM users WHERE id = ?`, me.id)[0]));
  }
  async newKeyFor(id) { // each device has its own key; the oldest go once there are more than ten
    const key = newKey(), h = await hash(key); this.sql(`INSERT INTO keys VALUES (?, ?, ?)`, h, id, Date.now());
    this.sql(`DELETE FROM keys WHERE user = ? AND key NOT IN (SELECT key FROM keys WHERE user = ? ORDER BY made DESC LIMIT ${KEYS})`, id, id); return key;
  }
  about(me) {
    const t = this.sql(`SELECT COALESCE(SUM(seconds),0) AS seconds, COALESCE(SUM(plays),0) AS plays, COUNT(*) AS songs FROM listens WHERE user = ?`, me.id)[0];
    return {...this.profile(me), ...t, top:this.sql(`SELECT song, seconds, plays FROM listens WHERE user = ? ORDER BY seconds DESC LIMIT 50`, me.id), saved:this.sql(`SELECT song FROM saves WHERE user = ? ORDER BY at DESC`, me.id).map(r => r.song)};
  }

  // ---- Listening: [{s: song, t: seconds, p: plays}] and hearts: [{s: song, on}] ----
  sync(b, me, ip) {
    const now = Date.now(), list = (Array.isArray(b.listens) ? b.listens : []).slice(0, 200).filter(l => l && SONG.test(l.s));
    let left = me ? Math.min(2e6, (now - me.synced)/1000 + 60) : 0; const fresh = []; // nobody can have listened for longer than the time that has passed
    for (const l of list) {
      const t = Math.max(0, Math.min(left, Math.round(+l.t || 0))), p = Math.max(0, Math.min(50, Math.floor(+l.p || 0))); left -= t;
      if (me && (t || p)) this.sql(`INSERT INTO listens VALUES (?, ?, ?, ?, ?) ON CONFLICT (user, song) DO UPDATE SET seconds = seconds + excluded.seconds, plays = plays + excluded.plays, last = excluded.last`, me.id, l.s, t, p, now);
      if (p && !this.over('play ' + ip, 240, HOUR, p)) { this.sql(`INSERT INTO plays VALUES (?, ?) ON CONFLICT (song) DO UPDATE SET n = n + excluded.n`, l.s, p); fresh.push(l.s); }
    }
    if (me) {
      if (list.length) this.sql(`UPDATE users SET synced = ? WHERE id = ?`, now, me.id);
      let i = 0; for (const h of (Array.isArray(b.saves) ? b.saves : []).slice(0, SAVES)) if (h && SONG.test(h.s)) h.on ? this.sql(`INSERT INTO saves SELECT ?, ?, ? WHERE (SELECT COUNT(*) FROM saves WHERE user = ?) < ${SAVES} ON CONFLICT DO NOTHING`, me.id, h.s, now + i++, me.id) : this.sql(`DELETE FROM saves WHERE user = ? AND song = ?`, me.id, h.s);
    }
    for (const s of new Set(fresh)) this.tell({s, plays:this.playsOf(s)});
    return json({ok:true});
  }
  playsOf(id) { return this.sql(`SELECT n FROM plays WHERE song = ?`, id)[0]?.n || 0; }

  // ---- Who is here. The object sleeps between messages; each connection carries its own note: {w: device, s: song}. ----
  join(req, url) {
    if (req.headers.get('upgrade')?.toLowerCase() !== 'websocket') return no(426, 'Live connections only');
    const w = url.searchParams.get('who') || ''; if (!WHO.test(w)) return no(400, 'Bad request');
    if (this.ctx.getWebSockets().length >= 2000) return no(503, 'Full');
    const [client, server] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(server); server.serializeAttachment({w, s:''});
    const c = this.count(); server.send(JSON.stringify({on:c.on, all:c.songs})); this.tell({on:c.on}, server);
    return new Response(null, {status:101, webSocket:client});
  }
  count(gone) { // one device counts once, however many tabs it has open
    const people = new Set(), at = new Map();
    for (const ws of this.ctx.getWebSockets()) { if (ws === gone || ws.readyState > 1) continue; const a = ws.deserializeAttachment(); if (!a) continue; people.add(a.w); if (a.s) at.has(a.s) ? at.get(a.s).add(a.w) : at.set(a.s, new Set([a.w])); }
    return {on:people.size, songs:Object.fromEntries([...at].map(([s, l]) => [s, l.size]))};
  }
  tell(o, not) { const t = JSON.stringify(o); for (const ws of this.ctx.getWebSockets()) if (ws !== not && ws.readyState < 2) try { ws.send(t); } catch {} }
  webSocketMessage(ws, m) {
    let s; try { s = JSON.parse(m).s; } catch { return; } if (s !== '' && !SONG.test(s)) return;
    const a = ws.deserializeAttachment(), was = a.s, now = Date.now(); if (was === s) return;
    const n = now - (a.t || 0) > 10e3 ? 1 : (a.n || 0) + 1; if (n > 20) { ws.close(1008, 'Slow down'); return this.left(ws); } // 20 changes in 10 seconds is not a person
    ws.serializeAttachment({w:a.w, s, n, t:n === 1 ? now : a.t}); const c = this.count(); for (const x of [was, s]) if (x) this.tell({s:x, n:c.songs[x] || 0});
  }
  left(ws) { const s = ws.deserializeAttachment()?.s, c = this.count(ws); this.tell(s ? {on:c.on, s, n:c.songs[s] || 0} : {on:c.on}, ws); }
  webSocketClose(ws, code) { try { ws.close(code === 1005 || code === 1006 ? 1000 : code, ''); } catch {} this.left(ws); }
  webSocketError(ws) { this.left(ws); }
}
