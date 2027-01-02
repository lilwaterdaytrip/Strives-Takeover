import { h, pageHead, empty } from '../ui.js';
export default async () => ({ title: 'Song', node: h('div', null, pageHead('Song'), empty('Not built yet', 'This page will show one song: its dates, credits, versions and what happened to it.', h('a', { class: 'btn', href: '#/' }, 'Back to home'))) });
