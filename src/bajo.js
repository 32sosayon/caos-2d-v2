// BAJO DE MENA · v10
// Mapa: datos de OpenStreetMap (© OpenStreetMap contributors, ODbL). Código, modelos y texturas: propios (procedurales).
// Física: paso fijo 60 Hz + interpolación. Render: adaptativo (BAJO/MEDIO/ALTO) o cine 24 fps.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const $ = id => document.getElementById(id);
const URLP = new URLSearchParams(location.search);
const LAT0 = -33.6215, LON0 = -70.6000, KLA = 111320, KLO = 111320 * Math.cos(LAT0 * Math.PI / 180);
// Inicio: bloque más denso de edificios del barrio según OSM (el Volcán San José tiene pocos edificios mapeados). Cambia estas dos cifras para mover el inicio.
const SPAWN_LL = [-33.6123, -70.5861];
const SPAWN = [(SPAWN_LL[0] - LAT0) * KLA, (SPAWN_LL[1] - LON0) * KLO]; // [z, x]
const CELL = 40, STEP = 1 / 60, CINE_FPS = 24;
const CAR = { L: 2.6, ACC: 7.5, VMAX: 44, BRAKE: 14, REV: 4, DRAG: .08, GRIP: 7, REST: .25 };
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d };
const mat = c => new THREE.MeshLambertMaterial({ color: c });

/* ---------- ajustes (guardados) ---------- */
const CFG = Object.assign({ q: 'auto', cine: 0, zurdo: 0, vib: 1, dbg: 0 }, (() => { try { return JSON.parse(localStorage.getItem('bajo.cfg') || '{}') } catch (e) { return {} } })());
if (URLP.has('debug')) CFG.dbg = 1;
const saveCfg = () => { try { localStorage.setItem('bajo.cfg', JSON.stringify(CFG)) } catch (e) { } };
const QL = {
  bajo: { px: .6, shadow: 0, bloom: 0, draw: 650, enemies: 4, aa: false },
  medio: { px: .8, shadow: 0, bloom: 0, draw: 950, enemies: 6, aa: true },
  alto: { px: 1, shadow: 1, bloom: 1, draw: 1500, enemies: 7, aa: true },
};
let level = URLP.get('q') || (CFG.q !== 'auto' ? CFG.q : 'alto');

/* ---------- renderizado ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: QL[level].aa, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#a9cbdc', 300, QL[level].draw);
const cam = new THREE.PerspectiveCamera(60, 1, .5, 2600);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, cam));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .22, .5, .92); composer.addPass(bloom);
composer.addPass(new OutputPass());
let drs = 1, pxScale = 1;
function applyPixelRatio() {
  pxScale = clamp(QL[level].px * drs, .4, 1.25) * Math.min(devicePixelRatio, 1.5);
  renderer.setPixelRatio(pxScale); composer.setPixelRatio(pxScale); resize();
}
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix();
}
addEventListener('resize', resize);
const hemi = new THREE.HemisphereLight('#fff6e0', '#4a5a3a', 1.1); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff1d6', 1.6); sun.position.set(-300, 500, 200); scene.add(sun); scene.add(sun.target);
const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
sky.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(sky.geometry.attributes.position.count * 3), 3));
sky.renderOrder = -1; scene.add(sky);
function setupShadows() {
  renderer.shadowMap.enabled = QL[level].shadow === 1; renderer.shadowMap.type = THREE.PCFShadowMap;
  sun.castShadow = QL[level].shadow === 1; const sc = sun.shadow.camera; sc.left = sc.bottom = -70; sc.right = sc.top = 70; sc.near = 10; sc.far = 800; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0005; sun.shadow.normalBias = .5; sc.updateProjectionMatrix();
}

/* ---------- texturas procedurales (propias) ---------- */
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.repeat.set(repeat, repeat); t.anisotropy = 2; return t
}
const asphaltTex = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#3a3d44'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { const v = 40 + Math.random() * 50 | 0; g.fillStyle = `rgb(${v},${v},${v + 4})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2) } });
const groundTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#86846f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2500; i++) { const r = Math.random(); g.fillStyle = r < .5 ? 'rgba(120,110,80,.35)' : 'rgba(90,100,70,.25)'; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 4, 2 + Math.random() * 3) } }, 300);
// Fachada: 4 x 6 ventanas por baldosa de 10 m. Mapa de emisión: solo ventanas iluminadas por la noche.
const facadeTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); for (let x = 0; x < 4; x++) for (let y = 0; y < 6; y++) { g.fillStyle = Math.random() < .5 ? '#2c3b4c' : '#3d4f63'; g.fillRect(14 + x * 60, 16 + y * 40, 34, 22) } }, .1);
const windowsTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let x = 0; x < 4; x++) for (let y = 0; y < 6; y++) { if (Math.random() < .35) { g.fillStyle = Math.random() < .5 ? '#ffd38a' : '#ffe9b8'; g.fillRect(14 + x * 60, 16 + y * 40, 34, 22) } } }, .1);

/* ---------- entrada ---------- */
const K = {}, PR = {};
const keyMap = { ArrowUp: 'w', ArrowDown: 's', ArrowLeft: 'a', ArrowRight: 'd', ' ': 'space', Shift: 'shift', Control: 'ctrl' };
function press(k) { if (!K[k]) PR[k] = true; K[k] = true; ensureAudio() }
function release(k) { K[k] = false }
addEventListener('keydown', e => {
  if (hack && e.key.startsWith('Arrow')) { e.preventDefault(); hackKey(e.key); return }
  const k = keyMap[e.key] || e.key.toLowerCase(); if (['space', 'w', 's', 'a', 'd'].includes(k)) e.preventDefault();
  press(k);
});
addEventListener('keyup', e => { release(keyMap[e.key] || e.key.toLowerCase()) });
function releaseAll() { for (const k in K) K[k] = false; JOY.id = -1; JOY.x = JOY.y = 0; VIEW.id = -1; document.querySelectorAll('.tb.on').forEach(el => el.classList.remove('on')) }
addEventListener('blur', releaseAll); document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll() });

// Joystick flotante analógico (zona izquierda): aparece donde se toca.
const JOY = { id: -1, cx: 0, cy: 0, x: 0, y: 0 }; const JR = 70, JDEAD = .12;
const joyEl = $('joy'), knobEl = $('knob');
function curve(v) { const m = Math.abs(v); if (m < JDEAD) return 0; return Math.sign(v) * Math.pow((m - JDEAD) / (1 - JDEAD), 1.5) }
function joyMove(e) {
  let dx = (e.clientX - JOY.cx) / JR, dy = (e.clientY - JOY.cy) / JR; const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m }
  JOY.x = curve(dx); JOY.y = curve(dy); knobEl.style.transform = `translate(${dx * JR * .7}px,${dy * JR * .7}px)`;
}
// Arrastre de cámara (zona derecha) con aceleración por gesto rápido.
const VIEW = { yaw: 0, pitch: .32, id: -1, lx: 0, ly: 0 };
addEventListener('pointerdown', e => {
  if (e.target.closest('.tb,#settings,#hack,a,select,button,input')) return;
  ensureAudio();
  if (e.pointerType === 'touch' && e.clientX < innerWidth * .5 && JOY.id < 0) {
    JOY.id = e.pointerId; JOY.cx = e.clientX; JOY.cy = e.clientY; joyEl.style.display = 'block'; joyEl.style.left = (e.clientX - 80) + 'px'; joyEl.style.top = (e.clientY - 80) + 'px'; knobEl.style.transform = 'translate(0,0)'; joyMove(e); return
  }
  if (VIEW.id < 0 && (e.pointerType !== 'touch' || e.clientX >= innerWidth * .5)) { VIEW.id = e.pointerId; VIEW.lx = e.clientX; VIEW.ly = e.clientY }
});
addEventListener('pointermove', e => {
  if (e.pointerId === JOY.id) return joyMove(e);
  if (e.pointerId !== VIEW.id) return;
  const dx = e.clientX - VIEW.lx, dy = e.clientY - VIEW.ly, sp = Math.hypot(dx, dy), acc = 1 + Math.min(1.6, sp / 14);
  VIEW.yaw -= dx * .0042 * acc; VIEW.pitch = clamp(VIEW.pitch + dy * .0036 * acc, -.15, 1.15); VIEW.lx = e.clientX; VIEW.ly = e.clientY
});
const endPtr = e => {
  if (e.pointerId === JOY.id) { JOY.id = -1; JOY.x = JOY.y = 0; joyEl.style.display = 'none' }
  if (e.pointerId === VIEW.id) VIEW.id = -1
};
addEventListener('pointerup', endPtr); addEventListener('pointercancel', endPtr);
// Botones: ≥64 px, iconos y texto, se iluminan al pulsar, sueltan todo al salir.
function holdBtn(el, k) {
  const on = ev => { ev.preventDefault(); el.setPointerCapture?.(ev.pointerId); el.classList.add('on'); vib(10); press(k) };
  const off = () => { if (el.classList.contains('on')) { el.classList.remove('on'); release(k) } };
  el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off);
}
function vib(ms) { if (CFG.vib && navigator.vibrate) navigator.vibrate(ms) }
// Diseño de botones: pulgares en la parte inferior derecha. "zurdo" refleja el lado.
const LAYOUT = {
  foot: [['j', 'PUÑO', 92, 26, 40], ['e', 'ACCIÓN', 74, 132, 50], ['l', 'BLOQUEO', 72, 26, 146], ['space', 'ESQUIVA', 72, 132, 136]],
  car: [['w', 'ACELERAR', 100, 26, 40], ['s', 'FRENO', 80, 140, 50], ['space', 'MANO', 66, 236, 46], ['e', 'SALIR', 66, 236, 140]],
  plane: [['shift', 'ACELERAR', 92, 26, 40], ['ctrl', 'FRENO', 78, 130, 50], ['e', 'BAJAR', 66, 236, 130]]
};
const btnSets = {};
function buildButtons() {
  const host = $('touch'); host.innerHTML = '';
  for (const mode of Object.keys(LAYOUT)) {
    const set = []; for (const [k, label, size, right, bottom] of LAYOUT[mode]) {
      const el = document.createElement('div'); el.className = 'tb'; el.dataset.k = k; el.textContent = label;
      el.style.width = el.style.height = size + 'px'; el.style.bottom = bottom + 'px';
      if (CFG.zurdo) el.style.left = right + 'px'; else el.style.right = right + 'px';
      el.style.display = 'none'; host.appendChild(el); holdBtn(el, k); set.push(el)
    }
    btnSets[mode] = set
  }
  host.appendChild(joyEl); host.appendChild(knobEl);
  joyEl.style.left = '0px'; joyEl.style.top = '0px';
}
function showButtons(mode) { for (const m in btnSets) for (const el of btnSets[m]) el.style.display = (m === mode && touchMode) ? 'flex' : 'none' }
const touchMode = matchMedia('(pointer:coarse)').matches || URLP.has('touch');
if (touchMode) document.body.classList.add('touch');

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

/* ---------- mapa y colisiones ---------- */
const world = { blds: [], grid: new Map(), roads: [], lamps: [], minimap: null };
let MAP = null;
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
    const [ax, az] = ring[j], [bx, bz] = ring[i], dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz; const t = clamp(L ? ((x - ax) * dx + (z - az) * dz) / L : 0, 0, 1);
    const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz); if (d < best) { best = d; qx = px; qz = pz }
  }
  return [qx, qz, best]
}
// Empuja un círculo (p.x, p.z, radio r) fuera de los edificios. true si hubo contacto.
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
// Versión para la física: devuelve la posición corregida y la normal del contacto.
function resolve(x, z, r) { const p = { x, z }; if (!pushOut(p, r)) return null; const dx = p.x - x, dz = p.z - z, L = Math.hypot(dx, dz); if (L < 1e-6) return null; return { x: p.x, z: p.z, nx: dx / L, nz: dz / L } }
function buildingAt(x, z) { for (const i of nearB(x, z, 1)) { const b = world.blds[i]; if (inPoly(x, z, b.ring)) return b } return null }

