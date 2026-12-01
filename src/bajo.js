// BAJO DE MENA · mapa real (datos de OpenStreetMap, © OpenStreetMap contributors, ODbL)
// Todo el código de juego es original. Sin assets de terceros: modelos y texturas hechos con geometría propia.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const $ = id => document.getElementById(id);
const LAT0 = -33.6215, LON0 = -70.6000, KLA = 111320, KLO = 111320 * Math.cos(LAT0 * Math.PI / 180);
// Inicio: bloque más denso de edificios del barrio según OSM (el Volcán San José tiene pocos edificios mapeados). Cambia estas dos cifras para mover el inicio.
const SPAWN_LL = [-33.6123, -70.5861]; const SPAWN = [(SPAWN_LL[0] - LAT0) * KLA, (SPAWN_LL[1] - LON0) * KLO]; // [z, x]
const CELL = 40;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d };
const mat = c => new THREE.MeshLambertMaterial({ color: c });

/* ---------- renderizado ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
const scene = new THREE.Scene();
scene.background = new THREE.Color('#a9cbdc');
scene.fog = new THREE.Fog('#a9cbdc', 300, 1400);
const cam = new THREE.PerspectiveCamera(62, 1, .5, 2500);
function resize() { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix() }
addEventListener('resize', resize); resize();
scene.add(new THREE.HemisphereLight('#fff6e0', '#4a5a3a', 1.15));
const sun = new THREE.DirectionalLight('#fff1d6', 1.3); sun.position.set(-300, 500, 200); scene.add(sun);

/* ---------- entrada ---------- */
const K = {}, PR = {};
const keyMap = { ArrowUp: 'w', ArrowDown: 's', ArrowLeft: 'a', ArrowRight: 'd', ' ': 'space', Shift: 'shift', Control: 'ctrl' };
addEventListener('keydown', e => {
  if (hack && e.key.startsWith('Arrow')) { e.preventDefault(); hackKey(e.key); return }
  const k = keyMap[e.key] || e.key.toLowerCase(); if (['space', 'w', 's', 'a', 'd'].includes(k)) e.preventDefault();
  if (!K[k]) { PR[k] = true; ensureAudio() } K[k] = true;
});
addEventListener('keyup', e => { const k = keyMap[e.key] || e.key.toLowerCase(); K[k] = false });
function holdBtn(el, k) {
  const on = ev => { ev.preventDefault(); ensureAudio(); if (!K[k]) PR[k] = true; K[k] = true; el.classList.add('on') };
  const off = () => { K[k] = false; el.classList.remove('on') };
  el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('pointerleave', off);
}
document.querySelectorAll('.tb').forEach(el => holdBtn(el, el.dataset.k));
document.querySelectorAll('.ar').forEach(el => el.addEventListener('pointerdown', e => { e.preventDefault(); if (hack) hackKey(el.dataset.a) }));
const JOY = { x: 0, y: 0, id: -1 };
const joy = $('joy'), knob = $('knob');
joy.addEventListener('pointerdown', e => { JOY.id = e.pointerId; joy.setPointerCapture(e.pointerId); joyMove(e) });
joy.addEventListener('pointermove', e => { if (e.pointerId === JOY.id) joyMove(e) });
const joyEnd = e => { if (e.pointerId === JOY.id) { JOY.id = -1; JOY.x = JOY.y = 0; knob.style.transform = 'translate(0,0)' } };
joy.addEventListener('pointerup', joyEnd); joy.addEventListener('pointercancel', joyEnd);
function joyMove(e) { const r = joy.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let dx = (e.clientX - cx) / 50, dy = (e.clientY - cy) / 50; const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m } JOY.x = dx; JOY.y = dy; knob.style.transform = `translate(${dx * 40}px,${dy * 40}px)` }
const VIEW = { yaw: 0, pitch: .32, drag: -1, lx: 0, ly: 0 };
$('c').addEventListener('pointerdown', e => { if (VIEW.drag < 0) { VIEW.drag = e.pointerId; VIEW.lx = e.clientX; VIEW.ly = e.clientY; ensureAudio() } });
addEventListener('pointermove', e => { if (e.pointerId !== VIEW.drag) return; VIEW.yaw -= (e.clientX - VIEW.lx) * .006; VIEW.pitch = clamp(VIEW.pitch + (e.clientY - VIEW.ly) * .004, -.1, 1.1); VIEW.lx = e.clientX; VIEW.ly = e.clientY });
addEventListener('pointerup', e => { if (e.pointerId === VIEW.drag) VIEW.drag = -1 });

/* ---------- audio sintetizado ---------- */
let AC = null;
function ensureAudio() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)() } catch (e) { } } if (AC && AC.state === 'suspended') AC.resume() }
function beep(f, d = .08, type = 'square', v = .05, slide = 0) {
  if (!AC) return; const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d + .02)
}
const sfx = {
  punch: () => beep(180, .09, 'sawtooth', .08, 60), kick: () => beep(120, .14, 'square', .1, 50), hit: () => beep(300, .06, 'square', .06),
  parry: () => { beep(900, .12, 'triangle', .08); beep(1300, .1, 'triangle', .06, 1600) }, hurt: () => beep(90, .18, 'sawtooth', .09, 40),
  ok: () => { beep(660, .08, 'triangle', .07); beep(990, .12, 'triangle', .07, 0) }, bad: () => beep(140, .3, 'square', .08, 90),
  crash: () => beep(60, .4, 'sawtooth', .12, 30), cash: () => { beep(880, .08, 'square', .05); beep(1320, .12, 'square', .05) }
};

