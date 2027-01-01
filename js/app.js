import { SITE_NAME } from './config.js';
import { h, empty } from './ui.js';

const routes = [
  ['', () => import('./pages/home.js')],
  ['today', () => import('./pages/today.js'), 'On this day'],
  ['songs', () => import('./pages/tracker.js'), 'Songs'],
  ['song', () => import('./pages/song.js')],
  ['eras', () => import('./pages/eras.js'), 'Eras'],
  ['albums', () => import('./pages/albums.js'), 'Albums'],
  ['people', () => import('./pages/people.js'), 'People'],
  ['groupbuys', () => import('./pages/groupbuys.js'), 'Group buys'],
  ['stats', () => import('./pages/stats.js'), 'Stats'],
  ['game', () => import('./pages/game.js'), 'Daily game']
];
const main = document.getElementById('main');
const nav = document.getElementById('nav');
const q = document.getElementById('q');
document.getElementById('brand').textContent = SITE_NAME;
nav.append(...routes.filter(r => r[2]).map(([p, , label]) => h('a', { href: `#/${p}`, 'data-p': p }, label)));
document.getElementById('foot').append(
  h('p', null, `${SITE_NAME} is an unofficial fan project. It is not affiliated with Grade A Productions, Interscope Records or the Juice WRLD estate. It hosts no music.`),
  h('p', null, 'Song data and artwork come from the public API at ', h('a', { href: 'https://juicewrld.io/developers', rel: 'noopener' }, 'juicewrld.io'), '. Long live Juice WRLD.'));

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
  nav.querySelectorAll('a').forEach(a => {
    const on = a.dataset.p === (name === 'song' ? 'songs' : name);
    on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
    if (on) a.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  if (document.activeElement !== q) q.value = name === 'songs' ? params.get('q') || '' : '';
  const moved = rawPath !== lastPath;
  lastPath = rawPath;
  if (moved) {
    window.scrollTo(0, 0);
    main.replaceChildren(h('p', { class: 'loading', role: 'status' }, 'Loading'));
  }
  try {
    if (!route) throw Object.assign(new Error('There is no page at this address.'), { status: 404 });
    const page = await (await route[1]()).default({ id, params });
    if (mine !== run) return;
    document.title = page.title ? `${page.title} | ${SITE_NAME}` : SITE_NAME;
    main.replaceChildren(page.node);
  } catch (e) {
    if (mine !== run) return;
    console.error(e);
    document.title = SITE_NAME;
    main.replaceChildren(empty(e.status === 404 ? 'Not found' : 'This page did not load', e.message,
      e.status === 404 ? h('a', { class: 'btn', href: '#/songs' }, 'Browse all songs')
        : h('button', { class: 'btn', type: 'button', onclick: () => { lastPath = null; render(); } }, 'Try again')));
  }
}
window.addEventListener('hashchange', render);
document.querySelector('.skip').addEventListener('click', e => { e.preventDefault(); main.focus(); });
document.getElementById('find').addEventListener('submit', e => { e.preventDefault(); location.hash = `#/songs?q=${encodeURIComponent(q.value.trim())}`; });

const root = document.documentElement;
const themeBtn = document.getElementById('theme');
const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
const paint = () => { themeBtn.textContent = isDark() ? 'Light' : 'Dark'; themeBtn.setAttribute('aria-label', `Switch to ${isDark() ? 'light' : 'dark'} mode`); };
themeBtn.addEventListener('click', () => { root.dataset.theme = isDark() ? 'light' : 'dark'; try { localStorage.setItem('theme', root.dataset.theme); } catch {} paint(); });
paint();
render();