/* ---------- construcción del mundo ---------- */
function paintVC(n, hex) { const c = new THREE.Color(hex), arr = new Float32Array(n.attributes.position.count * 3); for (let i = 0; i < arr.length; i += 3) { arr[i] = c.r; arr[i + 1] = c.g; arr[i + 2] = c.b } n.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return n }
function build() {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: groundTex })); ground.receiveShadow = true; scene.add(ground);
  const areaG = [];
  for (const [kind, ring] of MAP.areas) {
    if (ring.length < 3) continue; const sh = new THREE.Shape(ring.map(p => new THREE.Vector2(p[0], -p[1])));
    try { const g = new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2).toNonIndexed(); g.translate(0, .03, 0); areaG.push(paintVC(g, /grass|park|recreation|garden|pitch|playground/.test(kind) ? '#4f8a45' : '#7d9166')) } catch (e) { }
  }
  if (areaG.length) { const m = new THREE.Mesh(mergeGeometries(areaG, false), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.receiveShadow = true; scene.add(m) }
  // edificios: huellas reales de OSM extruidas, con fachada procedural y ventanas que se encienden de noche
  const pal = ['#e9dfcc', '#d8c7a6', '#f2efe6', '#cdbb98', '#c3cad0', '#e0b98a', '#efe1b0', '#d6dde2', '#c9ae88'], bG = [];
  MAP.buildings.forEach(([h, ring], idx) => {
    const sh = new THREE.Shape(ring.map(p => new THREE.Vector2(p[0], -p[1])));
    let g; try { g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2) } catch (e) { return }
    bG.push(paintVC(g, pal[idx % pal.length]));
    const b = { h, ring, minx: Infinity, maxx: -Infinity, minz: Infinity, maxz: -Infinity }; for (const [x, z] of ring) { b.minx = Math.min(b.minx, x); b.maxx = Math.max(b.maxx, x); b.minz = Math.min(b.minz, z); b.maxz = Math.max(b.maxz, z) }
    world.blds.push(b); gridAdd(world.blds.length - 1, b);
  });
  const bm = new THREE.MeshLambertMaterial({ vertexColors: true, map: facadeTex, emissiveMap: windowsTex, emissive: '#ffcf7a', emissiveIntensity: 0, side: THREE.DoubleSide });
  const bmesh = new THREE.Mesh(mergeGeometries(bG, false), bm); bmesh.castShadow = true; bmesh.receiveShadow = true; scene.add(bmesh); world.bmat = bm;
  // calles: cintas con UV para el asfalto
  const P = [], N = [], C = [], U = []; const asph = { main: [.5, .5, .52], res: [.62, .62, .64] };
  for (const [w, main, pts] of MAP.roads) {
    const c = main ? asph.main : asph.res; world.roads.push({ w, main, pts });
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz); if (L < .3) continue;
      const nx = -dz / L * w / 2, nz = dx / L * w / 2, y = .06;
      const a = [x0 + nx, y, z0 + nz], b = [x0 - nx, y, z0 - nz], cc = [x1 - nx, y, z1 - nz], d = [x1 + nx, y, z1 + nz];
      for (const v of [a, cc, b, a, d, cc]) { P.push(...v); N.push(0, 1, 0); C.push(...c); U.push(v[0] / 12, v[2] / 12) }
    }
  }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); rg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); rg.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  const rm = new THREE.Mesh(rg, new THREE.MeshLambertMaterial({ vertexColors: true, map: asphaltTex, side: THREE.DoubleSide })); rm.receiveShadow = true; scene.add(rm);
  // líneas centrales en calles principales
  const lineMat = new THREE.MeshBasicMaterial({ color: '#e8d88a' }); const dashG = new THREE.BoxGeometry(.25, .02, 4);
  for (const r of world.roads) if (r.main) for (let i = 0; i < r.pts.length - 1; i++) {
    const [x0, z0] = r.pts[i], [x1, z1] = r.pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 6) continue;
    for (let s = 3; s < L - 3; s += 12) { const t = s / L, m = new THREE.Mesh(dashG, lineMat); m.position.set(x0 + (x1 - x0) * t, .08, z0 + (z1 - z0) * t); m.rotation.y = Math.atan2(x1 - x0, z1 - z0); scene.add(m) }
  }
  // farolas: se encienden al anochecer y se apagan al sabotear
  const poleG = new THREE.CylinderGeometry(.08, .1, 6, 6), headG = new THREE.BoxGeometry(.5, .2, .5);
  for (let i = 0; i < 180 && world.roads.length; i++) {
    const r = world.roads[(Math.random() * world.roads.length) | 0]; if (r.pts.length < 2) continue; const k = (Math.random() * (r.pts.length - 1)) | 0, [x0, z0] = r.pts[k], [x1, z1] = r.pts[k + 1], L = Math.hypot(x1 - x0, z1 - z0) || 1;
    const side = (r.w / 2 + .6) * (Math.random() < .5 ? 1 : -1), px = x0 + (x1 - x0) / L * 4 + (-(z1 - z0) / L) * side, pz = z0 + (z1 - z0) / L * 4 + ((x1 - x0) / L) * side;
    if (buildingAt(px, pz)) continue;
    const pole = new THREE.Mesh(poleG, mat('#555')); pole.position.set(px, 3, pz); pole.castShadow = true; scene.add(pole);
    const hm = new THREE.MeshLambertMaterial({ color: '#ffe9a8', emissive: '#ffd27a', emissiveIntensity: 0 }); const head = new THREE.Mesh(headG, hm); head.position.set(px, 6.1, pz); scene.add(head);
    world.lamps.push({ x: px, z: pz, m: hm, on: true });
  }
  // árboles (propios): copa redonda y tronco; nunca pegados a la calzada
  const roadPts = []; for (const r of world.roads) for (const q of r.pts) roadPts.push(q);
  const nearRoad = (x, z, m) => { for (const [qx, qz] of roadPts) if (Math.abs(qx - x) < m && Math.abs(qz - z) < m && Math.hypot(qx - x, qz - z) < m) return true; return false };
  const trunkG = new THREE.CylinderGeometry(.18, .25, 2.4, 6), canopyG = new THREE.IcosahedronGeometry(2.1, 1);
  const trunkM = mat('#6b4a2a'), canopyM = mat('#2f7a3a'); let trees = 0;
  for (const a of MAP.areas) if (/wood|tree|grass|park|recreation/.test(a[0]) && a[1].length > 2) for (let i = 0; i < 6 && trees < 320; i++) {
    const p = a[1][(Math.random() * a[1].length) | 0]; if (buildingAt(p[0], p[1]) || nearRoad(p[0], p[1], 7)) continue;
    const t = new THREE.Mesh(trunkG, trunkM); t.position.set(p[0], 1.2, p[1]); t.castShadow = true; scene.add(t);
    const c = new THREE.Mesh(canopyG, canopyM); c.position.set(p[0], 3.9, p[1]); c.castShadow = true; scene.add(c); trees++
  }
  buildMinimap();
}
function buildMinimap() {
  const S = .1, W = 4000 * S, H = 4300 * S, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const tx = x => (x + 2000) * S, ty = z => (2150 - z) * S;
  g.fillStyle = '#26402a'; g.fillRect(0, 0, W, H);
  for (const b of world.blds) { g.fillStyle = '#c8bda6'; g.beginPath(); b.ring.forEach(([x, z], i) => i ? g.lineTo(tx(x), ty(z)) : g.moveTo(tx(x), ty(z))); g.closePath(); g.fill() }
  for (const r of world.roads) { g.strokeStyle = r.main ? '#e7e0c8' : '#7b7f88'; g.lineWidth = Math.max(1, r.w * S); g.beginPath(); r.pts.forEach(([x, z], i) => i ? g.lineTo(tx(x), ty(z)) : g.moveTo(tx(x), ty(z))); g.stroke() }
  world.minimap = { c, tx, ty };
}

/* ---------- personajes ---------- */
function human(shirt, pants, hair, skin = '#e0a98a') {
  const g = new THREE.Group(), legL = new THREE.Group(), legR = new THREE.Group(), armL = new THREE.Group(), armR = new THREE.Group();
  legL.position.set(-.15, .85, 0); legR.position.set(.15, .85, 0); armL.position.set(-.36, 1.55, 0); armR.position.set(.36, 1.55, 0);
  const box = (w, h, d, c, x, y, z, parent) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m };
  box(.22, .8, .24, pants, 0, -.4, 0, legL); box(.22, .8, .24, pants, 0, -.4, 0, legR);
  box(.52, .7, .28, shirt, 0, 1.25, 0, g);
  box(.18, .65, .2, shirt, 0, -.32, 0, armL); box(.18, .65, .2, shirt, 0, -.32, 0, armR);
  const head = box(.36, .38, .34, skin, 0, 1.82, 0, g); box(.38, .12, .36, hair, 0, 2.02, 0, g);
  g.add(legL, legR, armL, armR); return { g, legL, legR, armL, armR, head }
}
function setPose(H, t, spd, atk, block) {
  const s = Math.sin(t * 10) * clamp(spd / 4, 0, 1) * .8; H.legL.rotation.x = s; H.legR.rotation.x = -s;
  if (block) { H.armL.rotation.x = -1.5; H.armR.rotation.x = -1.5 } else { H.armL.rotation.x = -s * .7; H.armR.rotation.x = atk > 0 ? -1.6 * Math.sin(Math.PI * clamp(atk / .28, 0, 1)) - .2 : s * .7 }
}

/* ---------- física pura (también usada por las autopruebas) ---------- */
// Coche tipo bicicleta: giro según velocidad, agarre lateral, freno, marcha atrás y choques con impulso.
function simulateCar(c, dt, inp, collide) {
  const fx = Math.sin(c.h), fz = Math.cos(c.h);
  let vf = c.vx * fx + c.vz * fz, vl = c.vx * -fz + c.vz * fx;
  const sIn = clamp(inp.steer || 0, -1, 1); c.steer += (sIn - c.steer) * Math.min(1, dt * (Math.abs(sIn) > .01 ? 5 : 8));
  const sMax = lerp(.62, .13, clamp(Math.abs(vf) / 28, 0, 1)), delta = c.steer * sMax;
  const yawT = Math.abs(vf) > .05 ? vf * Math.tan(delta) / CAR.L : 0;
  c.yawRate += (yawT - c.yawRate) * Math.min(1, dt * (inp.handbrake ? 3 : 9));
  let acc = 0; const th = inp.throttle || 0;
  if (th > 0) acc += th * CAR.ACC * Math.max(0, 1 - Math.max(vf, 0) / CAR.VMAX);
  if (th < 0) acc += vf > .8 ? -CAR.BRAKE * -th : -CAR.REV * -th * Math.max(0, 1 - Math.max(-vf, 0) / 12);
  vf += acc * dt; vf *= Math.exp(-CAR.DRAG * dt);
  if (inp.brake && Math.abs(vf) > 0) vf -= Math.sign(vf) * Math.min(Math.abs(vf), CAR.BRAKE * .9 * dt);
  vl *= Math.exp(-(inp.handbrake ? 1.4 : CAR.GRIP) * dt);
  c.h += c.yawRate * dt;
  const nfx = Math.sin(c.h), nfz = Math.cos(c.h);
  c.vx = nfx * vf + -nfz * vl; c.vz = nfz * vf + nfx * vl;
  c.x += c.vx * dt; c.z += c.vz * dt;
  let impact = 0;
  if (collide) for (const off of [-1.4, 0, 1.4]) {
    const px = c.x + nfx * off, pz = c.z + nfz * off, r = collide(px, pz, 1.0); if (!r) continue;
    c.x += r.x - px; c.z += r.z - pz;
    const vn = c.vx * r.nx + c.vz * r.nz; if (vn < 0) { c.vx -= (1 + CAR.REST) * vn * r.nx; c.vz -= (1 + CAR.REST) * vn * r.nz; impact = Math.max(impact, -vn) }
  }
  c.damage = Math.max(0, impact - 6) * 3.2; c.impact = impact;
  return c
}
// Caída con rebote: masa puntual, suelo en y=0.
function fallTest(h0) { let y = h0, v = 0, peakAfter = 0, bounced = false; for (let t = 0; t < 5; t += STEP) { v -= 9.8 * STEP; y += v * STEP; if (y <= 0) { y = 0; if (v < -.2) { v = -v * .2; bounced = true } else v = 0 } if (bounced) peakAfter = Math.max(peakAfter, y) } return { peakAfter } }

/* ---------- jugador ---------- */
const pl = { x: 0, z: 0, h: 0, px: 0, pz: 0, ph: 0, y: 0, vy: 0, vx: 0, vz: 0, hp: 100, stam: 100, money: 500, dead: false, car: null, plane: false, combo: 0, comboT: 0, cd: 0, atk: 0, blocking: false, blockT: 0, dodge: 0, dvx: 0, dvz: 0, t: 0, kills: 0, sab: 0, deadT: 0, hurtT: 0, coyote: 0, jbuf: 0, moving: false, sprint: false };
const model = human('#1e6bd6', '#222a35', '#1a1a1a'); model.g.traverse(o => { if (o.isMesh) o.castShadow = true }); scene.add(model.g);
const enemies = [], cars = [], boxes = [];
const planeM = makePlane();
let planeSpot = null;