/* ---------- mapa ---------- */
const world = { blds: [], grid: new Map(), roads: [], lamps: [], minimap: null };
let MAP = null, started = false;
function paint(g, hex) {
  const n = g.toNonIndexed(); n.deleteAttribute('uv'); const c = new THREE.Color(hex), arr = new Float32Array(n.attributes.position.count * 3);
  for (let i = 0; i < arr.length; i += 3) { arr[i] = c.r; arr[i + 1] = c.g; arr[i + 2] = c.b } n.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return n
}
function gridAdd(i, b) {
  for (let gx = Math.floor(b.minx / CELL); gx <= Math.floor(b.maxx / CELL); gx++) for (let gz = Math.floor(b.minz / CELL); gz <= Math.floor(b.maxz / CELL); gz++) {
    const k = gx + ',' + gz; let l = world.grid.get(k); if (!l) world.grid.set(k, l = []); l.push(i)
  }
}
function nearB(x, z, r) {
  const s = new Set(); for (let gx = Math.floor((x - r) / CELL); gx <= Math.floor((x + r) / CELL); gx++) for (let gz = Math.floor((z - r) / CELL); gz <= Math.floor((z + r) / CELL); gz++) { const l = world.grid.get(gx + ',' + gz); if (l) for (const i of l) s.add(i) }
  return s
}
function inPoly(x, z, ring) { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, zi] = ring[i], [xj, zj] = ring[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c } return c }
function closest(x, z, ring) {
  let best = 1e9, qx = 0, qz = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[j], [bx, bz] = ring[i], dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz; let t = L ? ((x - ax) * dx + (z - az) * dz) / L : 0; t = clamp(t, 0, 1);
    const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz); if (d < best) { best = d; qx = px; qz = pz }
  }
  return [qx, qz, best]
}
// Empuja un círculo (x,z,r) fuera de los edificios. Devuelve true si chocó.
function pushOut(p, r) {
  let hit = false;
  for (let it = 0; it < 2; it++) for (const i of nearB(p.x, p.z, r + 1)) {
    const b = world.blds[i]; if (p.x < b.minx - r || p.x > b.maxx + r || p.z < b.minz - r || p.z > b.maxz + r) continue;
    const ins = inPoly(p.x, p.z, b.ring), [qx, qz, d] = closest(p.x, p.z, b.ring);
    if (!ins && d >= r) continue;
    let dx = ins ? qx - p.x : p.x - qx, dz = ins ? qz - p.z : p.z - qz; const L = Math.hypot(dx, dz) || 1e-6; dx /= L; dz /= L;
    p.x = qx + dx * r; p.z = qz + dz * r; hit = true
  }
  return hit
}
function buildingAt(x, z) { for (const i of nearB(x, z, 1)) { const b = world.blds[i]; if (inPoly(x, z, b.ring)) return b } return null }

function build() {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), mat('#8d8a7c')); scene.add(ground);
  const areaG = [];
  for (const [kind, ring] of MAP.areas) {
    if (ring.length < 3) continue; const sh = new THREE.Shape(ring.map(p => new THREE.Vector2(p[0], -p[1])));
    try { const g = new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2); g.translate(0, .03, 0); areaG.push(paint(g, /grass|park|recreation|garden|pitch|playground/.test(kind) ? '#4f8a45' : '#7d9166')) } catch (e) { }
  }
  if (areaG.length) scene.add(new THREE.Mesh(mergeGeometries(areaG, false), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  // edificios: polígonos reales de OSM, extruidos con su altura
  const pal = ['#d9cdb8', '#c9b79a', '#e7e1d3', '#b9a88a', '#a8b0b6', '#d4a373', '#e9d8a6', '#c5cdd2', '#bfa98a'], bG = [];
  MAP.buildings.forEach(([h, ring], idx) => {
    const sh = new THREE.Shape(ring.map(p => new THREE.Vector2(p[0], -p[1])));
    let g; try { g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2) } catch (e) { return }
    bG.push(paint(g, pal[idx % pal.length]));
    const b = { h, ring, minx: Infinity, maxx: -Infinity, minz: Infinity, maxz: -Infinity }; for (const [x, z] of ring) { b.minx = Math.min(b.minx, x); b.maxx = Math.max(b.maxx, x); b.minz = Math.min(b.minz, z); b.maxz = Math.max(b.maxz, z) }
    world.blds.push(b); gridAdd(world.blds.length - 1, b);
  });
  scene.add(new THREE.Mesh(mergeGeometries(bG, false), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  // calles: cintas planas por segmento
  const P = [], N = [], C = []; const asph = { main: [.26, .27, .3], res: [.33, .34, .37] };
  for (const [w, main, pts] of MAP.roads) {
    const c = main ? asph.main : asph.res; world.roads.push({ w, main, pts });
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz); if (L < .3) continue;
      const nx = -dz / L * w / 2, nz = dx / L * w / 2, y = .06;
      const a = [x0 + nx, y, z0 + nz], b = [x0 - nx, y, z0 - nz], cc = [x1 - nx, y, z1 - nz], d = [x1 + nx, y, z1 + nz];
      for (const v of [a, b, cc, a, cc, d]) { P.push(...v); N.push(0, 1, 0); C.push(...c) }
    }
  }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); rg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); rg.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  scene.add(new THREE.Mesh(rg, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  // líneas centrales en calles principales
  const lineMat = mat('#e8d88a'); for (const r of world.roads) if (r.main) for (let i = 0; i < r.pts.length - 1; i++) {
    const [x0, z0] = r.pts[i], [x1, z1] = r.pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 6) continue;
    for (let s = 3; s < L - 3; s += 12) { const t = s / L, m = new THREE.Mesh(new THREE.BoxGeometry(.25, .02, 4), lineMat); m.position.set(x0 + (x1 - x0) * t, .08, z0 + (z1 - z0) * t); m.rotation.y = Math.atan2(x1 - x0, z1 - z0); scene.add(m) }
  }
  // farolas (se apagan al sabotear)
  const poleG = new THREE.CylinderGeometry(.08, .1, 6, 6), headG = new THREE.BoxGeometry(.5, .2, .5);
  for (let i = 0; i < 160 && world.roads.length; i++) {
    const r = world.roads[(Math.random() * world.roads.length) | 0]; if (r.pts.length < 2) continue; const k = (Math.random() * (r.pts.length - 1)) | 0, [x0, z0] = r.pts[k], [x1, z1] = r.pts[k + 1], L = Math.hypot(x1 - x0, z1 - z0) || 1;
    const side = (r.w / 2 + .6) * (Math.random() < .5 ? 1 : -1), px = x0 + (x1 - x0) / L * 4 + (-(z1 - z0) / L) * side, pz = z0 + (z1 - z0) / L * 4 + ((x1 - x0) / L) * side;
    if (buildingAt(px, pz)) continue;
    const pole = new THREE.Mesh(poleG, mat('#555')); pole.position.set(px, 3, pz); scene.add(pole);
    const hm = new THREE.MeshLambertMaterial({ color: '#ffe9a8', emissive: '#ffd27a', emissiveIntensity: 1 }); const head = new THREE.Mesh(headG, hm); head.position.set(px, 6.1, pz); scene.add(head);
    world.lamps.push({ x: px, z: pz, m: hm, on: true });
  }
  // árboles simples
  const trG = new THREE.BoxGeometry(1.2, 3, 1.2), leG = new THREE.BoxGeometry(3, 2.6, 3);
  for (const a of MAP.areas) if (/wood|tree|grass|park|recreation/.test(a[0]) && a[1].length > 2) for (let i = 0; i < 4; i++) {
    const p = a[1][(Math.random() * a[1].length) | 0]; if (buildingAt(p[0], p[1])) continue;
    const t = new THREE.Mesh(trG, mat('#6b4a2a')); t.position.set(p[0], 1.5, p[1]); scene.add(t);
    const l = new THREE.Mesh(leG, mat('#2f7a3a')); l.position.set(p[0], 4.2, p[1]); scene.add(l)
  }
  buildMinimap();
}
function buildMinimap() {
  const S = .1, W = 4000 * S, H = 4300 * S, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const tx = x => (x + 2000) * S, ty = z => (2150 - z) * S;
  g.fillStyle = '#26402a'; g.fillRect(0, 0, W, H);
  for (const b of world.blds) { g.fillStyle = '#c8bda6'; g.beginPath(); b.ring.forEach(([x, z], i) => i ? g.lineTo(tx(x), ty(z)) : g.moveTo(tx(x), ty(z))); g.closePath(); g.fill() }
  for (const r of world.roads) { g.strokeStyle = r.main ? '#e7e0c8' : '#7b7f88'; g.lineWidth = Math.max(1, r.w * S); g.beginPath(); r.pts.forEach(([x, z], i) => i ? g.lineTo(tx(x), ty(z)) : g.moveTo(tx(x), ty(z))); g.stroke() }
  world.minimap = { c, tx, ty, S }
}

