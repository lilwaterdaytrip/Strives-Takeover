import { SITE_NAME } from './config.js';
import { h, empty, icon } from './ui.js';

/* path, page, nav label, icon, heading shown above it in the sidebar */
const routes = [
  ['', () => import('./pages/home.js'), 'Home', 'home'],
  ['today', () => import('./pages/today.js'), 'On this day', 'calendar'],
  ['songs', () => import('./pages/tracker.js'), 'Songs', 'songs', 'Archive'],
  ['song', () => import('./pages/song.js')],
  ['eras', () => import('./pages/eras.js'), 'Eras', 'eras'],
  ['albums', () => import('./pages/albums.js'), 'Albums', 'albums'],
  ['people', () => import('./pages/people.js'), 'People', 'people'],
  ['groupbuys', () => import('./pages/groupbuys.js'), 'Group buys', 'money'],
  ['stats', () => import('./pages/stats.js'), 'Stats', 'stats', 'Explore'],
  ['game', () => import('./pages/game.js'), 'Daily game', 'game']
];
const main = document.getElementById('main');
const nav = document.getElementById('nav');
const q = document.getElementById('q');
const side = document.getElementById('side');
const tabs = document.getElementById('tabs');
const here = document.getElementById('here');
const wall = document.getElementById('wall');
document.querySelectorAll('[data-brand]').forEach(el => { el.textContent = SITE_NAME; });
const navLink = ([p, , label, ic]) => h('a', { href: `#/${p}`, 'data-p': p }, icon(ic), label);
nav.append(...routes.filter(r => r[2]).flatMap(r => r[4] ? [h('p', null, r[4]), navLink(r)] : [navLink(r)]));
tabs.append(...['', 'today', 'songs', 'eras'].map(p => navLink(routes.find(r => r[0] === p))),
  h('button', { type: 'button', popovertarget: 'side' }, icon('menu'), 'Menu'));
side.addEventListener('click', e => { if (e.target.closest('a') && side.matches(':popover-open')) side.hidePopover(); });
matchMedia('(max-width:960px)').addEventListener('change', () => { if (side.matches(':popover-open')) side.hidePopover(); });
document.getElementById('find').append(icon('search'));
/* Tint the backdrop with a page's lead cover. Same source rule as cover(). */
function setWall(src) {
  const ok = src && /^https:\/\/juicewrld\.io\//.test(src);
  if (ok && wall.firstChild?.src === src) return;
  wall.replaceChildren(...(ok ? [h('img', { src, alt: '', onerror: e => e.target.remove() })] : []));
}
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
  document.querySelectorAll('[data-p]').forEach(a => {
    const on = a.dataset.p === (name === 'song' ? 'songs' : name);
    on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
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
    here.textContent = route[2] || page.title || '';
    setWall(page.wall);
    // Changing a filter redraws the page: put keyboard focus back on the same control.
    const held = !moved && main.contains(document.activeElement) && document.activeElement.id;
    main.replaceChildren(page.node);
    if (held) document.getElementById(held)?.focus({ preventScroll: true });
  } catch (e) {
    if (mine !== run) return;
    console.error(e);
    document.title = SITE_NAME;
    here.textContent = '';
    setWall();
    main.replaceChildren(empty(e.status === 404 ? 'Not found' : 'This page did not load', e.message,
      e.status === 404 ? h('a', { class: 'btn', href: '#/songs' }, 'Browse all songs')
        : h('button', { class: 'btn', type: 'button', onclick: () => { lastPath = null; render(); } }, 'Try again')));
  }
}
window.addEventListener('hashchange', render);
document.querySelector('.skip').addEventListener('click', e => { e.preventDefault(); main.focus(); });
document.getElementById('find').addEventListener('submit', e => { e.preventDefault();
  const p = new URLSearchParams(/^#\/songs\?/.test(location.hash) ? location.hash.split('?')[1] : ''), v = q.value.trim();
  v ? p.set('q', v) : p.delete('q');
  location.hash = `#/songs${p.size ? `?${p}` : ''}`;
});

const root = document.documentElement;
const themeBtn = document.getElementById('theme');
const isDark = () => root.dataset.theme !== 'light';
const paint = () => { themeBtn.replaceChildren(icon(isDark() ? 'sun' : 'moon')); themeBtn.setAttribute('aria-label', `Switch to ${isDark() ? 'light' : 'dark'} mode`); };
themeBtn.addEventListener('click', () => { root.dataset.theme = isDark() ? 'light' : 'dark'; try { localStorage.setItem('theme', root.dataset.theme); } catch {} paint(); });
paint();
render();