function makePlane() {
  const g = new THREE.Group(), w = mat('#f2f2f2'), b = mat('#1d4ed8');
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.9, .7, 9, 10).rotateX(Math.PI / 2), w); body.castShadow = true; g.add(body);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(11, .12, 2), b); wing.position.set(0, .2, .4); g.add(wing);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(.12, 2.2, 1.4), b); tail.position.set(0, 1.1, -4); g.add(tail);
  const tw = new THREE.Mesh(new THREE.BoxGeometry(3.6, .1, .9), b); tw.position.set(0, .3, -4); g.add(tw);
  g.rotation.order = 'YXZ'; scene.add(g); return g
}
function makeCar(x, z, h) {
  const c = { x, z, h, px: x, pz: z, ph: h, vx: 0, vz: 0, yawRate: 0, steer: 0, hp: 100, smoked: false, mesh: new THREE.Group(), col: ['#c0392b', '#2c3e50', '#f1c40f', '#ecf0f1', '#27ae60', '#8e44ad'][(Math.random() * 6) | 0] };
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, .7, 4.2), mat(c.col)); body.position.y = .65; body.castShadow = true; c.mesh.add(body);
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
  const sp = freeRoadNear(SPAWN[1], SPAWN[0]); pl.x = pl.px = sp.x; pl.z = pl.pz = sp.z;
  for (let i = 0; i < 30; i++) { const p = spawnPos({ x: pl.x, z: pl.z }, 30, 1400); if (p) makeCar(p.x, p.z, p.h) }
  for (let i = 0; i < 30; i++) {
    // cajas eléctricas en las fachadas de edificios cercanos
    const b = world.blds[(Math.random() * world.blds.length) | 0]; if (!b) continue; const v = b.ring[(Math.random() * b.ring.length) | 0];
    const cx = (b.minx + b.maxx) / 2, cz = (b.minz + b.maxz) / 2, dx = v[0] - cx, dz = v[1] - cz, L = Math.hypot(dx, dz) || 1, x = v[0] + dx / L * .6, z = v[1] + dz / L * .6;
    if (buildingAt(x, z)) continue;
    const m = new THREE.Group(), box = new THREE.Mesh(new THREE.BoxGeometry(.6, .9, .25), mat('#6b6f76')); box.position.y = 1.4; m.add(box);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(.62, .12, .27), mat('#f5c400')); strip.position.y = 1.8; m.add(strip);
    const led = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3030' })); led.position.set(0, 1.2, .14); m.add(led);
    m.position.set(x, 0, z); m.lookAt(cx, 0, cz); scene.add(m);
    boxes.push({ x, z, done: false, mesh: m, led, t: 0 })
  }
  for (let i = 0; i < 6; i++) { const e = spawnPos({ x: pl.x, z: pl.z }, 50, 90); if (e) makeEnemy(e.x, e.z) }
  // avioneta: claro sin edificios cerca del centro del mapa
  for (let i = 0; i < 300 && !planeSpot; i++) { const x = rnd(-500, 500), z = rnd(-500, 500); if (!buildingAt(x, z) && nearB(x, z, 60).size === 0) planeSpot = { x, z } }
  planeSpot = planeSpot || { x: 0, z: 0 };
  planeM.userData = { x: planeSpot.x, z: planeSpot.z, px: planeSpot.x, pz: planeSpot.z, y: 0, py: 0, vy: 0, v: 0, h: 0, ph: 0, pitch: 0, roll: 0 };
  planeM.position.set(planeSpot.x, 1.2, planeSpot.z);
  assignDoors(); spawnCivs(); makePortals();
}

/* ---------- enemigos (pandilleros cuerpo a cuerpo) ---------- */
const GANGS = [['Los Cuervos', '#5b2d91'], ['Marea Azul', '#1f5fa6'], ['Toro Dorado', '#b8860b']];
function makeEnemy(x, z) {
  const gi = (Math.random() * GANGS.length) | 0, H = human(GANGS[gi][1], '#2a2a2a', '#111', '#c68863');
  H.g.traverse(o => { if (o.isMesh) o.castShadow = true });
  H.g.position.set(x, 0, z); scene.add(H.g);
  enemies.push({ x, z, px: x, pz: z, h: 0, hp: 60, dead: false, H, stun: 0, tele: 0, cd: rnd(.8, 2), kx: 0, kz: 0, dt: 0, gang: GANGS[gi][0], atk: 0, speed: rnd(3.2, 4.2), hitT: 0 })
}
function hurtEnemy(e, dmg, dx, dz, knock) {
  if (e.dead) return; e.hp -= dmg; e.stun = .3; e.kx = dx * knock; e.kz = dz * knock; e.hitT = .12; sfx.hit(); vib(12);
  popup('-' + dmg, e.x, 2.2, e.z, '#ffd23f');
  if (e.hp <= 0) { e.dead = true; e.dt = 0; pl.money += 80; pl.kills++; sfx.cash(); missionProgress('kill'); popup('+$80', e.x, 2.8, e.z, '#7dff7d') }
}
function updEnemy(e, dt) {
  e.px = e.x; e.pz = e.z;
  if (e.dead) { e.dt += dt; if (e.dt > 3) { scene.remove(e.H.g); e.gone = true } return }
  const dx = pl.x - e.x, dz = pl.z - e.z, d = Math.hypot(dx, dz);
  e.h = Math.atan2(dx, dz);
  if (e.stun > 0) e.stun -= dt;
  if (e.kx || e.kz) { e.x += e.kx * dt; e.z += e.kz * dt; e.kx *= Math.pow(.02, dt); e.kz *= Math.pow(.02, dt) }
  if (e.atk > 0) e.atk -= dt;
  if (e.hitT > 0) e.hitT -= dt;
  if (e.stun <= 0 && !pl.dead) {
    if (d > 1.9) { const sp = d > 9 ? e.speed * 1.35 : e.speed; e.x += dx / d * sp * dt; e.z += dz / d * sp * dt }
    e.cd -= dt;
    if (e.tele > 0) { e.tele -= dt; if (e.tele <= 0 && d < 2.3) landEnemyAttack(e) }
    else if (d < 2 && e.cd <= 0) { e.tele = .55; e.cd = rnd(1.4, 2.2); e.atk = .55 }
  }
  const r = resolve(e.x, e.z, .45); if (r) { e.x = r.x; e.z = r.z }
  if (d > 150) { scene.remove(e.H.g); e.gone = true }
}
function renderEnemy(e, alpha, t) {
  const x = lerp(e.px, e.x, alpha), z = lerp(e.pz, e.z, alpha);
  e.H.g.position.set(x, 0, z); e.H.g.rotation.y = e.h; e.H.g.rotation.x = e.dead ? Math.min(1.5, e.dt * 4) : 0;
  const d = Math.hypot(pl.x - x, pl.z - z);
  setPose(e.H, t + e.x, e.stun > 0 || e.dead ? 0 : (d > 1.9 ? 4 : 0), e.atk, e.tele > 0 && e.tele < .25);
  if (e.tele > 0) e.H.armR.rotation.x = -1.9;
  e.H.head.material.color.set(e.hitT > 0 ? '#ff6b6b' : '#c68863');
}
function landEnemyAttack(e) {
  if (pl.dead) return;
  const dx = pl.x - e.x, dz = pl.z - e.z, d = Math.hypot(dx, dz) || 1;
  if (pl.dodge > 0) { popup('ESQUIVA', pl.x, 2.4, pl.z, '#7fdcff'); return }
  if (pl.blocking && pl.blockT < .3) { // parry: bloquear justo al llegar el golpe
    sfx.parry(); vib(20); popup('¡PARRY!', e.x, 2.6, e.z, '#ffffff'); e.stun = 1.1; e.kx = -dx / d * 3; e.kz = -dz / d * 3; pl.money += 15; return
  }
  damage(pl.blocking ? 2 : 9); pl.hurtT = pl.blocking ? 0 : .3; e.atk = 0
}
function damage(d) {
  pl.hp -= d; sfx.hurt(); vib(30); pl.hurtT = .25; $('hurt').style.opacity = clamp(d / 12, .2, .9); setTimeout(() => $('hurt').style.opacity = 0, 160);
  if (pl.hp <= 0 && !pl.dead) { pl.dead = true; pl.deadT = 3.5; pl.hp = 0; $('wasted').style.display = 'flex'; if (pl.plane) exitVehicle(true) }
}

/* ---------- ataques ---------- */
const comboDmg = [10, 13, 18];
function attack(kind) {
  if (pl.cd > 0 || pl.dead || pl.car || pl.plane || pl.blocking) return;
  if (pl.comboT <= 0) pl.combo = 0;
  const dmg = kind === 'kick' ? 16 : comboDmg[pl.combo % 3];
  pl.cd = kind === 'kick' ? .6 : .34; pl.atk = .28; pl.comboT = 1; pl.combo++; pl.stam = Math.max(0, pl.stam - 6);
  if (kind === 'kick') sfx.kick(); else sfx.punch();
  const fx = Math.sin(pl.h), fz = Math.cos(pl.h);
  for (const e of enemies) {
    if (e.dead) continue; const dx = e.x - pl.x, dz = e.z - pl.z, d = Math.hypot(dx, dz); if (d > (kind === 'kick' ? 2.6 : 2.2) || d < .01) continue;
    if ((dx * fx + dz * fz) / d < .25) continue;
    hurtEnemy(e, dmg, dx / d, dz / d, kind === 'kick' ? 7 : 2.4);
  }
  if (!X.inside) for (const c of X.civs) { if (c.dead) continue; const dx = c.x - pl.x, dz = c.z - pl.z, d = Math.hypot(dx, dz); if (d < 2.2 && d > .01 && (dx * fx + dz * fz) / d > .25) { killCiv(c, true); panic(c, pl.x, pl.z) } }
  for (const b of X.bosses) if (!b.dead && Math.hypot(b.x - pl.x, b.z - pl.z) < 5.5) hitBoss(b, dmg * .6);
  if (pl.combo >= 3 && kind !== 'kick') { pl.combo = 0; popup('¡COMBO!', pl.x, 2.6, pl.z, '#ff8a00') }
}

