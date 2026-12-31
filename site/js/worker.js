/*! © 2026 Fajr Atif Alanazi (فجر عاطف العنزي). All rights reserved. جميع الحقوق محفوظة.
 * Munsit (مُنصت). Copying, reuse or redistribution needs written permission. See LICENSE. */
import { Engine, validRow } from './engine.js';
let e, last = performance.now();
onmessage = ({ data: d }) => {
  if (d.type === 'init') { e = new Engine(d.data); if (d.auto === false) e.command({ do: 'auto', v: false }); if (d.scenario) e.command({ do: 'load', name: d.scenario }); setInterval(step, 200); }
  else if (!e) return;
  else if (d.type === 'cmd') { e.command(d.cmd); send(); }
  else if (d.type === 'row') { const r = validRow(d.row); if (r) e.push(r); else postMessage({ type: 'badrow' }); }
};
function send() { postMessage({ type: 'state', state: e.snapshot() }); }
function step() { const n = performance.now(); e.tick(Math.min(1, (n - last) / 1000)); last = n; send(); }
