/*! © 2026 Fajr Atif Alanazi (فجر عاطف العنزي). All rights reserved. جميع الحقوق محفوظة.
 * Munsit (مُنصت). Copying, reuse or redistribution needs written permission. See LICENSE. */
// Real sensors, connected later. Two ways in: a USB gateway (Web Serial, one JSON object per line) or a WebSocket.
// Every line must hold six numbers: {"p":5320,"kw":13.4,"rpm":8.6,"w":930,"f":2650,"fines":42}
// The engine checks each row and only advises: nothing here can send a command to equipment.
export const usbOk = () => 'serial' in navigator;
function lines(onRow, onBad) { let b = ''; return s => { b += s; if (b.length > 65536) b = ''; const p = b.split('\n'); b = p.pop(); for (const l of p) { if (!l.trim()) continue; try { onRow(JSON.parse(l)); } catch { onBad(); } } }; }
export async function openUsb({ onRow, onBad, onClose, baud = 115200 }) {
  const port = await navigator.serial.requestPort(); await port.open({ baudRate: baud }); const feed = lines(onRow, onBad), dec = new TextDecoder(), r = port.readable.getReader(); let on = true;
  (async () => { try { while (on) { const { value, done } = await r.read(); if (done) break; feed(dec.decode(value, { stream: true })); } } catch {} finally { r.releaseLock(); await port.close().catch(() => {}); onClose(); } })();
  return () => { on = false; r.cancel().catch(() => {}); };
}
export function openSocket(url, { onRow, onBad, onClose, onOpen }) {
  const u = new URL(url); if (u.protocol !== 'wss:' && !(u.protocol === 'ws:' && ['localhost', '127.0.0.1'].includes(u.hostname))) throw new Error('address');
  const s = new WebSocket(u), feed = lines(onRow, onBad); s.onopen = onOpen; s.onmessage = e => typeof e.data === 'string' ? feed(e.data + '\n') : onBad(); s.onclose = onClose; return () => s.close();
}