/* ---------- pasos de simulación (60 Hz) ---------- */
function walk(dt) {
  const fx = Math.sin(VIEW.yaw), fz = Math.cos(VIEW.yaw), rx = -fz, rz = fx;
  const fwd = clamp((K.w ? 1 : 0) - (K.s ? 1 : 0) - JOY.y, -1, 1), str = clamp((K.d ? 1 : 0) - (K.a ? 1 : 0) + JOY.x, -1, 1);
  let dx = fx * fwd + rx * str, dz = fz * fwd + rz * str; const m = Math.hypot(dx, dz); if (m > 1) { dx /= m; dz /= m }
  const moving = m > .1, sprint = (!!K.shift || (m > .95 && JOY.y < -.9)) && moving && pl.stam > 4 && !pl.blocking;
  let spd = sprint ? 8.2 : 4.4; if (pl.blocking) spd = 1.6;
  // esquiva con impulso (i-frames 0.4 s)
  if (PR.space && pl.dodge <= 0 && pl.stam >= 20 && !pl.blocking) { pl.dodge = .4; pl.stam -= 20; const f = moving ? [dx, dz] : [fx, fz]; pl.dvx = f[0] * 10; pl.dvz = f[1] * 10; sfx.punch() }
  // salto con coyote time (0.12 s) y buffer (0.12 s)
  if (PR.x) pl.jbuf = .12;
  const grounded = pl.y <= 0 && pl.vy <= 0; if (grounded) pl.coyote = .12; else pl.coyote -= dt;
  if (pl.jbuf > 0) { pl.jbuf -= dt; if (pl.coyote > 0 && !pl.dodge) { pl.vy = 6.4; pl.coyote = 0; pl.jbuf = 0; sfx.ok() } }
  pl.vy -= 20 * dt; pl.y += pl.vy * dt; if (pl.y <= 0) { pl.y = 0; pl.vy = 0 }
  // aceleración y fricción separadas
  if (pl.dodge > 0) { pl.dodge -= dt; pl.vx = pl.dvx; pl.vz = pl.dvz }
  else {
    const tx = dx * spd, tz = dz * spd, k = moving ? (grounded ? 22 : 4) : (grounded ? 14 : 2);
    pl.vx += (tx - pl.vx) * Math.min(1, dt * k); pl.vz += (tz - pl.vz) * Math.min(1, dt * k);
    if (moving) { const target = Math.atan2(dx, dz); pl.h += angDiff(target, pl.h) * Math.min(1, dt * 12) }
  }
  pl.x += pl.vx * dt; pl.z += pl.vz * dt;
  const r = resolve(pl.x, pl.z, .4); if (r) { pl.x = r.x; pl.z = r.z }
  if (sprint) pl.stam = Math.max(0, pl.stam - 16 * dt); else pl.stam = Math.min(100, pl.stam + 14 * dt);
  pl.blocking = !!K.l && !pl.dead; if (pl.blocking) { pl.blockT += dt; pl.stam = Math.max(0, pl.stam - 6 * dt) } else pl.blockT = 0;
  if (pl.atk > 0) { let best = null, bd = 3; for (const e of enemies) { if (e.dead) continue; const d = Math.hypot(e.x - pl.x, e.z - pl.z); if (d < bd) { bd = d; best = e } } if (best) pl.h += angDiff(Math.atan2(best.x - pl.x, best.z - pl.z), pl.h) * .3 }
  pl.sprint = sprint; pl.moving = moving; pl.grounded = grounded;
}
function updCar(c, dt) {
  const inp = { throttle: (K.w ? 1 : 0) - (K.s ? 1 : 0), brake: !!K.ctrl, handbrake: !!K.space, steer: (K.a ? 1 : 0) - (K.d ? 1 : 0) - JOY.x };
  if (inp.throttle === 0 && JOY.y < -.1) inp.throttle = -JOY.y;
  simulateCar(c, dt, inp, (x, z, r) => resolve(x, z, r));
  if (c.damage > 0) { c.hp -= c.damage; sfx.crash(); popup('¡CHOQUE!', c.x, 2.2, c.z, '#ff7070'); vib(40); shake = Math.min(1, shake + c.impact / 20) }
  for (const e of enemies) { if (e.dead) continue; const sp = Math.hypot(c.vx, c.vz); if (sp < 5) continue; if (Math.hypot(e.x - c.x, e.z - c.z) < 2) hurtEnemy(e, Math.round(sp * 2), c.vx / sp, c.vz / sp, 8) }
  if (c.hp <= 0 && !c.smoked) { c.smoked = true; popup('¡DESTRUIDO!', c.x, 2.4, c.z, '#ff8a00'); sfx.crash(); exitVehicle(true) }
  pl.x = c.x; pl.z = c.z; pl.h = c.h; pl.vx = c.vx; pl.vz = c.vz;
}
function nearestCar(r) { let best = null, bd = r; for (const c of cars) { if (c.hp <= 0) continue; const d = Math.hypot(c.x - pl.x, c.z - pl.z); if (d < bd) { bd = d; best = c } } return best }
function exitVehicle(force) {
  if (pl.car) { const c = pl.car; pl.car = null; c.vx = c.vz = 0; c.yawRate = 0; pl.x = pl.px = c.x + Math.cos(c.h) * 2.2; pl.z = pl.pz = c.z - Math.sin(c.h) * 2.2; resolve(pl.x, pl.z, .4); pl.vx = pl.vz = 0 }
  if (pl.plane) { const p = planeM.userData; pl.plane = false; if (!force && p.v > 8) return; pl.x = pl.px = p.x + 4; pl.z = pl.pz = p.z; p.v = 0; p.vy = 0; p.y = 0; pl.vx = pl.vz = 0 }
}
function updPlane(dt) {
  const p = planeM.userData; p.px = p.x; p.pz = p.z; p.py = p.y; p.ph = p.h;
  const thr = (K.shift ? 1 : 0) - (K.ctrl ? 1 : 0);
  p.v = clamp(p.v + thr * 22 * dt - p.v * .04 * dt, 0, 88);
  const turn = (K.a ? 1 : 0) - (K.d ? 1 : 0) + JOY.x;
  p.h += clamp(turn, -1, 1) * (.5 + p.v / 300) * dt; p.roll += ((K.a ? .5 : 0) - (K.d ? .5 : 0) - p.roll) * Math.min(1, dt * 4);
  const pitchT = (K.w ? .4 : 0) - (K.s ? .3 : 0) - JOY.y * .4; p.pitch += (pitchT - p.pitch) * Math.min(1, dt * 2);
  const airborne = p.y > .05 || (p.v > 34 && p.pitch > .05);
  if (airborne) p.vy += (p.pitch * p.v * .9 - (p.v < 30 ? 9 : 2.6)) * dt; else p.vy = 0;
  const hs = p.v * Math.cos(p.pitch) * dt; p.x += Math.sin(p.h) * hs; p.z += Math.cos(p.h) * hs; p.y += p.vy * dt;
  if (p.y < 0) { if (p.vy < -7 && !p.crashed) { p.crashed = true; damage(200); popup('¡CRASH!', p.x, 3, p.z, '#ff4444'); sfx.crash() } p.y = 0; p.vy = 0; p.v *= .97 }
  if (p.y > 0 && p.v < 10) p.vy -= 3 * dt;
  if (p.y > 420) p.y = 420;
  const b = buildingAt(p.x, p.z); if (b && p.y < b.h + 1 && !p.crashed) { p.crashed = true; damage(200); popup('¡CRASH!', p.x, 3, p.z, '#ff4444'); sfx.crash(); p.v = 0 }
  pl.x = pl.px = p.x; pl.z = pl.pz = p.z; pl.h = p.h; if (p.y > 40 && !missionDone.fly) missionProgress('fly')
}
function renderPlane(alpha) {
  const p = planeM.userData, x = lerp(p.px, p.x, alpha), z = lerp(p.pz, p.z, alpha), y = lerp(p.py, p.y, alpha), h = angDiff(p.h, p.ph) * alpha + p.ph;
  planeM.position.set(x, y + 1.2, z); planeM.rotation.set(-p.pitch * .6, h, p.roll * 1.2);
}

/* ---------- sabotaje ---------- */
const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'], ARW = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
let hack = null;
function nearBox() { let best = null, bd = 3.2; for (const b of boxes) { if (b.done) continue; const d = Math.hypot(b.x - pl.x, b.z - pl.z); if (d < bd) { bd = d; best = b } } return best }
function startHack(b) { hack = { b, seq: [0, 1, 2, 3, 4].map(() => ARROWS[(Math.random() * 4) | 0]), i: 0, t: 7 }; $('hack').style.display = 'flex'; renderHack(); sfx.ok() }
function renderHack() { $('hseq').innerHTML = hack.seq.map((a, i) => `<span class="${i < hack.i ? 'ok' : i === hack.i ? 'cur' : ''}">${ARW[a]}</span>`).join(''); $('htime').textContent = Math.max(0, hack.t).toFixed(1) + ' s' }
function hackKey(key) {
  if (!hack || !ARROWS.includes(key)) return;
  if (key === hack.seq[hack.i]) { hack.i++; beep(700 + hack.i * 80, .06, 'square', .06); if (hack.i >= hack.seq.length) return hackDone(true); renderHack() }
  else hackDone(false)
}
function hackDone(ok) {
  const b = hack.b; hack = null; $('hack').style.display = 'none';
  if (ok) {
    b.done = true; b.led.material.color.set('#3cff6a'); pl.sab++; pl.money += 350; sfx.cash(); missionProgress('sab');
    for (const l of world.lamps) if (Math.hypot(l.x - b.x, l.z - b.z) < 90) l.on = false;
    toast('⚡ Caja sabotada: apagón en la zona · +$350');
  } else {
    sfx.bad(); toast('❌ Alarma: los pandilleros vienen');
    const p = spawnPos({ x: pl.x, z: pl.z }, 12, 22); if (p) for (let i = 0; i < 3; i++) makeEnemy(p.x + rnd(-3, 3), p.z + rnd(-3, 3));
  }
}

