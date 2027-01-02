import { h, pageHead, empty } from '../ui.js';
export default async () => ({ title: 'Eras', node: h('div', null, pageHead('Eras'), empty('Not built yet', 'This page will group the songs by era, from JUICED UP THE EP to the posthumous releases.', h('a', { class: 'btn', href: '#/' }, 'Back to home'))) });