/* ---------- personajes ---------- */
function human(shirt, pants, hair, skin = '#e0a98a') {
  const g = new THREE.Group(), legL = new THREE.Group(), legR = new THREE.Group(), armL = new THREE.Group(), armR = new THREE.Group();
  legL.position.set(-.15, .85, 0); legR.position.set(.15, .85, 0); armL.position.set(-.36, 1.55, 0); armR.position.set(.36, 1.55, 0);
  const box = (w, h, d, c, x, y, z, parent) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); parent.add(m); return m };
  box(.22, .8, .24, pants, 0, -.4, 0, legL); box(.22, .8, .24, pants, 0, -.4, 0, legR);
  box(.52, .7, .28, shirt, 0, 1.25, 0, g);
  box(.18, .65, .2, shirt, 0, -.32, 0, armL); box(.18, .65, .2, shirt, 0, -.32, 0, armR);
  const head = box(.36, .38, .34, skin, 0, 1.82, 0, g); box(.38, .12, .36, hair, 0, 2.02, 0, g);
  g.add(legL, legR, armL, armR); return { g, legL, legR, armL, armR, head }
}
function setPose(H, t, spd, atk, block) {
  const s = Math.sin(t * 10) * clamp(spd / 4, 0, 1) * .8; H.legL.rotation.x = s; H.legR.rotation.x = -s;
  if (block) { H.armL.rotation.x = -1.5; H.armR.rotation.x = -1.5 } else { H.armL.rotation.x = -s * .7; H.armR.rotation.x = atk > 0 ? -1.6 * Math.sin(Math.PI * clamp(atk / .28, 0, 1)) - 0.2 : s * .7 }
}

/* ---------- jugador ---------- */
const pl = { x: 0, z: 0, h: 0, hp: 100, stam: 100, money: 500, dead: false, car: null, plane: false, combo: 0, comboT: 0, cd: 0, atk: 0, blocking: false, blockT: 0, dodge: 0, dvx: 0, dvz: 0, t: 0, kills: 0, sab: 0, deadT: 0, hurtT: 0 };
const model = human('#1e6bd6', '#222a35', '#1a1a1a'); scene.add(model.g);
const enemies = [], cars = [], boxes = [], planeM = makePlane();
let planeSpot = null;

