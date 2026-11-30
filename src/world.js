import { THREE, G, P, RW, SAVE, rng, hash, clamp, pick, rand, col } from './core.js';

/* ---------- constructor de geometría fusionada ---------- */
const FACES = [
  [[1, 0, 0], [[.5, -.5, -.5], [.5, .5, -.5], [.5, .5, .5], [.5, -.5, .5]]],
  [[-1, 0, 0], [[-.5, -.5, .5], [-.5, .5, .5], [-.5, .5, -.5], [-.5, -.5, -.5]]],
  [[0, 1, 0], [[-.5, .5, -.5], [-.5, .5, .5], [.5, .5, .5], [.5, .5, -.5]]],
  [[0, -1, 0], [[-.5, -.5, .5], [-.5, -.5, -.5], [.5, -.5, -.5], [.5, -.5, .5]]],
  [[0, 0, 1], [[-.5, -.5, .5], [.5, -.5, .5], [.5, .5, .5], [-.5, .5, .5]]],
  [[0, 0, -1], [[.5, -.5, -.5], [-.5, -.5, -.5], [-.5, .5, -.5], [.5, .5, -.5]]]
];
for (const f of FACES) { const n = f[0], c = f[1]; const a = c[0], b = c[1], d = c[2]; const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; const cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0) c.reverse() }
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
export class Builder {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.idx = [] }
  box(x, y, z, w, h, d, color, ry = 0, rx = 0, rz = 0) {
    const c = col(color); _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')); const base = this.pos.length / 3;
    let k = 0;
    for (const [n, cs] of FACES) {
      _v.set(n[0], n[1], n[2]).applyQuaternion(_q);
      for (const p of cs) { const vv = _v.clone(); const q = new THREE.Vector3(p[0] * w, p[1] * h, p[2] * d).applyQuaternion(_q); this.pos.push(q.x + x, q.y + y, q.z + z); this.nor.push(_v.x, _v.y, _v.z); this.col.push(c.r, c.g, c.b) }
      const o = base + k * 4; this.idx.push(o, o + 1, o + 2, o, o + 2, o + 3); k++
    }
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx.length > 65000 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1)); return new THREE.Mesh(g, mat)
  }
}

/* ---------- texturas de fachada ---------- */
function genTex(style) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const R = (a, b) => a + Math.random() * (b - a);
  const win = (x, y, w, h, dark, lit, p) => { g.fillStyle = Math.random() < p ? lit : dark; g.fillRect(x, y, w, h) };
  const walls = { glass: '#d6dde8', pastel: '#fff0f6', stucco: '#f0e0c0', blocks: '#cfcfcf', night: '#2b2f40', noir: '#8a929c' };
  g.fillStyle = walls[style] || '#ddd'; g.fillRect(0, 0, 128, 128);
  if (style === 'blocks') {
    for (let y = 0; y < 16; y++)for (let x = 0; x < 16; x++) { const v = 150 + Math.random() * 70 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x * 8, y * 8, 8, 8) }
    for (let i = 0; i < 4; i++) { const x = (i % 2) * 64 + 20, y = (i >> 1) * 64 + 20; g.fillStyle = '#3a4a66'; g.fillRect(x, y, 24, 24); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x, y, 24, 6) }
    g.fillStyle = '#cfcfcf'; g.fillRect(0, 0, 10, 10)
  } else {
    const dk = { glass: '#2a4663', pastel: '#2a6f97', stucco: '#4a3b2b', night: '#10131f', noir: '#202a36' }[style], lt = { glass: '#ffe9a0', pastel: '#8ff6ff', stucco: '#ffe0a0', night: '#7fe8ff', noir: '#ffd070' }[style], p = { glass: .25, pastel: .35, stucco: .1, night: .55, noir: .2 }[style];
    for (let i = 0; i < 2; i++)for (let j = 0; j < 2; j++) { const x = 14 + i * 64, y = 16 + j * 64; if (style === 'stucco') win(x + 6, y + 6, 30, 32, dk, lt, p); else win(x, y, 40, 40, dk, lt, p) }
    if (style === 'night') { g.fillStyle = '#ff2fd0'; g.fillRect(0, 60, 128, 3); g.fillStyle = '#2fe0ff'; g.fillRect(0, 124, 128, 3) }
    g.fillStyle = walls[style]; g.fillRect(0, 0, 10, 10)
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  if (style === 'blocks') { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter } else t.anisotropy = 4; return t
}
function buildingGeo(w, h, d, color) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, sc = [[d, h], [d, h], [0, 0], [0, 0], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) { const [a, b] = sc[f]; const su = Math.max(1, Math.round(a / 12)), sv = Math.max(1, Math.round(b / 8)); for (let i = 0; i < 4; i++) { const k = f * 4 + i; if (a) uv.setXY(k, uv.getX(k) * su, uv.getY(k) * sv); else uv.setXY(k, .03, .03) } }
  const c = col(color), arr = new Float32Array(24 * 3); for (let i = 0; i < 24; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b } g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return g
}

