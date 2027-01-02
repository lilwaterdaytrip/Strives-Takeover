// Plays a whole studio session, every take in the order it was recorded, without downloading the zip.
// The zip's own list says where each take is. Pro Tools numbers the takes on each track and writes the time into every one,
// so each track is already in order and the times say which track comes next. Times are read a few takes ahead, never all at once.
(() => {
  const MB = 1048576, AHEAD = 12, td = new TextDecoder, latin = new TextDecoder('latin1'), lists = new Map();
  const view = b => new DataView(b.buffer, b.byteOffset, b.length);
  async function read(file, at, n, on, rush) { // any stretch of the stored file, a few 1 MB pieces at a time
    const end = Math.min(file.size, at+n), cuts = []; for (let a = at; a < end; a = (Math.floor(a/MB)+1)*MB) cuts.push(a);
    const out = new Uint8Array(Math.max(0, end-at)); let next = 0, done = 0;
    await Promise.all(Array.from({length:Math.min(4, cuts.length)}, async () => { while (next < cuts.length) { const i = next++, a = cuts[i], size = (cuts[i+1] ?? end)-a, b = await W.comp.peek(file, a, size, rush); if (b.length < size) throw Error('short'); out.set(b.subarray(0, size), a-at); on?.(++done/cuts.length); } }));
    return out;
  }
  async function contents(file) { // the list at the end of the zip
    const from = Math.max(0, file.size-66000), tail = await read(file, from, 66000), t = view(tail); let i = tail.length-22; while (i >= 0 && t.getUint32(i, true) !== 0x06054b50) i--; if (i < 0) throw Error('no list');
    let len = t.getUint32(i+12, true), off = t.getUint32(i+16, true);
    if (i >= 20 && t.getUint32(i-20, true) === 0x07064b50) { const z = view(await read(file, Number(t.getBigUint64(i-12, true)), 56)); len = Number(z.getBigUint64(40, true)); off = Number(z.getBigUint64(48, true)); } // zips over 4 GB
    const c = off >= from ? tail.subarray(off-from, off-from+len) : await read(file, off, len), d = view(c), out = [];
    for (let p = 0; p+46 <= c.length && d.getUint32(p, true) === 0x02014b50;) {
      const nl = d.getUint16(p+28, true), xl = d.getUint16(p+30, true), day = d.getUint16(p+14, true), e = {name:td.decode(c.subarray(p+46, p+46+nl)), way:d.getUint16(p+10, true), packed:d.getUint32(p+20, true), size:d.getUint32(p+24, true), at:d.getUint32(p+42, true), day:`${1980+(day>>9)}-${String(day>>5 & 15).padStart(2,0)}-${String(day & 31).padStart(2,0)}`};
      for (let x = p+46+nl, end = x+xl; x+4 <= end;) { const n = d.getUint16(x+2, true); if (d.getUint16(x, true) === 1) { let q = x+4; for (const k of ['size','packed','at']) if (e[k] === 0xffffffff) { e[k] = Number(d.getBigUint64(q, true)); q += 8; } } x += 4+n; }
      out.push(e); p += 46+nl+xl+d.getUint16(p+32, true);
    }
    return out;
  }
  // Takes are numbered recordings. Beats, bounces, fades and pieces made by an effect afterwards are not.
  const NUM = /[_#](\d+)((?:[-.]\d+)*)(\.[LR])?\.wav$/i, MADE = /-[A-Z][\w .]*_\d+(?:[-.]\w+)?\.wav$/, BEAT = /\d ?bpm(?![a-z])|(?<![a-z])bpm ?\d| - [A-G][b#]?m? - \d|instrumental/i, NOT = /__MACOSX|(?:^|\/)(?:\._[^/]*$|bounced files\/|fade files\/|rendered files\/|session file backups\/)/i;
  function tracks(list) { // the takes on each track, by number
    const all = []; for (const e of list) { const name = e.name.split('/').pop(), m = name.match(NUM); if (!m || NOT.test(e.name) || MADE.test(name) || BEAT.test(name) || e.size < 20000) continue; all.push({...e, file:name, n:+m[1], cut:m[2], side:(m[3]||'').toUpperCase(), on:e.name.slice(0, -m[0].length).replace(/\.\d+$/, '')}); }
    const mono = all.filter(e => !e.side), use = mono.length > 2 ? mono : all.filter(e => e.side !== '.R'), seen = new Set(), by = new Map();
    use.sort((a, b) => a.n-b.n || a.cut.length-b.cut.length || (a.name < b.name ? -1 : 1));
    for (const e of use) { const same = e.file+'|'+e.size; if (seen.has(same)) continue; seen.add(same); by.has(e.on) ? by.get(e.on).push(e) : by.set(e.on, [e]); } // a copy of the session inside the zip adds nothing
    return [...by.values()];
  }
  async function opened(e, want) { // the first bytes of the sound itself
    const d = view(want), from = 30+d.getUint16(26, true)+d.getUint16(28, true); e.from = e.at+from; const raw = want.subarray(from); if (!e.way) return raw;
    const un = new DecompressionStream('deflate-raw'), w = un.writable.getWriter(), r = un.readable.getReader(), got = []; let n = 0; w.write(raw).catch(() => {}); w.close().catch(() => {});
    try { while (n < 1200) { const {done, value} = await r.read(); if (done) break; got.push(value); n += value.length; } } catch {} // it stops short, which is all we need
    r.cancel().catch(() => {}); const out = new Uint8Array(n); let p = 0; for (const g of got) { out.set(g, p); p += g.length; } return out;
  }
  async function stamp(file, e) { // when it was recorded, from the note Pro Tools leaves at the top of a wav
    const b = await opened(e, await read(file, e.at, 2600, null, 'high')), d = view(b), str = (a, n) => latin.decode(b.subarray(a, a+n)).split('\0')[0];
    for (let p = 12; p+8 <= b.length;) { const n = d.getUint32(p+4, true); if (str(p, 4) === 'bext' && p+346 <= b.length) { const date = str(p+328, 10), time = str(p+338, 8); if (/^\d{4}-\d\d-\d/.test(date) && /^\d\d:\d\d/.test(time)) { e.date = date.length < 10 && e.day.startsWith(date) ? e.day : date; e.time = time; } return; } p += 8+n+(n & 1); }
  }
  async function sound(file, e, on, part) { // unpacked as it arrives and handed on in 1 MB pieces, so a long take can start before it is all here
    if (e.from == null) await opened(e, await read(file, e.at, 2600, null, 'high'));
    const pieces = [], end = e.from+e.packed, cuts = []; for (let a = e.from; a < end; a = (Math.floor(a/MB)+1)*MB) cuts.push(a);
    let held = [], size = 0, done = 0, stop = false, next = 0; const give = last => { while (size >= MB || last && size) { const b = new Blob(held), p = b.slice(0, MB); held = b.size > MB ? [b.slice(MB)] : []; size = Math.max(0, b.size-MB); pieces.push(p); part?.(pieces.length-1, p); } };
    const got = cuts.map(() => { let ok, no; const p = new Promise((a, b) => { ok = a; no = b; }); p.catch(() => {}); return {p, ok, no}; });
    const work = async () => { while (next < cuts.length && !stop) { const i = next++; try { got[i].ok(await read(file, cuts[i], (cuts[i+1] ?? end)-cuts[i], null, 'high')); on?.(++done/cuts.length); } catch (x) { stop = true; got.forEach(g => g.no(x)); } } };
    for (let i = 0; i < 4; i++) work();
    let i = 0, s = new ReadableStream({async pull(c) { if (i >= got.length) return c.close(); c.enqueue(await got[i].p); got[i++] = null; }}); if (e.way) s = s.pipeThrough(new DecompressionStream('deflate-raw'));
    const r = s.getReader(); try { for (;;) { const {done, value} = await r.read(); if (done) break; held.push(value); size += value.length; if (size >= MB) give(); } } catch (x) { stop = true; throw x; } give(true);
    return new Blob(pieces, {type:'audio/wav'});
  }
  const secs = t => t.slice(0,2)*3600 + t.slice(3,5)*60 + +t.slice(6,8);
  const before = (a, b) => { if (!a.time || !b.time) return false; if (a.date !== b.date) return a.date.length === 10 && b.date.length === 10 && a.date < b.date; const d = secs(b.time)-secs(a.time); return d > 0 && (a.date.length === 10 || d < 3600); }; // with the day's last digit missing, a big jump means another night
  const clock = t => { const h = +t.slice(0,2); return `${h%12 || 12}:${t.slice(3,5)} ${h < 12 ? 'AM' : 'PM'}`; };
  const when = e => !e.time ? 'Time not saved' : `${e.date.length === 10 ? W.date(e.date.replace(/-/g,'')) : W.date(e.date.slice(0,7).replace('-',''))}, ${clock(e.time)}`;

  let run = 0;
  async function play(file) { // says why when there is nothing to play
    const my = ++run; let list; try { list = lists.get(file.id) || tracks(await contents(file)); } catch { throw Error('Couldn’t open it. Try again.'); }
    lists.set(file.id, list); const total = list.reduce((n, t) => n+t.length, 0); if (!total) throw Error('No separate takes in this one');
    if (my !== run) return;
    const queue = [], heads = list.map(l => ({l, i:0, asked:0, last:null, turn:0})), name = file.label.replace(/\s*[\(\[{](?:pro ?tools|audio files|logic|ableton)[^)\]}]*[\)\]}]/gi, '').trim();
    queue.inOrder = true;
    let deep = 1; const ask = h => { for (; h.asked < Math.min(h.l.length, h.i+deep); h.asked++) { const e = h.l[h.asked]; e.read ??= stamp(file, e).catch(() => { e.read = null; }); } };
    async function next() { // the earliest take still waiting, over all tracks
      for (const h of heads) ask(h); await Promise.all(heads.map(h => Promise.all(h.l.slice(h.i, h.i+deep).map(e => e.read)))); let best = null;
      for (const h of heads) { let k = h.i; for (let j = h.i+1; j < Math.min(h.l.length, h.i+deep); j++) if (before(h.l[j], h.l[k])) k = j; if (k !== h.i) h.l.splice(h.i, 0, h.l.splice(k, 1)[0]); } // a number used twice: the clock settles it
      for (const h of heads) { const e = h.l[h.i]; if (!e) continue;
        if (h.seen !== e) { h.seen = e; const had = h.last; if (e.time) { if (had && e.date.length < 10 && e.date === had.date && secs(had.time)-secs(e.time) > 3600) h.turn++; h.last = e; h.key = `${e.date.padEnd(10, '0')}|${h.turn}|${e.time}`; } else h.key ??= ''; } // some files lose the last digit of the day, so a clock that jumps back means midnight passed
        if (!best || h.key < best.key) best = h; }
      if (!best) return false; const e = best.l[best.i++], no = queue.length+1;
      queue.push({id:`${file.id}/${e.name}`, title:`${name}, take ${no} of ${total}`, sub:when(e), song:file.song, cf:file, ext:'wav', part:true, take:e, load:(on, part) => sound(file, e, on, part)}); return true;
    }
    const P = W.player; let wake = null; const heard = () => { wake?.(); wake = null; };
    const fill = async () => { // keeps the next takes lined up while this session plays, and stops when something else does
      let go; queue.growing = new Promise(r => { go = r; }); await new Promise(r => { P.audio.addEventListener('playing', r, {once:true}); setTimeout(r, 4000); }); deep = 4; // the first take gets the whole connection
      P.onchange.add(heard);
      try { for (;;) { const at = queue.indexOf(P.current()); if (at < 0 || P.queue() !== queue) { go?.(); queue.growing = null; break; } if (queue.length-at > AHEAD) { await new Promise(r => { wake = r; }); continue; } go ||= (queue.growing = new Promise(r => { go = r; }), go); let more = false; try { more = await next(); } finally { const told = go; go = null; if (!more) queue.growing = null; told(); } if (!more) break; } }
      finally { P.onchange.delete(heard); }
    };
    await next(); if (my !== run) return; P.play(queue, 0); fill(); return total;
  }
  W.session = {play, contents, tracks};
})();
