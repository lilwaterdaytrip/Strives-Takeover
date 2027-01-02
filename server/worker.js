// The 999 WRLD server: accounts, listening time, play counts and who is on the site right now.
// It runs on Cloudflare (Workers, free plan) and keeps everything in one Durable Object with its own small database.
// It shares nothing with any other app on the same Cloudflare account. Setup steps are in HANDOFF.md.
// Recovery codes, sign-in keys and network addresses are only stored hashed.

const CORS = {'Access-Control-Allow-Origin':'*', 'Access-Control-Allow-Headers':'authorization, content-type', 'Access-Control-Allow-Methods':'GET, POST', 'Access-Control-Max-Age':'86400'}; // no cookies are used, so any page may ask
const json = (o, status = 200) => Response.json(o, {status, headers:{...CORS, 'Cache-Control':'no-store'}});
const no = (status, error) => json({error}, status);

export default {
  fetch(req, env) {
    const {pathname} = new URL(req.url);
    if (!pathname.startsWith('/api/')) return env.ASSETS ? env.ASSETS.fetch(req) : no(404, 'Not found');
    if (req.method === 'OPTIONS') return new Response(null, {status:204, headers:CORS});
    return env.HUB.get(env.HUB.idFromName('main')).fetch(req);
  }
};

const SONG = {test:s => typeof s === 'string' && /^[a-z0-9-]{1,120}$/.test(s)}, NAME = /^[A-Za-z0-9_.-]{3,20}$/, WHO = /^[a-z0-9]{8,40}$/, ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // no I, L, O or U, so a code can't be misread
const hash = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2,'0')).join('');
const random = n => crypto.getRandomValues(new Uint8Array(n));
const newCode = () => [...random(16)].map(b => ABC[b & 31]).join(''), newKey = () => [...random(32)].map(b => b.toString(16).padStart(2,'0')).join('');
const plainCode = c => String(c || '').toUpperCase().replace(/[^0-9A-Z]/g,'').replace(/[IL]/g,'1').replace(/O/g,'0');
const HOUR = 3600e3, KEYS = 10, SAVES = 5000;

export class Hub {
  constructor(ctx) {
    this.ctx = ctx; this.sql = (q, ...v) => ctx.storage.sql.exec(q, ...v).toArray();
    this.sql(`CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, low TEXT NOT NULL UNIQUE, code TEXT NOT NULL, made INTEGER NOT NULL, synced INTEGER NOT NULL)`);
    this.sql(`CREATE TABLE IF NOT EXISTS keys (key TEXT PRIMARY KEY, user INTEGER NOT NULL, made INTEGER NOT NULL) WITHOUT ROWID`);
    this.sql(`CREATE INDEX IF NOT EXISTS keys_user ON keys (user)`);
    this.sql(`CREATE TABLE IF NOT EXISTS listens (user INTEGER NOT NULL, song TEXT NOT NULL, seconds INTEGER NOT NULL, plays INTEGER NOT NULL, last INTEGER NOT NULL, PRIMARY KEY (user, song)) WITHOUT ROWID`);
    this.sql(`CREATE TABLE IF NOT EXISTS saves (user INTEGER NOT NULL, song TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user, song)) WITHOUT ROWID`);
    this.sql(`CREATE TABLE IF NOT EXISTS plays (song TEXT PRIMARY KEY, n INTEGER NOT NULL) WITHOUT ROWID`);
    this.sql(`CREATE TABLE IF NOT EXISTS limits (k TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL) WITHOUT ROWID`);
  }