function makePlane() {
  const g = new THREE.Group(), w = mat('#f2f2f2'), b = mat('#1d4ed8');
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.9, .7, 9, 10).rotateX(Math.PI / 2), w); g.add(body);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(11, .12, 2), b); wing.position.set(0, .2, .4); g.add(wing);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(.12, 2.2, 1.4), b); tail.position.set(0, 1.1, -4); g.add(tail);
  const tw = new THREE.Mesh(new THREE.BoxGeometry(3.6, .1, .9), b); tw.position.set(0, .3, -4); g.add(tw);
  g.rotation.order = 'YXZ'; scene.add(g); return g
}
function makeCar(x, z, h) {
  const c = { x, z, h, v: 0, hp: 100, mesh: new THREE.Group(), col: ['#c0392b', '#2c3e50', '#f1c40f', '#ecf0f1', '#27ae60', '#8e44ad'][(Math.random() * 6) | 0] };
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, .7, 4.2), mat(c.col)); body.position.y = .65; c.mesh.add(body);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.6, .6, 2.1), mat('#1b2433')); cab.position.set(0, 1.25, -.2); c.mesh.add(cab);
  for (const [wx, wz] of [[-.95, 1.4], [.95, 1.4], [-.95, -1.4], [.95, -1.4]]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(.38, .38, .3, 10).rotateZ(Math.PI / 2), mat('#111')); wh.position.set(wx, .38, wz); c.mesh.add(wh) }
  scene.add(c.mesh); cars.push(c); return c
}
function spawnPos(near, minD, maxD) {
  for (let i = 0; i < 40; i++) {
    const r = world.roads[(Math.random() * world.roads.length) | 0]; if (!r || r.pts.length < 2) continue; const k = (Math.random() * (r.pts.length - 1)) | 0, [x0, z0] = r.pts[k], [x1, z1] = r.pts[k + 1], t = Math.random();
    const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, d = Math.hypot(x - near.x, z - near.z); if (d < minD || d > maxD) continue;
    if (buildingAt(x, z)) continue; return { x, z, h: Math.atan2(x1 - x0, z1 - z0) }
  }
  return null
}
// Punto libre (fuera de edificios) más cercano a (x,z) sobre una calle.
function freeRoadNear(x, z) {
  let best = null, bd = 1e9;
  for (const r of world.roads) for (let i = 0; i < r.pts.length; i++) {
    const [px, pz] = r.pts[i], d = Math.hypot(px - x, pz - z); if (d >= bd) continue;
    if (buildingAt(px, pz) || pushOut({ x: px, z: pz }, .6)) continue; bd = d; best = { x: px, z: pz }
  }
  return best || { x, z }
}
function setupWorld() {
  const sp = freeRoadNear(SPAWN[1], SPAWN[0]); pl.x = sp.x; pl.z = sp.z;
  for (let i = 0; i < 36; i++) { const p = spawnPos({ x: pl.x, z: pl.z }, 30, 1400); if (p) makeCar(p.x, p.z, p.h) }
  for (let i = 0; i < 30; i++) {
    const p = spawnPos({ x: pl.x, z: pl.z }, 60, 1000); if (!p) continue;
    const b = world.blds[(Math.random() * world.blds.length) | 0]; if (!b) continue; const v = b.ring[(Math.random() * b.ring.length) | 0];
    const cx = (b.minx + b.maxx) / 2, cz = (b.minz + b.maxz) / 2, dx = v[0] - cx, dz = v[1] - cz, L = Math.hypot(dx, dz) || 1, x = v[0] + dx / L * .6, z = v[1] + dz / L * .6;
    const m = new THREE.Group(), box = new THREE.Mesh(new THREE.BoxGeometry(.6, .9, .25), mat('#6b6f76')); box.position.y = 1.4; m.add(box);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(.62, .12, .27), mat('#f5c400')); strip.position.y = 1.8; m.add(strip);
    const led = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3030' })); led.position.set(0, 1.2, .14); m.add(led);
    m.position.set(x, 0, z); m.lookAt(cx, 0, cz); m.rotation.x = 0; scene.add(m);
    boxes.push({ x, z, done: false, mesh: m, led, t: 0, cx, cz })
  }
  for (let i = 0; i < 6; i++) { const e = spawnPos({ x: pl.x, z: pl.z }, 50, 90); if (e) makeEnemy(e.x, e.z) }
  // avión: un claro sin edificios cerca del centro del mapa
  for (let i = 0; i < 200 && !planeSpot; i++) { const x = rnd(-500, 500), z = rnd(-500, 500); if (!buildingAt(x, z) && nearB(x, z, 60).size === 0) planeSpot = { x, z } }
  planeSpot = planeSpot || { x: 0, z: 0 };
  planeM.position.set(planeSpot.x, 1.2, planeSpot.z); planeM.userData = { x: planeSpot.x, z: planeSpot.z, y: 0, vy: 0, v: 0, h: 0, pitch: 0, roll: 0 };
  placeModel()
}
function placeModel() { model.g.position.set(pl.x, 0, pl.z); model.g.rotation.y = pl.h; model.g.visible = !pl.car && !pl.plane }

/* ---------- enemigos (pandilleros cuerpo a cuerpo) ---------- */
const GANGS = [['Los Cuervos', '#5b2d91'], ['Marea Azul', '#1f5fa6'], ['Toro Dorado', '#b8860b']];
function makeEnemy(x, z) {
  const gi = (Math.random() * GANGS.length) | 0, H = human(GANGS[gi][1], '#2a2a2a', '#111', '#c68863');
  H.g.position.set(x, 0, z); scene.add(H.g);
  enemies.push({ x, z, h: 0, hp: 60, dead: false, H, stun: 0, tele: 0, cd: rnd(.8, 2), kx: 0, kz: 0, dt: 0, gang: GANGS[gi][0], atk: 0, speed: rnd(3.2, 4.2) })
}
function hurtEnemy(e, dmg, dx, dz, knock) {
  if (e.dead) return; e.hp -= dmg; e.stun = .3; e.kx = dx * knock; e.kz = dz * knock; e.hitT = .12; sfx.hit();
  popup('-' + dmg, e.x, 2.2, e.z, '#ffd23f');
  if (e.hp <= 0) { e.dead = true; e.dt = 0; pl.money += 80; pl.kills++; sfx.cash(); missionProgress('kill'); popup('+$80', e.x, 2.8, e.z, '#7dff7d') }
}
function updEnemy(e, dt) {
  if (e.dead) { e.dt += dt; e.H.g.rotation.x = Math.min(1.5, e.dt * 4); if (e.dt > 3) { scene.remove(e.H.g); e.gone = true } return }
  const dx = pl.x - e.x, dz = pl.z - e.z, d = Math.hypot(dx, dz);
  e.h = Math.atan2(dx, dz); e.H.g.rotation.y = e.h;
  if (e.stun > 0) e.stun -= dt;
  if (e.kx || e.kz) { e.x += e.kx * dt; e.z += e.kz * dt; e.kx *= Math.pow(.02, dt); e.kz *= Math.pow(.02, dt) }
  if (e.atk > 0) e.atk -= dt;
  if (e.hitT > 0) e.hitT -= dt;
  if (e.stun <= 0 && !pl.dead) {
    if (d > 1.9) { const sp = d > 9 ? e.speed * 1.35 : e.speed; e.x += dx / d * sp * dt; e.z += dz / d * sp * dt }
    e.cd -= dt;
    if (e.tele > 0) { e.tele -= dt; if (e.tele <= 0 && d < 2.3) landEnemyAttack(e) }
    else if (d < 2.0 && e.cd <= 0) { e.tele = .55; e.cd = rnd(1.4, 2.2); e.atk = .55 }
  }
  pushOut(e, .45);
  e.H.g.position.set(e.x, 0, e.z);
  setPose(e.H, performance.now() / 1000 + e.x, e.stun > 0 ? 0 : (d > 1.9 ? 4 : 0), e.atk > 0 ? e.atk : 0, e.tele > 0 && e.tele < .25);
  if (e.tele > 0) e.H.armR.rotation.x = -1.9;
  if (e.hitT > 0) e.H.head.material.color.set('#ff6b6b'); else e.H.head.material.color.set('#c68863');
  if (d > 150) { scene.remove(e.H.g); e.gone = true }
}
function landEnemyAttack(e) {
  if (pl.dead) return;
  const dx = pl.x - e.x, dz = pl.z - e.z, d = Math.hypot(dx, dz) || 1;
  if (pl.dodge > 0) { popup('ESQUIVA', pl.x, 2.4, pl.z, '#7fdcff'); return }
  if (pl.blocking && pl.blockT < .3) { // parry: bloquear justo al llegar el golpe
    sfx.parry(); popup('¡PARRY!', e.x, 2.6, e.z, '#ffffff'); e.stun = 1.1; e.kx = -dx / d * 3; e.kz = -dz / d * 3; pl.money += 15; return
  }
  const dmg = pl.blocking ? 2 : 9;
  damage(dmg, e.x, e.z); if (!pl.blocking) pl.hurtT = .3; e.atk = 0;
}
function damage(d, fx, fz) {
  pl.hp -= d; sfx.hurt(); pl.hurtT = .25; $('hurt').style.opacity = clamp(d / 12, .2, .9); setTimeout(() => $('hurt').style.opacity = 0, 160);
  if (pl.hp <= 0 && !pl.dead) { pl.dead = true; pl.deadT = 3.5; pl.hp = 0; $('wasted').style.display = 'flex'; if (pl.plane) exitVehicle(true) }
}

