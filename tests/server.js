// The site's server on this computer, for tests: deno run --allow-net=127.0.0.1 --allow-read=. tests/server.js [port]
// It runs the real server/worker.js with small stand-ins for Cloudflare's database and live connections.
import {DatabaseSync} from 'node:sqlite';
import worker, {Hub} from '../server/worker.js';
const db = new DatabaseSync(':memory:'), live = new Set(); let waiting;
const ctx = {
  storage:{sql:{exec(q, ...v) { const rows = db.prepare(q).all(...v); return {toArray:() => rows}; }}},
  getWebSockets:() => [...live], acceptWebSocket(ws) { live.add(ws); },
};
const mail = []; // what would have been emailed. GET /mail shows it; POST /mail stands in for Brevo and fails for an address starting with fail@
const vars = {MAIL_KEY:'test-key', MAIL_FROM:'site@example.com', GOOGLE_ID:'g-id', GOOGLE_SECRET:'g-secret'};
let person = ''; // a pretend Google: POST /google/who sets who is signed in there, /google/auth sends them straight back, /google/token says who they are
if (Deno.args[1] === 'old') { // a database from before emails, with one account signed in with the key 'oldkey'
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('oldkey')))].map(b => b.toString(16).padStart(2,'0')).join('');
  db.exec(`CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, low TEXT NOT NULL UNIQUE, code TEXT NOT NULL, made INTEGER NOT NULL, synced INTEGER NOT NULL); INSERT INTO users VALUES (1, 'Old.One', 'old.one', 'x', 1, 1);
    CREATE TABLE keys (key TEXT PRIMARY KEY, user INTEGER NOT NULL, made INTEGER NOT NULL) WITHOUT ROWID; INSERT INTO keys VALUES ('${h}', 1, 1)`);
}
if (Deno.args[1] === 'nomail') vars.MAIL_KEY = vars.GOOGLE_ID = '';
let hub = new Hub(ctx, vars); hub = new Hub(ctx, vars); // twice, since Cloudflare wakes it again and again
class End { // the server's end of a live connection; messages wait until the browser's end is open
  out = []; note = null; get readyState() { return this.real ? this.real.readyState : 0; }
  serializeAttachment(a) { this.note = structuredClone(a); } deserializeAttachment() { return this.note; }
  send(t) { this.real?.readyState === 1 ? this.real.send(t) : this.out.push(t); } close(c, r) { this.real?.close(c === 1001 ? 1000 : c, r); }
}
globalThis.WebSocketPair = class { constructor() { this[0] = {}; this[1] = waiting = new End(); } };
const RealResponse = Response; globalThis.Response = class extends RealResponse { constructor(b, i) { if (i?.status === 101) { super(null, {status:200}); this.up = true; } else super(b, i); } };
const TYPES = {html:'text/html; charset=utf-8', js:'text/javascript', css:'text/css', woff2:'font/woff2'};
const files = async req => { const p = new URL(req.url).pathname, f = p === '/' ? '/index.html' : p; try { return new Response(await Deno.readFile(new URL('..' + f, import.meta.url)), {headers:{'content-type':TYPES[f.split('.').pop()] || 'text/plain'}}); } catch { return new Response('', {status:404}); } };
const env = {ASSETS:{fetch:files}, HUB:{idFromName:n => n, get:() => ({fetch:r => hub.fetch(r)})}};
Deno.serve({port:+(Deno.args[0] ?? 8787), hostname:'127.0.0.1', onListen:a => { vars.MAIL_URL = `http://127.0.0.1:${a.port}/mail`; vars.GOOGLE_AUTH = `http://127.0.0.1:${a.port}/google/auth`; vars.GOOGLE_TOKEN = `http://127.0.0.1:${a.port}/google/token`; console.log('ready ' + a.port); }}, async req => {
  const u = new URL(req.url), q = u.searchParams;
  if (u.pathname === '/google/who') { person = await req.text(); return Response.json({}); }
  if (u.pathname === '/google/auth') return new Response(null, {status:302, headers:{Location:`${q.get('redirect_uri')}?state=${q.get('state')}&${person ? 'code=' + encodeURIComponent(btoa(person)) : 'error=access_denied'}`}});
  if (u.pathname === '/google/token') { const f = await req.formData(); if (f.get('client_id') !== 'g-id' || f.get('client_secret') !== 'g-secret' || f.get('grant_type') !== 'authorization_code' || f.get('redirect_uri') !== u.origin + '/v1/google/back') return Response.json({}, {status:400});
    return Response.json({id_token:'x.' + btoa(JSON.stringify({iss:'https://accounts.google.com', aud:'g-id', exp:Date.now()/1000 + 3600, email_verified:true, ...JSON.parse(atob(f.get('code')))})).replace(/=+$/, '') + '.x'}); }
  if (u.pathname === '/mail') { if (req.method === 'GET') return Response.json(mail); const m = await req.json(); if (req.headers.get('api-key') !== 'test-key' || !m.sender.email || !m.subject || !m.htmlContent || m.to[0].email.startsWith('fail@')) return Response.json({}, {status:400}); mail.push({to:m.to[0].email, text:m.textContent}); return Response.json({messageId:'1'}, {status:201}); }
  const r = await worker.fetch(req, env); if (!r.up) return r;
  const end = waiting, {socket, response} = Deno.upgradeWebSocket(req); end.real = socket;
  socket.onopen = () => { for (const t of end.out) socket.send(t); end.out = []; };
  socket.onmessage = e => hub.webSocketMessage(end, e.data); socket.onclose = e => { hub.webSocketClose(end, e.code); live.delete(end); };
  return response;
});
