/*! © 2026 Fajr Atif Alanazi (فجر عاطف العنزي). All rights reserved. جميع الحقوق محفوظة.
 * Munsit (مُنصت). Copying, reuse or redistribution needs written permission. See LICENSE. */
import * as THREE from '../vendor/three.bundle.js';
function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, srgb, rx = 1, ry = 1) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
export function grating(rx, ry) { const [c, x] = canvas(128); x.clearRect(0, 0, 128, 128); x.fillStyle = '#8f979e'; for (let i = 0; i < 128; i += 16) x.fillRect(i, 0, 5, 128); for (let i = 0; i < 128; i += 64) x.fillRect(0, i, 128, 5); return tex(c, true, rx, ry); }
export function hazard() { const [c, x] = canvas(256, 32); x.fillStyle = '#d9a916'; x.fillRect(0, 0, 256, 32); x.fillStyle = '#16181c'; for (let i = -32; i < 256; i += 64) { x.beginPath(); x.moveTo(i, 32); x.lineTo(i + 32, 32); x.lineTo(i + 64, 0); x.lineTo(i + 32, 0); x.fill(); } return tex(c, true, 6, 1); }