/* ---------- escena global ---------- */
export const W = { scene: null, matB: null, matS: null, matG: null, sky: null, hemi: null, sun: null, R: 3, queue: [] };
export function initWorld(scene) {
  W.scene = scene;
  W.matS = new THREE.MeshLambertMaterial({ vertexColors: true });
  W.matG = new THREE.MeshBasicMaterial({ vertexColors: true });
  W.hemi = new THREE.HemisphereLight('#fff', '#444', 1); scene.add(W.hemi);
  W.sun = new THREE.DirectionalLight('#fff', 1); scene.add(W.sun); scene.add(W.sun.target);
  const sg = new THREE.SphereGeometry(1500, 16, 12); const n = sg.attributes.position.count; sg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  W.sky = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); W.sky.renderOrder = -10; scene.add(W.sky);
}
export function applyTheme(key) {
  const T = THEMES_get(key); G.theme = T; SAVE.theme = key; const sc = W.scene;
  sc.fog = new THREE.FogExp2(col(T.fog).clone(), T.fogD); W.hemi.color.set(T.hemi[0]); W.hemi.groundColor.set(T.hemi[1]); W.hemi.intensity = T.hemiI;
  W.sun.color.set(T.sun); W.sun.intensity = T.sunI; W.sun.position.set(...T.sunDir.map(v => v * 200));
  const pa = W.sky.geometry.attributes.position, ca = W.sky.geometry.attributes.color, c0 = col(T.sky[0]), c1 = col(T.sky[1]), c2 = col(T.sky[2]), tmp = new THREE.Color();
  for (let i = 0; i < pa.count; i++) { const y = pa.getY(i) / 1500; if (y > 0) tmp.copy(c1).lerp(c0, Math.pow(y, .6)); else tmp.copy(c1).lerp(c2, Math.min(1, -y * 4 + .3)); ca.setXYZ(i, tmp.r, tmp.g, tmp.b) } ca.needsUpdate = true;
  if (W.matB) W.matB.dispose(); W.matB = new THREE.MeshLambertMaterial({ map: FAC[key] ? tex(FAC[key]) : genTex(T.tex), vertexColors: true }); WMAT = null;
  if (RUST.ok) RUST.ex.set_map(MAPID[key] ?? 0, SAVE.seed >>> 0);
  for (const k of [...G.chunks.keys()]) unloadChunk(k);
}
import { THEMES } from './core.js';
const THEMES_get = k => THEMES[k] || THEMES.gta6;

/* ---------- árboles y mobiliario ---------- */
function tree(S, kind, x, z, r) {
  if (kind === 'palm') {
    const h = 5 + r() * 3; let tx = x, tz = z; const lean = r() * 6.28; for (let i = 0; i < 4; i++) { S.box(tx, i * h / 4 + h / 8, tz, .55 - i * .06, h / 4 + .1, .55 - i * .06, '#8a6a43'); tx += Math.sin(lean) * .25; tz += Math.cos(lean) * .25 }
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; S.box(tx + Math.sin(a) * 1.5, h - .1, tz + Math.cos(a) * 1.5, .7, .14, 3.2, '#2e9e4b', a, .5) } S.box(tx, h + .2, tz, .8, .5, .8, '#256f3a')
  } else if (kind === 'cactus') { const h = 2.5 + r() * 2; S.box(x, h / 2, z, .8, h, .8, '#3f8f4a'); S.box(x + .8, h * .6, z, 1, .5, .5, '#3f8f4a'); S.box(x + 1.15, h * .6 + .6, z, .5, 1.2, .5, '#3f8f4a') }
  else if (kind === 'voxel') { S.box(x, 1.5, z, 1, 3, 1, '#6b4a2a'); S.box(x, 4.2, z, 3.4, 3, 3.4, '#2f8a2f'); S.box(x, 6.3, z, 2, 1.4, 2, '#3aa83a') }
  else if (kind === 'bare') { S.box(x, 2, z, .5, 4, .5, '#3a2f28'); S.box(x + .6, 3.6, z, 1.6, .25, .25, '#3a2f28', 0, 0, .5); S.box(x - .6, 3, z, 1.4, .25, .25, '#3a2f28', 0, 0, -.5) }
}

