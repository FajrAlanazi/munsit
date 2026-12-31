/*! © 2026 Fajr Atif Alanazi (فجر عاطف العنزي). All rights reserved. جميع الحقوق محفوظة.
 * Munsit (مُنصت). Copying, reuse or redistribution needs written permission. See LICENSE. */
// Process engine: replays the real record (or takes live sensor rows), applies agent effects, runs the models.
import { features, raw, sigmoid } from './model.js';
import { gei, NC, fillFromPressure } from './physics.js';
import { Agent, LIMITS, KPA_PER_T, DECAY_MIN } from './agent.js';
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
export const SCENARIOS = ['normal', 'incident', 'overthrow', 'density', 'feedtrip'];
const RANGE = { p: [0, 10000], kw: [0, 40], rpm: [0, 20], w: [0, 5000], f: [0, 8000], fines: [0, 100] };
export function validRow(o) { // live sensor message -> row, or null when anything is missing or impossible
  if (!o || typeof o !== 'object') return null; const r = [];
  for (const k of Object.keys(RANGE)) { const v = Number(o[k]); if (o[k] === null || o[k] === '' || !Number.isFinite(v) || v < RANGE[k][0] || v > RANGE[k][1]) return null; r.push(v); }
  return r;
}
export class Engine {
  constructor({ segments, warning, metrics }) { this.D = { segments, warning, metrics }; this.thr = warning.threshold; this.agent = new Agent(); this.auto = true; this.speed = 1; this.load('normal'); this.playing = false; }
  load(name) {
    if (!this.D.segments[name]) name = 'normal';
    const g = this.D.segments[name]; this.name = name; this.live = false; this.rows = g.rows; this.warm = g.warm; this.t0 = Date.parse(g.start.replace(' ', 'T') + 'Z'); this.clear();
  }
  startLive() { this.name = 'live'; this.live = true; this.rows = []; this.warm = 0; this.t0 = Date.now() + 3 * 36e5; this.clear(); this.playing = true; }
  clear() {
    this.i = this.warm; this.frac = 0; this.eff = { feed: 0, water: 0, rpm: 0 }; this.dp = 0; this.agent.reset(); this.alarms = []; this.log = []; this.trend = [];
    this.harv = { store: 21600, sent: 0 }; this.done = false; this.lastRx = Date.now(); this.recPeak = 0; this.estPeak = 0; this.first = null; this.stopM = null; this.seq = (this.seq || 0) + 1; this.sum = { kwh: 0, t: 0, waste: 0 };
    this.act = this.rows.slice(0, this.warm).map(r => r.slice()); if (this.rows.length > this.warm) this.minute();
  }
  get m() { return this.i - this.warm; }
  say(level, key, args = {}) { this.log.unshift({ m: this.m, level, key, args }); this.log.length = Math.min(this.log.length, 80); }
  alarm(key, pr, on, args = {}) {
    let a = this.alarms.find(q => q.key === key && q.on);
    if (on && !a) { a = { id: `${this.m}-${key}`, key, pr, on: true, ack: false, m: this.m, args }; this.alarms.unshift(a); this.alarms.length = Math.min(this.alarms.length, 40); this.say('alarm', 'alarm.' + key, args); if (key === 'load' && this.first === null) this.first = this.m; }
    else if (on) a.args = args; else if (a) { a.on = false; a.off = this.m; }
  }
  minute() { // one process minute
    const rec = this.rows[this.i]; if (!rec) return; const run = rec[1] > 1 && rec[2] > 1;
    if (!run) { this.eff = { feed: 0, water: 0, rpm: 0 }; this.dp = 0; }
    const held = Math.min(-this.eff.feed, rec[4]); this.dp += -KPA_PER_T * held / 60 - this.dp / DECAY_MIN;
    const rpm = run ? rec[2] + this.eff.rpm : rec[2], kw = run ? rec[1] * (rec[2] > 0 ? rpm / rec[2] : 1) : rec[1];
    const a = [rec[0] + (run ? this.dp : 0), kw, rpm, run ? rec[3] + this.eff.water : rec[3], rec[4] - (run ? held : 0), rec[5]]; this.act.push(a);
    const H = this.act.slice(-31), p5 = mean(this.act.slice(-5).map(r => r[0]));
    const warmOK = H.length > 30 && H.every(r => r[1] > 5); let risk = 0, p15 = p5, kw15 = kw;
    if (warmOK) { const x = features(H), W = this.D.warning; risk = sigmoid(raw(W.warn, x)); p15 = p5 + raw(W.p15, x); kw15 = mean(this.act.slice(-5).map(r => r[1])) + raw(W.kw15, x); }
    const g = gei(rpm, p5), M10 = this.act.slice(-10), f10 = mean(M10.map(r => r[4])), w10 = mean(M10.map(r => r[3])), spec = f10 > 500 && run ? 1000 * mean(M10.map(r => r[1])) / f10 : null;
    const waste = run ? kw * 1000 * (1 - g.gei / 100) : 0; if (run) { this.sum.kwh += kw * 1000 / 60; this.sum.t += a[4] / 60; this.sum.waste += waste / 60; }
    this.s = { running: run, stale: false, p: a[0], kw, rpm, w: a[3], f: a[4], fines: a[5], p5, p15, kw15, risk, thr: this.thr, modelReady: warmOK, solids: f10 > 300 ? f10 / (f10 + w10) : null, spec, gei: g.gei, wall: g.wall, fill: fillFromPressure(p5), crit: rpm / NC, waste, recP: rec[0], recF: rec[4], recW: rec[3], recRpm: rec[2] };
    this.trend.push([this.m, +a[0].toFixed(0), rec[0], +kw.toFixed(2), +a[4].toFixed(0), +a[3].toFixed(0), +rpm.toFixed(2), +risk.toFixed(3), +g.gei.toFixed(1), +p15.toFixed(0)]); if (this.trend.length > 240) this.trend.shift();
    if (run) { this.recPeak = Math.max(this.recPeak, mean(this.rows.slice(Math.max(0, this.i - 4), this.i + 1).map(r => r[0]))); this.estPeak = Math.max(this.estPeak, p5); }
    // sensor energy: 0.5 mW harvested while the mill turns, 38.8 mJ for each reading sent every 10 minutes
    if (run) this.harv.store = Math.min(43200, this.harv.store + .5 * 60); if (this.m % 10 === 0 && this.harv.store > 38.8) { this.harv.store -= 38.8; this.harv.sent++; }
    const s = this.s; if (!run && this.stopM === null && this.act.length > 1 && this.act[this.act.length - 2][1] > 1) { this.stopM = this.m; if (this.agent.pending) this.cancel('stopped'); this.say('alarm', 'log.stopped'); }
    if (run) this.stopM = null;
    this.alarm('stop', 1, !run); this.alarm('load', p5 > LIMITS.pHigh ? 1 : 2, run && (risk >= this.thr || p5 > LIMITS.pHigh || (this.has('load') && risk > this.thr * .5)), { risk: Math.round(risk * 100), p: Math.round(p15) });
    this.alarm('feed', 2, run && a[4] < 300 && rec[4] < 300, { f: Math.round(a[4]) }); this.alarm('wall', 3, run && g.gei < LIMITS.geiLow && this.agent.geiLow >= 3, { gei: Math.round(g.gei) });
    this.alarm('dense', 3, run && s.solids !== null && s.solids > LIMITS.solidsHigh && this.agent.dense >= 5, { solids: +(s.solids * 100).toFixed(1) });
    for (const c of this.agent.checks.filter(c => c.at === this.m)) { const now = c.metric === 'p' ? p5 : c.metric === 'gei' ? g.gei : 100 * s.solids; this.say('check', 'log.check.' + c.metric, { exp: +c.exp.toFixed(1), now: +now.toFixed(1) }); }
    const want = s.solids === null && run ? null : this.agent.decide({ ...s, solids: s.solids ?? 0 }, this.eff, this.m);
    if (want) this.say(this.auto && !this.live ? 'plan' : 'advice', 'log.plan', { kind: want.kind, delta: want.delta, left: want.left });
  }
  has(k) { return this.alarms.some(a => a.key === k && a.on); }
  apply(by) {
    const a = this.agent.pending; if (!a) return; if (!this.s.running) return this.cancel('stopped');
    const k = a.kind.replace('Back', ''), o = a.options.find(q => q.v === a.delta);
    const lo = { feed: -LIMITS.maxFeedCut, rpm: -LIMITS.maxSlow, water: 0 }, hi = { feed: 0, rpm: 0, water: LIMITS.maxWaterAdd }, key = k === 'speed' ? 'rpm' : k;
    if (!this.live) this.eff[key] = Math.min(hi[key], Math.max(lo[key], a.target));
    if (o && !this.live) this.agent.checks.push({ at: this.m + (a.metric === 'p' ? 15 : 10), metric: a.metric, exp: o.out });
    this.agent.resolve(true, this.m); this.say('act', this.live ? 'log.told' : by === 'operator' ? 'log.done.op' : 'log.done.auto', { kind: a.kind, delta: a.delta });
  }
  cancel(why = 'operator') { const a = this.agent.resolve(false, this.m); if (a) this.say('cancel', why === 'stopped' ? 'log.cancel.stop' : 'log.cancel', { kind: a.kind, delta: a.delta }); }
  push(row) { if (!this.live) return; this.rows.push(row); this.i = this.rows.length - 1; this.lastRx = Date.now(); this.minute(); if (this.rows.length > 2000) { this.rows.splice(0, 1000); this.act.splice(0, 1000); this.warm -= 1000; this.i -= 1000; } }
  tick(dt) { // dt: real seconds
    if (this.live) { if (this.s) this.s.stale = Date.now() - this.lastRx > 15000; if (this.s?.stale && this.agent.pending) this.cancel(); }
    if (!this.playing) return;
    const a = this.agent.pending;
    if (a && !a.held && this.auto) { a.left -= dt; if (a.left <= 0) this.apply('auto'); }
    if (this.live || this.done) return;
    this.frac += dt * this.speed * (a ? .2 : 1); // the replay slows while a decision waits for the operator
    let n = 0; while (this.frac >= 1 && n++ < 8) { this.frac -= 1; if (this.i >= this.rows.length - 1) { this.done = true; this.playing = false; this.say('info', 'log.end'); break; } this.i++; this.minute(); if (this.agent.pending && !a) break; }
  }
  command(c) {
    switch (c?.do) {
      case 'play': if (this.done) this.load(this.name); this.playing = true; break;
      case 'pause': this.playing = false; break;
      case 'load': if (SCENARIOS.includes(c.name)) { this.load(c.name); this.playing = !!c.play; } break;
      case 'speed': if ([1, 2, 4].includes(c.v)) this.speed = c.v; break;
      case 'auto': this.auto = !!c.v; this.say('info', this.auto ? 'log.auto.on' : 'log.auto.off'); break;
      case 'approve': if (this.agent.pending?.id === c.id) this.apply('operator'); break;
      case 'hold': if (this.agent.pending?.id === c.id) this.agent.pending.held = !this.agent.pending.held; break;
      case 'cancel': if (this.agent.pending?.id === c.id) this.cancel(); break;
      case 'ack': for (const a of this.alarms) if (a.id === c.id || c.id === '*') a.ack = true; break;
      case 'live': this.startLive(); break;
    }
  }
  snapshot() {
    return { v: 1, seq: this.seq, name: this.name, live: this.live, playing: this.playing, done: this.done, auto: this.auto, speed: this.speed, m: this.m, frac: this.frac, len: this.rows.length - this.warm, clock: this.t0 + (this.m + (this.live ? 0 : Math.min(.99, this.frac))) * 6e4, s: this.s || null, eff: this.eff, pending: this.agent.pending, thought: this.agent.thought, alarms: this.alarms, log: this.log.slice(0, 40), trend: this.trend, harv: this.harv, first: this.first, stopM: this.stopM, peak: { rec: this.recPeak, est: this.estPeak }, sum: this.sum, at: Date.now() };
  }
}
