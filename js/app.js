import { SITE_NAME } from './config.js';
import { h, empty, icon } from './ui.js';

const list = name => () => import('./pages/list.js').then(m => ({ default: m.default(name) }));
/* path, page, nav label */
const routes = [
  ['', () => import('./pages/home.js'), 'Home'],
  ['songs', list('songs'), 'Songs'],
  ['leaks', list('leaks'), 'Leaks'],
  ['albums', () => import('./pages/albums.js'), 'Albums'],
  ['saved', list('saved'), 'Saved'],
  ['search', list('search')],
  ['song', () => import('./pages/song.js')]
];
const main = document.getElementById('main');
const nav = document.getElementById('nav');
const q = document.getElementById('q');
document.getElementById('brand').textContent = SITE_NAME;
nav.append(...routes.filter(r => r[2]).map(([p, , label]) => h('a', { href: `#/${p}`, 'data-p': p }, label)));
document.getElementById('find').append(icon('search'));
document.getElementById('foot').append(
  h('p', null, `${SITE_NAME} is an unofficial fan project. It is not affiliated with Grade A Productions, Interscope Records or the Juice WRLD estate.`),
  h('p', null, 'Previews and artwork provided courtesy of Apple Music. Leaks are listed by title only. Long live Juice WRLD.'));

let run = 0;
let lastPath = null;
async function render() {
  const mine = ++run;
  const [rawPath, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const [name = '', ...rest] = rawPath.split('/');
  let id = rest.join('/');
  try { id = decodeURIComponent(id); } catch {}
  const params = new URLSearchParams(query);
  const route = routes.find(r => r[0] === name);
  nav.querySelectorAll('a').forEach(a => a.dataset.p === name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (document.activeElement !== q) q.value = name === 'search' ? params.get('q') || '' : '';
  const moved = rawPath !== lastPath;
  lastPath = rawPath;
  if (moved) {
    window.scrollTo(0, 0);
    main.replaceChildren(h('p', { class: 'loading wrap', role: 'status' }, 'Loading'));
  }
  try {
    if (!route) throw Object.assign(new Error('There is no page at this address.'), { status: 404 });
    const page = await (await route[1]()).default({ id, params });
    if (mine !== run) return;
    document.title = page.title ? `${page.title} | ${SITE_NAME}` : SITE_NAME;
    // Changing a filter redraws the page: put keyboard focus back on the same control.
    const held = !moved && main.contains(document.activeElement) && document.activeElement.id;
    main.replaceChildren(page.node);
    if (held) document.getElementById(held)?.focus({ preventScroll: true });
  } catch (e) {
    if (mine !== run) return;
    console.error(e);
    document.title = SITE_NAME;
    main.replaceChildren(h('div', { class: 'wrap' }, empty(e.status === 404 ? 'Not found' : 'This page did not load', e.message,
      e.status === 404 ? h('a', { class: 'btn red', href: '#/songs' }, 'Browse songs')
        : h('button', { class: 'btn red', type: 'button', onclick: () => { lastPath = null; render(); } }, 'Try again'))));
  }
}
window.addEventListener('hashchange', render);
document.querySelector('.skip').addEventListener('click', e => { e.preventDefault(); main.focus(); });
document.getElementById('find').addEventListener('submit', e => { e.preventDefault(); const v = q.value.trim(); if (v) location.hash = `#/search?q=${encodeURIComponent(v)}`; });

const root = document.documentElement;
const themeBtn = document.getElementById('theme');
const isDark = () => root.dataset.theme !== 'light';
const paint = () => { themeBtn.replaceChildren(icon(isDark() ? 'sun' : 'moon')); themeBtn.setAttribute('aria-label', `Switch to ${isDark() ? 'light' : 'dark'} mode`); };
themeBtn.addEventListener('click', () => { root.dataset.theme = isDark() ? 'light' : 'dark'; try { localStorage.setItem('theme', root.dataset.theme); } catch {} paint(); });
paint();
render();
// Earlier versions kept a copy of another site's song list here. Remove it.
try { indexedDB.deleteDatabase('songlog'); } catch {}
