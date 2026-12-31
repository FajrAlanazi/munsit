/*! © 2026 Fajr Atif Alanazi (فجر عاطف العنزي). All rights reserved. جميع الحقوق محفوظة.
 * Munsit (مُنصت). Copying, reuse or redistribution needs written permission. See LICENSE. */
// The 3D plant: mill, drive, feed conveyor, water line, discharge screen, building, and the sensor on the shell.
import * as THREE from '../vendor/three.bundle.js';
import { grating, hazard } from './textures.js';
import { skin, site, outlineAll } from './neon.js';
import { pbr, loadEnv, makePost, loadSensor, dressSensor } from './render.js';
import { MILL, trajectory, halfAngle, fillFromPressure } from './physics.js';

const R = MILL.D / 2, L = MILL.L, CY = 7.6, TILT = 38 * Math.PI / 180;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function createScene(canvas, { low = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .86;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.localClippingEnabled = true;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#02060f'); scene.fog = new THREE.Fog('#02060f', 60, 170);
  scene.environmentIntensity = .26; loadEnv(renderer).then(t => { scene.environment = t; });
  const camera = new THREE.PerspectiveCamera(42, 1, .1, 200);
  const controls = new THREE.OrbitControls(camera, canvas); controls.enableDamping = true; controls.maxDistance = 85; controls.minDistance = 1.6; controls.maxPolarAngle = 1.62;

  // light: daylight through the open side plus high-bay lamps
  const sun = new THREE.DirectionalLight('#bcd6ff', 1.25); sun.position.set(20, 30, 24); sun.target.position.set(0, 4, 0); sun.castShadow = true;
  sun.shadow.mapSize.setScalar(low ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -14, near: 5, far: 80 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .04;
  scene.add(sun, sun.target, new THREE.HemisphereLight('#4f86ee', '#040b1e', .42));
  for (const [x, y, z, k, c] of [[12, 15, 15, 190, '#d8e8ff'], [-13, 13, 10, 130, '#5aa2ff'], [8, 13, -14, 190, '#6fb2ff']]) { const q = new THREE.SpotLight(c, k, 40, .75, .7, 1.7); q.position.set(x, y, z); q.target.position.set(0, 5, 0); scene.add(q, q.target); }
  const lamp = new THREE.PointLight('#ffe2b0', 0, 30, 1.6); lamp.position.set(0, 9.5, 4.5); scene.add(lamp);

  const paint = (n, o, rx, ry) => { const t = pbr(n, rx, ry); delete t.map; return new THREE.MeshPhysicalMaterial({ ...t, normalScale: new THREE.Vector2(.35, .35), roughness: .62, clearcoat: .25, clearcoatRoughness: .45, ...o }); }; // clean paint: relief kept, no stains
  const snl = new THREE.PointLight('#e4efff', 0, 6, 1.6); scene.add(snl);
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const P = (n, o, rx = 1, ry = 1) => std({ ...pbr(n, rx, ry), ...o });
  const DS = THREE.DoubleSide, B = (c, o) => skin(c, o), M = {
    shell: B('#163f8c', { metalness: .6, roughness: .33, ei: .35 }), head: B('#1a4a9e', { metalness: .6, roughness: .33, ei: .35, side: DS }), steel: B('#9cbcec', { metalness: .85, roughness: .3, ei: .12 }), dark: B('#0b2046', { ei: .4 }),
    bolt: B('#d6e6ff', { metalness: .9, roughness: .25, ei: .1 }), gear: B('#7e9fd6', { metalness: .9, roughness: .32, ei: .15 }), motor: B('#168193', { rim: '#7ff0ff', emissive: '#06525f', ei: .7 }), guard: B('#a98645', { rim: '#e8d09a', k: .35, emissive: '#4a3510', ei: .4 }), guardDS: B('#a98645', { rim: '#e8d09a', k: .35, emissive: '#4a3510', ei: .4, side: DS }),
    conc: B('#0c2048', { metalness: .2, roughness: .7, ei: .4 }), beam: B('#17386f', { ei: .4 }), rail: new THREE.MeshBasicMaterial({ color: '#4ba6ff' }),
    grate: std({ map: grating(1, 1), alphaTest: .5, metalness: .6, roughness: .5, color: '#6fa8ff', emissive: '#12408f', emissiveIntensity: .6, side: DS }), belt: std({ color: '#0a1a3a', roughness: .8 }), rock: P('ore', { color: '#ffd08a', emissive: '#5a3605', emissiveIntensity: .35 }), rock2: P('ore', { color: '#ffcf8a', emissive: '#5a3605', emissiveIntensity: .3 }),
    ball: std({ color: '#dbe9ff', metalness: .9, roughness: .22, emissive: '#2a62c4', emissiveIntensity: .35 }), pipe: B('#148fd4', { rim: '#b5ecff', emissive: '#0672c0', ei: .9 }), liner: B('#23407a', { metalness: .7, roughness: .55, ei: .16, k: .25, side: THREE.BackSide }), lifter: B('#6f8fc8', { metalness: .8, roughness: .45, ei: .1, k: .3 }),
    slurry: std({ color: '#c08a3a', roughness: .2, metalness: .1, emissive: '#5a3605', emissiveIntensity: .5 }), cabinet: B('#1a458f', { ei: .4 }), chute: B('#34558c', { side: DS, ei: .25 }),
    hazard: std({ map: hazard(), roughness: .7 }), water: new THREE.MeshBasicMaterial({ color: '#7fdcff', transparent: true, opacity: .75 }),
  };

  // texture scale follows real size: one tile covers about 2.6 m
  const TILE = 2.6, scaleUV = (g, f) => { const u = g.attributes.uv; if (u) for (let i = 0; i < u.count; i++) f(u, i); return g; };
  const add = (g, m, p, parent = scene, { cast = true, recv = true, rot } = {}) => { const o = new THREE.Mesh(g, m); if (p) o.position.set(...p); if (rot) o.rotation.set(...rot); o.castShadow = cast; o.receiveShadow = recv; parent.add(o); return o; };
  const box = (w, h, d, m, p, parent, o) => add(scaleUV(new THREE.BoxGeometry(w, h, d), (u, i) => { const f = Math.floor(i / 4), a = f < 2 ? d : w, b = f === 2 || f === 3 ? d : h; u.setXY(i, u.getX(i) * a / TILE + f * .17, u.getY(i) * b / TILE + f * .31); }), m, p, parent, o);
  const cyl = (r1, r2, h, m, p, rot, parent, seg = 40, open = false) => add(scaleUV(new THREE.CylinderGeometry(r1, r2, h, seg, 1, open), (u, i) => u.setXY(i, u.getX(i) * Math.max(1, Math.round(2 * Math.PI * Math.max(r1, r2) / TILE)), u.getY(i) * Math.max(.2, h / TILE))), m, p, parent, { rot });
  const AX = [Math.PI / 2, 0, 0]; // cylinder axis along z
  const inst = (g, m, n, parent = scene, cast = true) => { const o = new THREE.InstancedMesh(g, m, n); o.castShadow = cast; o.receiveShadow = true; o.frustumCulled = false; parent.add(o); return o; };
  const D = new THREE.Object3D();
  const beam = (a, b, w, m, parent = scene) => { const d = b.clone().sub(a), o = box(w, w, d.length(), m, null, parent); o.position.copy(a).addScaledVector(d, .5); o.lookAt(b); return o; };
  const tube = (pts, r, m, parent = scene) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'catmullrom', .08), 80, r, 14), m, null, parent);

  // ---------- rotating drum
  const drum = new THREE.Group(); drum.position.y = CY; scene.add(drum);
  const front = new THREE.Group(); drum.add(front); // parts removed in the inside view
  cyl(R + .12, R + .12, L, M.shell, [0, 0, 0], AX, drum, 128, true);
  cyl(R, R, L, M.liner, [0, 0, 0], AX, drum, 128, true);
  for (const z of [-L / 2, 0, L / 2]) { const g = new THREE.TorusGeometry(R + .2, .13, 10, 128); const f = add(g, M.steel, [0, 0, z], drum); f.scale.z = z ? 1.3 : .8; }
  for (const s of [-1, 1]) cyl(R + .42, R + .42, .16, M.steel, [0, 0, s * (L / 2 + .02)], AX, s > 0 ? front : drum, 128, false).visible = s < 0;
  const ringGeo = new THREE.RingGeometry(R + .02, R + .44, 128); for (const s of [1, -1]) { const g = add(ringGeo, M.head, [0, 0, L / 2 + .12 * s * 0 + .1], drum); g.material = M.head; break; }
  const lift = inst(new THREE.BoxGeometry(.2, .26, L - .1), M.lifter, 36, drum);
  for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2; D.position.set(Math.cos(a) * (R - .12), Math.sin(a) * (R - .12), 0); D.rotation.set(0, 0, a + Math.PI / 2); D.scale.setScalar(1); D.updateMatrix(); lift.setMatrixAt(i, D.matrix); }
  // liner bolts in rows, as on a real shell
  const hex = new THREE.CylinderGeometry(.055, .062, .12, 6), rows = 36, per = 9, bolts = inst(hex, M.bolt, rows * per, drum); let k = 0;
  for (let i = 0; i < rows; i++) for (let j = 0; j < per; j++) { const a = i / rows * Math.PI * 2; D.position.set(Math.cos(a) * (R + .19), Math.sin(a) * (R + .19), -L / 2 + .45 + j * (L - .9) / (per - 1)); D.rotation.set(0, 0, a - Math.PI / 2); D.updateMatrix(); bolts.setMatrixAt(k++, D.matrix); }
  const fb = (parent, z) => { const m = inst(new THREE.CylinderGeometry(.07, .07, .14, 6), M.bolt, 96, parent); for (let i = 0; i < 96; i++) { const a = i / 96 * Math.PI * 2; D.position.set(Math.cos(a) * (R + .32), Math.sin(a) * (R + .32), z); D.rotation.set(Math.PI / 2, 0, 0); D.updateMatrix(); m.setMatrixAt(i, D.matrix); } };
  fb(drum, L / 2 + .2);
  // conical heads with ribs and bolt circles
  const headAt = (s, parent) => {
    const H = 1.35, g = scaleUV(new THREE.CylinderGeometry(1.55, R + .3, H, 128, 1, true), (u, i) => u.setXY(i, u.getX(i) * 14, u.getY(i) * 3)), h = add(g, M.head, [0, 0, s * (L / 2 + H / 2 + .08)], parent, { rot: [s * Math.PI / 2, 0, 0] });
    for (const [rr, n] of [[2.4, 24], [3.6, 36], [4.8, 48]]) { const m = inst(new THREE.CylinderGeometry(.075, .085, .16, 6), M.bolt, n, parent), z = s * (L / 2 + .08 + H * (R + .3 - rr) / (R + .3 - 1.55) + .06); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; D.position.set(Math.cos(a) * rr, Math.sin(a) * rr, z); D.rotation.set(s * Math.PI / 2, 0, 0); D.updateMatrix(); m.setMatrixAt(i, D.matrix); } }
    const nr = 16, m = inst(new THREE.BoxGeometry(.1, R - 1.5, .28), M.head, nr, parent); for (let i = 0; i < nr; i++) { const a = i / nr * Math.PI * 2, mid = (R + 1.7) / 2; D.position.set(Math.cos(a) * mid, Math.sin(a) * mid, s * (L / 2 + .8)); D.rotation.set(0, 0, a - Math.PI / 2); D.rotateX(-s * Math.atan2(H, R - 1.3)); D.updateMatrix(); m.setMatrixAt(i, D.matrix); D.rotation.set(0, 0, 0); }
    cyl(1.55, 1.55, 1.9, M.gear, [0, 0, s * (L / 2 + H + 1)], AX, parent, 64, true); return h;
  };
  headAt(-1, drum); headAt(1, front);
  // ring gear on the far end and its drive
  const teeth = 180, gR = R + .95, gz = -L / 2 + .55; cyl(gR, gR, .75, M.gear, [0, 0, gz], AX, drum, 180, true); cyl(R + .45, R + .45, .75, M.gear, [0, 0, gz], AX, drum, 128, true);
  for (const s of [-1, 1]) add(new THREE.RingGeometry(R + .15, gR, 128), B('#7e9fd6', { metalness: .9, roughness: .32, ei: .15, side: DS }), [0, 0, gz + s * .375], drum);
  const tm = inst(new THREE.BoxGeometry(.11, .2, .74), M.gear, teeth, drum); for (let i = 0; i < teeth; i++) { const a = i / teeth * Math.PI * 2; D.position.set(Math.cos(a) * (gR + .08), Math.sin(a) * (gR + .08), gz); D.rotation.set(0, 0, a + Math.PI / 2); D.updateMatrix(); tm.setMatrixAt(i, D.matrix); }
  const pinion = new THREE.Group(), pa = -.72; pinion.position.set(Math.cos(pa) * (gR + .82), CY + Math.sin(pa) * (gR + .82), gz); scene.add(pinion); cyl(.66, .66, .8, M.gear, [0, 0, 0], AX, pinion, 24);
  const pt = inst(new THREE.BoxGeometry(.11, .2, .78), M.gear, 20, pinion); for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; D.position.set(Math.cos(a) * .74, Math.sin(a) * .74, 0); D.rotation.set(0, 0, a + Math.PI / 2); D.updateMatrix(); pt.setMatrixAt(i, D.matrix); }
  cyl(.17, .17, 6.4, M.gear, [0, 0, -3], AX, pinion, 20);
  const px = pinion.position.x, py = pinion.position.y;
  // guard over the gear (upper arc)
  add(scaleUV(new THREE.CylinderGeometry(gR + .45, gR + .45, 1.15, 90, 1, true, 1.75, 2.9), (u, i) => u.setXY(i, u.getX(i) * 8, u.getY(i) * .45)), M.guardDS, [0, CY, gz], scene, { rot: AX }); for (const q of [-.57, .57]) { const g = add(new THREE.RingGeometry(gR + .2, gR + .47, 90, 1, .18, 2.9), M.guardDS, [0, CY, gz + q]); }
  // motor, gearbox, bearings
  const mz = gz - 5; box(3.0, .5, 7.4, M.conc, [px, py - 1.35, gz - 3.4]); box(2.2, py - 1.4, 6.8, M.conc, [px, (py - 1.4) / 2, gz - 3.4]);
  box(1.7, 1.7, 1.5, M.dark, [px, py - .1, gz - 2.1]); cyl(1.12, 1.12, 3.0, M.motor, [px, py, mz - .3], AX, scene, 48);
  const fins = inst(new THREE.BoxGeometry(.05, .16, 2.7), M.motor, 40); for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; D.position.set(px + Math.cos(a) * 1.18, py + Math.sin(a) * 1.18, mz - .3); D.rotation.set(0, 0, a + Math.PI / 2); D.updateMatrix(); fins.setMatrixAt(i, D.matrix); }
  cyl(1.2, 1.2, .16, M.dark, [px, py, mz + 1.2], AX); cyl(1.2, 1.2, .16, M.dark, [px, py, mz - 1.8], AX); box(.8, .6, .9, M.dark, [px, py + 1.35, mz - .3]);
  // trunnion bearings on concrete piers
  const frontPier = new THREE.Group(); scene.add(frontPier);
  for (const s of [-1, 1]) { const z = s * (L / 2 + 2.35), G = s > 0 ? frontPier : scene; box(5.4, CY - 2.5, 2.1, M.conc, [0, (CY - 2.5) / 2, z], G); box(4.6, .35, 1.7, M.steel, [0, CY - 2.33, z], G);
    box(4.2, 1.5, 1.35, M.motor, [0, CY - 1.42, z], G); add(scaleUV(new THREE.CylinderGeometry(2.02, 2.02, 1.35, 64, 1, false, Math.PI / 2, Math.PI), (u, i) => u.setXY(i, u.getX(i) * 3, u.getY(i) * .6)), M.motor, [0, CY - .68, z], G, { rot: AX });
    for (const q of [-.7, .7]) add(new THREE.TorusGeometry(1.72, .07, 10, 64), M.steel, [0, CY, z + q], G); for (const x of [-1.9, 1.9]) for (const q of [-.42, .42]) cyl(.085, .085, .34, M.bolt, [x, CY - .55, z + q], null, G, 6); tube([[1.3, CY + 1.1, z], [2.6, CY + .9, z], [2.7, 1, z], [2.7, .2, z]], .045, M.steel, G); }

  // ---------- feed: conveyor, chute, rocks (front side)
  const fz = L / 2 + 4.2, feed = new THREE.Group(); scene.add(feed);
  const bA = V(-17, 5.2, fz + .6), bB = V(-1.1, 11.3, fz + .6), bd = bB.clone().sub(bA).normalize(), bl = bA.distanceTo(bB);
  const bp = box(bl, .06, 1.35, M.belt, null, feed); bp.position.copy(bA).lerp(bB, .5); bp.rotation.z = Math.atan2(bd.y, bd.x); for (const s of [-.8, .8]) { const e = box(bl, .34, .12, M.beam, null, feed); e.position.copy(bp.position).add(V(0, -.2, s)); e.rotation.z = bp.rotation.z; }
  for (let i = 0; i <= 12; i++) { const p = bA.clone().lerp(bB, i / 12); cyl(.09, .09, 1.5, M.steel, [p.x, p.y - .14, p.z], AX, feed, 12); }
  for (const t of [.12, .45, .78]) { const p = bA.clone().lerp(bB, t); for (const s of [-.8, .8]) box(.26, p.y - .3, .26, M.beam, [p.x, (p.y - .3) / 2, p.z + s], feed); beam(V(p.x, .4, p.z - .8), V(p.x, p.y - .5, p.z + .8), .1, M.beam, feed); }
  const chute = new THREE.Group(); feed.add(chute); add(new THREE.CylinderGeometry(1.25, .85, 2.3, 4, 1, true), M.chute, [0, 10.1, fz + .6], chute, { rot: [0, Math.PI / 4, 0] });
  cyl(.72, .72, 3.0, M.chute, [0, 8.35, fz - .35], [1.0, 0, 0], chute, 32, true);
  const rg = rockGeo(), belt = inst(rg, M.rock, 130, feed), bs = []; for (let i = 0; i < 130; i++) bs.push({ t: i / 130, x: (Math.random() - .5) * .8, s: .1 + Math.random() * .17, r: Math.random() * 6 });
  // ---------- water line with valve
  tube([[7.5, .3, fz + 1.5], [7.5, 4, fz + 1.5], [7.5, 9.9, fz + 1.5], [4, 9.9, fz + .9], [1.1, 9.9, fz + .7]], .17, M.pipe, feed); const vp = V(4.6, 9.9, fz + 1.02); cyl(.3, .3, .5, M.dark, [vp.x, vp.y, vp.z], [0, 0, Math.PI / 2], feed, 20); cyl(.22, .3, .55, M.motor, [vp.x, vp.y + .5, vp.z], null, feed, 20); const wheel = add(new THREE.TorusGeometry(.26, .035, 8, 24), M.rail, [vp.x, vp.y + .86, vp.z], feed, { rot: AX });
  const jet = cyl(.07, .13, 1.4, M.water, [.72, 9.35, fz + .65], [0, 0, .25], feed, 12); jet.castShadow = false;
  // ---------- discharge: trommel screen and sump
  const dz = -L / 2 - 5.4, trom = cyl(1.5, 1.5, 3.2, new THREE.MeshStandardMaterial({ map: grating(20, 8), alphaTest: .5, metalness: .7, roughness: .6, side: THREE.DoubleSide }), [0, 0, 0], AX, drum, 48, true); trom.position.z = dz; for (const q of [-1.5, 0, 1.5]) { const t = add(new THREE.TorusGeometry(1.52, .06, 8, 48), M.steel, [0, 0, dz + q], drum); }
  box(5, .25, 5, M.dark, [0, 2.6, dz]); for (const s of [-1, 1]) { box(.2, 2.6, 5, M.dark, [s * 2.4, 1.3, dz]); } const sump = box(4.6, .1, 4.8, M.slurry, [0, 2.76, dz]);
  // ---------- walkways, rails, stairs
  const walk = (x, y, z, w, d) => { const g = new THREE.PlaneGeometry(w, d), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w * 2, uv.getY(i) * d * 2); add(g, M.grate, [x, y, z], scene, { rot: [-Math.PI / 2, 0, 0] }); for (const s of [-1, 1]) box(w, .22, .08, M.beam, [x, y - .1, z + s * d / 2]); };
  const rail = (a, b) => { const n = Math.max(1, Math.round(a.distanceTo(b) / 1.5)); for (let i = 0; i <= n; i++) { const p = a.clone().lerp(b, i / n); cyl(.028, .028, 1.1, M.rail, [p.x, p.y + .55, p.z], null, scene, 8); } for (const h of [.55, 1.1]) { const d = b.clone().sub(a), t = cyl(.028, .028, d.length(), M.rail, null, null, scene, 8); t.position.copy(a).addScaledVector(d, .5).add(V(0, h, 0)); t.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); } };
  walk(9.2, 5.4, 0, 2.2, 13); rail(V(8.15, 5.4, -6.5), V(8.15, 5.4, 6.5)); rail(V(10.3, 5.4, -6.5), V(10.3, 5.4, 6.5)); for (const z of [-6, 0, 6]) for (const x of [8.2, 10.2]) box(.2, 5.3, .2, M.beam, [x, 2.65, z]);
  for (let i = 0; i < 18; i++) box(1.0, .05, .28, M.steel, [10.9 + 0, .3 * (i + 1), 12 - i * .3]); beam(V(10.4, 0, 12.3), V(10.4, 5.4, 6.7), .1, M.beam); beam(V(11.4, 0, 12.3), V(11.4, 5.4, 6.7), .1, M.beam); rail(V(11.4, .2, 12.2), V(11.4, 5.4, 6.8)); walk(10.9, 5.4, 6.2, 1.2, 1.2);
  // ---------- building
  site(scene, V(bA.x, 0, bA.z));
  // control cabinet and radio gateway
  const cab = new THREE.Group(); cab.position.set(14, 0, 3); cab.rotation.y = -.75; scene.add(cab); box(2.4, 2.5, .8, M.cabinet, [0, 1.25, 0], cab); const scr = document.createElement('canvas'); scr.width = 512; scr.height = 288; const scrT = new THREE.CanvasTexture(scr); scrT.colorSpace = THREE.SRGBColorSpace; add(new THREE.PlaneGeometry(1.5, .85), new THREE.MeshBasicMaterial({ map: scrT, toneMapped: false }), [0, 1.65, .41], cab, { cast: false }); cyl(.05, .05, 4.4, M.steel, [1.4, 2.2, 0], null, cab, 10); box(.4, .55, .22, M.cabinet, [1.4, 4.2, 0], cab); for (const q of [-.12, .12]) cyl(.015, .015, .8, M.dark, [1.4 + q, 4.85, 0], null, cab, 6);
  const beaconM = std({ color: '#40100f', emissive: '#ff3a2f', emissiveIntensity: 0 }), beacon = cyl(.14, .16, .3, beaconM, [-.9, 2.66, 0], null, cab, 20);

  // ---------- the Munsit sensor on the shell
  const SA = .30, sensor = new THREE.Group(); sensor.position.set(Math.cos(SA) * (R + .125), Math.sin(SA) * (R + .125), 1.25); sensor.rotation.z = SA - Math.PI / 2; drum.add(sensor); // true size: 160 x 112 mm plate
  loadSensor().then(g => { const m = dressSensor(g.clone(true)); m.rotation.y = Math.PI / 2; m.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); sensor.add(m); });
  const halo = add(new THREE.RingGeometry(.3, .325, 64), new THREE.MeshBasicMaterial({ color: '#7fc4ff', transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false }), [0, .09, 0], sensor, { rot: [-Math.PI / 2, 0, 0], cast: false, recv: false });

  // ---------- charge: rocks and balls that follow the calculated paths
  const NB = low ? 220 : 380, NR = low ? 900 : 1900; const ballI = inst(new THREE.SphereGeometry(.15, 14, 10), M.ball, NB, scene, false), rockI = inst(rg, M.rock2, NR, scene, false);
  const balls = [], rocks = []; for (let i = 0; i < NB; i++) balls.push({ ph: Math.random(), l: Math.floor(Math.random() * 9), k: Math.floor(Math.random() * 7), z: (Math.random() - .5) * (L - .7) }); for (let i = 0; i < NR; i++) rocks.push({ ph: Math.random(), q: Math.sqrt(Math.random()), z: (Math.random() - .5) * (L - .3), s: .13 + Math.random() ** 2 * .24, r: Math.random() * 6, rs: Math.random() - .5 });
  const spark = new THREE.InstancedMesh(new THREE.SphereGeometry(.12, 8, 6), new THREE.MeshBasicMaterial({ color: '#e08a5c', transparent: true, opacity: .9 }), 40); spark.frustumCulled = false; scene.add(spark); const sparks = Array.from({ length: 40 }, () => ({ t: 1, p: V(0, 0, 0) })); let si = 0;
  let loops = [], key = '', chargeInfo = { h: 0, J: .25 };
  function rebuild(rpm, p) {
    const J = fillFromPressure(p), kk = rpm.toFixed(1) + '|' + J.toFixed(2); if (kk === key) return; key = kk; const ha = halfAngle(J); chargeInfo = { h: Math.cos(ha) * R, J, ha }; loops = [];
    for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) {
      const r = R * (.66 + .038 * i) - .12, T = trajectory(Math.max(rpm, .1), J, r, (4 + 5 * j) * Math.PI / 180), e = T.pts.at(-1), st = T.pts[0], a1 = Math.atan2(st[1], st[0]); let a0 = Math.atan2(e[1], e[0]); while (a0 > a1) a0 -= Math.PI * 2; const r0 = Math.hypot(...e), w = Math.max(.02, rpm * 2 * Math.PI / 60), arc = (a1 - a0) / w, fl = T.pts.length * .02; loops.push({ r, r0: Math.min(r0, R - .3), a0, a1, arc, fl, pts: T.pts, wall: T.wall, per: arc + fl });
    }
  }
  const nx = Math.sin(TILT), ny = -Math.cos(TILT), tx = -ny, ty = nx; // normal into the charge, tangent up the slope (to the right)
  function stepCharge(dt, rpm) {
    const w = rpm * 2 * Math.PI / 60, spin = rpm > .3;
    for (let i = 0; i < NB; i++) { const b = balls[i], lp = loops[b.l * 7 + b.k]; if (!lp) continue; const o = b.ph; if (spin) b.ph = (b.ph + dt / lp.per) % 1; const t = b.ph * lp.per; let x, y; if (t < lp.arc) { const u = t / lp.arc, a = lp.a0 + (lp.a1 - lp.a0) * u, r = lp.r0 + (lp.r - lp.r0) * Math.min(1, u * 1.6); x = Math.cos(a) * r; y = Math.sin(a) * r; } else { const q = (t - lp.arc) / lp.fl * (lp.pts.length - 1), n = Math.floor(q), f = q - n, A = lp.pts[n], B = lp.pts[Math.min(n + 1, lp.pts.length - 1)]; x = A[0] + (B[0] - A[0]) * f; y = A[1] + (B[1] - A[1]) * f; if (!spin) { y = -Math.abs(y); x *= .5; } }
      if (spin && lp.wall && b.ph < o) { const e = lp.pts.at(-1), s = sparks[si++ % 40]; s.t = 0; s.p.set(e[0] * .97, CY + e[1] * .97, b.z); }
      if (!spin) { const d = x * nx + y * ny; if (d < chargeInfo.h + .2) { x += nx * (chargeInfo.h + .2 - d); y += ny * (chargeInfo.h + .2 - d); } const rr = Math.hypot(x, y); if (rr > R - .3) { x *= (R - .3) / rr; y *= (R - .3) / rr; } }
      D.position.set(x, CY + y, b.z); D.rotation.set(0, 0, 0); D.scale.setScalar(1); D.updateMatrix(); ballI.setMatrixAt(i, D.matrix); }
    const h = chargeInfo.h; for (let i = 0; i < NR; i++) { const c = rocks[i], depth = h + .12 + (R - .42 - h) * c.q, c2 = Math.sqrt(Math.max(.01, (R - .32) ** 2 - depth ** 2)), mid = h + (R - .3 - h) * .42; // bulk circulates: deep rocks rise with the shell, surface rocks tumble down
      if (spin) { const sp = depth > mid ? w * depth * .92 : -w * R * 1.25 * (1 - (depth - h) / (mid - h) * .8); c.ph += sp * dt / (2 * c2); if (c.ph > 1) { c.ph = 1; c.q = Math.random() * .38; } if (c.ph < 0) { c.ph = 0; c.q = .45 + Math.random() * .55; } c.r += c.rs * dt * 5; }
      const s = (c.ph * 2 - 1) * c2; D.position.set(nx * depth + tx * s, CY + ny * depth + ty * s, c.z); D.rotation.set(c.r, c.r * 1.7, c.r * .6); D.scale.setScalar(c.s); D.updateMatrix(); rockI.setMatrixAt(i, D.matrix); }
    ballI.instanceMatrix.needsUpdate = rockI.instanceMatrix.needsUpdate = true;
    sparks.forEach((s, i) => { s.t += dt * 3; const z = s.t < 1 ? 1.5 * (1 - s.t) : 0; D.position.copy(s.p); D.rotation.set(0, 0, 0); D.scale.setScalar(z || .0001); D.updateMatrix(); spark.setMatrixAt(i, D.matrix); }); spark.instanceMatrix.needsUpdate = true;
  }
  // ---------- radio pulses: sensor to gateway
  const pulses = inst(new THREE.SphereGeometry(.09, 10, 8), new THREE.MeshBasicMaterial({ color: '#8fd0ff', toneMapped: false }), 14, scene, false); pulses.receiveShadow = false; let pulseT = 9; const gate = V(0, 0, 0), sw = V(0, 0, 0);

  // ---------- views
  const VIEWS = { outside: [V(17.5, 10.5, 20), V(-.5, 5.2, 0)], plant: [V(27, 24, 37), V(0, 2.5, 0)], inside: [V(2.6, 9.0, 17.4), V(0, 7.2, 0)], sensor: null, drive: [V(15, 8, -13.5), V(4, 4.5, -5)] }; let view = 'outside', fly = null, open = false, off = [0, 0], drift = 1, touched = false; const lens = () => { const w = canvas.clientWidth || 2, h = canvas.clientHeight || 2; if (off[0] || off[1]) camera.setViewOffset(w, h, off[0], off[1], w, h); else camera.clearViewOffset(); };
  function setView(v, now = false) { view = v; touched = false; open = v === 'inside'; front.visible = !open; feed.visible = !open; frontPier.visible = !open; lamp.intensity = open ? 14 : 0; halo.visible = v !== 'inside' && v !== 'sensor'; snl.intensity = v === 'sensor' ? 1.1 : 0; const q = VIEWS[v]; controls.enabled = v !== 'sensor'; if (!q) return; const k = camera.aspect < 1 ? 1.45 : 1, p = q[1].clone().add(q[0].clone().sub(q[1]).multiplyScalar(k)); if (now) { camera.position.copy(p); controls.target.copy(q[1]); } else fly = { t: 0, a: camera.position.clone(), b: p, c: controls.target.clone(), d: q[1].clone() }; }
  const st = { rpm: 0, p: 5300, f: 0, w: 0, alarm: 0, send: 0, slow: 1 }; let ang = 0, lastSent = null, tw = 0;
  function set(o) { Object.assign(st, o); rebuild(st.rpm, st.p); if (o.sent !== undefined) { if (lastSent !== null && o.sent > lastSent) pulseT = 0; lastSent = o.sent; } }
  function screen(lines, bad) { const x = scr.getContext('2d'); x.fillStyle = bad ? '#3a1418' : '#071a3c'; x.fillRect(0, 0, 512, 288); x.fillStyle = '#dce6f5'; x.font = '600 38px "IBM Plex Sans Arabic",sans-serif'; x.textAlign = 'center'; lines.forEach((l, i) => x.fillText(l, 256, 70 + i * 62)); scrT.needsUpdate = true; }
  function resize() { const w = canvas.clientWidth || 2, h = canvas.clientHeight || 2; let d = Math.min(devicePixelRatio || 1, 2); const cap = low ? 1.2e6 : 3.2e6; if (w * h * d * d > cap) d = Math.sqrt(cap / (w * h)); renderer.setPixelRatio(d); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 52 : 42; lens(); camera.updateProjectionMatrix(); post?.size(w, h, d); }
  const ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
  function frame(dt) {
    tw += dt; const w = st.rpm * 2 * Math.PI / 60 * st.slow; ang += w * dt; drum.rotation.z = ang; pinion.rotation.z = -ang * gR / .74; const moving = st.f > 200 ? st.f / 2600 : 0;
    if (open) stepCharge(dt * st.slow, st.rpm);
    ballI.visible = rockI.visible = spark.visible = open;
    if (feed.visible) { const show = Math.min(1, st.f / 2900); bs.forEach((b, i) => { b.t = (b.t + dt * .13 * (moving ? 1 : 0)) % 1; const p = bA.clone().lerp(bB, b.t); D.position.set(p.x, p.y + .1, p.z + b.x); D.rotation.set(b.r, b.r * 2, b.r); D.scale.setScalar(i / 130 < show ? b.s : .0001); D.updateMatrix(); belt.setMatrixAt(i, D.matrix); }); belt.instanceMatrix.needsUpdate = true; jet.visible = st.w > 50; const j = Math.min(1.7, st.w / 900); jet.scale.set(j, 1, j); wheel.rotation.z = st.w / 300; }
    halo.scale.setScalar((view === 'plant' ? 5 : view === 'outside' ? 2.4 : 1) * (1 + .06 * Math.sin(tw * 3))); beaconM.emissiveIntensity = st.alarm === 1 && Math.sin(tw * 8) > 0 ? 6 : 0;
    pulseT += dt * .7; sensor.getWorldPosition(sw); cab.localToWorld(gate.set(1.4, 4.9, 0)); for (let i = 0; i < 14; i++) { const u = pulseT - i * .05; const vis = u > 0 && u < 1; if (vis) { D.position.lerpVectors(sw, gate, u); D.position.y += Math.sin(u * Math.PI) * 2.2; } D.rotation.set(0, 0, 0); D.scale.setScalar(vis ? 1.1 - i * .06 : .0001); D.updateMatrix(); pulses.setMatrixAt(i, D.matrix); } pulses.instanceMatrix.needsUpdate = true;
    if (view === 'sensor') { const n = sw.clone().sub(V(0, CY, sw.z)).normalize(), t = V(-n.y, n.x, 0), k = camera.aspect < 1 ? 1.5 : 1; camera.position.copy(sw).addScaledVector(n, .4 * k).addScaledVector(t, -.24).add(V(0, 0, .34 * k)); snl.position.copy(camera.position).addScaledVector(n, .35).addScaledVector(t, .4); camera.up.copy(V(0, 1, 0)); camera.lookAt(sw.clone().addScaledVector(n, .03)); }
    else { if (fly) { fly.t = Math.min(1, fly.t + dt / 1.4); const e = ease(fly.t); camera.position.lerpVectors(fly.a, fly.b, e); controls.target.lerpVectors(fly.c, fly.d, e); if (fly.t === 1) fly = null; } else if ((view === 'outside' || view === 'plant') && !touched) { const a = controls.getAzimuthalAngle(); if (a > 1.05) drift = 1; if (a < .35) drift = -1; controls.autoRotate = true; controls.autoRotateSpeed = (view === 'plant' ? .14 : .4) * drift; } else controls.autoRotate = false; controls.update(dt); }
    post ? post.render() : renderer.render(scene, camera);
  }
  canvas.addEventListener('pointerdown', () => { fly = null; touched = true; });
  const anchors = { sensor: () => sw, motor: () => V(px, py + 2, mz), feed: () => V(-6, 9.9, fz), water: () => V(vp.x, vp.y + 1.2, vp.z), cabinet: () => V(14, 3.1, 3), mill: () => V(0, CY + R + .6, 0), out: () => V(0, 3, dz) };
  function project(n) { const p = anchors[n]().clone().project(camera); return { x: (p.x + 1) / 2 * canvas.clientWidth, y: (1 - p.y) / 2 * canvas.clientHeight, on: p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1 }; }
  for (const [m, n] of [[belt, 130], [rockI, NR]]) for (let i = 0; i < n; i++) m.setColorAt(i, new THREE.Color().setHSL(.07 + Math.random() * .04, .1 + Math.random() * .16, .42 + Math.random() * .4));
  let post = null; const setQuality = q => { post = q && !low ? (post || makePost(renderer, scene, camera)) : null; resize(); };
  outlineAll(drum, new Set([M.liner, M.water])); outlineAll(scene, new Set([M.liner, M.water, M.rail])); renderer.toneMappingExposure = .95; resize(); rebuild(8, 5300); setView('outside', true);
  return { setOffset: (x, y) => { off = [x, y]; lens(); camera.updateProjectionMatrix(); }, setQuality, set, setView, frame, resize, project, screen, get view() { return view; }, renderer };
}
function rockGeo() { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, m = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join(); if (!m.has(k)) m.set(k, .84 + Math.random() * .24); const s = m.get(k); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * .85, p.getZ(i) * s); } g.computeVertexNormals(); return g; }