/* ---------- misiones ---------- */
const MISSIONS = [
  { id: 'sab', t: 'Sabotea 4 cajas eléctricas amarillas (E cerca de ellas)', n: 4 },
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

/* ---------- cámara (no atraviesa edificios) ---------- */
const camPos = new THREE.Vector3(), look = new THREE.Vector3(); let shake = 0, camInit = false;
function camClip(tx, ty, tz, cx, cz) {
  // acorta la distancia si la línea de visión entra en un edificio
  const dx = cx - tx, dz = cz - tz, L = Math.hypot(dx, dz); let f = 1;
  for (let s = .5; s < L; s += .5) { const x = tx + dx * s / L, z = tz + dz * s / L; if (buildingAt(x, z)) { f = Math.max(.15, (s - 1) / L); break } }
  return f
}
function updCam(dt, alpha) {
  const cine = CFG.cine === 1;
  let yaw = VIEW.yaw, dist = cine ? 8 : 6.5, height = 2.4, tgtY = 1.6;
  const px = lerp(pl.px, pl.x, alpha), pz = lerp(pl.pz, pl.z, alpha);
  if (pl.car) { yaw = pl.car.h; dist = cine ? 10 : 8.5; height = 3.2; tgtY = 1.2 }
  if (pl.plane) { yaw = planeM.userData.h; dist = 16; height = 5; tgtY = planeM.userData.y }
  const pitch = VIEW.pitch, cp = Math.cos(pitch), sp = Math.sin(pitch);
  const ty = (pl.plane ? planeM.userData.y : 0) + tgtY, tx = px, tz = pz;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const cx = tx - fx * dist * cp, cz = tz - fz * dist * cp, f = camClip(tx, ty, tz, cx, cz);
  const want = new THREE.Vector3(tx - fx * dist * cp * f, ty + height + dist * sp * .6 * f, tz - fz * dist * cp * f);
  if (!camInit) { camPos.copy(want); camInit = true }
  camPos.lerp(want, Math.min(1, dt * (cine ? 3 : 9)));
  shake *= Math.pow(.02, dt);
  const targetFov = cine ? 44 : 60; if (Math.abs(cam.fov - targetFov) > .01) { cam.fov += (targetFov - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix() }
  cam.position.copy(camPos); if (shake > .01) cam.position.add(new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(shake * .25));
  look.set(tx + fx * 4, ty + 1, tz + fz * 4); cam.lookAt(look);
}

/* ---------- ciclo día/noche, cielo y calidad ---------- */
let dayT = URLP.has('t') ? parseFloat(URLP.get('t')) : .5, dayAuto = !URLP.has('t'), nightF = 0, elev = 1;
const cTop = new THREE.Color(), cHor = new THREE.Color(), cGnd = new THREE.Color(), cA = new THREE.Color(), cNight = new THREE.Color('#05070f'), cNightH = new THREE.Color('#131a2e'), cSet = new THREE.Color('#ff9a5a'), cSetTop = new THREE.Color('#3a4f8a'), cDayTop = new THREE.Color('#4a8fd6'), cDayH = new THREE.Color('#bfe0f0');
function setDay(dt) {
  if (dayAuto) dayT = (dayT + dt / 600) % 1;
  elev = -Math.cos(2 * Math.PI * dayT);                     // -1 medianoche, 0 horizonte, 1 mediodía
  const dayF = clamp(elev * 2.2 + .15, 0, 1), sunset = clamp(1 - Math.abs(elev) * 4, 0, 1);
  nightF = 1 - clamp(elev * 3 + .4, 0, 1);
  // sol y ambiente
  const ang = 2 * Math.PI * dayT; sun.position.set(pl.x + Math.cos(ang) * 300, Math.max(40, elev * 400), pl.z + 150); sun.target.position.set(pl.x, 0, pl.z); sun.target.updateMatrixWorld();
  sun.intensity = 1.6 * dayF + .9 * nightF; sun.color.set(sunset > .05 ? '#ffb070' : nightF > .5 ? '#9fb8ff' : '#fff1d6');
  hemi.intensity = .5 + .85 * dayF;
  // cielo: día -> atardecer -> noche
  cTop.copy(cDayTop).lerp(cNight, nightF).lerp(cSetTop, sunset * .6);
  cHor.copy(cDayH).lerp(cNightH, nightF).lerp(cSet, sunset * .8);
  if (X.theme === 1) { cTop.lerp(new THREE.Color('#2a0a4a'), .5); cHor.lerp(new THREE.Color('#ff3fb0'), .3) } else if (X.theme === 2) { cHor.lerp(new THREE.Color('#ffb347'), .45); cTop.lerp(new THREE.Color('#5a2a4a'), .25) }
  cGnd.copy(cHor).multiplyScalar(.5);
  scene.fog.color.copy(cHor); scene.fog.near = 300 - nightF * 120;
  const pos = sky.geometry.attributes.position, col = sky.geometry.attributes.color;
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 1500; if (y >= 0) cA.copy(cHor).lerp(cTop, Math.pow(y, .55)); else cA.copy(cHor).lerp(cGnd, Math.min(1, -y * 3)); col.setXYZ(i, cA.r, cA.g, cA.b) }
  col.needsUpdate = true; sky.position.set(pl.x, 0, pl.z);
  // luces de noche: ventanas y farolas
  world.bmat.emissiveIntensity = nightF * 1.1;
  for (const l of world.lamps) l.m.emissiveIntensity = l.on ? nightF * 2.2 : 0;
  bloom.strength = .12 + nightF * .25;
}
function setLevel(newLevel) {
  level = newLevel; const q = QL[level];
  scene.fog.far = q.draw; setupShadows(); bloom.enabled = !!q.bloom; drs = 1; applyPixelRatio();
  $('lvl').textContent = (CFG.cine ? 'CINE 24 FPS · ' : '') + level.toUpperCase();
}
// Benchmark inicial (90 cuadros) para elegir calidad. Luego DRS: escala dinámica dentro del nivel.
let bench = [], avgMs = 16.7, drsT = 0;
function adaptive(ms, dt) {
  avgMs = avgMs * .95 + ms * .05;
  drsT += dt; if (drsT < .8) return; drsT = 0;
  const target = CFG.cine ? 41.6 : 16.7;
  if (avgMs > target * 1.15 && drs > .5) { drs = Math.max(.5, drs - .08); applyPixelRatio() }
  else if (avgMs < target * .8 && drs < 1) { drs = Math.min(1, drs + .04); applyPixelRatio() }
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
let curYaw = 0;
function hud(dt) {
  $('money').textContent = '$' + Math.round(pl.money).toLocaleString();
  $('hp').style.width = clamp(pl.hp, 0, 100) + '%'; $('st').style.width = clamp(pl.stam, 0, 100) + '%';
  $('mis').textContent = missionText();
  $('kills').textContent = '☠ ' + pl.kills + '  ⚡ ' + pl.sab;
  const b = nearBox(), c = !pl.car && !pl.plane ? nearestCar(4) : null;
  let pr = '';
  if (pl.car) pr = 'E: bajar del coche';
  else if (pl.plane) pr = planeM.userData.v < 8 && planeM.userData.y < 1 ? 'E: bajar de la avioneta' : '';
  else if (b) pr = 'E: sabotear caja';
  else if (c) pr = 'E: subir al coche';
  else if (Math.hypot(planeM.userData.x - pl.x, planeM.userData.z - pl.z) < 6) pr = 'E: subir a la avioneta';
  if (!pr || X.inside) pr = extraPrompt() || pr;
  $('prompt').textContent = pr; $('prompt').style.display = pr ? 'block' : 'none';
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').style.opacity = 0 }
  if (CFG.dbg) $('dbg').textContent = `${fpsNow.toFixed(0)} fps · ${avgMs.toFixed(1)} ms · ${level.toUpperCase()} · px ${pxScale.toFixed(2)} · ${CFG.cine ? 'cine 24' : '60 Hz'}`;
  drawMini();
}
let fpsNow = 60, fpsN = 0, fpsT = 0;

/* ---------- interacción ---------- */
function interact() {
  if (X.inside) { insideInteract(); return }
  if (pl.plane) { if (planeM.userData.v < 8 && planeM.userData.y < 1) { exitVehicle(false); toast('Bajaste de la avioneta') } return }
  if (pl.car) { const c = pl.car; pl.car = null; c.vx = c.vz = 0; pl.x = pl.px = c.x + Math.cos(c.h) * 2.2; pl.z = pl.pz = c.z - Math.sin(c.h) * 2.2; resolve(pl.x, pl.z, .4); sfx.ok(); return }
  if (extraInteract()) return;
  const b = nearBox(); if (b) { startHack(b); return }
  const p = planeM.userData; if (Math.hypot(p.x - pl.x, p.z - pl.z) < 6 && p.y < 1 && !p.crashed) { pl.plane = true; sfx.ok(); toast('Acelera con Shift · W/S sube y baja · A/D gira'); return }
  const c = nearestCar(3.2); if (c && c.hp > 0) { pl.car = c; pl.vx = pl.vz = 0; sfx.ok(); toast('Conduce: W acelera · S frena · Espacio freno de mano'); }
}
function respawn() {
  pl.dead = false; pl.hp = 100; pl.stam = 100; pl.money = Math.round(pl.money * .9); $('wasted').style.display = 'none';
  const sp = freeRoadNear(SPAWN[1], SPAWN[0]); pl.x = pl.px = sp.x; pl.z = pl.pz = sp.z; pl.car = null; pl.plane = false; pl.vx = pl.vz = 0; toast('Te levantas en el barrio · −10 % dinero', 2.4)
}

/* ---------- v11: caos (jefes, explosiones), civiles, interiores y portales ---------- */
const X = { bosses: [], civs: [], shots: [], fires: [], fxs: [], doors: [], portals: [], theme: 0, inside: null, robT: 0, robReg: null, portalCd: 0, sched: [] };
const OFF = 10000; // interiores a 10 km del mapa: la niebla y la cámara los ocultan del exterior
const DIFF = 1;
const debrisM = new THREE.InstancedMesh(new THREE.BoxGeometry(.35, .35, .35), new THREE.MeshLambertMaterial({ color: '#ffffff' }), 200);
debrisM.count = 0; debrisM.frustumCulled = false; scene.add(debrisM);
const dbs = [], _dm = new THREE.Matrix4(), _dp = new THREE.Vector3(), _dq = new THREE.Quaternion(), _ds = new THREE.Vector3(), _dc = new THREE.Color();
const SPH = new THREE.SphereGeometry(1, 10, 8), FIREG = new THREE.CircleGeometry(5, 14).rotateX(-Math.PI / 2);
function burst(x, y, z, n, col, spd = 9) { for (let i = 0; i < n; i++) { if (dbs.length >= 200) dbs.shift(); dbs.push({ x, y, z, vx: rnd(-spd, spd), vy: rnd(2, spd), vz: rnd(-spd, spd), life: rnd(.8, 2.2), c: col }) } }
function flash(x, y, z, r) { const m = new THREE.Mesh(SPH, new THREE.MeshBasicMaterial({ color: '#ffb040', transparent: true, opacity: .9, depthWrite: false })); m.position.set(x, y, z); m.scale.setScalar(r * .5); scene.add(m); X.fxs.push({ m, t: 0, r }) }
function updDebris(dt) {
  for (let i = dbs.length - 1; i >= 0; i--) { const d = dbs[i]; d.life -= dt; if (d.life <= 0) { dbs.splice(i, 1); continue } d.vy -= 18 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; if (d.y < .2) { d.y = .2; d.vy *= -.3; d.vx *= .6; d.vz *= .6 } }
  let n = 0; for (const d of dbs) { _dp.set(d.x, d.y, d.z); _ds.setScalar(.6 + Math.min(1, d.life)); _dm.compose(_dp, _dq, _ds); debrisM.setMatrixAt(n, _dm); debrisM.setColorAt(n, _dc.set(d.c)); n++ }
  debrisM.count = n; debrisM.instanceMatrix.needsUpdate = true; if (debrisM.instanceColor) debrisM.instanceColor.needsUpdate = true;
}
function updFx(dt) { for (let i = X.fxs.length - 1; i >= 0; i--) { const f = X.fxs[i]; f.t += dt; f.m.scale.setScalar(f.r * (.5 + f.t * 3)); f.m.material.opacity = Math.max(0, .9 - f.t * 2.4); if (f.t > .4) { scene.remove(f.m); X.fxs.splice(i, 1) } } }
// Explosión: daño por radio, civiles y pandilleros huyen, coches arden, farolas se rompen.
function explode(x, y, z, r, dmg, src) {
  flash(x, y, z, r); burst(x, y + .5, z, 40, '#ff8a2a', 12); burst(x, y, z, 14, '#444', 6); shake = Math.min(1.2, shake + r / 14); sfx.crash(); vib(35);
  const dp = Math.hypot(pl.x - x, pl.z - z); if (dp < r && !pl.car && !pl.plane) damage(dmg * (1 - dp / r) * (pl.blocking ? .3 : 1));
  for (const e of enemies) { if (e.dead) continue; const d = Math.hypot(e.x - x, e.z - z); if (d < r) hurtEnemy(e, Math.round(dmg * (1 - d / r) * .8) + 1, (e.x - x) / (d || 1), (e.z - z) / (d || 1), 6) }
  for (const c of X.civs) { if (c.dead) continue; const d = Math.hypot(c.x - x, c.z - z); if (d < r + 5) { if (d < r * .5) killCiv(c, false); else panic(c, x, z) } }
  for (const c of cars) { if (c.hp <= 0) continue; const d = Math.hypot(c.x - x, c.z - z); if (d < r + 2) { c.hp -= dmg * (1 - d / (r + 2)) * 1.4; c.vx += (c.x - x) / (d || 1) * 8; c.vz += (c.z - z) / (d || 1) * 8; if (c.hp <= 0) burst(c.x, 1.5, c.z, 25, '#222', 7) } }
  for (const l of world.lamps) if (l.on && Math.hypot(l.x - x, l.z - z) < r * 1.2) { l.on = false; burst(l.x, 6, l.z, 6, '#ffe9a8', 5) }
  if (src === 'boss') toast('💥 ¡Explosión!', 1);
}
function hitBoss(b, dmg) { if (b.dead) return; b.hp -= dmg; b.hit = .15; popup('-' + Math.round(dmg), b.x, b.y + 2, b.z, '#ff9a4a'); if (b.hp <= 0) killBoss(b) }
function killBoss(b) { b.dead = true; b.dt = 0; burst(b.x, b.y, b.z, 80, '#c050ff', 16); explode(b.x, b.y, b.z, b.kind === 'wither' ? 18 : 12, 60, 'boss'); pl.money += b.reward; sfx.cash(); toast('☠ ' + b.name + ' derrotado · +$' + b.reward, 2.6); missionProgress('boss') }

/* ---------- civiles (NPC con vida: caminan, huyen, reaccionan) ---------- */
const SHIRTS = ['#e63946', '#457b9d', '#f4a261', '#2a9d8f', '#e9c46a', '#9b5de5', '#f15bb5', '#eeeeee'];
function makeCiv(x, z) {
  const H = human(SHIRTS[(Math.random() * SHIRTS.length) | 0], '#2b3440', '#2a1d10', ['#e0a98a', '#c68863', '#8d5a3b', '#f1c9a5'][(Math.random() * 4) | 0]);
  H.g.traverse(o => { if (o.isMesh) o.castShadow = true }); H.g.position.set(x, 0, z); scene.add(H.g);
  X.civs.push({ x, z, px: x, pz: z, h: rnd(0, 6), H, hp: 30, state: 'walk', tgt: null, wait: rnd(0, 3), dead: false, dt: 0, fleeT: 0, fx: 0, fz: 0 })
}
function spawnCivs() { for (let i = 0, n = 0; i < 80 && n < 16; i++) { const p = spawnPos({ x: pl.x, z: pl.z }, 15, 150); if (p) { makeCiv(p.x, p.z); n++ } } }
function panic(c, sx, sz) {
  if (c.dead) return; c.state = 'flee'; c.fleeT = 4; const d = Math.hypot(c.x - sx, c.z - sz) || 1; c.fx = (c.x - sx) / d; c.fz = (c.z - sz) / d;
  if (Math.random() < .5) popup(['¡Ayuda!', '¡Corran!', '¡Llamen a la policía!'][(Math.random() * 3) | 0], c.x, 2.4, c.z, '#ffffff')
}
function killCiv(c, byPlayer) { if (c.dead) return; c.dead = true; c.dt = 0; if (byPlayer) { pl.money += 40; popup('+$40', c.x, 2.4, c.z, '#7dff7d') } sfx.hurt(); burst(c.x, 1, c.z, 10, '#8b0000', 4) }
function robCiv(c) { if (c.dead) return; const amt = Math.round(rnd(20, 80)); pl.money += amt; sfx.cash(); popup('+$' + amt, c.x, 2.4, c.z, '#7dff7d'); panic(c, pl.x, pl.z); toast('🫳 Le robaste a un vecino', 1.4) }
function nearCiv(r) { let best = null, bd = r; for (const c of X.civs) { if (c.dead) continue; const d = Math.hypot(c.x - pl.x, c.z - pl.z); if (d < bd) { bd = d; best = c } } return best }
function updCiv(c, dt) {
  c.px = c.x; c.pz = c.z;
  if (c.dead) { c.dt += dt; c.H.g.rotation.x = Math.min(1.5, c.dt * 4); if (c.dt > 20) { scene.remove(c.H.g); c.gone = true } return }
  const dpl = Math.hypot(pl.x - c.x, pl.z - c.z);
  if (c.state !== 'flee' && dpl < 5 && (pl.atk > 0 || (pl.car && Math.hypot(pl.car.vx, pl.car.vz) > 7))) panic(c, pl.x, pl.z);
  if (c.state === 'flee') { c.fleeT -= dt; c.x += c.fx * 5.5 * dt; c.z += c.fz * 5.5 * dt; c.h = Math.atan2(c.fx, c.fz); if (c.fleeT <= 0) { c.state = 'walk'; c.tgt = null } }
  else {
    if (!c.tgt) { if (c.wait > 0) c.wait -= dt; else { const p = spawnPos({ x: c.x, z: c.z }, 10, 70); if (p) c.tgt = p; else c.wait = 2 } }
    else { const dx = c.tgt.x - c.x, dz = c.tgt.z - c.z, d = Math.hypot(dx, dz); if (d < 1.2) { c.tgt = null; c.wait = rnd(2, 5) } else { c.x += dx / d * 1.4 * dt; c.z += dz / d * 1.4 * dt; c.h = Math.atan2(dx, dz) } }
    if (dpl < 6) c.h = angDiff(Math.atan2(pl.x - c.x, pl.z - c.z), c.h) * .05 + c.h;
  }
  const r = resolve(c.x, c.z, .4); if (r) { c.x = r.x; c.z = r.z; c.tgt = null }
  if (dpl > 170) { const p = spawnPos({ x: pl.x, z: pl.z }, 60, 120); if (p) { c.x = p.x; c.z = p.z; c.tgt = null; c.state = 'walk' } }
}
function renderCiv(c, alpha) {
  const x = lerp(c.px, c.x, alpha), z = lerp(c.pz, c.z, alpha); c.H.g.position.set(x, 0, z); c.H.g.rotation.y = c.h;
  if (!c.dead) setPose(c.H, performance.now() / 1000 + c.x, c.state === 'flee' ? 6 : 3, 0, false)
}

/* ---------- jefes invocables: Wither (3 cabezas, cráneos explosivos) y Dragón (bolas de fuego) ---------- */
function makeWither(x, z) {
  const g = new THREE.Group(), dk = mat('#1e1e24'), eye = new THREE.MeshBasicMaterial({ color: '#d070ff' });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 4, 1.6), dk); body.position.y = -1.5; g.add(body);
  const heads = []; for (const [hx, hy] of [[0, 1.4], [-2.2, .9], [2.2, .9]]) { const h = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), mat('#2a2a30')); h.position.set(hx, hy, 0); g.add(h); const e = new THREE.Mesh(new THREE.BoxGeometry(.9, .18, .05), eye); e.position.set(hx, hy + .1, .58); g.add(e); heads.push(h) }
  g.traverse(o => { if (o.isMesh) o.castShadow = true }); scene.add(g);
  const hp = Math.round(500 * DIFF);
  return { kind: 'wither', name: 'Wither', x, z, y: 16, hp, max: hp, reward: 1500, g, heads, cd: 1.5, t: 0, dead: false, dt: 0, hit: 0 }
}
function makeDragon(x, z) {
  const g = new THREE.Group(), sc = mat('#2a1a3a'), wing = mat('#3a1f55');
  for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(2.4 - i * .3, 1.2 - i * .1, 1.6), sc); s.position.z = -i * 1.6; g.add(s) }
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 2.2), sc); head.position.z = 2.2; g.add(head);
  const wl = new THREE.Mesh(new THREE.BoxGeometry(9, .15, 3), wing); wl.position.set(-4.5, .8, -2); g.add(wl); const wr = wl.clone(); wr.position.x = 4.5; g.add(wr);
  g.traverse(o => { if (o.isMesh) o.castShadow = true }); scene.add(g);
  const hp = Math.round(450 * DIFF);
  return { kind: 'dragon', name: 'Ender Dragon', x, z, y: 24, hp, max: hp, reward: 1200, g, wings: [wl, wr], cd: 2.4, t: 0, a: 0, cx: x, cz: z, dead: false, dt: 0, hit: 0 }
}
function summon(kind) {
  const cost = { wither: 400, dragon: 700, meteor: 200 }[kind];
  if (pl.money < cost) { toast('Te faltan $' + (cost - pl.money), 1.6); sfx.bad(); return }
  if (kind !== 'meteor' && X.bosses.some(b => b.kind === kind && !b.dead)) { toast('Ya hay uno', 1.2); return }
  if (X.inside) { toast('Sal primero del interior', 1.4); return }
  pl.money -= cost; beep(400, .3, 'triangle', .12, 1200);
  const f = pl.car ? [Math.sin(pl.car.h), Math.cos(pl.car.h)] : [Math.sin(VIEW.yaw), Math.cos(VIEW.yaw)];
  if (kind === 'wither') { const b = makeWither(pl.x + f[0] * 36, pl.z + f[1] * 36); X.bosses.push(b); toast('☠ ¡WITHER INVOCADO! Cuidado con los cráneos', 2.6) }
  else if (kind === 'dragon') { const b = makeDragon(pl.x + f[0] * 60, pl.z + f[1] * 60); X.bosses.push(b); toast('🐉 ¡ENDER DRAGON! Esquiva el fuego', 2.6) }
  else { for (let i = 0; i < 8; i++) X.sched.push({ t: i * .35, fn: () => meteorAt(pl.x + rnd(-30, 30), pl.z + rnd(-30, 30)) }); toast('☄ ¡Lluvia de meteoros!', 2) }
  burst(pl.x, 2, pl.z, 20, '#ffb040', 8);
}
function meteorAt(x, z) { shotSpawn({ kind: 'meteor', x, y: 60, z, vx: rnd(-3, 3), vy: -30, vz: rnd(-3, 3), life: 4, r: 8, dmg: 40, fire: true }) }
// Proyectil con gravedad: explota al tocar suelo, edificio, jugador o al agotar su vida.
function shotSpawn(s) {
  const geo = s.kind === 'meteor' ? new THREE.BoxGeometry(2.4, 2.4, 2.4) : s.kind === 'fire' ? new THREE.SphereGeometry(.7, 8, 6) : new THREE.BoxGeometry(.8, .8, .8);
  const col = s.kind === 'meteor' ? '#ff6a00' : s.kind === 'fire' ? '#ff8a2a' : '#c050ff';
  s.mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col })); scene.add(s.mesh); s.mesh.position.set(s.x, s.y, s.z); s.life = s.life || 5; X.shots.push(s)
}
function updShots(dt) {
  for (const s of X.shots) {
    if (s.dead) continue; if (s.delay > 0) { s.delay -= dt; continue }
    s.vy -= 9.8 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.life -= dt; s.mesh.position.set(s.x, s.y, s.z); s.mesh.rotation.x += dt * 5;
    const hitPl = !pl.car && !pl.plane && !pl.dead && Math.hypot(s.x - pl.x, s.z - pl.z) < 1 && s.y < 2.6;
    if (s.y <= .3 || s.life <= 0 || hitPl || (s.y < 12 && buildingAt(s.x, s.z))) { s.dead = true; scene.remove(s.mesh); explode(s.x, .5, s.z, s.r, s.dmg, 'shot'); if (s.fire) X.fires.push({ x: s.x, z: s.z, t: 4, m: null }) }
  }
  X.shots = X.shots.filter(s => !s.dead);
}
function updFires(dt) {
  for (let i = X.fires.length - 1; i >= 0; i--) {
    const f = X.fires[i]; f.t -= dt;
    if (!f.m) { f.m = new THREE.Mesh(FIREG, new THREE.MeshBasicMaterial({ color: '#ff7a1a', transparent: true, opacity: .55, depthWrite: false })); f.m.position.set(f.x, .05, f.z); scene.add(f.m) }
    f.m.material.opacity = .35 + .25 * Math.sin(performance.now() / 90);
    if (!pl.car && !pl.plane && !pl.dead && Math.hypot(pl.x - f.x, pl.z - f.z) < 5) damage(7 * dt);
    if (f.t <= 0) { scene.remove(f.m); X.fires.splice(i, 1) }
  }
}
function updBosses(dt) {
  for (const b of X.bosses) {
    if (b.dead) { b.dt += dt; b.g.rotation.x = Math.min(1.5, b.dt * 1.2); b.g.position.y -= dt * 4; if (b.dt > 4) { scene.remove(b.g); b.gone = true } continue }
    b.t += dt; b.hit = Math.max(0, b.hit - dt);
    if (b.kind === 'wither') {
      const dx = pl.x - b.x, dz = pl.z - b.z, d = Math.hypot(dx, dz) || 1;
      const sp = d > 30 ? 6 : d < 20 ? -4 : 0; b.x += dx / d * sp * dt; b.z += dz / d * sp * dt; b.y = 16 + Math.sin(b.t * 1.5) * 1.2;
      b.g.position.set(b.x, b.y, b.z); b.g.rotation.y = Math.atan2(dx, dz);
      b.heads.forEach((h, i) => h.rotation.y = Math.sin(b.t * 2 + i) * .5);
      b.cd -= dt; if (b.cd <= 0) { b.cd = b.hp < b.max / 2 ? 1.0 : 1.6; const T = 1.3, tx = pl.x + pl.vx * .5, tz = pl.z + pl.vz * .5;
        shotSpawn({ kind: 'skull', x: b.x, y: b.y, z: b.z, vx: (tx - b.x) / T, vy: (.5 - b.y) / T + 4.9 * T, vz: (tz - b.z) / T, life: 3, r: 7, dmg: 28, fire: false }) }
    } else {
      b.a += dt * .45; const R = 45, x = b.cx + Math.cos(b.a) * R, z = b.cz + Math.sin(b.a) * R; b.y = 24 + Math.sin(b.t * 1.2) * 2;
      b.g.rotation.y = Math.atan2(-Math.sin(b.a), Math.cos(b.a)) + Math.PI / 2; b.x = x; b.z = z; b.g.position.set(x, b.y, z);
      b.wings.forEach((w, i) => w.rotation.z = (i ? 1 : -1) * Math.sin(b.t * 4) * .6);
      b.cd -= dt; if (b.cd <= 0) { b.cd = 2.4; const T = 1.5, tx = pl.x + rnd(-3, 3), tz = pl.z + rnd(-3, 3);
        shotSpawn({ kind: 'fire', x, y: b.y, z, vx: (tx - x) / T, vy: (1 - b.y) / T + 4.9 * T, vz: (tz - z) / T, life: 3, r: 6, dmg: 22, fire: true }) }
    }
    if (b.hp < b.max * .5 && !b.enraged) { b.enraged = true; toast(b.name + ' está furioso', 1.6) }
  }
  X.bosses = X.bosses.filter(b => !b.gone);
}
function renderBosses() {
  for (const b of X.bosses) if (!b.dead) { b.g.visible = true; if (b.kind === 'wither') b.g.position.set(b.x, b.y, b.z); }
  $('bosses').innerHTML = X.bosses.filter(b => !b.dead).map(b => `<div>${b.name}</div><div class="bar"><i style="width:${Math.max(0, b.hp / b.max * 100).toFixed(0)}%"></i></div>`).join('');
}

