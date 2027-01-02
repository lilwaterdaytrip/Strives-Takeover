// node tests/shot.mjs "#/songs" "#/song/s-1" ...   Add --light for the light theme, --down to act as if Apple does not answer. Screenshots each route (desktop + phone) into tests/shots and reports errors and sideways scroll.
import http from 'node:http'; import { readFile, mkdir } from 'node:fs/promises'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import path from 'node:path';
import { answer } from './mock.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(process.env.PW_DIR || '/home/claude/tools/')('playwright');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const srv = http.createServer(async (q, r) => { const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); try { const b = await readFile(f); r.writeHead(200, { 'content-type': T[path.extname(f)] || 'text/plain' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
await new Promise(r => srv.once('listening', r));
const base = `http://localhost:${srv.address().port}/`; const out = path.join(root, 'tests/shots'); await mkdir(out, { recursive: true });
const args = process.argv.slice(2); const light = args.includes('--light'); const down = args.includes('--down'); const routes = args.filter(a => !a.startsWith('--'));
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined }); let bad = 0;
const hue = n => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><rect width="9" height="9" fill="hsl(${n * 31} 35% 45%)"/></svg>`;
for (const [name, width, height] of [['desk', 1280, 900], ['phone', 390, 844]]) {
  const c = await b.newContext({ viewport: { width, height }, colorScheme: 'dark' }); if (light) await c.addInitScript(() => localStorage.setItem('theme', 'light'));
  await c.route(/^https?:\/\/(?!localhost)/, r => { const u = new URL(r.request().url()); if (u.hostname.endsWith('mzstatic.com')) return r.fulfill({ contentType: 'image/svg+xml', body: hue(parseInt(u.pathname.split('/art/')[1]) || 0) }); if (u.hostname === 'itunes.apple.com') return down ? r.abort() : r.fulfill({ headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify(answer(u.href)) }); r.abort(); });
  for (const route of routes.length ? routes : ['#/']) {
    const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !down) errs.push(m.text()); }); p.on('dialog', d => { errs.push('DIALOG'); d.dismiss(); });
    await p.goto(base + route); await p.waitForFunction(() => !document.querySelector('.loading'), null, { timeout: 15000 }).catch(() => errs.push('still loading')); await p.waitForTimeout(300);
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); const file = `${name}${light ? '-light' : ''}-${route.replace(/[^a-z0-9]+/gi, '_')}.png`;
    await p.screenshot({ path: path.join(out, file) }); if (errs.length || wide > 0) bad++;
    console.log(file, '|', await p.title(), '| sideways', wide, '|', errs.join(' ; ') || 'no errors'); await p.close();
  }
}
await b.close(); srv.close(); process.exit(bad ? 1 : 0);
