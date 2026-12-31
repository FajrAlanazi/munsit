/*! © 2026 Fajr Atif Alanazi (فجر عاطف العنزي). All rights reserved. جميع الحقوق محفوظة.
 * Munsit (مُنصت). Copying, reuse or redistribution needs written permission. See LICENSE. */
// Ball motion inside the drum. Speed and load come from the plant record; geometry is assumed (see DATA.md).
export const MILL = { D: 11.6, L: 6.1 };               // m, assumed: typical for a ~15 MW, 8.7 rpm SAG mill
export const NC = 42.3 / Math.sqrt(MILL.D);            // critical speed, rpm
const R = MILL.D / 2, G = 9.81;
export const fillFromPressure = p => Math.min(.42, Math.max(.08, .26 + (p - 5360) * .00027)); // assumed scale
// half angle of the circular segment holding fraction J of the drum
export function halfAngle(J) {
  let lo = 0, hi = Math.PI;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; ((m - Math.sin(m) * Math.cos(m)) / Math.PI < J) ? lo = m : hi = m; }
  return (lo + hi) / 2;
}
const TILT = 38 * Math.PI / 180;                       // slope of the moving charge
// x to the right, y up, rotation counter-clockwise: the charge is lifted on the right and thrown left
export function trajectory(rpm, J, r, lift) {
  const w = rpm * 2 * Math.PI / 60, c = Math.min(1, w * w * r / G);
  const a = Math.max(0, Math.acos(c) - lift);          // angle from the top, rising side
  const x0 = r * Math.sin(a), y0 = r * Math.cos(a), v = w * r, vx = -v * Math.cos(a), vy = v * Math.sin(a);
  const h = Math.cos(halfAngle(J)) * R, nx = Math.sin(TILT), ny = -Math.cos(TILT);
  const pts = []; let wall = true, sp = 0;
  for (let t = 0; t < 4; t += .02) {
    const x = x0 + vx * t, y = y0 + vy * t - G * t * t / 2; pts.push([x, y]);
    sp = Math.hypot(vx, vy - G * t);
    if (t > .1 && x * nx + y * ny > h) { wall = false; break; }
    if (t > .1 && x * x + y * y > R * R * .985) break;
  }
  return { pts, wall, e: sp * sp };
}
const LAYERS = [];
for (let i = 0; i < 9; i++) for (let k = 0; k < 7; k++) LAYERS.push([R * (.66 + .038 * i), (4 + 5 * k) * Math.PI / 180]);
// share of impact energy that lands on rock, 0-100
export function gei(rpm, p) {
  if (rpm < 1) return { gei: 0, wall: 0 };
  const J = fillFromPressure(p); let good = 0, all = 0, wn = 0;
  for (const [r, l] of LAYERS) { const t = trajectory(rpm, J, r, l); all += t.e; if (t.wall) wn++; else good += t.e; }
  return { gei: 100 * good / all, wall: 100 * wn / LAYERS.length };
}
