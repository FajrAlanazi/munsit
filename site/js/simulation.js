/*! © 2026 Fajr Atif Alanazi (فجر عاطف العنزي). All rights reserved. جميع الحقوق محفوظة.
 * Munsit (مُنصت). Copying, reuse or redistribution needs written permission. See LICENSE. */
import { wire, t, onChange, num, clock, getLang } from './i18n.js';
import { $, el, fit, css, svg } from './ui.js';
import { icon } from './icons.js';
import { on, send, me } from './bus.js';
import { SCENARIOS } from './engine.js';
import { Bench, READING_MJ } from './bench.js';
import { Player } from './audio.js';
wire();
const small = matchMedia('(max-width:900px)').matches || (navigator.maxTouchPoints > 1 && matchMedia('(pointer:coarse)').matches);
let st = null, W = null, view = 'outside', S3 = null, SB = null, open = true, mine = true, stopSeen = null, seq = 0, metrics = null, piezo = null, slowdown = 0, frames = 0, hq = !small;
const player = new Player(new URL('../', import.meta.url).href);
const cmd = c => { if (!mine) return; W?.postMessage({ type: 'cmd', cmd: c }); };
const J = n => fetch(new URL(`../data/${n}.json`, import.meta.url)).then(r => { if (!r.ok) throw new Error(n); return r.json(); });
/* ---------- controls ---------- */
const sc = $('#sc'); sc.onchange = () => { cmd({ do: 'load', name: sc.value, play: true }); };
$('#play').onclick = () => { cmd({ do: st?.playing ? 'pause' : 'play' }); if (!st?.playing && !player.on && !muted) sound(true); };
$('#again').onclick = () => cmd({ do: 'load', name: st?.name === 'live' ? 'normal' : st?.name || 'normal', play: true });
let muted = false; async function sound(v) { muted = !v; try { v ? await player.start() : player.stop(); } catch {} snd(); }
const snd = () => { $('#snd').replaceChildren(icon(player.on ? 'sound' : 'mute'), el('span', { class: 't', text: t(player.on ? 'soundOn' : 'soundOff') })); $('#toScada').replaceChildren(icon('screen'), el('span', { class: 't', text: t('openScada') })); $('#snd').setAttribute('aria-pressed', String(player.on)); }; $('#snd').onclick = () => sound(!player.on);
const VIEWS = ['outside', 'inside', 'sensor', 'drive', 'bench'];
let tour = true, tourT = 0; const TOUR = [['outside', 9], ['inside', 12], ['sensor', 7], ['bench', 30]];
function room() { const wide = innerWidth > 900, rtl = document.documentElement.dir === 'rtl', x = wide ? (rtl ? -90 : 90) : 0, y = wide && view === 'bench' ? (innerHeight < 800 ? 150 : 115) : wide ? 26 : 0; S3?.setOffset(x, y); SB?.setOffset(x, y); }
function caption() { const c = $('#cap'), bad = st?.s && view === 'outside' && st.name !== 'normal', k = view === 'bench' ? '' : bad ? 'st.' + st.name : 'cap.' + view; c.hidden = !k; if (k) c.textContent = t(k); }
function setView(v, auto = false) { if (!auto) tour = false; tourT = 0; document.querySelector('.sim').dataset.view = v; view = v; if (v === 'bench') SB?.enter(); else { SB?.leave(); S3?.setView(v); } room(); labels(); if (v === 'bench') requestAnimationFrame(() => { pz(); wave(1); spec(1); }); }
function labels() {
  document.title = `${t('sim')} | ${t('brand')}`; const cur = sc.value || st?.name; sc.replaceChildren(...SCENARIOS.map(k => el('option', { value: k, text: t('sc.' + k) })), ...(st?.live ? [el('option', { value: 'live', text: t('sc.live') })] : [])); sc.value = st?.name || cur || 'normal';
  caption(); $('#views').replaceChildren(el('button', { class: 'btn', 'aria-pressed': String(tour), on: { click: () => { tour = !tour; tourT = 0; labels(); } } }, icon('again'), t('tour')), ...VIEWS.map(v => el('button', { class: 'btn', 'aria-pressed': String(v === view), on: { click: () => setView(v) } }, icon({ outside: 'cube', inside: 'eye', sensor: 'send', drive: 'bolt', bench: 'chip' }[v]), t('v.' + v))), ...(view === 'bench' ? [el('button', { class: 'btn', text: t(open ? 'closeBox' : 'openBox'), on: { click: () => { open = !open; SB?.setOpen(open); labels(); } } })] : []));
  $('#speed').replaceChildren(el('span', { class: 'lab', text: t('speed') }), ...[1, 2, 4].map(v => el('button', { class: 'btn', 'aria-pressed': String(st?.speed === v), text: `${v}×`, on: { click: () => cmd({ do: 'speed', v }) } })));
   snd(); link(); key = ''; bkey = ''; stepsUI(); tagUI(); verdict();
}
let peers = 0; const link = () => { const ok = Date.now() - peers < 4000, l = $('#link'); l.classList.toggle('on', ok); l.lastElementChild.textContent = `${t('scada')}: ${t(ok ? 'linkOn' : 'linkOff')}`; const x = $('#tx'); x.className = 'tx' + (ok && st?.playing ? ' go' : ''); x.replaceChildren(icon('send'), el('span', { text: t(ok ? 'sending' : 'notSending') })); };
/* ---------- plant readings ---------- */
const RD = [['f', 0, 'rock'], ['w', 0, 'drop'], ['kw', 1, 'bolt'], ['rpm', 1, 'speed'], ['p', 0, 'gauge']]; let key = '';
function reads() {
  const s = st.s, k = st.m + getLang() + st.playing + st.speed + st.name + st.done + st.alarms.map(a => a.id + a.on); $('#story b').textContent = `${t('sc.' + st.name)}${getLang() === 'ar' ? '، ' : ', '}\u2066${clock(st.clock)}\u2069`; if (k === key) return; key = k; const A = q => st.alarms.find(a => a.on && a.key === q)?.pr, flag = { p: A('load'), f: A('feed'), gei: A('wall'), wall: A('wall'), solids: A('dense'), rpm: A('stop') };
  $('#reads').replaceChildren(...RD.map(([n, d, ic]) => el('div', { class: 'rd' + (flag[n] ? ' p' + flag[n] : '') }, el('div', { class: 'lab' }, icon(ic), t({ f: 'inS', w: 'waterS', kw: 'powS', rpm: 'rpm', p: 'p' }[n])), el('b', { class: 'num', text: num(s[n], d) }), el('small', { text: t('u.' + n) }))));
  $('#play').replaceChildren(icon(st.playing ? 'pause' : 'play'), t(st.playing ? 'pause' : 'play')); if (sc.value !== st.name) { sc.value = st.name; } $('#speed').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(st.speed === [1, 2, 4][i])));
  caption();
  S3?.screen([t('brand'), `${t('gei')} ${s.running ? num(s.gei) : '–'}%`, `${num(s.p)} kPa`], st.alarms.some(a => a.on && a.pr < 3));
}
function onState(s) {
  st = s; if (s.seq !== seq) { seq = s.seq; stopSeen = null; key = ''; if (s.live !== !!sc.querySelector('[value=live]')) labels(); } send('state', { state: s }); if (!s.s) { return; }
  reads(); const q = s.s; S3?.set({ rpm: q.rpm, p: q.p5, f: q.f, w: q.w, alarm: s.alarms.find(a => a.on)?.pr || 0, sent: B?.readings ?? s.harv.sent, slow: s.playing ? 1 : 0 }); if (B) { B.wall = q.wall; B.alive = q.running; } player.setHum(s.playing && q.running ? (view === 'bench' ? .05 : view === 'inside' ? .3 : .16) : 0);
}
/* ---------- the sensor at work ---------- */
let B = null, bkey = ''; const ST = ['sleep', 'wake', 'listen', 'think', 'send'];
const STI = ['moon', 'wake', 'ear', 'brain', 'send'], stepsUI = () => $('#chain').replaceChildren(el('h2', { text: t('sensor') }), ...ST.map((q, i) => el('div', { class: 'st' }, icon(STI[i]), el('span', { text: t('b.' + q) }), el('i'))));
const active = () => st?.playing && B?.alive;
function benchUI() {
  const off = !B.alive, s = off ? 'off' : B.stage, k = s + getLang() + B.readings; if (k !== bkey) { bkey = k; $('#bx').textContent = t('bx.' + s); $('#cost').textContent = `${t('cost')}: ${num(READING_MJ, 1)} mJ`; tagHot(s); }
  const at = ST.indexOf(B.stage); $('#chain').querySelectorAll('.st').forEach((n, i) => { const c = 'st' + (off ? '' : i < at ? ' done' : i === at ? ' on' : ''); if (n.className !== c) n.className = c; n.lastChild.style.width = !off && i === at ? 100 * B.u + '%' : 0; });
  $('#mj').textContent = `${num(B.mj, 0)} mJ`; $('#mbar').style.width = `calc(${Math.min(100, B.mj / 12)}% - 6px)`; $('#got').textContent = `${t('collected')}: ${num(B.collected, 0)} mJ`;
  if (B.stage === 'listen' || B.stage === 'think') { wave(B.stage === 'listen' ? B.u : 1); if (B.stage === 'think') spec(Math.min(1, B.u * 1.5)); }
}
function wave(u) { const [x, w, h] = fit($('#wave')); x.strokeStyle = css('--line'); x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke(); const c = B?.cur; if (!c) return; const n = c.pcm.length, m = c._m ||= c.pcm.reduce((a, v) => Math.max(a, Math.abs(v)), 1e-6); x.fillStyle = css('--act'); for (let i = 0; i < w * u; i++) { let lo = 1, hi = -1; for (let k = Math.floor(i / w * n), e = Math.min(n, Math.floor((i + 1) / w * n) + 1); k < e; k++) { const v = c.pcm[k] / m; if (v < lo) lo = v; if (v > hi) hi = v; } x.fillRect(i, h / 2 - hi * h * .46, 1, Math.max(1, (hi - lo) * h * .46)); } }
const mix = (a, b, u) => a.map((v, i) => Math.round(v + (b[i] - v) * u)), hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
function spec(u) { const [x, w, h] = fit($('#spec')), a = B?.cur?.a; if (!a) return; const n = a.spec.length, nb = a.spec[0].length, L = 48; let mx = -1e9; for (const r of a.spec) for (const v of r) if (v > mx) mx = v; const c0 = hex(css('--well')), c1 = hex(css('--act')), c2 = hex(css('--ink')); for (let i = 0; i < n * u; i++) for (let b = 0; b < nb; b++) { const q = Math.max(0, Math.min(1, (a.spec[i][b] - mx + 55) / 55)), c = q < .6 ? mix(c0, c1, q / .6) : mix(c1, c2, (q - .6) / .4); x.fillStyle = `rgb(${c})`; x.fillRect(L + i / n * (w - L), h - (b + 1) / nb * h, (w - L) / n + .6, h / nb + .6); } x.fillStyle = css('--dim'); x.font = '12px Plex,Tahoma'; x.textAlign = 'right'; x.direction = 'ltr'; ['0.2', '1.8', '16'].forEach((l, i) => x.fillText(l + ' k', L - 6, [h - 4, h / 2 + 4, 12][i])); }
function shape(steel) { return svg('svg', { viewBox: '0 0 26 26' }, steel ? svg('path', { d: 'M3 3h20v20H3z', fill: 'none', stroke: 'currentColor', 'stroke-width': 3 }) : svg('circle', { cx: 13, cy: 13, r: 10, fill: 'none', stroke: 'currentColor', 'stroke-width': 3 })); }
let shown = null; function verdict() { const c = shown; $('#pbar').hidden = !c; if (!c) { $('#verd').textContent = t('bWaiting'); return; } $('#pm').style.insetInlineStart = `calc(${(100 * c.p).toFixed(1)}% - 2px)`; $('#pbar').firstElementChild.textContent = t('isRock'); $('#pbar').lastElementChild.textContent = t('isSteel'); const s = c.p >= .5; $('#verd').replaceChildren(shape(s), el('span', { text: `${t(s ? 'steel' : 'rock')}` }), el('span', { class: 'num', text: `${num(100 * (s ? c.p : 1 - c.p))}%` })); $('#truth').textContent = `${t('real')}: ${t('m.' + c.mat) === 'm.' + c.mat ? t(c.mat) : t('m.' + c.mat)}. ${t(c.right ? 'right' : 'wrong')}`; $('#ring').textContent = `${t('ring')}: ${c.a.ringMs} ms`; const h = B.hist.slice(-20); $('#dots').replaceChildren(...h.map(q => el('i', { class: (q.p < .5 ? 'r' : '') + (q.right ? ' k' : '') }))); $('#score').textContent = t('score', { a: B.right, n: B.hist.length }); }
const again = r => { if (!B?.cur) return; sound(true).then(() => player.clip(B.cur.pcm, r)); }; $('#hear').onclick = () => again(1); $('#slow').onclick = () => again(.25);
function pz() { if (!piezo) return; const c = $('#pz'), [x, w, h] = fit(c), v = piezo.v || piezo.samples || piezo.x || Object.values(piezo).find(Array.isArray); if (!v) return; const lo = Math.min(...v), hi = Math.max(...v); x.strokeStyle = css('--p3'); x.lineWidth = 1.5; x.beginPath(); v.forEach((q, i) => x[i ? 'lineTo' : 'moveTo'](i / v.length * w, h - 5 - (q - lo) / (hi - lo) * (h - 10))); x.stroke(); }
/* ---------- labels on the 3D scene ---------- */
const TAGS = { outside: [['sensor', 'sensor'], ['motor', 'motor'], ['feed', 'belt'], ['water', 'valve'], ['cabinet', 'gateway']], drive: [['motor', 'motor']], sensor: [], bench: ['harvester', 'pmic', 'store', 'mic', 'chip', 'radio'].map(k => [k, 'l.' + k]) }; let tagN = []; const LN = svg('svg', { class: 'lines', 'aria-hidden': 'true' });
function tagUI() { tagN = (TAGS[view] || []).map(([k, n]) => [k, el('div', { class: 'tag', text: t(n) })]); $('#tags').replaceChildren(...tagN.map(q => q[1]), LN); if (B) tagHot(B.alive ? B.stage : 'off'); }
const HOT = { sleep: ['harvester', 'store', 'pmic'], wake: ['store', 'pmic', 'chip'], listen: ['mic'], think: ['chip'], send: ['radio'] }; const tagHot = s => tagN.forEach(([k, e]) => e.classList.toggle('hot', view === 'bench' && !!HOT[s]?.includes(k)));
function sideTags() { // names in two columns with lines to the parts, so nothing covers the sensor
  const W0 = LN.clientWidth, H0 = LN.clientHeight, rtl = document.documentElement.dir === 'rtl', P = tagN.map(([k, e]) => ({ e, k, ...SB.project(k) })).filter(p => (p.e.hidden = !p.on, p.on)).sort((a, b) => a.x - b.x), n = Math.ceil(P.length / 2), top = rtl ? [30, 100] : [100, 30], pad = innerWidth > 900 ? 262 : 14; LN.replaceChildren();
  [P.slice(0, n), P.slice(n)].forEach((c, i) => { c.sort((a, b) => a.y - b.y); const gap = Math.min(74, (H0 - top[i] - (innerWidth > 900 ? 330 : 90)) / Math.max(1, c.length)); c.forEach((p, j) => { const w = p.e.offsetWidth, x = i ? W0 - w - (rtl ? 24 : pad) : (rtl ? pad : 24), y = top[i] + j * gap; p.e.style.transform = `translate(${x}px,${y}px)`; const hot = p.e.classList.contains('hot'); LN.append(svg('path', { d: `M${i ? x : x + w} ${y + 14}L${p.x.toFixed(1)} ${p.y.toFixed(1)}`, stroke: hot ? 'var(--act)' : '#dbe6fb', 'stroke-width': hot ? 2.5 : 1.2, opacity: hot ? 1 : .75, fill: 'none' }), svg('circle', { cx: p.x, cy: p.y, r: hot ? 5 : 3, fill: hot ? 'var(--act)' : '#dbe6fb' })); }); });
}
function tagPos() { const Q = view === 'bench' ? SB : S3; if (!Q) return; if (view === 'bench') return sideTags(); if (LN.firstChild) LN.replaceChildren(); const used = []; for (const [k, e] of tagN) { const p = Q.project(k); e.hidden = !p.on; if (!p.on) continue; const w = e.offsetWidth, W0 = e.parentNode.clientWidth; let x = Math.max(4, Math.min(W0 - w - 4, p.x - w / 2)), y = p.y - 46; for (let i = 0; i < 6; i++) { const c = used.find(u => Math.abs(u[1] - y) < 28 && x < u[0] + u[2] + 6 && u[0] < x + w + 6); if (!c) break; y = c[1] - 30; } used.push([x, y, w]); e.style.transform = `translate(${x.toFixed(1)}px,${Math.max(2, y).toFixed(1)}px)`; } }
/* ---------- loop ---------- */
let last = performance.now(), hitT = 0; function loop(n) {
  requestAnimationFrame(loop); const raw = (n - last) / 1000, dt = Math.min(.1, raw); last = n; if (!mine) return;
  if (B) { if (active() || (st?.playing && !B.alive)) B.tick(dt); benchUI(); SB?.set({ stage: B.alive ? B.stage : 'sleep', level: Math.min(1, B.mj / 1200), alive: !!active(), u: B.u }); }
  try { if (view === 'bench') SB?.frame(dt); else S3?.frame(dt); } catch (e) { console.error(e); S3 = SB = null; }
  if (tour && st?.playing && S3) { tourT += dt; const i = TOUR.findIndex(q => q[0] === view); if (tourT > (TOUR[i]?.[1] ?? 0)) setView(TOUR[(i + 1) % TOUR.length][0], true); }
  tagPos(); if (st?.playing && st.s?.running && view !== 'bench' && player.on && (hitT -= dt) < 0) { hitT = .22 + Math.random() * .4; player.hit(Math.random() * 100 < st.s.wall, view === 'inside' ? .5 : .16); }
  if (hq && S3) { frames++; slowdown += raw; if (frames === 50) { if (slowdown / 50 > .07) { hq = false; S3.setQuality(false); SB?.setQuality(false); } frames = 0; slowdown = 0; } }
}
/* ---------- link ---------- */
on('cmd', d => { if (mine) W?.postMessage({ type: 'cmd', cmd: d.cmd }); }); on('row', d => { if (mine) W?.postMessage({ type: 'row', row: d.row }); });
if (self !== top) { let two = false; try { two = !parent.document.querySelector('#dual').hidden; } catch {} const a = $('#toScada'); if (two) a.hidden = true; else { a.href = 'index.html#both'; a.removeAttribute('target'); } }
on('scada', () => { peers = Date.now(); link(); }); setInterval(link, 2000);
on('claim', d => { if (d.from === me || !mine) return; mine = false; W?.postMessage({ type: 'cmd', cmd: { do: 'pause' } }); player.stop(); veil('yielded', true); });
function veil(k, btn) { const v = $('#veil'); v.hidden = !k; if (!k) return; v.replaceChildren(el('p', { class: 'big', text: t(k) })); if (btn) v.append(el('button', { class: 'btn go', text: t('takeover'), on: { click: () => { mine = true; veil(null); send('claim'); } } })); }
async function boot() {
  let D; try { const [segments, warning, m, snd0, pz0] = await Promise.all(['segments', 'warning', 'metrics', 'sound', 'piezo'].map(J)); metrics = m; piezo = pz0; D = { segments, warning, metrics: m }; B = new Bench(snd0, { hit: c => { SB?.hit(); player.clip(c.pcm, 1, view === 'bench' ? 1 : .55); }, verdict: c => { shown = c; verdict(); } }); } catch (e) { console.error(e); veil('loadErr'); return; }
  W = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); W.onmessage = ({ data: d }) => { if (!mine) return; if (d.type === 'state') onState(d.state); else if (d.type === 'badrow') send('badrow'); }; W.postMessage({ type: 'init', data: D }); send('claim'); labels(); pz();
  try { const [{ createScene }, { createSensorScene }] = await Promise.all([import('./scene.js'), import('./sensorScene.js')]); const c = $('#c'); S3 = createScene(c, { low: small }); SB = createSensorScene(S3.renderer, c); if (hq) { S3.setQuality(true); SB.setQuality(true); }
    const size = () => { room(); S3.resize(); const w = c.clientWidth, h = c.clientHeight; if (w && h) SB.resize(w, h, S3.renderer.getPixelRatio()); wave(1); spec(1); pz(); }; new ResizeObserver(size).observe($('#stage')); size(); setView('outside', true); key = ''; veil(null);
  } catch (e) { console.error(e); S3 = SB = null; veil(null); $('#stage').append(el('p', { class: 'nogl', text: t('noGl') })); }
  requestAnimationFrame(loop);
}
onChange(() => { labels(); wave(1); spec(1); pz(); if (st) { reads(); } }); labels(); boot();
window.munsit = { get state() { return st; }, get bench() { return B; }, setView, cmd };
