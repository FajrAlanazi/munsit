/*! © 2026 Fajr Atif Alanazi (فجر عاطف العنزي). All rights reserved. جميع الحقوق محفوظة.
 * Munsit (مُنصت). Copying, reuse or redistribution needs written permission. See LICENSE. */
// Inside the sensor: the CAD model, opened up, with energy, sound and radio moving through it.
import * as THREE from '../vendor/three.bundle.js';
import { loadEnv, loadSensor, dressSensor, pbr, makePost } from './render.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export function createSensorScene(renderer, canvas) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#02060f'); scene.environmentIntensity = .55; loadEnv(renderer).then(t => { scene.environment = t; });
  const camera = new THREE.PerspectiveCamera(34, 1, .01, 50), controls = new THREE.OrbitControls(camera, canvas); controls.enableDamping = true; controls.minDistance = 1.2; controls.maxDistance = 8; controls.enabled = false; controls.target.set(.1, .42, 0);
  const key = new THREE.DirectionalLight('#d9e8ff', 2.1); key.position.set(3, 5, 3); key.castShadow = true; key.shadow.mapSize.setScalar(2048); Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 1, far: 12 }); key.shadow.bias = -.0003; key.shadow.normalBias = .01; scene.add(key); const rim = new THREE.DirectionalLight('#4d97ff', 2.4); rim.position.set(-4, 2, -3); scene.add(rim);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, .3, 96, 1, false), new THREE.MeshStandardMaterial({ ...(({ map, ...q }) => q)(pbr('steel', 7, 7)), normalScale: new THREE.Vector2(.5, .5), color: '#10264f', metalness: .7 })); plate.position.y = -.15; plate.receiveShadow = true; scene.add(plate);
  const root = new THREE.Group(); root.scale.setScalar(10); scene.add(root); // 1 unit = 10 cm
  const parts = {}, home = {}, center = {}; let ready = false, openT = 0, open = 1, t = 0, bend = null, readyCb = [];
  loadSensor().then(g => {
    const m = dressSensor(g.clone(true)); root.add(m); root.updateMatrixWorld(true);
    m.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; let n = o, name = ''; while (n && n !== m) { if (/^(base|bolt|encl|gask|lid|screw|harv|mic|pcb|stand|mcu|pmic|amp|flash|radio|super|ind|pass|led|sma|ant)/.test(n.name || '')) name = n.name; n = n.parent; } name = name.replace(/_part.*$/, ''); (parts[name] ||= []).push(o); });
    for (const k in parts) { const b = new THREE.Box3(); parts[k].forEach(o => b.expandByObject(o)); center[k] = b.getCenter(V(0, 0, 0)); home[k] = parts[k].map(o => o.position.clone()); }
    parts.enclosure?.forEach(o => { o.material.transparent = true; }); ready = true; readyCb.forEach(f => f());
  });
  const C = k => center[k] || center[Object.keys(center).find(q => q.startsWith(k))] || V(0, .3, 0);
  // moving charge, sound and data
  const flow = (n, col, s) => { const m = new THREE.InstancedMesh(new THREE.SphereGeometry(s, 10, 8), new THREE.MeshBasicMaterial({ color: col, toneMapped: false }), n); m.frustumCulled = false; scene.add(m); return m; };
  const F = { charge: flow(36, '#ffd05a', .011), sound: flow(30, '#6fd0ff', .011), data: flow(18, '#8ff0b4', .012), wave: null }; const D = new THREE.Object3D(); let paths = null;
  const curve = pts => new THREE.CatmullRomCurve3(pts, false, 'catmullrom', .2), up = (p, h) => p.clone().add(V(0, h, 0));
  function makePaths() { const hz = C('harvester_clamp'), pm = C('pmic'), s0 = C('supercap_0'), s1 = C('supercap_1'), mic = C('mic_brass'), am = C('amp'), mc = C('mcu'), ra = C('radio'), an = C('antenna'), h = .05; paths = { charge: [curve([up(hz, h), V(hz.x, pm.y + .08, hz.z), up(pm, h), up(s0, .1)]), curve([up(hz, h), V(hz.x, pm.y + .1, hz.z), up(pm, h), up(s1, .1)])], sound: [curve([up(mic, .02), V(mic.x, am.y + .06, mic.z), up(am, h), up(mc, h)])], data: [curve([up(mc, h), V((mc.x + ra.x) / 2, mc.y + .1, mc.z), up(ra, .07), V(an.x - .5, ra.y + .06, an.z), an])], use: [curve([up(s0, .1), up(pm, h), up(mc, h)])] }; }
  const rings = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, .012, 8, 72), new THREE.MeshBasicMaterial({ color: '#8ff0b4', transparent: true, opacity: 0, toneMapped: false })); scene.add(m); return m; });
  const thump = new THREE.Mesh(new THREE.TorusGeometry(1, .02, 8, 72), new THREE.MeshBasicMaterial({ color: '#ff9a4a', transparent: true, opacity: 0, toneMapped: false })); thump.rotation.x = Math.PI / 2; scene.add(thump); let thumpT = 1;
  // level of stored energy, drawn as a glowing sleeve around the capacitors
  const lvl = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.079, .079, .262, 40, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd05a', transparent: true, opacity: .55, toneMapped: false, side: THREE.DoubleSide })); m.rotation.z = Math.PI / 2; m.visible = false; scene.add(m); return m; });
  let post = null; const s = { stage: 'sleep', level: .3, alive: true, u: 0 };
  function set(o) { Object.assign(s, o); } function hit() { thumpT = 0; }
  const place = (m, list, n, on, sp) => { for (let i = 0; i < m.count; i++) { let k = .0001; if (on && list) { const c = list[i % list.length], u = (t * sp + i / m.count) % 1; D.position.copy(c.getPoint(u)); k = 1; } D.scale.setScalar(k); D.updateMatrix(); m.setMatrixAt(i, D.matrix); } m.instanceMatrix.needsUpdate = true; };
  function frame(dt) {
    t += dt; controls.update(); if (!ready) { renderer.render(scene, camera); return; } if (!paths) makePaths();
    openT += (open - openT) * Math.min(1, dt * 3.2); const lift = { lid: .055, screw: .066, gasket: .032 };
    for (const k in parts) { const L = Object.keys(lift).find(q => k.startsWith(q)), dy = L ? lift[L] * openT : 0; parts[k].forEach((o, i) => { const h = home[k][i]; o.position.copy(h); if (dy) { const p = o.parent.worldToLocal(o.parent.localToWorld(h.clone()).add(V(0, dy * 10, 0))); o.position.copy(p); } }); }
    parts.enclosure?.forEach(o => { o.material.opacity = 1 - .84 * openT; o.material.depthWrite = openT < .3; o.castShadow = openT < .5; });
    // vibration bends the harvester strip around its clamp
    thumpT = Math.min(1, thumpT + dt * 1.6); const buzz = s.alive ? Math.sin(t * 38) * .006 + (1 - thumpT) * Math.sin(t * 60) * .03 : 0, c0 = C('harvester_clamp'); for (const [k, f] of [['harvester_mass', 1], ['harvester_shim', .5], ['harvester_piezo', .4]]) parts[k]?.forEach((o, i) => { const h = home[k][i]; o.position.copy(o.parent.worldToLocal(o.parent.localToWorld(h.clone()).add(V(0, buzz * f, 0)))); });
    root.position.y = s.alive ? Math.sin(t * 41) * .0012 + (1 - thumpT) * Math.sin(t * 70) * .006 : 0;
    const st = s.stage, awake = st !== 'sleep'; const em = (k, col, v) => (parts[k] || []).forEach(o => { o.material.emissive?.set(col); o.material.emissiveIntensity = v; });
    em('mcu', '#3d8bff', st === 'think' ? .9 + Math.sin(t * 16) * .5 : awake ? .28 : 0); em('amp', '#6fd0ff', st === 'listen' ? .8 : 0); em('flash', '#3d8bff', st === 'think' ? .4 : 0); em('led', '#35e07a', awake ? 3.2 : .05); em('pmic', '#ffd05a', s.alive ? .35 : 0);
    place(F.charge, awake && st !== 'send' ? paths.charge.concat(paths.use) : paths.charge, 0, s.alive, .22); place(F.sound, paths.sound, 0, st === 'listen', .9); place(F.data, paths.data, 0, st === 'send', .8);
    const an = C('antenna'); rings.forEach((r, i) => { const u = (t * .7 + i / 4) % 1, on = st === 'send'; r.position.copy(an); r.rotation.y = Math.PI / 2; r.scale.setScalar(.1 + u * 1.3); r.material.opacity = on ? (1 - u) * .7 : 0; });
    const mic = C('mic_brass'); thump.position.set(mic.x, .02, mic.z); thump.scale.setScalar(.15 + thumpT * 3.2); thump.material.opacity = thumpT < 1 ? (1 - thumpT) * .85 : 0;
    ['supercap_0', 'supercap_1'].forEach((k, i) => { const c = C(k), v = Math.max(.02, Math.min(1, s.level)), top = C('supercap_top_' + i), dir = Math.sign(top.x - c.x) || 1; lvl[i].visible = openT > .5; lvl[i].scale.y = v; lvl[i].position.set(c.x - dir * .131 * (1 - v), c.y, c.z); });
    post ? post.render() : renderer.render(scene, camera);
  }
  const VIEW = [V(1.75, 1.75, 2.35), V(.05, .3, 0)];
  let off = [0, 0], sz = [2, 2]; const lens = () => { if (off[0] || off[1]) camera.setViewOffset(...sz, off[0], off[1], ...sz); else camera.clearViewOffset(); camera.updateProjectionMatrix(); };
  function resize(w, h, d) { sz = [w, h]; camera.aspect = w / h; camera.fov = w < h ? 46 : 36; lens(); camera.updateProjectionMatrix(); post?.size(w, h, d); }
  function enter() { controls.enabled = true; const k = camera.aspect < 1 ? 1.35 : 1.16; camera.position.copy(VIEW[1]).add(VIEW[0].clone().sub(VIEW[1]).multiplyScalar(k)); controls.target.copy(VIEW[1]); } function leave() { controls.enabled = false; }
  const A = { harvester: 'harvester_mass', store: 'supercap_1', mic: 'mic_brass', chip: 'mcu', radio: 'radio', antenna: 'antenna', pmic: 'pmic' };
  function project(k) { if (!ready) return { on: false }; const p = C(A[k]).clone().add(V(0, .07, 0)).project(camera); return { x: (p.x + 1) / 2 * canvas.clientWidth, y: (1 - p.y) / 2 * canvas.clientHeight, on: p.z < 1 && Math.abs(p.x) < .98 && Math.abs(p.y) < .98 }; }
  return { setOffset: (x, y) => { off = [x, y]; lens(); }, frame, set, hit, resize, enter, leave, project, setOpen: v => { open = v ? 1 : 0; }, setQuality: q => { post = q ? (post || makePost(renderer, scene, camera)) : null; }, get names() { return Object.keys(parts); } };
}