/* ---------- chunks ---------- */
const ckey = (cx, cz) => cx + ',' + cz;
const BANKN = 'Banco Central', STORES = ['Tienda 24h', 'Minimarket', 'Licorería', 'Tienda de armas', 'Gasolinera'];
function sh(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h }
function makeBuilding(ch, id, lx, lz, w, d, h, color, neon) {
  if (G.destroyed.has(id)) { addRubble(ch, lx, lz, w, d); return }
  const parcel = typeof ATLAS === 'undefined' ? null : ATLAS[[ch.cx,ch.cz]];
  if (parcel) {
    h = Math.max(4, parcel.lots[0][2] * 1.8);
    neon = parcel.area === 'vegas' || neon;
  }
  const hf = G.dmg.get(id) || 1, hp0 = 40 + h * 3;
  const m = new THREE.Mesh(buildingGeo(w, h, d, color), W.matB); m.scale.y = Math.max(.12, hf); m.position.set(lx, h * m.scale.y / 2, lz);
  if (neon) { const gm = new THREE.Mesh(new THREE.BoxGeometry(w + .4, .6, d + .4), new THREE.MeshBasicMaterial({ color: pick(['#ff2fd0', '#2fe0ff', '#ffe14a', '#7dff7d']) })); gm.position.y = h / 2 - .5; m.add(gm) }
  if (h > 35) { const an = new THREE.Mesh(new THREE.BoxGeometry(.3, 6, .3), new THREE.MeshBasicMaterial({ color: '#888' })); an.position.y = h / 2 + 3; m.add(an); const tip = new THREE.Mesh(new THREE.BoxGeometry(.6, .6, .6), new THREE.MeshBasicMaterial({ color: '#ff2020' })); tip.position.y = h / 2 + 6; m.add(tip) }
  const e = { id, mesh: m, x: lx, z: lz, hw: w / 2, hd: d / 2, h0: h, hf, hp: hp0 * hf, hp0, color, ch }; const hs = sh(id);
  if (h > 45 && hs % 6 === 0) { e.kind = 'bank'; e.name = BANKN } else if (h < 30 && w > 9 && hs % 5 === 0) { e.kind = 'store'; e.name = STORES[hs % STORES.length] }
  ch.group.add(m); ch.b.push(e)
}
/* ---------- planificador Rust (WebAssembly) + texturas CC0 ---------- */
export const RUST = { ok: false, ex: null };
export async function initRust() {
  try { const r = await fetch('core.wasm'); if (!r.ok) return; const { instance } = await WebAssembly.instantiate(await r.arrayBuffer(), {}); RUST.ex = instance.exports; RUST.ok = typeof RUST.ex.plan_chunk === 'function' && typeof RUST.ex.set_map === 'function' } catch (e) { RUST.ok = false }
}
export const rustReady = () => RUST.ok;
const MAPID = { mc: 0, vice: 1, sa: 2, gta6: 3, nfs: 3, noir: 3 };
const FAC = { vice: 'white_stucco', sa: 'white_stucco', gta6: 'concrete_tile_facade' };
const GROUNDT = ['leafy_grass', 'coast_sand_01', 'dirt', 'snow_01', 'concrete_pavement'];
const TL = new THREE.TextureLoader(), TX = {}, GM = {}; let WMAT = null;
export function tex(name) { if (!TX[name]) { const t = TL.load('tex/' + name + '.jpg'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; TX[name] = t } return TX[name] }
const shared = m => { m.userData.shared = true; return m };
function gmat(i) { return GM[i] || (GM[i] = shared(new THREE.MeshLambertMaterial({ map: tex(GROUNDT[i] || GROUNDT[0]) }))) }
function wmat() { return WMAT || (WMAT = shared(new THREE.MeshLambertMaterial({ color: '#2f7fd0' }))) }
function planeAt(x0, z0, size, y, rep) {
  const g = new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2).translate(x0 + size / 2, y, z0 + size / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rep, uv.getY(i) * rep); return g
}
const CITYK = [1, 8, 14, 15];
function genChunkPlan(cx, cz) {
  const ex = RUST.ex, key = ckey(cx, cz); ex.plan_chunk(cx, cz);
  const n = ex.out_len(), A = new Float32Array(ex.memory.buffer, ex.out_ptr(), n).slice();
  const kind = A[0], roads = A[1], ground = A[2], T = G.theme, ox = cx * P, oz = cz * P, r = rng((hash(cx, cz, SAVE.seed) * 4294967296) | 0);
  const S = new Builder(), Gl = new Builder(), grp = new THREE.Group(), ch = { key, cx, cz, kind, group: grp, b: [], meshes: [], rubble: [], props: [] };
  if (kind === 0 || kind === 10) grp.add(new THREE.Mesh(planeAt(ox, oz, P, -.6, 1), wmat()));
  else grp.add(new THREE.Mesh(planeAt(ox, oz, P, .01, 4), gmat(ground)));
  if (roads & 1) S.box(ox + P / 2, .03, oz + RW / 2, P, .06, RW, T.road);
  if (roads & 2) S.box(ox + RW / 2, .03, oz + P / 2, RW, .06, P, T.road);
  for (let t = RW + 1; t < P - 1; t += 6) { if (roads & 1) S.box(ox + t + 1.5, .07, oz + RW / 2, 3, .02, .3, T.line); if (roads & 2) S.box(ox + RW / 2, .07, oz + t + 1.5, .3, .02, 3, T.line) }
  if (CITYK.includes(kind)) S.box(ox + RW + (P - RW) / 2, .1, oz + RW + (P - RW) / 2, P - RW, .2, P - RW, T.walk);
  for (let i = 8; i + 9 < n; i += 10) {
    const t = A[i], x = A[i + 1], z = A[i + 2], w = A[i + 3], d = A[i + 4], h = A[i + 5], v = A[i + 6], rot = A[i + 7], c = A[i + 8], lot = A[i + 9];
    const pc = T.pal[Math.floor(c) % T.pal.length], uid = key + ',' + lot;
    if (t === 1) makeBuilding(ch, uid, x, z, w, d, h, pc, rot > .5);
    else if (t === 7) makeBuilding(ch, key + ',c' + i, x, z, w, d, h, pc, true);
    else if (t === 2) {
      const ww = rot > 1 ? d : w, dd = rot > 1 ? w : d; makeBuilding(ch, uid, x, z, ww, dd, h, pc, false);
      const b = ch.b[ch.b.length - 1];
      if (b && b.id === uid) { const roof = new THREE.Mesh(new THREE.BoxGeometry(ww * .92, .9, dd * .92), new THREE.MeshLambertMaterial({ color: '#7a3b2e' })); roof.position.y = b.h0 / 2 + .45; b.mesh.add(roof) }
    }
    else if (t === 3) { tree(S, T.tree, x, z, r); ch.props.push({ t: 'tree', x, z, cd: 0 }) }
    else if (t === 4) { S.box(x, 3.2, z, .22, 6.4, .22, '#555555'); Gl.box(x, 6.5, z, .9, .3, .9, '#fff4b8') }
    else if (t === 5) { makeBuilding(ch, key + ',m' + i, x, z, w, d, h, v > .5 ? '#e9eef5' : '#7a7e84', false); ch.props.push({ t: 'rock', x, z, cd: 0 }) }
    else if (t === 6) { S.box(x, 1.1, z, .12, 2.2, .12, '#eeeeee'); S.box(x, 2.3, z, 2.6, .25, 2.6, T.pal[Math.floor(v) % T.pal.length]) }
    else if (t === 9) { S.box(x, h / 2, z, w, h, d, '#b5a48a'); ch.props.push({ t: 'rock', x, z, cd: 0 }) }
    else if (t === 10) S.box(x, .3, z, .25, .25, .25, ['#ff5fa2', '#ffd23f', '#ffffff', '#b58cff'][Math.floor(v) % 4]);
    else if (t === 11) S.box(x, .14, z, w, .1, d, v > .5 ? '#e8c24a' : '#7fb04a');
    else if (t === 12) S.box(x, .13, z, w, .05, d, '#3a3a40');
  }
  const ms = S.mesh(W.matS), mg = Gl.mesh(W.matG); grp.add(ms, mg); ch.meshes.push(ms, mg);
  W.scene.add(grp); G.chunks.set(key, ch); return ch
}
export function genChunk(cx, cz) {
  if (!RUST.ok) return genChunkJS(cx, cz);
  try { return genChunkPlan(cx, cz) } catch (e) { console.warn('planificador Rust falló, uso JS', e); return genChunkJS(cx, cz) }
}