/* ---------- portales a otros "mundos" (mismo mapa, ambiente distinto) ---------- */
const THEMES = [{ name: 'Barrio real', col: '#7ff0ff' }, { name: 'Neón nocturno', col: '#ff4fd8' }, { name: 'Atardecer dorado', col: '#ffb347' }];
function makePortals() {
  const pts = []; for (let i = 0; i < 3; i++) { const p = spawnPos({ x: pl.x, z: pl.z }, 120, 420); if (p) pts.push(p) }
  pts.forEach((p, i) => {
    const g = new THREE.Group(); const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, .28, 8, 28), new THREE.MeshBasicMaterial({ color: THEMES[i].col })); ring.position.y = 3; g.add(ring);
    g.position.set(p.x, 0, p.z); g.rotation.y = p.h; scene.add(g); X.portals.push({ x: p.x, z: p.z, g, ring, col: THEMES[i].col, to: (i + 1) % 3 })
  });
}
function updPortals(dt) {
  X.portalCd -= dt;
  for (const p of X.portals) { p.ring.rotation.z += dt * 1.5 }
  if (X.portalCd > 0 || pl.car || pl.plane || X.inside) return;
  for (const p of X.portals) if (Math.hypot(p.x - pl.x, p.z - pl.z) < 3.2) {
    const dst = X.portals[p.to]; pl.x = pl.px = dst.x + 2.5; pl.z = pl.pz = dst.z; pl.vx = pl.vz = 0; X.theme = p.to; X.portalCd = 3;
    flash(pl.x, 2, pl.z, 4); beep(600, .4, 'triangle', .12, 1200); toast('🌀 Mundo: ' + THEMES[X.theme].name, 2.2); break
  }
}
function nearPortal() { return X.portals.find(p => Math.hypot(p.x - pl.x, p.z - pl.z) < 3.2) }