/* ---------- ataques ---------- */
const comboDmg = [10, 13, 18];
function attack(kind) {
  if (pl.cd > 0 || pl.dead || pl.car || pl.plane || pl.blocking) return;
  if (pl.comboT <= 0) pl.combo = 0;
  const dmg = kind === 'kick' ? 16 : comboDmg[pl.combo % 3];
  pl.cd = kind === 'kick' ? .6 : .34; pl.atk = .28; pl.comboT = 1; pl.combo = pl.combo + 1; pl.stam = Math.max(0, pl.stam - 6);
  if (kind === 'kick') sfx.kick(); else sfx.punch();
  const fx = Math.sin(pl.h), fz = Math.cos(pl.h);
  for (const e of enemies) {
    if (e.dead) continue; const dx = e.x - pl.x, dz = e.z - pl.z, d = Math.hypot(dx, dz); if (d > (kind === 'kick' ? 2.6 : 2.2) || d < .01) continue;
    if ((dx * fx + dz * fz) / d < .25) continue;
    hurtEnemy(e, dmg, dx / d, dz / d, kind === 'kick' ? 7 : 2.4);
  }
  if (pl.combo >= 3 && kind !== 'kick') { pl.combo = 0; popup('¡COMBO!', pl.x, 2.6, pl.z, '#ff8a00') }
}

/* ---------- movimiento a pie ---------- */
function walk(dt) {
  const fx = Math.sin(VIEW.yaw), fz = Math.cos(VIEW.yaw), rx = -fz, rz = fx;
  const fwd = clamp((K.w ? 1 : 0) - (K.s ? 1 : 0) - JOY.y, -1, 1), str = clamp((K.d ? 1 : 0) - (K.a ? 1 : 0) + JOY.x, -1, 1);
  let dx = fx * fwd + rx * str, dz = fz * fwd + rz * str; const m = Math.hypot(dx, dz); if (m > 1) { dx /= m; dz /= m }
  const moving = m > .1; const sprint = K.shift && moving && pl.stam > 4 && !pl.blocking;
  let spd = sprint ? 8.2 : 4.4; if (pl.blocking) spd = 1.6;
  if (K.space && pl.dodge <= 0 && pl.stam >= 20 && !pl.blocking) { pl.dodge = .4; pl.stam -= 20; const f = moving ? [dx, dz] : [fx, fz]; pl.dvx = f[0] * 10; pl.dvz = f[1] * 10; sfx.punch() }
  if (pl.dodge > 0) { pl.dodge -= dt; pl.x += pl.dvx * dt; pl.z += pl.dvz * dt }
  else if (moving) { pl.x += dx * spd * dt; pl.z += dz * spd * dt; const target = Math.atan2(dx, dz); pl.h += angDiff(target, pl.h) * Math.min(1, dt * 12) }
  if (sprint) pl.stam = Math.max(0, pl.stam - 16 * dt); else pl.stam = Math.min(100, pl.stam + 14 * dt);
  pl.blocking = !!K.l && !pl.dead; if (pl.blocking) { pl.blockT += dt; pl.stam = Math.max(0, pl.stam - 6 * dt) } else pl.blockT = 0;
  pushOut(pl, .4);
  // mirar al enemigo más cercano cuando atacas
  if (pl.atk > 0) { let best = null, bd = 3; for (const e of enemies) { if (e.dead) continue; const d = Math.hypot(e.x - pl.x, e.z - pl.z); if (d < bd) { bd = d; best = e } } if (best) pl.h += angDiff(Math.atan2(best.x - pl.x, best.z - pl.z), pl.h) * .3 }
  setPose(model, pl.t, moving ? (sprint ? 8 : 4) : 0, pl.atk, pl.blocking);
  if (pl.atk > 0) model.armR.rotation.x = -1.6 * Math.sin(Math.PI * clamp(pl.atk / .28, 0, 1)) - .2;
  placeModel()
}