function genChunkJS(cx, cz) {
  const T = G.theme, key = ckey(cx, cz), r = rng((hash(cx, cz, SAVE.seed) * 4294967296) | 0);
  const S = new Builder(), Gl = new Builder(), ox = cx * P, oz = cz * P;
  const grp = new THREE.Group(), ch = { key, cx, cz, group: grp, b: [], meshes: [], rubble: [] };
  S.box(ox + P / 2, -.25, oz + P / 2, P, .5, P, T.ground);
  S.box(ox + RW / 2, .03, oz + P / 2, RW, .06, P, T.road);
  S.box(ox + RW + (P - RW) / 2, .03, oz + RW / 2, P - RW, .06, RW, T.road);
  for (let t = RW + 1; t < P - 1; t += 6) { S.box(ox + RW / 2, .07, oz + t + 1.5, .3, .02, 3, T.line); S.box(ox + t + 1.5, .07, oz + RW / 2, 3, .02, .3, T.line) }
  for (const sx of [-1, 1]) { S.box(ox + RW / 2 + sx * (RW / 2 - .15), .07, oz + P / 2, .15, .02, P - RW, '#ffffff'); S.box(ox + P / 2 + RW / 2, .07, oz + RW / 2 + sx * (RW / 2 - .15), P - RW, .02, .15, '#ffffff') }
  S.box(ox + RW + (P - RW) / 2, .1, oz + RW + (P - RW) / 2, P - RW, .2, P - RW, T.walk);
  const lots = [];
  if (r() < .12) lots.push([ox + RW + (P - RW) / 2, oz + RW + (P - RW) / 2, 34, 0]);
  else for (let i = 0; i < 2; i++)for (let j = 0; j < 2; j++)lots.push([ox + RW + 10.5 + i * 21, oz + RW + 10.5 + j * 21, 15, i * 2 + j + 1]);
  for (const [lx, lz, mw, li] of lots) {
    const id = cx + ',' + cz + ',' + li; if (r() > T.bP) { if (r() < .6) { S.box(lx, .22, lz, 17, .06, 17, '#4a9a42'); tree(S, T.tree === 'cactus' ? 'voxel' : T.tree, lx - 3, lz - 3, r); tree(S, T.tree === 'cactus' ? 'voxel' : T.tree, lx + 4, lz + 3, r) } continue }
    const w = Math.min(mw, T.wMin + r() * (T.wMax - T.wMin)), d = Math.min(mw, T.wMin + r() * (T.wMax - T.wMin)), h = T.hMin + r() * r() * (T.hMax - T.hMin), color = pick(T.pal);
    makeBuilding(ch, id, lx, lz, w, d, h, color, T.neon > 0 && r() < T.neon)
  }
  const ex = ox + RW + 1.6, ex1 = ox + P - 1.6, ez = oz + RW + 1.6, ez1 = oz + P - 1.6;
  for (let t = 0; t < 4; t++) { const a = ex + 4 + r() * (P - RW - 8); if (r() < T.treeP) tree(S, T.tree, a, ez, r); if (r() < T.treeP) tree(S, T.tree, ex1, ez + 4 + r() * (P - RW - 8), r); if (r() < T.treeP * .5) tree(S, T.tree, a, ez1, r) }
  for (const [px, pz] of [[ex, ez], [ex1, ez], [ex, ez1], [ex1, ez1], [ox + P / 2 + RW / 2, ez], [ex, oz + P / 2 + RW / 2]]) { S.box(px, 3.2, pz, .22, 6.4, .22, '#555'); Gl.box(px, 6.5, pz, .9, .3, .9, '#fff4b8') }
  const ms = S.mesh(W.matS), mg = Gl.mesh(W.matG); grp.add(ms); grp.add(mg); ch.meshes.push(ms, mg);
  W.scene.add(grp); G.chunks.set(key, ch); return ch
}
function addRubble(ch, x, z, w, d) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w * .8, 1.2, d * .8), new THREE.MeshLambertMaterial({ color: '#3a3532' })); m.position.set(x, .6, z); m.rotation.y = rand(0, 1); ch.group.add(m); ch.rubble.push(m)
}
export function unloadChunk(key) {
  const ch = G.chunks.get(key); if (!ch) return; W.scene.remove(ch.group);
  ch.group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.material !== W.matS && o.material !== W.matG && o.material !== W.matB && !o.material.userData.shared) o.material.dispose() } }); G.chunks.delete(key)
}
export function updateChunks(px, pz, budget = 2) {
  const cx0 = Math.floor(px / P), cz0 = Math.floor(pz / P), R = W.R; let made = 0; const need = [];
  for (let i = -R; i <= R; i++)for (let j = -R; j <= R; j++) { const k = ckey(cx0 + i, cz0 + j); if (!G.chunks.has(k)) need.push([i * i + j * j, cx0 + i, cz0 + j]) }
  need.sort((a, b) => a[0] - b[0]); for (const n of need) { if (made >= budget) break; genChunk(n[1], n[2]); made++ }
  for (const [k, ch] of G.chunks) if (Math.abs(ch.cx - cx0) > R + 1 || Math.abs(ch.cz - cz0) > R + 1) unloadChunk(k);
  return need.length - made
}
export function chunkAt(x, z) { return G.chunks.get(ckey(Math.floor(x / P), Math.floor(z / P))) }

