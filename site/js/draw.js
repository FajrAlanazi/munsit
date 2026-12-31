/*! © 2026 Fajr Atif Alanazi (فجر عاطف العنزي). All rights reserved. جميع الحقوق محفوظة.
 * Munsit (مُنصت). Copying, reuse or redistribution needs written permission. See LICENSE. */
import { svg, el, prIcon } from './ui.js';
import { icon } from './icons.js';
import { num } from './i18n.js';
// Dial with the usual range marked on it. bands: [from, to, colour variable]
export function dial({ v, lo, hi, bands, d = 0, unit, label, ic, pr = 0, word }) {
  const A = u => (-210 + 240 * Math.max(0, Math.min(1, (u - lo) / (hi - lo)))) * Math.PI / 180, P = (u, r) => { const a = A(u); return `${(100 + Math.cos(a) * r).toFixed(1)} ${(96 + Math.sin(a) * r).toFixed(1)}`; }, arc = (a, b, r) => `M${P(a, r)}A${r} ${r} 0 ${(b - a) / (hi - lo) > .75 ? 1 : 0} 1 ${P(b, r)}`;
  const s = svg('svg', { viewBox: '0 0 200 150', class: 'dial', role: 'img', 'aria-label': `${label} ${num(v, d)} ${unit}` }); s.append(svg('path', { d: arc(lo, hi, 78), class: 'trk' })); for (const [a, b, c] of bands) s.append(svg('path', { d: arc(a, (a + b) / 2, 78) + arc((a + b) / 2, b, 78), fill: 'none', stroke: `var(${c})`, 'stroke-width': 14 }));
  if (v !== null && Number.isFinite(v)) s.append(svg('path', { d: `M${P(v, 88)}L${P(v, 54)}`, class: 'hand' })); const T = svg('text', { x: 100, y: 104, 'text-anchor': 'middle', class: 'val' }); T.textContent = num(v, d); const U = svg('text', { x: 100, y: 126, 'text-anchor': 'middle', class: 'un1' }); U.textContent = unit; s.append(T, U);
  return el('div', { class: 'dbox' }, el('div', { class: 'dname' }, icon(ic), label), s, el('div', { class: 'dword' }, pr ? prIcon(pr) : icon('check', 'ok'), word));
}
