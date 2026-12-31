/*! © 2026 Fajr Atif Alanazi (فجر عاطف العنزي). All rights reserved. جميع الحقوق محفوظة.
 * Munsit (مُنصت). Copying, reuse or redistribution needs written permission. See LICENSE. */
import { wire, t, onChange } from './i18n.js'; import { $, el } from './ui.js';
wire(); const h = () => { $('#hint').textContent = t('homeHint'); document.title = t('brand'); }; h(); onChange(h);
function both() { $('#home').hidden = true; const d = $('#dual'); d.hidden = false; d.replaceChildren(el('header', { class: 'top' }, el('button', { class: 'btn', text: t('brand'), on: { click: () => { location.hash = ''; location.reload(); } } })), el('div', { class: 'split' }, el('iframe', { src: 'simulation.html', title: t('sim'), allow: 'autoplay; serial' }), el('iframe', { src: 'scada.html', title: t('scada') }))); }
$('#both').onclick = () => { location.hash = 'both'; both(); };
const GO = { '#plant': 'simulation.html', '#control': 'scada.html' }; const go = () => { if (GO[location.hash]) location.replace(GO[location.hash]); else if (location.hash === '#both' && $('#dual').hidden) both(); }; go(); addEventListener('hashchange', go);
if (self !== top) document.querySelectorAll('.door').forEach(a => a.removeAttribute('target'));
