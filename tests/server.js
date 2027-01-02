// The site's server on this computer, for tests: deno run --allow-net=127.0.0.1 tests/server.js [port]
// It runs the real server/worker.js with small stand-ins for Cloudflare's database and live connections.
import {DatabaseSync} from 'node:sqlite';
import worker, {Hub} from '../server/worker.js';
const db = new DatabaseSync(':memory:'), live = new Set(); let waiting;
const ctx = {
  storage:{sql:{exec(q, ...v) { const rows = db.prepare(q).all(...v); return {toArray:() => rows}; }}},
  getWebSockets:() => [...live], acceptWebSocket(ws) { live.add(ws); },
};
const hub = new Hub(ctx);
class End { // the server's end of a live connection; messages wait until the browser's end is open
  out = []; note = null; get readyState() { return this.real ? this.real.readyState : 0; }
  serializeAttachment(a) { this.note = structuredClone(a); } deserializeAttachment() { return this.note; }
  send(t) { this.real?.readyState === 1 ? this.real.send(t) : this.out.push(t); } close(c, r) { this.real?.close(c === 1001 ? 1000 : c, r); }
}
globalThis.WebSocketPair = class { constructor() { this[0] = {}; this[1] = waiting = new End(); } };
const RealResponse = Response; globalThis.Response = class extends RealResponse { constructor(b, i) { if (i?.status === 101) { super(null, {status:200}); this.up = true; } else super(b, i); } };
const env = {HUB:{idFromName:n => n, get:() => ({fetch:r => hub.fetch(r)})}};
Deno.serve({port:+(Deno.args[0] ?? 8787), hostname:'127.0.0.1', onListen:a => console.log('ready ' + a.port)}, async req => {
  const r = await worker.fetch(req, env); if (!r.up) return r;
  const end = waiting, {socket, response} = Deno.upgradeWebSocket(req); end.real = socket;
  socket.onopen = () => { for (const t of end.out) socket.send(t); end.out = []; };
  socket.onmessage = e => hub.webSocketMessage(end, e.data); socket.onclose = e => { hub.webSocketClose(end, e.code); live.delete(end); };
  return response;
});