/* ---------- colisiones y daño ---------- */
export function nearBuildings(x, z, r, fn) {
  const cx0 = Math.floor((x - r) / P), cx1 = Math.floor((x + r) / P), cz0 = Math.floor((z - r) / P), cz1 = Math.floor((z + r) / P);
  for (let i = cx0; i <= cx1; i++)for (let j = cz0; j <= cz1; j++) { const ch = G.chunks.get(ckey(i, j)); if (ch) for (const b of ch.b) fn(b) }
}
const _hit = { hit: false, dx: 0, dz: 0, nx: 0, nz: 0, b: null };
export function pushOut(x, z, r) {
  _hit.hit = false; let best = 0;
  nearBuildings(x, z, r + 1, b => {
    if (b.h0 * b.hf < 1.5) return; const qx = clamp(x, b.x - b.hw, b.x + b.hw), qz = clamp(z, b.z - b.hd, b.z + b.hd); let dx = x - qx, dz = z - qz, d = Math.hypot(dx, dz);
    if (d >= r) return; let nx, nz, pen;
    if (d < 1e-4) { const ex = b.hw - Math.abs(x - b.x), ez = b.hd - Math.abs(z - b.z); if (ex < ez) { nx = Math.sign(x - b.x) || 1; nz = 0; pen = ex + r } else { nz = Math.sign(z - b.z) || 1; nx = 0; pen = ez + r } } else { nx = dx / d; nz = dz / d; pen = r - d }
    if (pen > best) { best = pen; _hit.hit = true; _hit.dx = nx * pen; _hit.dz = nz * pen; _hit.nx = nx; _hit.nz = nz; _hit.b = b }
  });
  return _hit.hit ? _hit : null
}
export function buildingAtPoint(x, y, z) {
  let f = null; nearBuildings(x, z, 1, b => { if (Math.abs(x - b.x) < b.hw && Math.abs(z - b.z) < b.hd && y < b.h0 * b.hf && y > 0) f = b }); return f
}
export function damageBuilding(b, dmg, px, pz) {
  if (b.dead || dmg <= 0) return; b.hp -= dmg; const hf = b.hp / b.hp0; b.hf = Math.max(0, hf); G.dmg.set(b.id, b.hf);
  if (hf < .15) { destroyBuilding(b); return }
  b.mesh.scale.y = Math.max(.12, hf); b.mesh.position.y = b.h0 * b.mesh.scale.y / 2;
  if (G.hooks.debris) G.hooks.debris(b.x + rand(-b.hw, b.hw), b.h0 * hf, b.z + rand(-b.hd, b.hd), b.color, 4)
}
export function destroyBuilding(b) {
  if (b.dead) return; b.dead = true; const ch = b.ch; ch.group.remove(b.mesh); b.mesh.geometry.dispose(); const i = ch.b.indexOf(b); if (i >= 0) ch.b.splice(i, 1);
  G.destroyed.add(b.id); addRubble(ch, b.x, b.z, b.hw * 2, b.hd * 2);
  if (G.hooks.debris) { for (let k = 0; k < 4; k++)G.hooks.debris(b.x + rand(-b.hw, b.hw), rand(1, b.h0 * b.hf), b.z + rand(-b.hd, b.hd), b.color, 6); G.hooks.dust(b.x, 2, b.z, b.hw + 4) }
  if (G.hooks.bdestroy) G.hooks.bdestroy(b)
}
export function worldReady() { return G.chunks.size }
