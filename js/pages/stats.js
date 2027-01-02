import { h, pageHead, empty } from '../ui.js';
export default async () => ({ title: 'Stats', node: h('div', null, pageHead('Stats'), empty('Not built yet', 'This page will show play charts and counts from the song database.', h('a', { class: 'btn', href: '#/' }, 'Back to home'))) });
