import { h, pageHead, empty } from '../ui.js';
export default async () => ({ title: 'People', node: h('div', null, pageHead('People'), empty('Not built yet', 'This page will list the producers, engineers and featured artists, and the songs each worked on.', h('a', { class: 'btn', href: '#/' }, 'Back to home'))) });
