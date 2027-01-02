import { h, pageHead, empty } from '../ui.js';
export default async () => ({ title: 'Daily game', node: h('div', null, pageHead('Daily game'), empty('Not built yet', 'This page will have one Juice WRLD song puzzle a day.', h('a', { class: 'btn', href: '#/' }, 'Back to home'))) });