/* ---------- interiores: tiendas (cajas registradoras) y casas (caja fuerte) ---------- */
function assignDoors() {
  X.doors = []; const cand = [];
  for (const b of world.blds) { const cx = (b.minx + b.maxx) / 2, cz = (b.minz + b.maxz) / 2, d = Math.hypot(cx - pl.x, cz - pl.z); if (d > 60 && d < 700 && b.h < 14) cand.push(b) }
  for (let i = 0; i < 26 && cand.length; i++) {
    const b = cand.splice((Math.random() * cand.length) | 0, 1)[0], cx = (b.minx + b.maxx) / 2, cz = (b.minz + b.maxz) / 2;
    let best = null, bd = 1e9; for (const r of world.roads) for (const q of r.pts) { const d = Math.hypot(q[0] - cx, q[1] - cz); if (d < bd) { bd = d; best = q } }
    if (!best) continue; const [qx, qz, dd] = closest(best[0], best[1], b.ring); if (dd > 10) continue;
    const nx = qx - cx, nz = qz - cz, L = Math.hypot(nx, nz) || 1; b.door = [qx, qz]; b.nrm = [nx / L, nz / L]; b.kind = X.doors.length < 13 ? 'shop' : 'house'; X.doors.push(b);
    const dm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, .2), new THREE.MeshBasicMaterial({ color: b.kind === 'shop' ? '#2fe38a' : '#ffd23f' }));
    dm.position.set(qx + b.nrm[0] * .4, 1.1, qz + b.nrm[1] * .4); dm.rotation.y = Math.atan2(b.nrm[0], b.nrm[1]); scene.add(dm); b.doorMesh = dm
  }
}
function nearDoor() { let best = null, bd = 2.8; for (const b of X.doors) { if (!b.door) continue; const d = Math.hypot(b.door[0] - pl.x, b.door[1] - pl.z); if (d < bd) { bd = d; best = b } } return best }
function rectRing(x0, z0, x1, z1) { return [[x0 + OFF, z0 + OFF], [x1 + OFF, z0 + OFF], [x1 + OFF, z1 + OFF], [x0 + OFF, z1 + OFF]] }
function mkBld(ring, h) { const b = { h, ring, minx: Infinity, maxx: -Infinity, minz: Infinity, maxz: -Infinity }; for (const [x, z] of ring) { b.minx = Math.min(b.minx, x); b.maxx = Math.max(b.maxx, x); b.minz = Math.min(b.minz, z); b.maxz = Math.max(b.maxz, z) } return b }
function buildInterior(b) {
  if (b.I) return b.I;
  const shop = b.kind === 'shop', w = shop ? 12 : 9, d = shop ? 9 : 8, t = .4, H = 3.2, g = new THREE.Group(); g.position.set(OFF, 0, OFF); g.visible = false; scene.add(g);
  const box = (x, y, z, sx, sy, sz, c, opt = {}) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), opt.emit ? new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: opt.emit }) : mat(c)); m.position.set(x, y, z); m.castShadow = !!opt.cast; m.receiveShadow = true; g.add(m); return m };
  box(0, -.1, 0, w, .2, d, '#8a7050'); box(0, H + .1, 0, w + .4, .2, d + .4, '#e8e4da', { cast: true }).visible = false; // techo oculto: la cámara entra a la sala
  for (const [x, z] of [[-3, 0], [3, 0]]) box(x, H - .05, z, 1.8, .08, 1.8, '#fff3d0', { emit: 1.6 }); // paneles de luz
  const walls = [[-w / 2 - t, d / 2, w / 2 + t, d / 2 + t], [-w / 2 - t, -d / 2 - t, w / 2 + t, -d / 2], [-w / 2 - t, -d / 2, -w / 2, d / 2], [w / 2, -d / 2, w / 2 + t, d / 2]];
  const blds = [];
  for (const [x0, z0, x1, z1] of walls) { box((x0 + x1) / 2, H / 2, (z0 + z1) / 2, x1 - x0, H, z1 - z0, '#c9bfa8', { cast: true }); blds.push(mkBld(rectRing(x0, z0, x1, z1), H)) }
  // mostrador y estanterías (sólidos)
  const regs = [];
  if (shop) {
    for (const z of [-3, 0, 3]) { box(-w / 2 + .6, 1.2, z, .6, 2.4, 1.6, '#6d4c30'); for (let k = 0; k < 3; k++) box(-w / 2 + .6, .5 + k * .8, z, .55, .3, 1.4, ['#e63946', '#2a9d8f', '#f4a261'][k]); blds.push(mkBld(rectRing(-w / 2 + .1, z - .8, -w / 2 + 1.1, z + .8), 2.4)) }
    for (const z of [-2.5, 2.5]) { box(w / 2 - 1.6, .55, z, 1.2, 1.1, 1.2, '#3a3a3a', { cast: true }); const scr = box(w / 2 - 1.6, 1.15, z, .5, .15, .2, '#7dff7d', { emit: 1.8 }); blds.push(mkBld(rectRing(w / 2 - 2.2, z - .6, w / 2 - 1, z + .6), 1.1)); regs.push({ x: OFF + w / 2 - 1.6, z: OFF + z, robbed: false, amt: [150, 300], mesh: scr, kind: 'caja' }) }
  } else {
    for (const z of [-2.5, 2.5]) { box(-w / 2 + .6, .5, z, .9, 1, .9, '#555', { cast: true }); const dot = box(-w / 2 + .6, 1.02, z, .3, .05, .3, '#ffd23f', { emit: 1.6 }); blds.push(mkBld(rectRing(-w / 2 + .15, z - .45, -w / 2 + 1.05, z + .45), 1)); regs.push({ x: OFF - w / 2 + .6, z: OFF + z, robbed: false, amt: [60, 180], mesh: dot, kind: 'caja fuerte' }) }
    box(w / 2 - .8, 1, 0, .8, 2, 2.2, '#8a5a2b', { cast: true }); blds.push(mkBld(rectRing(w / 2 - 1.2, -1.1, w / 2 - .4, 1.1), 2));
  }
  // puerta de salida (pared sur, dentro)
  box(0, 1.1, -d / 2 + .05, 1.2, 2.2, .1, '#2fa86a', { emit: 1.2 });
  const grid = new Map(); blds.forEach((bb, i) => { for (let gx = Math.floor(bb.minx / CELL); gx <= Math.floor(bb.maxx / CELL); gx++) for (let gz = Math.floor(bb.minz / CELL); gz <= Math.floor(bb.maxz / CELL); gz++) { const k = gx + ',' + gz; let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(i) } });
  // clientes / ocupantes dentro
  const clerks = []; for (let i = 0; i < (shop ? 2 : 1); i++) { const H2 = human('#2a2a2a', '#333', '#222', '#e0a98a'); H2.g.traverse(o => { if (o.isMesh) o.castShadow = true }); H2.g.position.set(OFF + rnd(-2, 2), 0, OFF + rnd(-2, 2)); g.add(H2.g); clerks.push({ x: OFF + rnd(-2, 2), z: OFF + rnd(-2, 2), px: 0, pz: 0, H: H2, tgt: null, wait: 0, flee: 0, fx: 0, fz: 0 }) }
  b.I = { group: g, blds, grid, w, d, regs, clerks, exit: [OFF, OFF - d / 2 + 1.3] };
  return b.I
}
function enterInterior(b) {
  if (X.inside) return; const I = buildInterior(b);
  X.inside = { b, I, savedBlds: world.blds, savedGrid: world.grid };
  I.group.visible = true; world.blds = I.blds; world.grid = I.grid;
  pl.x = pl.px = I.exit[0]; pl.z = pl.pz = I.exit[1] + 3.2; pl.vx = pl.vz = 0; pl.h = 0;
  toast(b.kind === 'shop' ? '🏪 Tienda 24/7 · E en la caja para robar' : '🏠 Casa · E en la caja fuerte para robar', 2.6);
}
function exitInterior() {
  const S = X.inside; if (!S) return; S.I.group.visible = false; world.blds = S.savedBlds; world.grid = S.savedGrid; X.inside = null;
  const b = S.b; pl.x = pl.px = b.door[0] + b.nrm[0] * 2; pl.z = pl.pz = b.door[1] + b.nrm[1] * 2; pl.vx = pl.vz = 0; resolve(pl.x, pl.z, .4);
  toast('Saliste', 1);
}
function updInside(dt) {
  const S = X.inside; if (!S) return; const I = S.I;
  for (const c of I.clerks) {
    c.px = c.x; c.pz = c.z; const dpl = Math.hypot(pl.x - c.x, pl.z - c.z);
    if (c.flee > 0) { c.flee -= dt; c.x += c.fx * 4 * dt; c.z += c.fz * 4 * dt }
    else if (dpl < 6 && X.robT > 0) { c.flee = 4; const d = dpl || 1; c.fx = (c.x - pl.x) / d; c.fz = (c.z - pl.z) / d }
    else { if (!c.tgt) { if (c.wait > 0) c.wait -= dt; else { c.tgt = { x: I.exit[0] + rnd(-4, 4), z: OFF + rnd(-2.5, 2.5) }; c.wait = 0 } } if (c.tgt) { const dx = c.tgt.x - c.x, dz = c.tgt.z - c.z, d = Math.hypot(dx, dz); if (d < .3) { c.tgt = null; c.wait = rnd(1, 3) } else { c.x += dx / d * 1.2 * dt; c.z += dz / d * 1.2 * dt } } }
    const r = resolve(c.x, c.z, .4); if (r) { c.x = r.x; c.z = r.z; c.tgt = null }
    c.H.g.position.set(c.x, 0, c.z); c.H.g.rotation.y = Math.atan2(pl.x - c.x, pl.z - c.z); setPose(c.H, performance.now() / 1000, c.flee > 0 ? 6 : 2, 0, false);
  }
  // robo en curso: hay que quedarse cerca de la caja
  if (X.robReg) { const r = X.robReg; if (Math.hypot(pl.x - r.x, pl.z - r.z) > 2.2 || r.robbed) { X.robReg = null; X.robT = 0; toast('Cancelaste el robo', 1.2) } else { X.robT -= dt; if (X.robT <= 0) finishRob(r) } }
}
function nearReg(r2) { if (!X.inside) return null; let best = null, bd = r2; for (const r of X.inside.I.regs) { const d = Math.hypot(r.x - pl.x, r.z - pl.z); if (d < bd) { bd = d; best = r } } return best }
function startRob(r) {
  if (r.robbed) { toast('Ya la vaciaron', 1.2); return }
  X.robReg = r; X.robT = 2.2; toast('🔒 Forzando ' + r.kind + '… quédate cerca (2 s)', 2); sfx.bad();
}
function finishRob(r) {
  const amt = Math.round(rnd(r.amt[0], r.amt[1])); r.robbed = true; X.robReg = null; X.robT = 0; pl.money += amt; sfx.cash(); r.mesh.material.color.set('#333'); r.mesh.material.emissive.set('#000');
  popup('+$' + amt, pl.x, 2.4, pl.z, '#7dff7d'); toast('💰 ¡Botín! +$' + amt + (r.kind === 'caja' ? ' · la alarma suena' : ''), 2.4);
  for (const c of X.inside.I.clerks) { c.flee = 5; const d = Math.hypot(c.x - pl.x, c.z - pl.z) || 1; c.fx = (c.x - pl.x) / d; c.fz = (c.z - pl.z) / d }
  if (X.inside.b.kind === 'shop') beep(900, .25, 'square', .08, 500);
}
function insideInteract() {
  const I = X.inside.I; if (Math.hypot(pl.x - I.exit[0], pl.z - I.exit[1]) < 2.4) { exitInterior(); return true }
  const r = nearReg(2.6); if (r) { startRob(r); return true }
  return false
}
function extraPrompt() {
  if (X.inside) { const I = X.inside.I; if (Math.hypot(pl.x - I.exit[0], pl.z - I.exit[1]) < 2.4) return 'E: salir'; const r = nearReg(2.6); if (r) return r.robbed ? 'Caja vacía' : 'E: robar ' + r.kind; return '' }
  const dr = nearDoor(); if (dr) return dr.kind === 'shop' ? 'E: entrar a la tienda' : 'E: entrar a la casa';
  const c = nearCiv(2.2); if (c) return 'E: robar a la persona'; return ''
}
function extraInteract() {
  if (X.inside) return insideInteract();
  const dr = nearDoor(); if (dr) { enterInterior(dr); return true }
  const c = nearCiv(2.2); if (c) { robCiv(c); return true }
  return false
}

