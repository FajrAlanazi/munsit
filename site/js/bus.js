/*! © 2026 Fajr Atif Alanazi (فجر عاطف العنزي). All rights reserved. جميع الحقوق محفوظة.
 * Munsit (مُنصت). Copying, reuse or redistribution needs written permission. See LICENSE. */
// Link between the two sites: same browser, same address, any number of windows.
const ch = new BroadcastChannel('munsit-plant-v1');
export const me = crypto.randomUUID();
const subs = {};
ch.onmessage = e => { const d = e.data; if (d && typeof d === 'object' && typeof d.type === 'string') (subs[d.type] || []).forEach(f => f(d)); };
export const on = (type, f) => { (subs[type] ||= []).push(f); };
export const send = (type, body = {}) => ch.postMessage({ type, from: me, ...body });
