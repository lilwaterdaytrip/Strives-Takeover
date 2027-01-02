// Games: daily song, higher or lower, put in order, blind ranking.
// Every listener sits on a wrapper that goes away with the page, so there is nothing global to clean up.
(() => {
  const {esc, era, store, time, sleeve} = W;
  const filler = /interlude|skit|speaks|\(intro\)|^intro\b|outro/i;
  // With the comp connected every game draws from it. comp is 'facts' when enough songs have every fact, or 'plain' when only
  // what the files themselves say is known. It is '' without a comp.
  const post = s => (s.era === 'POST' || s.recEra === 'POST') && !s.files?.some(W.alive); // the owner wants no posthumous songs in any game. One with a session version from his lifetime, like Jeffrey, is not one
  let comp, real, pool, asked, sized, placed, deck; // pool: what can be guessed in daily and practice, asked: what can be the answer, sized: higher or lower, placed: put in order
  const credits = s => !!s.prod.length + !!s.studios?.length + !!s.eng?.length;
  const dated = s => s.rec.length === 8;
  function stock() {
    comp = W.comp?.connected ? 'plain' : ''; deck = null; real = W.all.filter(s => !filler.test(s.title) && !post(s));
    pool = comp ? real.filter(s => s.len) : real.filter(s => s.rec.length === 8 && s.len && s.prod.length); // every clue is known
    asked = pool; const known = comp ? pool.filter(s => dated(s) && credits(s) > 1) : []; if (known.length >= 30) { comp = 'facts'; asked = known; } // every song can be guessed; the answer always has its recording date and at least two of producer, studio and engineer
    sized = comp ? real.filter(s => s.len) : pool;
    placed = comp ? real : pool;
  }
  stock();
  // Solo or feature goes by the song's own name and its released version. A song he is a guest on is a feature too. Later versions with a guest added are not.
  const GUEST = /[([{]\s*(?:feat|ft|with)\b|\b(?:feat|ft)\./i, HIS = /(?:feat|ft)\. ?(?:Juice ?WRLD|JuiceTheKidd)/i;
  const feature = s => GUEST.test(s.title) || !!s.files?.some(f => f.kind === 'song' && (f.out && GUEST.test(f.name) || HIS.test(f.name)));
  const eraAt = s => W.eras.indexOf(era(s.recEra));
  const apart = (a, b) => eraAt(a) !== eraAt(b) || (dated(a) && dated(b) && a.rec !== b.rec); // do we know which came first?
  const earlier = (a, b) => eraAt(a) - eraAt(b) || (a.rec < b.rec ? -1 : 1);
  const state = s => s.status === 'released' ? 'Released' : 'Unreleased', letter = s => (s.key.match(/[a-z0-9]/) || ['?'])[0].toUpperCase();
  const MAX = 8;
  const calm = matchMedia('(prefers-reduced-motion:reduce)'), mouse = matchMedia('(hover:hover)');
  const names = {daily:'Daily song', unlimited:'Unlimited', practice:'Unlimited', higher:'Higher or lower', order:'Put in order', blind:'Blind ranking'};

  const pick = a => a[Math.floor(Math.random() * a.length)];
  const shuffle = (a, r = Math.random) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // Deals every song once with the eras spread out: each era's songs sit at even steps through the deck, and no era comes twice in a row.
  function deal(songs, r) {
    const by = new Map(), line = [], out = []; for (const s of shuffle(songs, r)) by.has(s.recEra) ? by.get(s.recEra).push(s) : by.set(s.recEra, [s]);
    for (const l of by.values()) { const from = r() * .4; l.forEach((s, i) => line.push([(i + from + r() * .6) / l.length, s])); }
    line.sort((a, b) => a[0] - b[0]);
    while (line.length) { const last = out.at(-1)?.recEra, i = line.findIndex(x => x[1].recEra !== last); out.push(line.splice(Math.max(0, i), 1)[0][1]); }
    return out;
  }
  const day = d => `${W.MON[+d.slice(4,6) - 1].slice(0,3)} ${+d.slice(6)}, ${d.slice(0,4)}`;
  const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const slide = (el, from, ms = 160) => { if (!calm.matches && el.animate) el.animate([from, {transform:'none', opacity:1}], {duration:ms, easing:'ease-out'}); };
  const mount = (root, _, html) => { const b = document.createElement('div'); b.className = 'g'; b.innerHTML = html; root.append(b); return b; };
  const head = (name, text, extra = '') => `<div class="g-head"><a class="g-back" href="#games">All games</a><h1>${name}</h1><p>${text}</p>${extra}</div>`;
  const songLink = s => `<a href="#song-${s.id}">${esc(s.short)}</a>`;

  function copy(btn, text) {
    const fail = () => { // no clipboard access: leave the text on screen, selected
      let t = btn.parentNode.parentNode.querySelector('.g-copy');
      if (!t) { t = document.createElement('textarea'); t.className = 'field g-copy'; t.readOnly = true; t.rows = 6; t.setAttribute('aria-label', 'Text to copy'); btn.parentNode.after(t); }
      t.value = text; t.focus(); t.select(); btn.textContent = 'Copy it from the box';
    };
    try { navigator.clipboard.writeText(text).then(() => { btn.textContent = 'Copied'; }, fail); } catch { fail(); }
  }

  /* Daily */
  const dayNumber = d => Math.round(Date.UTC(+d.slice(0,4), +d.slice(4,6) - 1, +d.slice(6)) / 864e5);
  // one fixed shuffle, one song a day, so nothing repeats until every song has had a turn
  const dailySong = d => { const s = store.get('daily', null), kept = s && s.day === d && (s.comp || '') === comp && W.byId.get(s.answer); if (kept && !post(kept)) return kept; // new uploads mustn't change today's song
    deck = deck || deal(asked.slice().sort((a, b) => a.id < b.id ? -1 : 1), W.rng('999 wrld daily')); return deck[dayNumber(d) % deck.length]; };
  const isHint = id => /^\?\d$/.test(id); // a hint sits among the guesses as ? and the number of the box it opened
  const dailyState = d => { const s = store.get('daily', null); return s && s.day === d && (s.comp || '') === comp && !(W.byId.has(s.answer) && post(W.byId.get(s.answer))) && Array.isArray(s.guesses) ? {day:d, guesses:s.guesses.filter(id => W.byId.has(id) || isHint(id)).slice(0, MAX)} : {day:d, guesses:[]}; };
  const streak = d => { const s = store.get('streak', {n:0, best:0, last:''}); return {...s, now: s.last && dayNumber(d) - dayNumber(s.last) <= 1 ? s.n : 0}; };
  const streakText = d => { const s = streak(d); return s.best ? `Streak ${many(s.now, 'day')}, best ${s.best}` : 'No streak yet'; };

  function clues(g, a, c = comp) {
    const none = (x, v) => [x ? v : 'Not known', 'No clue', '?'], cmp = (x, y, more, less) => x === y ? ['Same', '='] : y > x ? [more, '+'] : [less, '-'];
    if (c === 'plain') return [
      ['Era', era(g.recEra).name, ...cmp(eraAt(g), eraAt(a), 'Later', 'Earlier')],
      ['Status', state(g), ...(state(g) === state(a) ? ['Same', '='] : ['Different', 'x'])],
      ['Length', time(g.len), ...cmp(g.len, a.len, 'Longer', 'Shorter')],
      ['Versions', W.versions(g), ...cmp(W.versions(g), W.versions(a), 'More', 'Fewer')],
      ['First letter', letter(g), ...cmp(letter(g), letter(a), 'Later in A to Z', 'Earlier in A to Z')],
    ];
    const order = eraAt, share = (k, x, y) => { if (!x?.length || !y?.length) return [k, ...none(x?.length, (x||[]).slice(0,2).join(', '))]; const b = x.filter(p => y.includes(p)); return [k, (b.length ? b : x).slice(0,2).join(', '), ...(b.length ? [x.length === y.length && b.length === x.length ? 'Same' : 'Shared', '='] : ['Not shared', 'x'])]; };
    return [
      ['Era', era(g.recEra).name, ...cmp(order(g), order(a), 'Later', 'Earlier')],
      ['Recorded', ...(dated(g) && dated(a) ? g.rec !== a.rec && g.rec.slice(0, 6) === a.rec.slice(0, 6) ? [day(g.rec), a.rec > g.rec ? 'Later, same month' : 'Earlier, same month', a.rec > g.rec ? '+' : '-', true] : [day(g.rec), ...cmp(g.rec, a.rec, 'Later', 'Earlier')] : none(dated(g), dated(g) && day(g.rec)))],
      ['Length', time(g.len), ...cmp(g.len, a.len, 'Longer', 'Shorter')],
      ['Solo or feature', feature(g) ? 'Feature' : 'Solo', ...(feature(g) === feature(a) ? ['Same', '='] : ['Different', 'x'])],
      share('Producer', g.prod, a.prod),
      ...(c === 'facts' ? [share('Studio', g.studios, a.studios), share('Engineer', g.eng, a.eng)] : []),
    ];
  }
  const hintRow = (k, a, n, c) => { const [name, v] = clues(a, a, c)[k]; return `<li class="g-guess g-tip"><div class="g-who"><span class="g-mark" aria-hidden="true">?</span><span><small>Guess ${n}</small><b>Hint</b></span></div><div class="g-clue g-hit"><small>${name}</small><span>${esc(v)}</span></div></li>`; };
  const guessRow = (g, a, n, c) => isHint(g) ? hintRow(+g[1], a, n, c) : rowOf(W.byId.get(g), a, n, c);
  const rowOf = (g, a, n, c) => `<li class="g-guess"><div class="g-who">${sleeve(g)}<span><small>Guess ${n}</small><b>${esc(g.short)}</b></span></div>${clues(g, a, c).map(([k, v, word, m, near]) => `<div class="g-clue${m === '=' ? ' g-hit' : near ? ' g-near' : ''}"><small>${k}</small><span>${esc(v)}</span><b>${word}</b></div>`).join('')}</li>`;
  const pips = (n, won) => `<span class="g-pips" aria-hidden="true">${Array.from({length:MAX}, (_, i) => `<i class="${i < n ? won && i === n - 1 ? 'g-won' : 'g-used' : ''}"></i>`).join('')}</span>`;

  // Unlimited: the daily game with no end. Every song comes up once before any repeats.
  let pile = [], pileOf = null, pileSeed;
  const draw = songs => { // the place in the deck is kept, so reopening the site carries on instead of shuffling again
    let at = store.get('deck', null); if (!at || at.n !== songs.length || !(at.i < at.n)) at = {seed:Math.random(), n:songs.length, i:0};
    if (pileOf !== songs || pileSeed !== at.seed) { pileOf = songs; pileSeed = at.seed; pile = deal(songs.slice().sort((a, b) => a.id < b.id ? -1 : 1), W.rng(at.seed)); }
    const s = pile[at.i]; store.set('deck', {...at, i:at.i + 1}); return s; };
  const tally = () => store.get('unlimited', {played:0, won:0, run:0, best:0});
  const tallyText = () => { const t = tally(); return t.played ? `Solved ${t.won} of ${t.played}. Streak ${t.run}, best ${t.best}` : 'No songs played yet'; };
  const count = won => { const t = tally(); t.played++; if (won) { t.won++; t.run++; t.best = Math.max(t.best, t.run); } else t.run = 0; store.set('unlimited', t); };

  function playDaily(root, practice) {
    const today = W.today(), mode = comp, songs = pool, answers = asked, kinds = {facts:'Era, date, length, solo or feature, producer, studio, engineer', plain:'Era, status, length, versions, first letter', '':'Era, date, length, solo or feature, producer'}[comp]; // a game keeps the list it started with
    let answer = practice ? draw(answers) : dailySong(today), guesses = practice ? [] : dailyState(today).guesses, hits = [], on = 0;
    const box = mount(root, 'GBGR', head(practice ? 'Unlimited' : "Guess today's song",
      `${practice ? 'Keep guessing, song after song. Skipping after a guess counts as a miss.' : mode ? 'One song from your comp each day.' : 'Everyone gets the same song today.'} Each clue is about the answer, so "earlier" means it ${mode === 'plain' ? 'is from an era' : 'was recorded'} before your guess.`, practice ? '<p class="g-run" role="status"></p>' : '') +
      `<div class="g-end" tabindex="-1" hidden></div>
      <div class="g-ask"><label for="g-q"></label><div class="g-combo">
        <input class="field" id="g-q" type="text" role="combobox" aria-expanded="false" aria-controls="g-list" aria-autocomplete="list" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" placeholder="Type a song title">
        <div class="g-list" id="g-list" role="listbox" aria-label="Songs" hidden></div></div>
        <div class="g-count"></div><button class="btn alt g-hint" type="button" data-do="hint">Get a hint <small>Uses a guess</small></button></div>
      <p class="g-say" role="status"></p><ol class="g-board" reversed></ol>
      <div class="acts g-foot"><a class="btn alt" href="${practice ? '#play-daily' : '#play-unlimited'}">${practice ? "Go to today's song" : 'Play Unlimited'}</a>${practice ? '<button class="btn alt" type="button" data-do="new">Skip to another song</button>' : ''}</div>`);
    if (mode === 'facts') box.classList.add('g-seven');
    const $ = s => box.querySelector(s), q = $('#g-q'), list = $('.g-list'), board = $('.g-board'), end = $('.g-end'), say = $('.g-say');
    const won = () => guesses.at(-1) === answer.id, over = () => won() || guesses.length >= MAX;

    function close() { list.hidden = true; hits = []; q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); }
    function mark(i) {
      const a = list.children[on], b = list.children[i];
      if (a) a.setAttribute('aria-selected', 'false');
      if (b) { b.setAttribute('aria-selected', 'true'); q.setAttribute('aria-activedescendant', b.id); }
      on = i;
    }
    const called = new Map();
    function search() {
      const k = W.norm(q.value); if (!k) return close();
      const first = [], rest = [], other = [];
      called.clear();
      for (const s of songs) { if (guesses.includes(s.id)) continue; const i = s.key.indexOf(k); if (i >= 0) { (i === 0 ? first : rest).push(s); continue; }
        const a = s.aka?.find(x => W.norm(x).startsWith(k)); if (a) { called.set(s, a); other.push(s); } else if (W.norm(s.title).includes(k)) other.push(s); } // another name for it, or a guest
      hits = first.concat(other.filter(s => called.has(s) && W.norm(called.get(s)) === k), rest, other.filter(s => !called.has(s) || W.norm(called.get(s)) !== k)).slice(0, 10);
      list.innerHTML = hits.length ? hits.map((s, i) => `<div class="g-opt" role="option" id="g-o${i}" data-i="${i}" aria-selected="false">${esc(s.title)}${called.has(s) ? ` <small>also called ${esc(called.get(s))},</small>` : ''}${mode ? ` <small>${esc(era(s.recEra).name)}</small>` : ''}</div>`).join('')
        : `<p class="g-none">No song to guess by that name. ${mode ? 'Interludes, extended files and songs that only came out after he passed are left out.' : 'Interludes, posthumous songs and songs missing a date are left out.'}</p>`;
      list.hidden = false; q.setAttribute('aria-expanded', 'true'); q.removeAttribute('aria-activedescendant'); on = 0; if (hits.length) mark(0);
    }
    // A hint opens one box of the answer that no guess has matched yet. The last guess is for guessing.
    const shut = () => { const all = clues(answer, answer, mode), open = new Set(); for (const id of guesses) isHint(id) ? open.add(+id[1]) : clues(W.byId.get(id), answer, mode).forEach((c, i) => c[2] === 'Same' && open.add(i));
      return all.map((c, i) => i).filter(i => !open.has(i) && all[i][3] === '='); };
    const canHint = () => !over() && guesses.length < MAX - 1 && shut().length > 0;
    function hint() {
      if (!canHint()) return;
      const k = pick(shut()), c = clues(answer, answer, mode)[k]; guesses.push('?' + k); close(); q.value = '';
      board.insertAdjacentHTML('afterbegin', guessRow('?' + k, answer, guesses.length, mode)); slide(board.firstChild, {transform:'translateY(-10px)', opacity:0});
      if (!practice) store.set('daily', {day:today, guesses, answer:answer.id, comp:mode});
      say.textContent = `Hint. ${c[0]}: ${c[1]}.`; status(); if (mouse.matches) q.focus();
    }
    function status() {
      const done = over(); const tip = $('.g-hint'); tip.setAttribute('aria-disabled', !canHint()); tip.querySelector('small').textContent = guesses.length >= MAX - 1 ? 'Last guess is yours' : canHint() || done ? 'Uses a guess' : 'None left'; $('.g-ask').hidden = done; end.hidden = !done;
      $('label').textContent = `Guess ${guesses.length + 1} of ${MAX}`; $('.g-count').innerHTML = pips(guesses.length, won());
      if (practice) { $('.g-foot [data-do=new]').hidden = done; Feel.roll($('.g-run'), tallyText()); }
      if (!done) { end.textContent = ''; return; }
      end.innerHTML = `${sleeve(answer)}<div><h2>${won() ? `Got it in ${guesses.length}` : 'Out of guesses'}</h2><p>It was <b>${songLink(answer)}</b>, ${answer.rec ? `recorded ${W.date(answer.rec)}` : `from ${esc(era(answer.recEra).name)}`}. ${(n => n ? `You used ${many(n, 'hint')}. ` : '')(guesses.filter(isHint).length)}${answer.est ? 'About ' : ''}${time(answer.len)} long${answer.bpm ? `, ${answer.bpm} BPM` : ''}${answer.prod.length ? `, produced by ${esc(answer.prod.join(', '))}` : ''}.${mode === 'facts' ? ` Recorded at ${esc(answer.studios.join(' and '))} with ${esc(answer.eng.join(', '))}.` : ''}</p>
        ${practice ? '' : `<p>${streakText(today)}. A new song arrives at midnight.</p>`}
        <div class="acts">${practice ? '<button class="btn" type="button" data-do="new">Next song</button>' : '<button class="btn" type="button" data-do="copy">Copy result</button>'}${W.playable?.(answer) ? '<button class="btn alt" type="button" data-do="hear">Play the song</button>' : ''}</div></div>`;
    }
    function guess(s) {
      if (!s || over() || guesses.includes(s.id)) return;
      guesses.push(s.id); q.value = ''; close();
      board.insertAdjacentHTML('afterbegin', guessRow(s.id, answer, guesses.length, mode)); slide(board.firstChild, {transform:'translateY(-10px)', opacity:0});
      if (practice) { if (over()) count(won()); }
      else {
        store.set('daily', {day:today, guesses, answer:answer.id, comp:mode});
        if (over()) { const k = streak(today); if (k.last !== today) { const n = won() ? k.now + 1 : 0; store.set('streak', {n, best:Math.max(k.best, n), last:today}); } }
      }
      say.textContent = over() ? '' : `${s.short}: ${clues(s, answer, mode).map(c => `${c[0].toLowerCase()} ${c[2].toLowerCase()}`).join(', ')}.`;
      status();
      if (over()) { (practice ? end.querySelector('[data-do=new]') : end).focus({preventScroll:true}); // in Unlimited, Enter goes straight to the next song
        scrollTo(0, 0); if (won() && !practice) { const n = streak(today).now; Feel.win({title:'You got it', big:String(guesses.length), unit:guesses.length === 1 ? 'guess' : 'guesses', sub:n > 1 ? `${n} days in a row` : answer.short, from:end.querySelector('.sleeve')}); } } else if (!mouse.matches) q.blur(); // put the phone keyboard away so the clues show
    }
    function fresh() { if (guesses.length && !over()) count(false); answer = draw(answers); guesses = []; board.textContent = ''; say.textContent = ''; q.value = ''; close(); status(); if (mouse.matches) q.focus(); }

    board.innerHTML = guesses.map((id, i) => guessRow(id, answer, i + 1, mode)).reverse().join(''); status();
    q.addEventListener('input', search);
    q.addEventListener('focus', () => { if (q.value) search(); if (!mouse.matches) $('.g-ask').scrollIntoView({block:'start'}); });
    q.addEventListener('blur', close);
    q.addEventListener('keydown', e => {
      const n = hits.length;
      if (e.key === 'Escape') close();
      else if (e.key === 'Enter') { e.preventDefault(); if (!e.isComposing) guess(hits[on]); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (n) mark((on + (e.key === 'ArrowDown' ? 1 : n - 1)) % n); else search(); }
    });
    list.addEventListener('mousedown', e => e.preventDefault()); // keep focus in the input
    box.addEventListener('click', e => {
      const o = e.target.closest('.g-opt'), b = e.target.closest('[data-do]');
      if (o) guess(hits[o.dataset.i]);
      else if (b && b.dataset.do === 'new') fresh();
      else if (b && b.dataset.do === 'hint') hint();
      else if (b && b.dataset.do === 'hear') W.playSongs([answer]);
      else if (b) copy(b, `${W.SITE} daily song, ${W.date(today)}\n${won() ? `Got it in ${guesses.length} of ${MAX}` : `Missed it in ${MAX}`}\n\n${kinds}\n${guesses.map(id => isHint(id) ? 'Hint' : clues(W.byId.get(id), answer, mode).map(c => c[3]).join(' ')).join('\n')}\n\n${location.href.split('#')[0]}#play-daily`);
    });
  }

  /* Higher or lower */
  const facts = {
    len: {ok:s => s.len, gap:(a, b) => Math.abs(a.len - b.len) >= (a.est || b.est ? 15 : 5), // lengths worked out from file size are approximate
       ask:n => `Is ${n} longer or shorter?`, up:'Longer', down:'Shorter', show:s => time(s.len), val:s => s.len, name:'Length'},
    bpm: {ok:s => s.bpm, gap:(a, b) => Math.abs(a.bpm - b.bpm) >= 4, ask:n => `Is ${n} faster or slower?`, up:'Faster', down:'Slower', show:s => `${s.bpm} BPM`, val:s => s.bpm, name:'Speed'},
    rec: {ok:s => s.recEra !== 'POST' || dated(s), gap:apart, ask:n => `Was ${n} recorded later or earlier?`, up:'Later', down:'Earlier', show:s => dated(s) ? day(s.rec) : esc(era(s.recEra).name), more:(a, b) => earlier(a, b) < 0, name:'Recorded'},
    ver: {ok:s => W.versions(s), gap:(a, b) => W.versions(a) !== W.versions(b), ask:n => `Does your comp have more or fewer versions of ${n}?`, up:'More', down:'Fewer', show:s => many(W.versions(s), 'version'), val:W.versions, name:'Versions'},
  };
  function playHigher(root) {
    const songs = sized; let a, b, f, run = 0, best = store.get('higher', 0);
    const box = mount(root, 'AFF', head(names.higher, 'One wrong answer ends the run.', '<p class="g-run" role="status"></p>') +
      `<h2 class="g-prompt" tabindex="-1"></h2><div class="g-duel"><div class="g-side"></div><div class="g-side"></div></div><p class="g-verdict" role="status"></p><div class="g-pair"></div>`);
    const $ = s => box.querySelector(s), [left, right] = box.querySelectorAll('.g-side'), pair = $('.g-pair'), verdict = $('.g-verdict');
    const side = (s, v) => `${sleeve(s)}<div><h3>${esc(s.short)}</h3><small>${f.name}</small><p class="g-val">${v}</p></div>`;
    const score = () => { Feel.roll($('.g-run'), `Run ${run}, best ${best}`); };
    function round(next) {
      let fits = []; a = next;
      for (let t = 0; t < 50 && !fits.length; t++) { // some facts aren't known for some songs, so look for a pair that has one
        if (!a || t > 20) a = pick(songs); f = facts[pick(comp ? ['len', 'rec', 'bpm', 'ver'] : ['len', 'bpm', 'rec'])];
        fits = f.ok(a) ? songs.filter(s => s !== a && f.ok(s) && f.gap(a, s)) : [];
      }
      if (!fits.length) { box.innerHTML = head(names.higher, 'There aren’t enough songs in your comp for this one yet.'); return; }
      b = pick(fits);
      left.innerHTML = side(a, f.show(a)); right.innerHTML = side(b, '?');
      $('.g-prompt').textContent = f.ask(b.short); verdict.textContent = '';
      pair.innerHTML = `<button class="btn" type="button" data-up="1">${f.up}</button><button class="btn" type="button" data-up="0">${f.down}</button>`; score();
    }
    box.addEventListener('click', e => {
      const t = e.target.closest('.g-pair button'); if (!t) return;
      if (t.dataset.up === undefined) { const keep = t.dataset.next ? b : null; if (!keep) run = 0; round(keep); slide(right, {transform:'translateX(16px)', opacity:0}); $('.g-prompt').focus({preventScroll:true}); return; }
      const up = f.more ? f.more(a, b) : f.val(b) > f.val(a), ok = up === (t.dataset.up === '1'), v = right.querySelector('.g-val');
      v.textContent = f.show(b); slide(v, {transform:'translateY(8px)', opacity:0});
      let record = false; if (ok) { run++; if (run > best) { best = run; record = true; store.set('higher', best); } } score();
      verdict.textContent = ok ? `Right. It's ${(up ? f.up : f.down).toLowerCase()}.` : `Wrong, it's ${(up ? f.up : f.down).toLowerCase()}. You got ${run} in a row${run && run === best ? ', your best so far' : ''}.`;
      pair.innerHTML = ok ? '<button class="btn" type="button" data-next="1">Next song</button>' : '<button class="btn" type="button">Play again</button>'; pair.firstChild.focus({preventScroll:true});
    });
    round();
  }

  /* Put in order */
  function playOrder(root) {
    const box = mount(root, 'JW999', head(names.order, 'Put these five in the order he recorded them, earliest at the top. Use the arrows, or drag by the grip.') +
      `<ol class="g-sort"></ol><p class="g-verdict" role="status"></p><div class="acts"><button class="btn" type="button" data-do="check">Check order</button></div>`);
    const $ = s => box.querySelector(s), list = $('.g-sort'), say = $('.g-verdict'), act = $('[data-do]');
    const arrow = d => `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="3"/></svg>`;
    let done, drag;
    const ends = () => { const k = list.children; for (let i = 0; i < k.length; i++) { k[i].querySelector('[data-by="-1"]').setAttribute('aria-disabled', i === 0); k[i].querySelector('[data-by="1"]').setAttribute('aria-disabled', i === k.length - 1); } };
    function deal() {
      const five = []; for (const s of shuffle(placed)) { if (five.every(x => apart(x, s))) five.push(s); if (five.length === 5) break; }
      if (five.every((s, i) => !i || earlier(five[i-1], s) < 0)) five.reverse(); // never hand over a solved one
      list.innerHTML = five.map(s => `<li class="g-item" data-id="${s.id}"><span class="g-grip" aria-hidden="true">${arrow('M3 6h14M3 14h14')}</span><span class="g-art">${sleeve(s, {kind:'og'})}</span><div class="g-name"><b>${esc(s.short)}</b><small></small></div><div class="g-move"><button type="button" data-by="-1" aria-label="Move ${esc(s.short)} up">${arrow('M4 13l6-6 6 6')}</button><button type="button" data-by="1" aria-label="Move ${esc(s.short)} down">${arrow('M4 7l6 6 6-6')}</button></div></li>`).join('');
      list.classList.remove('g-done'); done = false; say.textContent = ''; act.textContent = 'Check order'; ends();
    }
    // The neighbour is what moves in the page, so the pressed button keeps focus and a dragged row keeps its pointer.
    function swap(li, by) { const o = by < 0 ? li.previousElementSibling : li.nextElementSibling; if (!o) return null; by < 0 ? li.after(o) : li.before(o); return o; }
    function check() {
      const ids = [...list.children].map(li => li.dataset.id), right = ids.slice().sort((x, y) => earlier(W.byId.get(x), W.byId.get(y))); let n = 0;
      [...list.children].forEach((li, i) => { const at = right.indexOf(ids[i]), ok = at === i; n += ok; li.classList.toggle('g-ok', ok); li.querySelector('.g-art').innerHTML = sleeve(W.byId.get(ids[i])); // the covers would give the era away, so they wait for the answer
        li.querySelector('small').textContent = (s => dated(s) ? W.date(s.rec) : era(s.recEra).name)(W.byId.get(ids[i])); li.querySelector('.g-move').innerHTML = `<span>${ok ? 'In place' : `Should be ${at + 1}`}</span>`; });
      const rec = store.get('order', {played:0, perfect:0}); rec.played++; if (n === 5) rec.perfect++; store.set('order', rec);
      done = true; list.classList.add('g-done'); act.textContent = 'Play five more';
      say.textContent = `${n === 5 ? 'All five in place.' : `${n} of 5 in place.`} Perfect rounds: ${rec.perfect} of ${rec.played}.`;
    }
    box.addEventListener('click', e => {
      if (e.target.closest('[data-do]')) return done ? (deal(), scrollTo(0, 0)) : check();
      const b = e.target.closest('[data-by]'); if (!b || done || b.getAttribute('aria-disabled') === 'true') return;
      const li = b.closest('li'), by = +b.dataset.by, h = li.offsetHeight + 8, o = swap(li, by); if (!o) return;
      slide(li, {transform:`translateY(${-by * h}px)`}); slide(o, {transform:`translateY(${by * h}px)`}); ends();
      say.textContent = `${li.querySelector('b').textContent} is now ${[...list.children].indexOf(li) + 1} of 5.`;
    });
    list.addEventListener('pointerdown', e => {
      const g = e.target.closest('.g-grip'); if (!g || done || drag || e.button) return; e.preventDefault();
      const li = g.closest('li'); g.setPointerCapture(e.pointerId); li.classList.add('g-drag');
      drag = {li, id:e.pointerId, y:e.clientY, h:new Map([...list.children].map(x => [x, x.offsetHeight + 8]))}; // measured once, not on every move
    });
    list.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return; const {li, h} = drag; let d = e.clientY - drag.y, o;
      while (d > 0 && (o = li.nextElementSibling) && d > h.get(o) / 2) { swap(li, 1); drag.y += h.get(o); d -= h.get(o); slide(o, {transform:`translateY(${h.get(li)}px)`}, 120); }
      while (d < 0 && (o = li.previousElementSibling) && -d > h.get(o) / 2) { swap(li, -1); drag.y -= h.get(o); d += h.get(o); slide(o, {transform:`translateY(${-h.get(li)}px)`}, 120); }
      li.style.transform = `translateY(${d}px)`;
    });
    const drop = e => { if (!drag || e.pointerId !== drag.id) return; const {li} = drag, was = li.style.transform; drag = null; li.style.transform = ''; li.classList.remove('g-drag'); if (was) slide(li, {transform:was}, 120); ends(); };
    list.addEventListener('pointerup', drop); list.addEventListener('pointercancel', drop);
    deal();
  }

  /* Blind ranking */
  let blind; // kept while the site is open, so looking a song up does not lose the list
  function playBlind(root) {
    if (!blind) blind = {songs:shuffle(real).slice(0, 10), slots:Array(10).fill(null), at:0};
    const box = mount(root, 'JUTE', head(names.blind, 'Ten songs, one at a time. Give each a spot from 1 to 10 before you see the next. Once placed, it stays.') +
      `<div class="g-blind"><div class="g-now" tabindex="-1"></div><ol class="g-slots"></ol></div>`);
    const now = box.querySelector('.g-now'), slots = box.querySelector('.g-slots');
    const slot = i => { const s = blind.slots[i]; return s ? `<div class="g-slot g-full"><b class="g-no">${i + 1}</b>${sleeve(s)}<span>${songLink(s)}</span></div>` : `<button class="g-slot" type="button" data-i="${i}" aria-label="Place at ${i + 1}"><b class="g-no">${i + 1}</b><span>Place here</span></button>`; };
    function show() {
      const s = blind.songs[blind.at]; box.firstChild.nextElementSibling.classList.toggle('g-over', !s);
      now.innerHTML = s ? `${sleeve(s)}<div><small>Song ${blind.at + 1} of 10</small><h2>${esc(s.short)}</h2><small>${esc(era(s.era).name)}</small></div>`
        : `<div><h2>That's your ten</h2><p>No take-backs. Copy it and send it to someone who'll argue.</p><div class="acts"><button class="btn" type="button" data-do="copy">Copy my ranking</button><button class="btn alt" type="button" data-do="new">Rank ten more</button></div></div>`;
    }
    const all = () => { slots.innerHTML = blind.slots.map((_, i) => `<li>${slot(i)}</li>`).join(''); show(); };
    box.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.i !== undefined) {
        const i = +b.dataset.i; blind.slots[i] = blind.songs[blind.at++]; slots.children[i].innerHTML = slot(i); slide(slots.children[i].firstChild, {transform:'translateX(-12px)', opacity:0});
        show(); now.focus({preventScroll:true}); if (blind.at < 10) slide(now, {transform:'translateY(10px)', opacity:0}); else scrollTo(0, 0);
      } else if (b.dataset.do === 'copy') copy(b, `My blind ranking on ${W.SITE}\n${blind.slots.map((s, i) => `${i + 1}. ${s.short}`).join('\n')}`);
      else { blind = {songs:shuffle(real).slice(0, 10), slots:Array(10).fill(null), at:0}; all(); scrollTo(0, 0); }
    });
    all();
  }

  /* Hub */
  function hub(root) {
    const t = W.today(), g = dailyState(t).guesses, won = g.at(-1) === dailySong(t).id, done = won || g.length >= MAX;
    const best = store.get('higher', 0), ord = store.get('order', {played:0, perfect:0}), art = shuffle(pool, W.rng('hub')).slice(0, 2);
    mount(root, 'HIH', `<div class="flag"><h1>Games</h1></div><div class="g-hub">
      <a class="g-daily" href="#play-daily"><span class="g-q" aria-hidden="true">?</span><h2>Guess today's song</h2>
        <p>Eight guesses, ${comp === 'facts' ? 'with clues from the session: when and where it was recorded, who engineered and produced it, how long it runs, and if it has a feature' : comp ? 'with clues from your comp: its era, whether it came out, how long it runs, and how many versions you have' : 'with clues from the session: when it was recorded, how long it runs, who produced it, and if it has a feature'}.</p>
        <div class="g-today">${pips(g.length, won)}<p><b>${won ? `Solved in ${g.length}` : done ? 'Missed today' : g.length ? `${g.length} of ${MAX} guesses used` : 'Not played today'}</b><br>${streakText(t)}</p></div>
        <span class="btn">${done ? 'See your result' : g.length ? 'Keep guessing' : "Play today's song"}</span></a>
      <div class="g-rest">
        <a href="#play-unlimited"><span class="g-pic g-ten" aria-hidden="true"><svg viewBox="0 0 64 32" width="72" height="36" fill="none" stroke="currentColor" stroke-width="7"><path d="M32 16C26 7 21 4 16 4a12 12 0 0 0 0 24c5 0 10-3 16-12s11-12 16-12a12 12 0 0 1 0 24c-5 0-10-3-16-12z"/></svg></span><span><h2>Unlimited</h2><p>Guess the song, then the next one, for as long as you like.</p><small>${tallyText()}</small></span></a>
        <a href="#play-higher"><span class="g-pic g-two" aria-hidden="true">${art.map(sleeve).join('')}</span><span><h2>Higher or lower</h2><p>Two songs, one question. ${comp ? 'Longer, faster, later or more versions?' : 'Longer, faster or later?'}</p><small>${best ? `Best run ${best}` : 'No run yet'}</small></span></a>
        <a href="#play-order"><span class="g-pic g-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span><h2>Put in order</h2><p>Line up five songs in the order he recorded them.</p><small>${ord.played ? `${ord.perfect} perfect of ${ord.played} played` : 'Not played yet'}</small></span></a>
        <a href="#play-blind"><span class="g-pic g-ten" aria-hidden="true">10</span><span><h2>Blind ranking</h2><p>Rank ten songs without knowing what comes next.</p><small>${blind && blind.at && blind.at < 10 ? `${blind.at} of 10 placed` : 'No right answers'}</small></span></a>
      </div></div>`);
  }

  let first = true;
  W.onfull?.add(() => { stock(); if (blind && !blind.at) blind = null; W.pages.play.grows = first; first = false; }); // a later refresh never restarts a game

  const play = {daily:r => playDaily(r, false), unlimited:r => playDaily(r, true), practice:r => playDaily(r, true), higher:playHigher, order:playOrder, blind:playBlind};
  W.page('games', {grows:true, title:'Games', render:hub});
  W.page('play', {title:a => names[a] || 'Games', render:(r, a) => { (Object.hasOwn(play, a) ? play[a] : hub)(r); }});
})();