/* ---------- pasos y bucle ---------- */
function spawnEnemies() { const n = enemies.filter(e => !e.dead && !e.gone).length; if (n < QL[level].enemies && Math.random() < .02) { const p = spawnPos({ x: pl.x, z: pl.z }, 45, 85); if (p) makeEnemy(p.x, p.z) } }
function simulate(dt) {
  pl.t += dt;
  if (pl.cd > 0) pl.cd -= dt; if (pl.atk > 0) pl.atk -= dt; if (pl.comboT > 0) pl.comboT -= dt; if (pl.hurtT > 0) pl.hurtT -= dt;
  pl.px = pl.x; pl.pz = pl.z; pl.ph = pl.h;
  if (PR.e && !pl.dead) { PR.e = false; interact() }
  if (pl.dead) { pl.deadT -= dt; if (pl.deadT <= 0) respawn() }
  else if (pl.plane) updPlane(dt)
  else if (pl.car) updCar(pl.car, dt)
  else {
    walk(dt);
    if (PR.j) attack('punch'); if (PR.k) attack('kick');
  }
  for (const c of cars) { c.px = c.x; c.pz = c.z; c.ph = c.h }
  if (hack) { hack.t -= dt; renderHack(); if (hack.t <= 0) hackDone(false) }
  if (!X.inside) {
    for (const e of enemies) updEnemy(e, dt);
    for (let i = enemies.length - 1; i >= 0; i--) if (enemies[i].gone) enemies.splice(i, 1);
    spawnEnemies();
    for (const c of X.civs) updCiv(c, dt);
    X.civs = X.civs.filter(c => !c.gone);
    updBosses(dt);
    updPortals(dt);
  } else updInside(dt);
  for (let i = X.sched.length - 1; i >= 0; i--) { const s = X.sched[i]; s.t -= dt; if (s.t <= 0) { s.fn(); X.sched.splice(i, 1) } }
  updShots(dt); updFires(dt); updFx(dt); updDebris(dt);
  for (const b of boxes) if (!b.done) { b.t += dt; b.led.material.color.set(Math.floor(b.t * 3) % 2 ? '#ff3030' : '#550000') }
  // las pulsaciones se consumen en el primer paso del cuadro (ver frame)
}
let lastMode = '';
function curMode() { return pl.car ? 'car' : pl.plane ? 'plane' : 'foot' }
function setCine(on) { CFG.cine = on ? 1 : 0; saveCfg(); document.body.classList.toggle('cine', !!on); setLevel(level); $('cineBtn').textContent = on ? '🎬 CINE ON' : '🎬 CINE 24' }
function wireSettings() {
  const q = $('qsel'); q.value = CFG.q; q.onchange = () => { CFG.q = q.value; saveCfg(); if (q.value !== 'auto') setLevel(q.value); else toast('Automática: se mide al recargar', 2) };
  const c = $('cinechk'); c.checked = !!CFG.cine; c.onchange = () => setCine(c.checked);
  $('cineBtn').onclick = () => { setCine(!CFG.cine); c.checked = !!CFG.cine };
  $('cineBtn').textContent = CFG.cine ? '🎬 CINE ON' : '🎬 CINE 24';
  const z = $('zurdo'); z.checked = !!CFG.zurdo; z.onchange = () => { CFG.zurdo = z.checked ? 1 : 0; saveCfg(); buildButtons(); lastMode = ''; };
  const v = $('vib'); v.checked = !!CFG.vib; v.onchange = () => { CFG.vib = v.checked ? 1 : 0; saveCfg() };
  const d = $('dbgchk'); d.checked = !!CFG.dbg; d.onchange = () => { CFG.dbg = d.checked ? 1 : 0; saveCfg(); document.body.classList.toggle('dbg', !!CFG.dbg) };
  $('settingsBtn').onclick = () => { const s = $('settings'); s.style.display = s.style.display === 'block' ? 'none' : 'block' };
  $('caosBtn').onclick = () => { const s = $('caos'); s.style.display = s.style.display === 'block' ? 'none' : 'block' };
  document.querySelectorAll('#caos [data-s]').forEach(b => b.onclick = () => { summon(b.dataset.s); $('caos').style.display = 'none' });
}
function renderFrame(alpha) {
  const mode = curMode(); if (mode !== lastMode) { lastMode = mode; showButtons(mode) }
  // interpolación visual entre dos pasos de física
  const px = lerp(pl.px, pl.x, alpha), pz = lerp(pl.pz, pl.z, alpha), ph = angDiff(pl.h, pl.ph) * alpha + pl.ph;
  model.g.visible = !pl.car && !pl.plane && !pl.dead;
  model.g.position.set(px, pl.y, pz); model.g.rotation.y = ph;
  setPose(model, pl.t, pl.moving && !pl.car ? (pl.sprint ? 8 : 4) : 0, pl.atk, pl.blocking);
  if (pl.atk > 0) model.armR.rotation.x = -1.6 * Math.sin(Math.PI * clamp(pl.atk / .28, 0, 1)) - .2;
  for (const c of cars) { const x = lerp(c.px, c.x, alpha), z = lerp(c.pz, c.z, alpha), h = angDiff(c.h, c.ph) * alpha + c.ph; c.mesh.position.set(x, 0, z); c.mesh.rotation.y = h; c.mesh.visible = c.hp > 0 }
  for (const e of enemies) if (!e.gone) renderEnemy(e, alpha, performance.now() / 1000);
  if (!X.inside) for (const c of X.civs) if (!c.gone) renderCiv(c, alpha);
  renderBosses();
  renderPlane(alpha);
  for (const l of world.lamps) if (!l.on) l.m.emissiveIntensity = 0;
  curYaw = pl.car ? pl.car.h : pl.plane ? planeM.userData.h : VIEW.yaw;
  updCam(lastDt, alpha); updPops(lastDt); hud(lastDt);
}
let last = performance.now(), acc = 0, lastDt = 1 / 60, lastRender = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (!started) return;
  let dt = (now - last) / 1000; last = now; if (dt > .25) dt = .25;
  lastDt = dt; fpsN++; fpsT += dt; if (fpsT >= 1) { fpsNow = fpsN / fpsT; fpsN = 0; fpsT = 0 }
  if (frames < 90) { bench.push(dt * 1000); if (frames === 89) finishBench() }
  frames++;
  adaptive(dt * 1000, dt);
  setDay(Math.min(dt, .05));
  // física a paso fijo: 60 Hz, máximo 6 pasos por cuadro (evita la espiral de muerte)
  acc += dt; let steps = 0; while (acc >= STEP && steps < 6) { simulate(STEP); acc -= STEP; steps++ } if (steps === 6) acc = 0;
  const alpha = acc / STEP;
  if (CFG.cine && now - lastRender < 1000 / CINE_FPS - 2) return; // cine: 24 fps de render, física sigue a 60 Hz
  lastRender = now;
  renderFrame(alpha);
  if (QL[level].bloom) composer.render(); else renderer.render(scene, cam);
  PR.j = PR.k = PR.space = PR.h = PR.e = PR.x = PR.shift = PR.ctrl = PR.l = false;
}
function finishBench() {
  const sorted = bench.slice(20).sort((a, b) => a - b), med = sorted[Math.floor(sorted.length / 2)];
  if (CFG.q === 'auto' && !URLP.get('q')) {
    let ch = med > 42 ? 'bajo' : med > 22 ? 'medio' : 'alto';
    if (CFG.cine) ch = 'alto';
    if (ch !== level) setLevel(ch);
    toast('Calidad elegida: ' + ch.toUpperCase() + ' (' + med.toFixed(1) + ' ms/cuadro)', 2.4);
  }
  window.__bajoBench = { medianMs: med, level };
}
let started = false;
// Autopruebas numéricas (consola y, con ?selftest, en pantalla)
function runSelfTests() {
  const out = [];
  const fall = fallTest(3); out.push({ name: 'caída desde 3 m: rebote < 0.5 m', ok: fall.peakAfter < .5, value: fall.peakAfter.toFixed(3) + ' m' });
  const cb = { x: 0, z: 0, h: 0, vx: 0, vz: 30, yawRate: 0, steer: 0 }; let t = 0;
  while (Math.hypot(cb.vx, cb.vz) > .5 && t < 15) { simulateCar(cb, STEP, { throttle: -1, steer: 0 }, null); t += STEP }
  const brakeDist = Math.hypot(cb.x, cb.z); out.push({ name: 'frenada 30 m/s: distancia 20–40 m', ok: brakeDist > 20 && brakeDist < 40, value: brakeDist.toFixed(1) + ' m' });
  // círculo a 15 m/s con radio objetivo 20 m
  const cc = { x: 0, z: 0, h: 0, vx: 0, vz: 15, yawRate: 0, steer: 0 }; const delta = Math.atan(CAR.L / 20), steerC = delta / lerp(.62, .13, 15 / 28), yr = []; let sumV = 0, nV = 0;
  for (let i = 0; i < 6 / STEP; i++) { simulateCar(cc, STEP, { throttle: .25, steer: clamp(steerC, -1, 1) }, null); if (i > 5 / STEP) { yr.push(cc.yawRate); sumV += Math.hypot(cc.vx, cc.vz); nV++ } }
  const yMean = yr.reduce((a, b) => a + b, 0) / yr.length, yStd = Math.sqrt(yr.reduce((a, b) => a + (b - yMean) ** 2, 0) / yr.length);
  const spd = sumV / nV, rad = spd / (Math.abs(yMean) || 1e-6);
  out.push({ name: 'círculo estable a 15 m/s: radio 16–24 m, sin giro descontrolado', ok: Number.isFinite(rad) && rad > 16 && rad < 24 && yStd / Math.abs(yMean) < .05, value: `radio ${rad.toFixed(1)} m · vel ${spd.toFixed(1)} m/s · var.yaw ${(100 * yStd / Math.abs(yMean)).toFixed(1)} %` });
  // choque contra muro en x=10: no atraviesa y hace daño
  const wall = (x, z, r) => (x + r <= 10 ? null : { x: 10 - r, z, nx: -1, nz: 0 });
  const cw = { x: 0, z: 0, h: Math.PI / 2, vx: 20, vz: 0, yawRate: 0, steer: 0 }; let maxX = -1e9, dmg = 0;
  for (let i = 0; i < 2 / STEP; i++) { simulateCar(cw, STEP, { throttle: 0, steer: 0 }, wall); maxX = Math.max(maxX, cw.x); dmg = Math.max(dmg, cw.damage || 0) }
  out.push({ name: 'choque a 20 m/s: no atraviesa muro y hace daño', ok: maxX <= 9.05 && dmg > 0, value: `x máx ${maxX.toFixed(2)} · daño ${dmg.toFixed(0)}` });
  // peatón a 5 m/s contra muro
  let px = 0; for (let i = 0; i < 2 / STEP; i++) { px += 5 * STEP; const r = wall(px, 0, .4); if (r) px = r.x }
  out.push({ name: 'peatón a 5 m/s no atraviesa muro', ok: px <= 9.61, value: 'x ' + px.toFixed(2) });
  console.log('SELFTEST', JSON.stringify(out));
  return out
}
fetch('mapa.json').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() }).then(m => {
  MAP = m; build(); setupWorld(); buildButtons(); wireSettings();
  setupShadows(); setDay(0); applyPixelRatio();
  if (CFG.cine === 1) document.body.classList.add('cine');
  setLevel(level);
  window.__bajo = { X, summon, enterInterior, explode, assignDoors, world, pl, enemies, boxes, cars, planeM, scene, MAP, simulateCar, CAR, setLevel, get level() { return level }, get frames() { return frames }, get drs() { return drs }, setCine: v => setCine(v) };
  $('loading').style.display = 'none'; started = true;
  toast('Bajo de Mena · pelea, coches, avioneta, sabotaje', 4);
  $('credit').textContent = m.attribution;
  const st = runSelfTests(); if (URLP.has('selftest')) { $('selftest').style.display = 'block'; $('selftest').textContent = st.map(s => (s.ok ? '✔ ' : '✘ ') + s.name + ' · ' + s.value).join('\n') }
  requestAnimationFrame(frame);
}).catch(e => { $('loading').textContent = 'No se pudo cargar el mapa (' + e.message + ')' });
