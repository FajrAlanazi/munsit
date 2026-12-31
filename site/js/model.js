/*! © 2026 Fajr Atif Alanazi (فجر عاطف العنزي). All rights reserved. جميع الحقوق محفوظة.
 * Munsit (مُنصت). Copying, reuse or redistribution needs written permission. See LICENSE. */
// Runs the trained gradient boosting models in the browser. Same arithmetic as scikit-learn.
export const LAGS = [1, 3, 5, 10, 15, 20, 30];
export const COLS = ['p', 'kw', 'rpm', 'w', 'f', 'fines'];
export function raw(model, x) {
  let s = model.base;
  for (const t of model.trees) {
    let n = t[0];
    while (n[0] >= 0) n = x[n[0]] <= n[1] ? t[n[2]] : t[n[3]];
    s += n[1];
  }
  return s;
}
export const sigmoid = v => 1 / (1 + Math.exp(-v));
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
// hist: array of rows [p,kw,rpm,w,f,fines], one per minute, newest last, at least 31 rows
export function features(hist) {
  const n = hist.length - 1, x = [];
  COLS.forEach((_, c) => {
    const v = k => hist[n - k][c];
    x.push(v(0));
    for (const k of LAGS) x.push(v(0) - v(k));
    const a = []; for (let k = 0; k < 10; k++) a.push(v(k));
    const m = mean(a);
    x.push(m, Math.sqrt(mean(a.map(q => (q - m) ** 2))));
    const b = []; for (let k = 0; k < 30; k++) b.push(v(k));
    x.push(mean(b));
  });
  const q = []; for (let k = 0; k < 5; k++) q.push(hist[n - k][0]);
  x.push(mean(q));
  return x;
}
export function overloadFeatures(w) { // w: 30 steps x 8 signals (Escondida windows)
  const T = 30, F = 8, col = f => w.map(r => r[f]), out = [];
  const each = fn => { for (let f = 0; f < F; f++) out.push(fn(col(f))); };
  each(v => v[T - 1]); each(v => v[0]); each(mean);
  each(v => { const m = mean(v); return Math.sqrt(mean(v.map(q => (q - m) ** 2))); });
  each(v => Math.min(...v)); each(v => Math.max(...v));
  each(v => mean(v.slice(-5)) - mean(v.slice(0, 5)));
  each(v => v[T - 1] - v[T - 6]); each(v => v[T - 6] - v[T - 11]); each(v => v[T - 1] - v[T - 3]);
  let d = 0; for (let t = 0; t < T; t++) d += (t - 14.5) ** 2;
  each(v => v.reduce((s, q, t) => s + q * (t - 14.5), 0) / d);
  return out.map(v => Math.round(v * 1e8) / 1e8);
  return out;
}
