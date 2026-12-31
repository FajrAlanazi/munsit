/*! © 2026 Fajr Atif Alanazi (فجر عاطف العنزي). All rights reserved. جميع الحقوق محفوظة.
 * Munsit (مُنصت). Copying, reuse or redistribution needs written permission. See LICENSE. */
// One full work cycle of the sensor: sleep and collect, wake, listen, analyse, send, sleep again.
// Ten plant minutes are shown in about 20 seconds; the listening and analysis steps are slowed down so they can be seen.
import { decode, analyse, classify } from './audio.js';
export const HARVEST_MW = .5, READING_MJ = 38.8, PERIOD_S = 600, HITS = 4, SLEEP = 8, T_WAKE = 1, T_LISTEN = 1.1, T_THINK = 1.7, T_SEND = 2.2;
export const CYCLE = SLEEP + T_WAKE + HITS * (T_LISTEN + T_THINK) + T_SEND;
export class Bench {
  constructor(sound, cb = {}) { this.S = sound; this.cb = cb; this.pool = [sound.clips.filter(c => !c.y), sound.clips.filter(c => c.y)]; this.idx = [0, 0]; this.t = 0; this.n = -1; this.stage = 'sleep'; this.mj = 120; this.collected = 0; this.hist = []; this.cur = null; this.wall = 12; this.alive = true; this.readings = 0; this.last = null; }
  next() { const y = Math.random() * 100 < Math.min(92, Math.max(4, this.wall)) ? 1 : 0, l = this.pool[y], c = l[this.idx[y]++ % l.length], pcm = c._pcm ||= decode(c.pcm), a = c._a ||= analyse(pcm, this.S.bands), p = c._p ??= classify(this.S.model, a.x); this.cur = { y, src: c.src, mat: c.mat, pcm, a, p, right: (p >= .5) === !!y }; }
  tick(dt) {
    if (!this.alive) { if (this.stage !== 'sleep') { this.stage = 'sleep'; this.t = 0; this.n = -1; this.cb.stage?.('sleep'); } return; }
    this.t += dt; const rate = HARVEST_MW * PERIOD_S / CYCLE * dt; this.mj += rate; this.collected += rate; let t = this.t - SLEEP, st = 'sleep', n = -1, u = Math.min(1, this.t / SLEEP);
    if (t >= 0) { if (t < T_WAKE) { st = 'wake'; u = t / T_WAKE; } else { t -= T_WAKE; n = Math.floor(t / (T_LISTEN + T_THINK)); if (n < HITS) { const q = t - n * (T_LISTEN + T_THINK); if (q < T_LISTEN) { st = 'listen'; u = q / T_LISTEN; } else { st = 'think'; u = (q - T_LISTEN) / T_THINK; } } else { t -= HITS * (T_LISTEN + T_THINK); n = -1; if (t < T_SEND) { st = 'send'; u = t / T_SEND; } else { this.t = 0; st = 'sleep'; u = 0; } } } }
    if (st === 'listen' && n !== this.n) { this.n = n; this.next(); this.cb.hit?.(this.cur); }
    if (st === 'sleep' && this.stage !== 'sleep') { this.n = -1; this.collected = 0; }
    if (st !== this.stage) { if (this.stage === 'think' && this.cur) { this.hist.push(this.cur); if (this.hist.length > 40) this.hist.shift(); this.cb.verdict?.(this.cur); } if (st === 'send') { this.mj -= READING_MJ; this.readings++; const h = this.hist.slice(-HITS); this.last = 100 * h.filter(c => c.p < .5).length / h.length; } this.stage = st; this.cb.stage?.(st); }
    this.u = u; if (this.mj > 1200) this.mj = 200;
  }
  get share() { return this.hist.length ? 100 * this.hist.filter(c => c.p < .5).length / this.hist.length : null; }
  get right() { return this.hist.length ? this.hist.filter(c => c.right).length : 0; }
}
