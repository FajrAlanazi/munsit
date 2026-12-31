/*! © 2026 Fajr Atif Alanazi (فجر عاطف العنزي). All rights reserved. جميع الحقوق محفوظة.
 * Munsit (مُنصت). Copying, reuse or redistribution needs written permission. See LICENSE. */
// The decision agent. Each process minute it: reads -> predicts -> compares options -> passes safety limits
// -> warns with a countdown -> acts -> checks the result. It never stops or starts the mill.
import { gei } from './physics.js';
export const LIMITS = { pHigh: 5600, solidsHigh: .75, solidsAim: .73, geiLow: 75, maxFeedCut: 600, maxWaterAdd: 200, maxSlow: 1.0, minRpm: 7.2, waterMax: 1500 };
// Measured on 118 sudden feed interruptions in the plant record: kPa per tonne held back within 10 minutes
export const KPA_PER_T = .48, DECAY_MIN = 20;
export const COUNTDOWN = { water: 10, speed: 10, feed: 15, feedBack: 10, speedBack: 10, waterBack: 10 };
export function dpAfter(cutTph, minutes, start = 0) { // kPa change after holding back cutTph for some minutes
  let d = start; for (let i = 0; i < minutes; i++) d += -KPA_PER_T * cutTph / 60 - d / DECAY_MIN; return d;
}
export class Agent {
  constructor() { this.reset(); }
  reset() { this.pending = null; this.cool = {}; this.checks = []; this.thought = { key: 'think.wait' }; this.calm = 0; this.geiLow = 0; this.dense = 0; this.last = null; }
  ready(k, m) { return !(this.cool[k] > m); }
  // s: current situation, eff: effects now applied {feed (<=0), water (>=0), rpm (<=0)}
  decide(s, eff, m) {
    if (this.pending) return null;
    if (s.stale) { this.thought = { key: 'think.stale' }; return null; }
    if (!s.running) { this.thought = { key: 'think.stopped' }; this.calm = 0; return null; }
    const high = s.risk >= s.thr || s.p5 > LIMITS.pHigh;
    this.dense = s.solids > LIMITS.solidsHigh ? this.dense + 1 : 0;
    this.geiLow = s.gei < LIMITS.geiLow ? this.geiLow + 1 : 0;
    this.calm = !high && s.p5 < 5500 ? this.calm + 1 : 0;
    // 1. feed lost while the mill turns: balls fall on bare steel, slow down
    if (s.f + 0 < 300 && eff.rpm > -.8 && s.rpm > LIMITS.minRpm + .3 && this.ready('speed', m)) {
      const d = -Math.min(.8, s.rpm - LIMITS.minRpm), o = [0, d / 2, d].map(q => ({ v: q, out: gei(s.rpm + q, s.p5).gei }));
      return this.propose('speed', eff.rpm + d, d, 'why.feedlost', { f: s.f }, o, 'gei', m);
    }
    // 2. load going too high: hold back feed. Smallest cut that brings the forecast under the limit
    if (high && this.ready('feed', m) && -eff.feed < LIMITS.maxFeedCut && s.f > 900) {
      const room = LIMITS.maxFeedCut + eff.feed, base = Math.max(s.p15, s.p5);
      const o = [0, 150, 300, 450, 600].filter(q => q <= room).map(q => ({ v: -q, out: base + dpAfter(q, 15) }));
      const pick = o.find(q => q.v < 0 && q.out < LIMITS.pHigh - 20) || o[o.length - 1];
      return this.propose('feed', eff.feed + pick.v, pick.v, 'why.load', { p: s.p15, risk: s.risk }, o, 'p', m);
    }
    // 3. balls thrown on the wall: slow down a little
    if (this.geiLow >= 4 && !high && s.rpm > LIMITS.minRpm + .3 && -eff.rpm < LIMITS.maxSlow && this.ready('speed', m)) {
      const o = [0, -.2, -.4, -.6, -.8].filter(q => s.rpm + q >= LIMITS.minRpm && eff.rpm + q >= -LIMITS.maxSlow).map(q => ({ v: q, out: gei(s.rpm + q, s.p5).gei }));
      const pick = o.find(q => q.out >= 85) || o.reduce((a, b) => b.out > a.out + .5 ? b : a);
      if (pick.v < 0) return this.propose('speed', eff.rpm + pick.v, pick.v, 'why.wall', { gei: s.gei }, o, 'gei', m);
    }
    // 4. mix too thick: add the water that brings solids back to 73%
    if (this.dense >= 6 && this.ready('water', m) && eff.water < LIMITS.maxWaterAdd) {
      const need = s.f / LIMITS.solidsAim - s.f - s.w, room = Math.min(LIMITS.maxWaterAdd - eff.water, LIMITS.waterMax - s.w);
      const add = Math.round(Math.min(need, room) / 5) * 5;
      if (add >= 15) { const o = [0, add / 2, add].map(q => ({ v: q, out: 100 * s.f / (s.f + s.w + q) })); return this.propose('water', eff.water + add, add, 'why.dense', { solids: 100 * s.solids }, o, 'solids', m); }
    }
    // 5. give back what was taken once things are calm
    if (this.calm >= 12 && eff.feed < 0 && this.ready('feed', m)) return this.propose('feedBack', Math.min(0, eff.feed + 150), Math.min(150, -eff.feed), 'why.calm', { p: s.p5 }, [], '', m);
    if (eff.rpm < 0 && s.f > 1200 && this.ready('speed', m) && gei(s.rpm + .4, s.p5).gei > 88) return this.propose('speedBack', Math.min(0, eff.rpm + .4), Math.min(.4, -eff.rpm), 'why.feedback', { f: s.f }, [], '', m);
    if (eff.water > 0 && s.solids < .70 && this.ready('water', m)) return this.propose('waterBack', 0, -eff.water, 'why.thin', { solids: 100 * s.solids }, [], '', m);
    this.thought = high ? { key: eff.feed < 0 ? 'think.acting' : 'think.watch' } : { key: 'think.ok' };
    return null;
  }
  propose(kind, target, delta, why, args, options, metric, m) {
    this.pending = { id: `${m}-${kind}`, kind, target, delta, why, args, options, metric, left: COUNTDOWN[kind], total: COUNTDOWN[kind], held: false, m };
    this.thought = { key: 'think.about', kind }; return this.pending;
  }
  resolve(done, m) { const a = this.pending; this.pending = null; if (!a) return null; this.cool[a.kind.replace('Back', '')] = m + (done ? 10 : 20); return a; }
}
