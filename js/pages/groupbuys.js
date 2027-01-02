import { h, pageHead, empty } from '../ui.js';
export default async () => ({ title: 'Group buys', node: h('div', null, pageHead('Group buys'), empty('Not built yet', 'This page will list the songs fans pooled money to buy, what was raised and how each one ended.', h('a', { class: 'btn', href: '#/' }, 'Back to home'))) });
