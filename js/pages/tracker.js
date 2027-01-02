import { h, pageHead, empty } from '../ui.js';
export default async () => ({ title: 'Songs', node: h('div', null, pageHead('Songs'), empty('Not built yet', 'Every known song and version will be listed here, with its status, era and dates.', h('a', { class: 'btn', href: '#/' }, 'Back to home'))) });
