import { h, pageHead, empty } from '../ui.js';
export default async () => ({ title: 'Albums', node: h('div', null, pageHead('Albums'), empty('Not built yet', 'This page will list the albums and the songs on each one.', h('a', { class: 'btn', href: '#/' }, 'Back to home'))) });