  async fetch(req) {
    const url = new URL(req.url), path = url.pathname.slice(5);
    try {
      if (path === 'live') return this.join(req, url);
      if (path === 'song' && req.method === 'GET') { const id = url.searchParams.get('id') || ''; return SONG.test(id) ? json({plays:this.playsOf(id)}) : no(400, 'No such song'); }
      if (req.method !== 'POST') return no(405, 'Wrong method');
      if (+req.headers.get('content-length') > 6e5) return no(413, 'Too much at once');
      const text = await req.text(); if (text.length > 6e5) return no(413, 'Too much at once');
      let b; try { b = JSON.parse(text || '{}'); } catch { return no(400, 'Bad request'); } if (!b || typeof b !== 'object') return no(400, 'Bad request');
      const ip = (await hash('ip ' + (req.headers.get('cf-connecting-ip') || ''))).slice(0, 24);
      if (path === 'signup') return this.signup(b, ip); if (path === 'signin') return this.signin(b, ip);
      const sent = (req.headers.get('authorization') || '').replace(/^Bearer /, ''), key = sent && await hash(sent), me = key && this.sql(`SELECT users.* FROM keys JOIN users ON users.id = keys.user WHERE keys.key = ?`, key)[0];
      if (sent && !me) return no(401, 'Signed out');
      if (path === 'sync') return this.sync(b, me, ip);
      if (!me) return no(401, 'Sign in first');
      if (path === 'me') return json(this.about(me));
      if (path === 'signout') { this.sql(`DELETE FROM keys WHERE key = ?`, key); return json({ok:true}); }
      if (path === 'code') { const code = newCode(), h = await hash(me.low + ' ' + code); this.sql(`UPDATE users SET code = ? WHERE id = ?`, h, me.id); this.sql(`DELETE FROM keys WHERE user = ? AND key <> ?`, me.id, key); return json({code}); } // a new code signs the other devices out
      if (path === 'delete') { for (const t of ['keys','listens','saves']) this.sql(`DELETE FROM ${t} WHERE user = ?`, me.id); this.sql(`DELETE FROM users WHERE id = ?`, me.id); return json({ok:true}); }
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
  async signup(b, ip) {
    const name = String(b.name || '').trim(), low = name.toLowerCase(); if (!NAME.test(name)) return no(400, 'Use 3 to 20 letters, numbers, dots, dashes or underscores.');
    if (this.sql(`SELECT 1 FROM users WHERE low = ?`, low).length) return no(409, 'That name is taken. Try another one.');
    if (this.over('up ' + ip, 5, HOUR)) return no(429, 'Too many new accounts from here. Try again in an hour.');
    const code = newCode(), h = await hash(low + ' ' + code), now = Date.now();
    if (this.sql(`SELECT 1 FROM users WHERE low = ?`, low).length) return no(409, 'That name is taken. Try another one.'); // someone took it a moment ago
    const {id} = this.sql(`INSERT INTO users (name, low, code, made, synced) VALUES (?, ?, ?, ?, ?) RETURNING id`, name, low, h, now, now)[0];
    return json({name, code, key:await this.newKeyFor(id)});
  }
  async signin(b, ip) {
    if (this.over('in ' + ip, 20, HOUR / 4)) return no(429, 'Too many tries. Wait 15 minutes.');
    const low = String(b.name || '').trim().toLowerCase(), h = await hash(low + ' ' + plainCode(b.code)), u = this.sql(`SELECT id, name FROM users WHERE low = ? AND code = ?`, low, h)[0];
    return u ? json({name:u.name, key:await this.newKeyFor(u.id)}) : no(401, 'That name and code don’t match.');
  }
  async newKeyFor(id) { // each device has its own key; the oldest go once there are more than ten
    const key = newKey(), h = await hash(key); this.sql(`INSERT INTO keys VALUES (?, ?, ?)`, h, id, Date.now());
    this.sql(`DELETE FROM keys WHERE user = ? AND key NOT IN (SELECT key FROM keys WHERE user = ? ORDER BY made DESC LIMIT ${KEYS})`, id, id); return key;
  }
  about(me) {
    const t = this.sql(`SELECT COALESCE(SUM(seconds),0) AS seconds, COALESCE(SUM(plays),0) AS plays, COUNT(*) AS songs FROM listens WHERE user = ?`, me.id)[0];
    return {name:me.name, made:me.made, ...t, top:this.sql(`SELECT song, seconds, plays FROM listens WHERE user = ? ORDER BY seconds DESC LIMIT 50`, me.id), saved:this.sql(`SELECT song FROM saves WHERE user = ? ORDER BY at DESC`, me.id).map(r => r.song)};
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