/* ---------- coches ---------- */
function updCar(c, dt) {
  const thr = (K.w ? 1 : 0) - (K.s ? .5 : 0) - (JOY.y < 0 ? JOY.y : 0);
  let acc = thr * 9; if (thr > 0 && Math.abs(c.v) > 22) acc *= .2;
  c.v += acc * dt; c.v -= c.v * .22 * dt;
  if (K.ctrl) c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 20 * dt);
  if (Math.abs(c.v) < .02 && !thr) c.v = 0;
  const steer = (K.d ? 1 : 0) - (K.a ? 1 : 0) + JOY.x;
  c.h -= clamp(steer, -1, 1) * Math.min(1, Math.abs(c.v) / 9) * 1.5 * dt * Math.sign(c.v || 1);
  const ox = Math.sin(c.h) * c.v * dt, oz = Math.cos(c.h) * c.v * dt; c.x += ox; c.z += oz;
  let hit = false; for (const off of [-1.8, 0, 1.8]) { const p = { x: c.x + Math.sin(c.h) * off, z: c.z + Math.cos(c.h) * off }; if (pushOut(p, 1.1)) { hit = true; c.x = p.x - Math.sin(c.h) * off; c.z = p.z - Math.cos(c.h) * off } }
  if (hit) { if (Math.abs(c.v) > 9) { c.hp -= Math.abs(c.v) * .8; sfx.crash(); popup('¡CHOQUE!', c.x, 2.2, c.z, '#ff7070') } c.v *= .3 }
  for (const e of enemies) { if (e.dead || Math.abs(c.v) < 5) continue; if (Math.hypot(e.x - c.x, e.z - c.z) < 2) { hurtEnemy(e, Math.round(Math.abs(c.v) * 2), c.v > 0 ? Math.sin(c.h) : -Math.sin(c.h), c.v > 0 ? Math.cos(c.h) : -Math.cos(c.h), 8) } }
  c.mesh.position.set(c.x, 0, c.z); c.mesh.rotation.y = c.h; c.mesh.visible = c.hp > 0;
  if (c.hp <= 0 && !c.smoked) { c.smoked = true; popup('¡DESTRUIDO!', c.x, 2.4, c.z, '#ff8a00'); sfx.crash() }
  if (c.hp <= 0 && pl.car === c) exitVehicle(true)
  pl.x = c.x; pl.z = c.z; pl.h = c.h;
}
function nearestCar(r) { let best = null, bd = r; for (const c of cars) { if (c.hp <= 0) continue; const d = Math.hypot(c.x - pl.x, c.z - pl.z); if (d < bd) { bd = d; best = c } } return best }
function exitVehicle(force) {
  if (pl.car) { const c = pl.car; pl.car = null; c.v = 0; pl.x = c.x + Math.cos(c.h) * 2.2; pl.z = c.z - Math.sin(c.h) * 2.2; pushOut(pl, .4); }
  if (pl.plane) { const p = planeM.userData; pl.plane = false; if (!force && p.v > 8) return; pl.x = p.x + 4; pl.z = p.z; p.v = 0; p.vy = 0; }
  placeModel()
}

/* ---------- avión ---------- */
function updPlane(dt) {
  const p = planeM.userData;
  const thr = (K.shift ? 1 : 0) - (K.ctrl ? 1 : 0);
  p.v = clamp(p.v + thr * 22 * dt - p.v * .04 * dt, 0, 88);
  const turn = (K.a ? 1 : 0) - (K.d ? 1 : 0) + JOY.x;
  p.h += clamp(turn, -1, 1) * (.5 + p.v / 300) * dt; p.roll += ((K.a ? .5 : 0) - (K.d ? .5 : 0) - p.roll) * Math.min(1, dt * 4);
  const pitchT = (K.w ? .4 : 0) - (K.s ? .3 : 0) - JOY.y * .4; p.pitch += (pitchT - p.pitch) * Math.min(1, dt * 2);
  const airborne = p.y > .05 || (p.v > 34 && p.pitch > .05);
  if (airborne) p.vy += (p.pitch * p.v * .9 - (p.v < 30 ? 9 : 2.6)) * dt; else p.vy = 0;
  const hs = p.v * Math.cos(p.pitch) * dt; p.x += Math.sin(p.h) * hs; p.z += Math.cos(p.h) * hs; p.y += p.vy * dt;
  if (p.y < 0) { if (p.vy < -7 && !p.crashed) { p.crashed = true; damage(200, p.x, p.z); popup('¡CRASH!', p.x, 3, p.z, '#ff4444'); sfx.crash() } p.y = 0; p.vy = 0; p.v *= .97 }
  if (p.y > 0 && p.v < 10) p.vy -= 3 * dt;
  if (p.y > 420) p.y = 420;
  const b = buildingAt(p.x, p.z); if (b && p.y < b.h + 1 && !p.crashed) { p.crashed = true; damage(200, p.x, p.z); popup('¡CRASH!', p.x, 3, p.z, '#ff4444'); sfx.crash(); p.v = 0 }
  planeM.position.set(p.x, p.y + 1.2, p.z); planeM.rotation.set(-p.pitch * .6, p.h, p.roll * 1.2);
  pl.x = p.x; pl.z = p.z; pl.h = p.h
  if (p.y > 40 && !missionDone.fly) missionProgress('fly')
}

