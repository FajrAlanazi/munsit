/*! © 2026 Fajr Atif Alanazi (فجر عاطف العنزي). All rights reserved. جميع الحقوق محفوظة.
 * Munsit (مُنصت). Copying, reuse or redistribution needs written permission. See LICENSE. */
// Sound: decoding the real recordings, the same features as ml/train_sound.py, the classifier, and playback.
export const N = 19200, RATE = 48000, W = 1024, H = 512;
export function decode(b64) { const s = atob(b64), n = s.length / 2, a = new Float32Array(N); for (let i = 0; i < Math.min(n, N); i++) { let v = s.charCodeAt(2 * i) | s.charCodeAt(2 * i + 1) << 8; if (v > 32767) v -= 65536; a[i] = v / 32767; } return a; }
export function fftPower(re) { // radix-2, returns |X|^2 for the first half
  const n = re.length, im = new Float64Array(n); re = Float64Array.from(re);
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) [re[i], re[j]] = [re[j], re[i]]; }
  for (let l = 2; l <= n; l <<= 1) { const an = -2 * Math.PI / l; for (let i = 0; i < n; i += l) for (let k = 0; k < l / 2; k++) { const c = Math.cos(an * k), s = Math.sin(an * k), x = re[i + k + l / 2] * c - im[i + k + l / 2] * s, y = re[i + k + l / 2] * s + im[i + k + l / 2] * c; re[i + k + l / 2] = re[i + k] - x; im[i + k + l / 2] = im[i + k] - y; re[i + k] += x; im[i + k] += y; } }
  const p = new Float64Array(n / 2 + 1); for (let i = 0; i <= n / 2; i++) p[i] = re[i] * re[i] + im[i] * im[i]; return p;
}
const win = Float64Array.from({ length: W }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / W)), dB = v => 10 * Math.log10(v), sum = a => a.reduce((s, v) => s + v, 0);
export function analyse(clip, bands) { // spectrogram, band energies, feature vector
  let m = 1e-9; for (const v of clip) m = Math.max(m, Math.abs(v)); const fr = []; for (let i = 0; i <= N - W; i += H) { const b = new Float64Array(W); for (let k = 0; k < W; k++) b[k] = clip[i + k] / m * win[k]; fr.push(fftPower(b)); }
  const nb = bands.length - 1, E = fr.map(p => { const o = new Array(nb).fill(0); for (let k = 0; k < p.length; k++) { const f = k * RATE / W; for (let b = 0; b < nb; b++) if (f >= bands[b] && f < bands[b + 1]) o[b] += p[k]; } return o.map(v => v + 1e-9); });
  const T = E.map(sum); let k0 = 0; T.forEach((v, i) => { if (v > T[k0]) k0 = i; }); const P = E.slice(k0, k0 + 30); while (P.length < 30) P.push(P[P.length - 1]);
  const lev = rows => { const c = Array.from({ length: nb }, (_, b) => sum(rows.map(r => r[b]))), t = sum(c); return c.map(v => dB(v / t + 1e-6)); };
  const L = P.map(r => r.map((v, b) => dB(v / P[0][b] + 1e-6))), avg = a => sum(a) / a.length, t0 = sum(P[0]), tt = P.map(r => dB(sum(r) / t0 + 1e-6));
  const seg = k0 + 16 < fr.length ? fr.slice(k0 + 4, k0 + 16) : fr.slice(-12), pk = Array.from({ length: W / 2 + 1 }, (_, i) => sum(seg.map(r => r[i]))).slice(4), mean = avg(pk);
  const x = [...lev(P), ...lev(P.slice(0, 2)), ...lev(P.slice(8, 20)), ...Array.from({ length: nb }, (_, b) => avg(L.slice(8, 12).map(r => r[b]))), ...[4, 8, 14, 22].map(k => avg(L[k])), ...[2, 4, 6, 10, 16, 24].map(k => tt[k]), dB(Math.max(...pk) / mean + 1e-9), dB(Math.exp(avg(pk.map(v => Math.log(v + 1e-9)))) / mean)].map(v => Math.round(v * 1e6) / 1e6);
  let ring = 0; while (ring < tt.length && tt[ring] > -30) ring++;
  return { x, spec: E.map(r => r.map(v => dB(v))), late: lev(P.slice(8, 20)), start: lev(P.slice(0, 2)), ringMs: Math.round(ring * H / RATE * 1000), k0, envelope: tt };
}
export function classify(model, x) { if (model.kind === 'linear') { let s = model.bias; x.forEach((v, i) => { s += (v - model.mean[i]) / model.scale[i] * model.coef[i]; }); return 1 / (1 + Math.exp(-s)); } let s = 0; for (const t of model.trees) { let n = t[0]; while (n[0] >= 0) n = Math.fround(x[n[0]]) <= n[1] ? t[n[2]] : t[n[3]]; s += n[1]; } return s / model.trees.length; }
export class Player {
  constructor(base) { this.base = base; this.on = false; this.bufs = {}; }
  async start() { this.ctx ||= new AudioContext(); await this.ctx.resume(); this.on = true; if (!this.master) this.build(); this.master.gain.setTargetAtTime(.9, this.ctx.currentTime, .05); }
  stop() { this.on = false; this.master?.gain.setTargetAtTime(0, this.ctx.currentTime, .05); }
  build() { // machine hum is synthesised; hits are recordings
    const c = this.ctx; this.master = c.createGain(); this.master.gain.value = 0; const lim = c.createDynamicsCompressor(); this.master.connect(lim).connect(c.destination);
    const b = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .985 + (Math.random() * 2 - 1) * .015; d[i] = l * 9; } const s = c.createBufferSource(); s.buffer = b; s.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 220; this.hum = c.createGain(); this.hum.gain.value = 0; s.connect(f).connect(this.hum).connect(this.master); s.start();
    for (const k of ['impactMetal_heavy', 'impactMining']) for (let i = 0; i < 5; i++) fetch(`${this.base}sfx/${k}_${i}.mp3`).then(r => r.arrayBuffer()).then(a => c.decodeAudioData(a)).then(q => (this.bufs[k] ||= []).push(q)).catch(() => {});
  }
  setHum(v) { this.hum?.gain.setTargetAtTime(v, this.ctx.currentTime, .3); }
  hit(steel, vol = .5) { const l = this.on && this.bufs[steel ? 'impactMetal_heavy' : 'impactMining']; if (!l?.length) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = l[Math.floor(Math.random() * l.length)]; s.playbackRate.value = (steel ? .8 : .6) * (.92 + Math.random() * .16); g.gain.value = vol; s.connect(g).connect(this.master); s.start(); }
  clip(pcm, rate = 1, vol = 1) { if (!this.on) return; const b = this.ctx.createBuffer(1, pcm.length, RATE); b.copyToChannel(pcm, 0); const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(this.master); s.start(); }
}
