/*! © 2026 Fajr Atif Alanazi (فجر عاطف العنزي). All rights reserved. جميع الحقوق محفوظة.
 * Munsit (مُنصت). Copying, reuse or redistribution needs written permission. See LICENSE. */
// Pieces used by both sites: small DOM helpers, alarm shapes, the agent panel, charts.
import { t, num, sig, clock, getLang } from './i18n.js';
import { icon } from './icons.js';
export const $ = (s, r = document) => r.querySelector(s);
export function el(tag, o = {}, ...kids) { const e = document.createElement(tag); for (const k in o) { if (k === 'text') e.textContent = o[k]; else if (k === 'on') for (const q in o.on) e.addEventListener(q, o.on[q]); else if (k === 'class') e.className = o[k]; else e.setAttribute(k, o[k]); } e.append(...kids.filter(k => k !== null && k !== undefined)); return e; }
const NS = 'http://www.w3.org/2000/svg';
export function svg(tag, o = {}, ...kids) { const e = document.createElementNS(NS, tag); for (const k in o) e.setAttribute(k, o[k]); e.append(...kids); return e; }
export const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
// Priority is shown by shape, colour and word together, never by colour alone
export function prIcon(p) { const d = p === 1 ? 'M2 2h16v16H2z' : p === 2 ? 'M10 1.5 19 18H1z' : 'M10 1 19 10 10 19 1 10z', s = svg('svg', { viewBox: '0 0 20 20', 'aria-hidden': 'true' }, svg('path', { d, fill: `var(--p${p})` })), n = svg('text', { x: 10, y: p === 2 ? 16.5 : 14.3, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, fill: 'var(--on-p)' }); n.textContent = p; s.append(n); return s; }
export const pr = p => el('span', { class: 'pr' }, prIcon(p), t('pr' + p));
const UNIT = { feed: 'u.f', water: 'u.w', speed: 'u.rpm' };
export const delta = (kind, v) => { const k = kind.replace('Back', ''); return `${sig(v, k === 'speed' ? 1 : 0)} ${t(UNIT[k])}`; };
const outUnit = { p: ' kPa', gei: '%', solids: '%' };
export function why(a) { const q = a.args, o = {}; for (const k in q) o[k] = num(k === 'risk' ? q[k] * 100 : q[k], k === 'solids' ? 1 : 0); return t(a.why, o); }
export const secs = n => getLang() === 'ar' ? (n > 10 || n < 1 ? 'ثانية' : n === 1 ? 'ثانية' : n === 2 ? 'ثانيتين' : 'ثواني') : t('sec');
export const put = (e, ...k) => e.replaceChildren(...k.filter(q => q !== null && q !== undefined));
export function logText(e) { const a = { ...e.args }; if (a.left) a.left = `${a.left} ${secs(a.left)}`; if (a.kind) { a.act = t('act.' + a.kind); a.delta = delta(a.kind, a.delta); } if (a.exp !== undefined) { const p = e.key.endsWith('.p') ? 0 : 1; a.exp = num(a.exp, p); a.now = num(a.now, p); } return t(e.key, a); }
export class AgentPanel {
  constructor(root, cmd) { this.root = root; this.cmd = cmd; this.key = ''; }
  update(st) {
    if (!st) { this.root.replaceChildren(); this.key = ''; return; }
    const a = st.pending, live = st.live, k = [a?.id, a?.held, st.auto, live, st.thought?.key, getLang(), !!st.s?.running, Object.values(st.eff).join()].join('|');
    if (k !== this.key) { this.key = k; this.build(st); }
    if (a && this.n) { const q = Math.max(0, Math.ceil(a.left)); this.n.textContent = q; this.u.textContent = secs(q); this.b.style.width = 100 * Math.max(0, a.left) / a.total + '%'; }
  }
  build(st) {
    const a = st.pending, C = this.cmd, advisory = !st.auto || st.live, body = el('div', { class: 'in' }); this.n = null; this.root.className = 'agent' + (a ? ' live' : '');
    const sw = el('button', { class: 'btn', 'aria-pressed': String(!advisory), text: advisory ? t('advise') : t('auto'), on: { click: () => C({ do: 'auto', v: !st.auto }) } }); if (st.live) sw.disabled = true;
    const head = el('header', {}, el('h2', {}, icon('brain'), t('agent')), el('span', { class: 'sp' }), sw);
    if (!a) {
      body.append(el('div', { class: 'think' }, el('i'), el('div', { text: t(st.thought?.key || 'think.wait') })));
      const e = Object.entries({ feed: st.eff.feed, speed: st.eff.rpm, water: st.eff.water }).filter(q => Math.abs(q[1]) > .01); body.append(el('div', {}, el('div', { class: 'lab', text: t('effect') }), e.length ? el('div', { text: e.map(([q, v]) => `${t('act.' + q)} ${delta(q, v)}`).join(getLang() === 'ar' ? '، ' : ', ') }) : el('div', { text: t('none') })));
    } else {
      body.append(el('div', { class: 'big' }, `${t('do.' + a.kind)} `, el('span', { text: delta(a.kind, a.delta) })), el('p', { text: why(a) }));
      if (a.options.length) { const T = el('table', { class: 'opt' }); T.append(el('caption', { class: 'lab', text: t('options') })); const tb = el('tbody'); for (const o of a.options) tb.append(el('tr', { class: o.v === a.delta ? 'pick' : '' }, el('td', { text: o.v ? delta(a.kind, o.v) : t('optNow') }), el('td', {}, el('span', { class: 'num', text: num(o.out, a.metric === 'p' ? 0 : 1) + outUnit[a.metric] })), el('td', { text: o.v === a.delta ? t('chosen') : '' }))); T.append(tb); body.append(T); }
      if (advisory) body.append(el('div', { class: 'lab', text: t('waitYou') })); else if (a.held) body.append(el('div', { class: 'big', text: t('held') }));
      else { this.n = el('b', { class: 'num' }); this.b = el('i'); body.append(el('div', { class: 'lab', text: t('willDo') }), el('div', { class: 'count', role: 'timer' }, this.n, this.u = el('span', { text: t('sec') }), el('div', { class: 'bar' }, this.b))); }
      const D = (cls, txt, d) => el('button', { class: 'btn ' + cls, text: txt, on: { click: () => C({ do: d, id: a.id }) } });
      body.append(el('div', { class: 'do' }, D('go', t('approve'), 'approve'), advisory ? el('span') : D('', a.held ? t('resume') : t('hold'), 'hold'), D('', t('cancel'), 'cancel')));
    }
    this.root.replaceChildren(head, body);
  }
}
export function fit(c) { const d = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); return [x, w, h]; }
// Time chart. series: [{pts:[[m,v]], color, dash, w}], one scale, limit line drawn in the alarm shape's colour
export function chart(c, { series, x0, x1, lo, hi, limit, limitText, t0, d = 0, mark, ticks = 3 }) {
  if (!c.clientWidth) return; const [x, w, h] = fit(c), L = 46, B = 22, T = 10, R = 24, X = m => L + (m - x0) / (x1 - x0) * (w - L - R), Y = v => T + (hi - v) / (hi - lo) * (h - T - B);
  x.font = '11px Plex,Tahoma'; x.fillStyle = css('--dim'); x.strokeStyle = css('--line'); x.lineWidth = 1; x.textBaseline = 'middle'; x.direction = 'ltr';
  for (let i = 0; i <= ticks; i++) { const v = lo + (hi - lo) * i / ticks; x.beginPath(); x.moveTo(L, Y(v)); x.lineTo(w - R, Y(v)); x.stroke(); x.textAlign = 'right'; x.fillText(num(v, d), L - 6, Y(v)); }
  const step = [15, 30, 60, 120].find(s => (x1 - x0) / s <= w / 90) || 120; x.textAlign = 'center'; for (let m = Math.ceil(x0 / step) * step; m <= x1; m += step) x.fillText(clock(t0 + m * 6e4), X(m), h - 9);
  if (limit !== undefined && limit > lo && limit < hi) { x.strokeStyle = css('--p1'); x.setLineDash([6, 4]); x.lineWidth = 1.5; x.beginPath(); x.moveTo(L, Y(limit)); x.lineTo(w - R, Y(limit)); x.stroke(); x.setLineDash([]); x.fillStyle = css('--ink'); x.textAlign = 'left'; x.fillText(limitText, L + 5, Y(limit) - 9); }
  if (mark !== undefined && mark !== null) { x.strokeStyle = css('--dim'); x.beginPath(); x.moveTo(X(mark), T); x.lineTo(X(mark), h - B); x.stroke(); }
  x.save(); x.beginPath(); x.rect(L, T - 4, w - L - R + 2, h - T - B + 8); x.clip();
  for (const s of series) { if (s.area && s.pts.length > 1) { const g = x.createLinearGradient(0, T, 0, h - B), c = css(s.color); g.addColorStop(0, c + '66'); g.addColorStop(1, c + '00'); x.fillStyle = g; x.beginPath(); x.moveTo(X(s.pts[0][0]), h - B); s.pts.forEach(([m, v]) => x.lineTo(X(m), Y(v))); x.lineTo(X(s.pts.at(-1)[0]), h - B); x.fill(); } x.strokeStyle = css(s.color); x.lineWidth = s.w || 2; x.setLineDash(s.dash || []); x.lineJoin = 'round'; x.beginPath(); s.pts.forEach(([m, v], i) => i ? x.lineTo(X(m), Y(v)) : x.moveTo(X(m), Y(v))); x.stroke(); x.setLineDash([]); const e = s.pts[s.pts.length - 1]; if (e && s.dot) { x.fillStyle = css(s.color); x.beginPath(); x.arc(X(e[0]), Y(e[1]), 4, 0, 7); x.fill(); } } x.restore();
}
export function summary(st, stop) { // what an earlier warning would have meant in the real incident
  const c = m => st.clock - (st.m + Math.min(.99, st.frac)) * 6e4 + m * 6e4, dl = el('dl'); const r = (a, b) => dl.append(el('dt', { text: a }), el('dd', {}, el('span', { class: 'num', text: b })));
  r(t('sumFirst'), clock(c(st.first))); r(t('sumStop'), clock(c(stop))); r(t('sumLead'), `${stop - st.first}`); dl.lastChild.append(' ' + t('min'));
  return el('div', { class: 'sum' }, el('h3', { text: t('sumT') }), dl, el('p', { class: 'note', text: t('sumNote') }));
}