/* ---------- sabotaje ---------- */
const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'], ARW = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
let hack = null;
function nearBox() { let best = null, bd = 3.2; for (const b of boxes) { if (b.done) continue; const d = Math.hypot(b.x - pl.x, b.z - pl.z); if (d < bd) { bd = d; best = b } } return best }
function startHack(b) {
  hack = { b, seq: [0, 1, 2, 3, 4].map(() => ARROWS[(Math.random() * 4) | 0]), i: 0, t: 7 };
  $('hack').style.display = 'flex'; renderHack(); sfx.ok()
}
function renderHack() { $('hseq').innerHTML = hack.seq.map((a, i) => `<span class="${i < hack.i ? 'ok' : i === hack.i ? 'cur' : ''}">${ARW[a]}</span>`).join(''); $('htime').textContent = Math.max(0, hack.t).toFixed(1) + ' s' }
function hackKey(key) {
  if (!hack || !ARROWS.includes(key)) return;
  if (key === hack.seq[hack.i]) { hack.i++; beep(700 + hack.i * 80, .06, 'square', .06); if (hack.i >= hack.seq.length) return hackDone(true); renderHack() }
  else { hackDone(false) }
}
function hackDone(ok) {
  const b = hack.b; hack = null; $('hack').style.display = 'none';
  if (ok) {
    b.done = true; b.led.material.color.set('#3cff6a'); pl.sab++; pl.money += 350; sfx.cash(); missionProgress('sab');
    for (const l of world.lamps) if (Math.hypot(l.x - b.x, l.z - b.z) < 90) { l.on = false; l.m.emissiveIntensity = 0; l.m.color.set('#444') }
    toast('⚡ Caja sabotada: apagón en la zona · +$350');
  } else {
    sfx.bad(); toast('❌ Alarma: los pandilleros vienen');
    const p = spawnPos({ x: pl.x, z: pl.z }, 12, 22); if (p) for (let i = 0; i < 3; i++) makeEnemy(p.x + rnd(-3, 3), p.z + rnd(-3, 3));
  }
}

/* ---------- misiones ---------- */
const MISSIONS = [
  { id: 'sab', t: 'Sabotea 4 cajas eléctricas amarillas (H cerca de ellas)', n: 4 },
  { id: 'kill', t: 'Derrota 6 pandilleros (J/K pegar · L bloquear · Espacio esquivar)', n: 6 },
  { id: 'fly', t: 'Sube a la avioneta (E) y vuela por encima de 40 m', n: 1 }
];
const missionDone = {}; let mIdx = 0, mCount = 0;
function missionProgress(id) {
  if (mIdx >= MISSIONS.length) return; const m = MISSIONS[mIdx]; if (m.id !== id) return;
  if (id === 'fly') { missionDone.fly = true; pl.money += 1200; toast('✈ ¡Vuelas! Misión completa +$1200', 2.4); sfx.ok(); mIdx++; mCount = 0; return }
  mCount++; if (mCount >= m.n) { pl.money += 600; toast('✅ Misión completa: ' + m.t.split('(')[0].trim() + ' +$600', 2.6); sfx.ok(); mIdx++; mCount = 0; if (mIdx === MISSIONS.length) toast('🏆 Todas las misiones completas. Sigue libre por Bajo de Mena', 3) }
}
function missionText() { if (mIdx >= MISSIONS.length) return 'Libre: sigue sabotando y peleando'; const m = MISSIONS[mIdx]; return m.t + (m.n > 1 ? ` · ${mCount}/${m.n}` : '') }

/* ---------- textos ---------- */
const pops = []; for (let i = 0; i < 8; i++) { const e = document.createElement('div'); e.className = 'pop'; document.body.appendChild(e); pops.push({ e, t: 0 }) }
function popup(t, x, y, z, c) { const p = pops.find(q => q.t <= 0) || pops[0]; p.t = 1; p.x = x; p.y = y; p.z = z; p.e.textContent = t; p.e.style.color = c || '#fff' }
const _pv = new THREE.Vector3();
function updPops(dt) { for (const p of pops) { if (p.t <= 0) continue; p.t -= dt * .9; p.y += dt * 1.1; _pv.set(p.x, p.y, p.z).project(cam); if (p.t <= 0 || _pv.z > 1) { p.e.style.display = 'none'; continue } p.e.style.display = 'block'; p.e.style.opacity = Math.min(1, p.t * 2); p.e.style.left = (_pv.x * .5 + .5) * innerWidth + 'px'; p.e.style.top = (-_pv.y * .5 + .5) * innerHeight + 'px' } }
let toastT = 0; function toast(t, d = 2) { $('toast').textContent = t; $('toast').style.opacity = 1; toastT = d }

/* ---------- cámara ---------- */
const camPos = new THREE.Vector3(), look = new THREE.Vector3(); let camYaw = 0;
function updCam(dt) {
  let yaw = VIEW.yaw, dist = 6.5, height = 2.4, tgtY = 1.6;
  if (pl.car) { yaw = pl.car.h; dist = 8.5; height = 3.2; tgtY = 1.2 }
  if (pl.plane) { yaw = planeM.userData.h; dist = 16; height = 5; tgtY = planeM.userData.y }
  const pitch = VIEW.pitch, cp = Math.cos(pitch), sp = Math.sin(pitch);
  const tx = pl.x, ty = (pl.plane ? planeM.userData.y : 0) + tgtY, tz = pl.z;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const want = new THREE.Vector3(tx - fx * dist * cp, ty + height + dist * sp * .6, tz - fz * dist * cp);
  camPos.lerp(want, Math.min(1, dt * 7)); cam.position.copy(camPos);
  look.set(tx + fx * 4, ty + 1, tz + fz * 4); cam.lookAt(look);
}

/* ---------- HUD ---------- */
const mini = $('mini').getContext('2d');
function drawMini() {
  const mm = world.minimap; if (!mm) return; const { c, tx, ty } = mm, Z = 2.4, th = -curYaw;
  mini.fillStyle = '#0c1410'; mini.fillRect(0, 0, 160, 160);
  mini.save(); mini.beginPath(); mini.arc(80, 80, 80, 0, Math.PI * 2); mini.clip();
  mini.translate(80, 80); mini.rotate(th); mini.scale(Z, Z); mini.drawImage(c, -tx(pl.x), -ty(pl.z)); mini.restore();
  const cs = Math.cos(th), sn = Math.sin(th);
  const dot = (x, z, col, r = 3) => { const dx = (tx(x) - tx(pl.x)) * Z, dy = (ty(z) - ty(pl.z)) * Z; const px = 80 + dx * cs - dy * sn, py = 80 + dx * sn + dy * cs; if (Math.hypot(px - 80, py - 80) > 78) return; mini.fillStyle = col; mini.beginPath(); mini.arc(px, py, r, 0, Math.PI * 2); mini.fill() };
  for (const b of boxes) if (!b.done) dot(b.x, b.z, '#ffd23f', 3);
  for (const e of enemies) if (!e.dead) dot(e.x, e.z, '#ff4d6d', 2.5);
  dot(planeM.userData.x, planeM.userData.z, '#4fc3ff', 3.5);
  mini.fillStyle = '#fff'; mini.beginPath(); mini.moveTo(80, 70); mini.lineTo(88, 88); mini.lineTo(80, 84); mini.lineTo(72, 88); mini.closePath(); mini.fill();
}
function hud(dt) {
  $('money').textContent = '$' + Math.round(pl.money).toLocaleString();
  $('hp').style.width = clamp(pl.hp, 0, 100) + '%'; $('st').style.width = clamp(pl.stam, 0, 100) + '%';
  $('mis').textContent = missionText();
  $('kills').textContent = '☠ ' + pl.kills + '  ⚡ ' + pl.sab;
  const b = nearBox(), c = !pl.car && !pl.plane ? nearestCar(4) : null;
  let pr = ''; if (pl.car) pr = 'E: bajar'; else if (pl.plane) pr = planeM.userData.v < 8 && planeM.userData.y < 1 ? 'E: bajar del avión' : ''; else if (c) pr = 'E: subir al auto'; else if (!pl.plane && Math.hypot(planeM.userData.x - pl.x, planeM.userData.z - pl.z) < 6) pr = 'E: subir a la avioneta';
  if (b) pr = 'H: sabotear caja';
  $('prompt').textContent = pr; $('prompt').style.display = pr ? 'block' : 'none';
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').style.opacity = 0 }
  drawMini();
}

/* ---------- bucle ---------- */
function spawnEnemies() { const n = enemies.filter(e => !e.dead && !e.gone).length; if (n < 7 && Math.random() < .02) { const p = spawnPos({ x: pl.x, z: pl.z }, 45, 85); if (p) makeEnemy(p.x, p.z) } }
let last = performance.now(), curYaw = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; pl.t += dt;
  if (pl.cd > 0) pl.cd -= dt; if (pl.atk > 0) pl.atk -= dt; if (pl.comboT > 0) pl.comboT -= dt; if (pl.hurtT > 0) pl.hurtT -= dt;
  if (pl.dead) { pl.deadT -= dt; if (pl.deadT <= 0) respawn() }
  else if (pl.plane) updPlane(dt)
  else if (pl.car) updCar(pl.car, dt)
  else walk(dt);
  if (PR.e) interact();
  if (!pl.dead) {
    if (PR.j) attack('punch'); if (PR.k) attack('kick');
    if (PR.h) { const b = nearBox(); if (b) startHack(b); else toast('Acércate a una caja amarilla') }
  }
  PR.j = PR.k = PR.space = PR.h = PR.e = PR.shift = PR.ctrl = PR.l = false;
  if (hack) { hack.t -= dt; renderHack(); if (hack.t <= 0) hackDone(false) }
  for (const e of enemies) updEnemy(e, dt);
  for (let i = enemies.length - 1; i >= 0; i--) if (enemies[i].gone) enemies.splice(i, 1);
  spawnEnemies();
  for (const b of boxes) { if (!b.done) { b.t += dt; b.led.material.color.set(Math.floor(b.t * 3) % 2 ? '#ff3030' : '#550000') } }
  // farolas apagadas parpadean un poco al sabotear
  for (const l of world.lamps) if (l.on) l.m.emissiveIntensity = 1;
  for (const c of cars) { if (c !== pl.car) { c.mesh.position.set(c.x, 0, c.z); c.mesh.rotation.y = c.h; if (c.v) c.v *= .995 } }
  if (pl.car && pl.car.hp <= 0) exitVehicle(true);
  curYaw = pl.car ? pl.car.h : pl.plane ? planeM.userData.h : VIEW.yaw;
  updCam(dt); updPops(dt); hud(dt);
  renderer.render(scene, cam);
  requestAnimationFrame(frame);
}
function interact() {
  if (pl.plane) { if (planeM.userData.v < 8 && planeM.userData.y < 1) { exitVehicle(false); toast('Bajaste de la avioneta') } return }
  if (pl.car) { const c = pl.car; pl.car = null; c.v = 0; pl.x = c.x + Math.cos(c.h) * 2.2; pl.z = c.z - Math.sin(c.h) * 2.2; pushOut(pl, .4); placeModel(); sfx.ok(); return }
  const p = planeM.userData; if (Math.hypot(p.x - pl.x, p.z - pl.z) < 6 && p.y < 1 && !p.crashed) { pl.plane = true; p.crashed = false; sfx.ok(); toast('Acelera con Shift · W/S sube y baja · A/D gira'); return }
  const c = nearestCar(3.2); if (c && c.hp > 0) { pl.car = c; sfx.ok(); toast('Conduce: W acelera · S frena · Ctrl freno de mano'); }
}
function respawn() {
  pl.dead = false; pl.hp = 100; pl.stam = 100; pl.money = Math.round(pl.money * .9); $('wasted').style.display = 'none';
  const sp = freeRoadNear(SPAWN[1], SPAWN[0]); pl.x = sp.x; pl.z = sp.z; pl.car = null; pl.plane = false; pushOut(pl, .4); placeModel(); toast('Te levantas en El Bajo · −10 % dinero', 2.4)
}

/* ---------- arranque ---------- */
fetch('mapa.json').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() }).then(m => {
  MAP = m; build(); setupWorld(); started = true; window.__bajo = { world, pl, enemies, boxes, cars, planeM, scene, MAP }; $('loading').style.display = 'none';
  toast('Bajo de Mena · Volcán San José · WASD mover · J/K pegar · L bloquear · Espacio esquivar', 5);
  $('credit').textContent = m.attribution;
  requestAnimationFrame(frame);
}).catch(e => { $('loading').textContent = 'No se pudo cargar el mapa (' + e.message + ')' });
