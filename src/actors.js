import { THREE, G, P, RW, SAVE, rand, ri, clamp, lerp, pick, col, sfx, engineSnd, engineOff } from './core.js';
import { People } from './people.js';
import { pushOut, nearBuildings, damageBuilding, buildingAtPoint, chunkAt, W as W_ } from './world.js';

export const A = { scene: null, wrecks: [], skidT: 0 };
const GEO = {}, MATS = {}, BM = {};
const bx = (w, h, d) => { const k = w + '_' + h + '_' + d; return GEO[k] || (GEO[k] = new THREE.BoxGeometry(w, h, d)) };
const mat = c => MATS[c] || (MATS[c] = new THREE.MeshLambertMaterial({ color: c }));
const bmat = c => BM[c] || (BM[c] = new THREE.MeshBasicMaterial({ color: c }));
function part(parent, w, h, d, c, x, y, z, basic) { const m = new THREE.Mesh(bx(w, h, d), basic ? bmat(c) : mat(c)); m.position.set(x, y, z); parent.add(m); return m }
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832; return d };

/* ---------- partículas ---------- */
class Pool {
  constructor(n, geo, material) { this.n = n; this.m = new THREE.InstancedMesh(geo, material, n); this.m.frustumCulled = false; this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.m.count = 0; this.a = []; this.d = new THREE.Object3D(); this.m.setColorAt(0, col('#fff')) }
  add(p) { if (this.a.length < this.n) this.a.push(p); else this.a[Math.floor(Math.random() * this.n)] = p }
  update(dt) {
    const a = this.a, d = this.d, m = this.m; let i = 0;
    for (let k = 0; k < a.length; k++) {
      const p = a[k]; p.life -= dt; if (p.life <= 0) continue;
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.floor && p.y < p.s * .5) { p.y = p.s * .5; p.vy *= -.35; p.vx *= .75; p.vz *= .75 }
      const k2 = p.life / p.m, s = p.s * (p.grow ? 1 + (1 - k2) * p.grow : p.shr ? k2 : 1);
      d.position.set(p.x, p.y, p.z); d.scale.setScalar(Math.max(.01, s)); if (p.rot !== undefined) { d.rotation.set(p.rot, p.rot * 1.3, p.rot * .7); p.rot += dt * 4 } else d.rotation.set(0, p.rotY || 0, 0); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, p.c); a[i] = p; i++
    }
    a.length = i; m.count = i; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true
  }
}
let debris, fxp, skids, flashes = [];
export function initActors(scene) {
  A.scene = scene;
  debris = new Pool(500, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: '#fff' }));
  fxp = new Pool(1400, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#fff' }));
  skids = new Pool(700, new THREE.PlaneGeometry(.45, .6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#111', transparent: true, opacity: .6, depthWrite: false }));
  scene.add(debris.m, fxp.m, skids.m);
  for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffb040', transparent: true, depthWrite: false })); m.visible = false; scene.add(m); flashes.push({ m, t: 0, r: 1 }) }
  G.hooks.debris = (x, y, z, c, n) => FX.debris(x, y, z, c, n); G.hooks.dust = (x, y, z, r) => FX.puff(x, y, z, 14, 'smoke', r * 1.2);
}
const FC = { fire: ['#ffe066', '#ff8a00', '#ff3b00'], smoke: ['#444', '#555', '#333'], spark: ['#fff2a0'], purple: ['#c050ff', '#8a2be2'], blue: ['#7fd0ff', '#4aa0ff'], green: ['#5f5', '#2c2'] };
export const FX = {
  puff(x, y, z, n, kind = 'fire', spd = 5) { for (let i = 0; i < n; i++) { const a = rand(0, 6.28), s = rand(.2, 1) * spd, up = kind === 'smoke' ? rand(.5, 2) : rand(.5, 1.5) * spd * .5; fxp.add({ x, y, z, vx: Math.cos(a) * s, vy: up, vz: Math.sin(a) * s, g: kind === 'spark' ? 12 : -1, s: kind === 'smoke' ? rand(1.5, 3.5) : kind === 'spark' ? .2 : rand(.8, 2.2), c: col(pick(FC[kind] || FC.fire)), life: rand(.5, 1.3), m: 1.3, grow: kind === 'smoke' ? 1.5 : 0, shr: kind !== 'smoke' }) } },
  debris(x, y, z, c, n = 3) { for (let i = 0; i < n; i++) debris.add({ x, y, z, vx: rand(-7, 7), vy: rand(4, 14), vz: rand(-7, 7), g: 22, s: rand(.4, 1.3), c: col(c), life: rand(3, 6), m: 6, floor: 1, rot: rand(0, 6) }) },
  skid(x, z, h) { skids.add({ x, y: .09, z, vx: 0, vy: 0, vz: 0, g: 0, s: 1, c: col('#111'), life: 14, m: 14, rotY: h }) },
  flash(x, y, z, r) { const f = flashes.find(f => f.t <= 0) || flashes[0]; f.t = .35; f.r = r; f.m.position.set(x, y, z); f.m.visible = true }
};
export function updateFx(dt) {
  debris.update(dt); fxp.update(dt); skids.update(dt);
  for (const f of flashes) if (f.t > 0) { f.t -= dt; const k = 1 - f.t / .35; f.m.scale.setScalar(f.r * (.3 + k * .9)); f.m.material.opacity = Math.max(0, .85 * (1 - k)); if (f.t <= 0) f.m.visible = false }
}

/* ---------- explosión ---------- */
export function explode(x, y, z, r, pow, team = 'p') {
  const pl = G.player; const dp = Math.hypot(pl.x - x, pl.z - z);
  G.shake = Math.min(2, G.shake + r / 12 * clamp(1 - dp / 120, .1, 1)); sfx('boom', clamp(1 - dp / 150, 0, 1) * Math.min(1.2, r / 8));
  FX.flash(x, y, z, r * .8); FX.puff(x, y, z, Math.min(40, 10 + r * 2), 'fire', r * 1.4); FX.puff(x, y, z, 14, 'smoke', r * .6); FX.puff(x, y, z, 12, 'spark', r * 2.5);
  nearBuildings(x, z, r + 30, b => { const dx = Math.max(Math.abs(x - b.x) - b.hw, 0), dz = Math.max(Math.abs(z - b.z) - b.hd, 0), dd = Math.hypot(dx, dz); if (dd < r && !b.dead) { const hy = b.h0 * b.hf; damageBuilding(b, pow * (1 - dd / r) * (y < hy + 6 ? 1 : .25)) } });
  for (const v of G.vehicles) { if (v.dead) continue; const d = Math.hypot(v.x - x, v.z - z); if (d < r + 2) { const k = 1 - d / (r + 2); v.hurt(pow * k * 1.1, team); const dd = d || 1; v.vx += (v.x - x) / dd * k * 22; v.vz += (v.z - z) / dd * k * 22; v.vy = Math.max(v.vy, k * 9) } }
  for (const p of G.peds) { if (p.dead) continue; const d = Math.hypot(p.x - x, p.z - z); if (d < r + 1) { p.hurt(pow * (1 - d / (r + 1)) * 1.6, { x: (p.x - x) / (d || 1), z: (p.z - z) / (d || 1) }, team); p.remember('vi una explosión enorme') } else if (d < 45) p.scare(x, z) }
  for (const b of G.bosses) { if (b.dead) continue; const d = Math.hypot(b.x - x, b.z - z); if (d < r + b.rad) { if (b.kind === 'creeper') b.fuse = Math.min(b.fuse < 0 ? .25 : b.fuse, .25); if (team !== 'foe') b.hurt(pow * (1 - d / (r + b.rad)) * .8) } }
  if (dp < r + 1) { let d = pow * (1 - dp / (r + 1)) * (team === 'p' ? .2 : .7); if (d > 1) pl.hurt(d) }
  if (team === 'p') G.heat += 6
}

/* ---------- modelos ---------- */
export function makeHuman(o) {
  const g = new THREE.Group(), u = {}; const pv = (x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); g.add(p); return p };
  u.legL = pv(-.14, .9); u.legR = pv(.14, .9); for (const l of [u.legL, u.legR]) { part(l, .24, .8, .26, o.pants, 0, -.4, 0); part(l, .26, .12, .34, o.shoe || '#eee', 0, -.86, .04) }
  part(g, .56, .7, .3, o.shirt, 0, 1.25, 0);
  u.armL = pv(-.4, 1.55); u.armR = pv(.4, 1.55); for (const a of [u.armL, u.armR]) { part(a, .2, .7, .22, o.sleeve || o.shirt, 0, -.33, 0); part(a, .2, .16, .22, o.skin, 0, -.74, 0) }
  u.head = new THREE.Group(); u.head.position.set(0, 1.75, 0); g.add(u.head); part(u.head, .38, .38, .36, o.skin, 0, 0, 0); part(u.head, .42, .14, .4, o.hair, 0, .22, 0); part(u.head, .07, .07, .02, '#111', -.09, .03, .19); part(u.head, .07, .07, .02, '#111', .09, .03, .19);
  if (o.hero) {
    part(u.head, .46, .2, .44, '#22d3ee', 0, .3, 0, 1); part(u.head, .12, .3, .44, '#22d3ee', -.24, .15, 0, 1); part(u.head, .12, .3, .44, '#22d3ee', .24, .15, 0, 1);
    part(g, .52, .06, .34, '#ffd23f', 0, 1.5, 0, 1); part(g, .14, .14, .04, '#ffd23f', 0, 1.22, .17, 1);
    part(u.armL, .04, .7, .24, '#d4141c', -.1, -.33, 0); part(u.armR, .04, .7, .24, '#d4141c', .1, -.33, 0); part(g, .06, .7, .32, '#d4141c', -.28, 1.25, 0); part(g, .06, .7, .32, '#d4141c', .28, 1.25, 0);
    part(u.armL, .22, .08, .24, '#ffd23f', 0, -.7, 0, 1); part(u.armR, .22, .08, .24, '#ffd23f', 0, -.7, 0, 1)
  }
  if (o.bandana) part(u.head, .4, .1, .38, '#c1121f', 0, .1, 0);
  { // piel con poros + pelo de mechones (people.js)
    const skHex = '#' + new THREE.Color(o.skin).getHexString(), skM = People.skinMaterial(skHex), skOld = mat(o.skin), hOld = mat(o.hair);
    g.traverse(m => { if (m.isMesh && m.material === skOld) m.material = skM });
    if (!o.hero) {
      u.head.children.forEach(m => { if (m.isMesh && m.material === hOld && m.position.y > .2) m.visible = false });
      const hr = People.makeHair({ style: People.STYLES[(parseInt(skHex.slice(1), 16) + (parseInt(String(o.hair).slice(1), 16) | 0)) % 5], hair_col: '#' + new THREE.Color(o.hair).getHexString(), hair_len: .35 + ((parseInt(String(o.hair).slice(1), 16) | 0) % 7) / 12, seed: parseInt(String(o.hair).slice(1), 16) | 0 });
      hr.scale.setScalar(.88); hr.rotation.y = Math.PI; u.head.add(hr)
    }
  }
  u.g = g; return u
}
export function animHuman(u, t, sp, aim) { const s = Math.sin(t * 9) * sp * .9; u.legL.rotation.x = s; u.legR.rotation.x = -s; u.armL.rotation.x = -s * .8; u.armR.rotation.x = aim ? -1.5 : s * .8 }

export const VT = {
  sport: { n: 'Sport GT', top: 56, acc: 26, grip: 6.5, steer: 2.5, hp: 110, len: 4.4, w: 1.9, col: '#e11d48', price: 0, m: 1 },
  muscle: { n: 'Muscle V8', top: 50, acc: 29, grip: 5, steer: 2.1, hp: 150, len: 4.9, w: 2, col: '#f59e0b', price: 1500, m: 1.3 },
  truck: { n: 'Camión', top: 34, acc: 13, grip: 6, steer: 1.5, hp: 300, len: 6.4, w: 2.5, col: '#2563eb', price: 2500, m: 3 },
  hyper: { n: 'Hypercar', top: 74, acc: 36, grip: 7.5, steer: 2.7, hp: 90, len: 4.4, w: 2, col: '#22d3ee', price: 9000, m: 1 },
  tank: { n: 'Tanque', top: 20, acc: 10, grip: 12, steer: 1.3, hp: 900, len: 6, w: 3.2, col: '#4b5d3a', price: 12000, m: 8, tank: 1 },
  police: { n: 'Policía', top: 55, acc: 28, grip: 6, steer: 2.4, hp: 130, len: 4.6, w: 1.9, col: '#f5f5f5', price: 0, m: 1.1 },
  sedan: { n: 'Sedán', top: 30, acc: 14, grip: 6, steer: 2, hp: 80, len: 4.5, w: 1.9, col: '#888', price: 0, m: 1 },
  van: { n: 'Furgón', top: 28, acc: 12, grip: 6, steer: 1.8, hp: 120, len: 5.2, w: 2.1, col: '#ddd', price: 0, m: 1.6 }
};
const WG = new THREE.CylinderGeometry(.4, .4, .3, 10).rotateZ(Math.PI / 2), WM = new THREE.MeshLambertMaterial({ color: '#151515' });
function carModel(type, color) {
  const S = VT[type], L = S.len, W = S.w, g = new THREE.Group(), body = new THREE.Group(); g.add(body); const u = { g, body, wheels: [], front: [], sir: null };
  const glass = '#1b2433';
  if (S.tank) {
    part(body, W * .8, .9, L, color, 0, .9, 0); for (const s of [-1, 1]) part(body, .9, .9, L, '#222', s * (W / 2 - .45), .5, 0);
    u.turret = new THREE.Group(); u.turret.position.set(0, 1.55, -.3); body.add(u.turret); part(u.turret, W * .6, .6, W * .8, color, 0, 0, 0); part(u.turret, .32, .32, 3.4, '#333', 0, .1, 2.2)
  } else {
    if (type === 'truck') { part(body, W, 1.1, L * .3, color, 0, 1.2, L * .35); part(body, W * .96, .5, .1, glass, 0, 1.55, L * .5); part(body, W, 1.9, L * .62, '#d8d8d8', 0, 1.5, -L * .14); part(body, W, .5, L, '#222', 0, .45, 0) }
    else if (type === 'van') { part(body, W, 1.9, L, color, 0, 1.45, 0); part(body, W * .96, .6, .1, glass, 0, 1.9, L * .5); part(body, W, .4, L, '#222', 0, .5, 0) }
    else {
      part(body, W, .65, L, color, 0, .7, 0); part(body, W * .88, .55, L * .4, glass, 0, 1.25, -L * .05); part(body, W * .86, .08, L * .36, color, 0, 1.56, -L * .05);
      if (type === 'sport' || type === 'hyper') part(body, W * .9, .08, .5, color, 0, 1.25, -L * .47); if (type === 'muscle') part(body, .6, .15, 1.2, '#222', 0, 1.05, L * .22);
      part(body, .3, .12, .06, '#fff6c8', -W * .32, .78, L / 2, 1); part(body, .3, .12, .06, '#fff6c8', W * .32, .78, L / 2, 1); part(body, .3, .12, .06, '#ff2020', -W * .32, .78, -L / 2, 1); part(body, .3, .12, .06, '#ff2020', W * .32, .78, -L / 2, 1)
    }
    if (type === 'police') { part(body, W + .02, .3, L * .4, '#111', 0, .65, 0); const a = new THREE.Mesh(bx(.5, .18, .3), new THREE.MeshBasicMaterial({ color: '#f00' })), b = new THREE.Mesh(bx(.5, .18, .3), new THREE.MeshBasicMaterial({ color: '#00f' })); a.position.set(-.35, 1.72, -L * .05); b.position.set(.35, 1.72, -L * .05); body.add(a, b); u.sir = [a, b] }
    if (type === 'hyper') part(body, W * .4, .04, L * .3, '#22d3ee', 0, .6, 0, 1);
    for (const fz of [L * .32, -L * .32]) for (const s of [-1, 1]) { const piv = new THREE.Group(); piv.position.set(s * W * .5, .4, fz); g.add(piv); const w = new THREE.Mesh(WG, WM); piv.add(w); u.wheels.push(w); if (fz > 0) u.front.push(piv) }
  }
  return u
}

/* ---------- vehículo ---------- */
export class Vehicle {
  constructor(type, x, z, h, color, ai) {
    const S = VT[type]; this.type = type; this.S = S; this.x = x; this.z = z; this.y = 0; this.vy = 0; this.h = h; this.vx = 0; this.vz = 0; this.hp = S.hp; this.th = 0; this.st = 0; this.hb = 0; this.nit = 0; this.ai = ai || null; this.driver = ai ? 'ai' : null; this.vf = 0; this.vl = 0; this.roll = 0; this.pitch = 0; this.stuck = 0; this.rev = 0; this.dead = false; this.rad = Math.max(S.w * .6, 1.6); this.hgt = 2; this.spin = 0; this.fireT = 0; this.nitE = 100; this.flip = 0; this.air = 0; this.cd = 0; this.sirT = 0;
    this.u = carModel(type, color || S.col); this.mesh = this.u.g; if (W_.shadows) this.mesh.traverse(o => { if (o.isMesh) o.castShadow = true }); A.scene.add(this.mesh); G.vehicles.push(this); this.sync()
  }
  get speed() { return Math.hypot(this.vx, this.vz) }
  hurt(d, src) { if (this.dead) return; this.hp -= d * (this.S.tank ? .35 : 1); if (src === 'p' && this.type === 'police') G.heat += 3; if (this.hp <= 0) this.die() }
  die() {
    if (this.dead) return; this.dead = true; this.mesh.visible = false; explode(this.x, 1, this.z, 7, 55, 'n'); const w = new THREE.Mesh(bx(this.S.w, .9, this.S.len), mat('#1a1a1a')); w.position.set(this.x, .5, this.z); w.rotation.y = this.h; A.scene.add(w); A.wrecks.push({ m: w, t: 14, x: this.x, z: this.z });
    if (G.player.veh === this) { G.player.exit(true); G.player.hurt(25) } if (this.ai && this.ai.mode === 'cop' && G.hooks.copDown) G.hooks.copDown(); G.hooks.carDown && G.hooks.carDown(this)
  }
  step(dt) {
    if (this.dead) return; const S = this.S, fx = Math.sin(this.h), fz = Math.cos(this.h), rx = -Math.cos(this.h), rz = Math.sin(this.h);
    if (this.ai) this.drive(dt);
    let vf = this.vx * fx + this.vz * fz, vl = this.vx * rx + this.vz * rz;
    const grounded = this.y <= .02 && this.vy <= 0; this.air = grounded ? 0 : this.air + dt;
    if (grounded) {
      const top = S.top * (this.nit ? 1.4 : 1); let acc = 0;
      if (this.th > 0) acc = this.th * S.acc * (1 - clamp(vf / top, 0, 1)) * (this.nit ? 2.4 : 1);
      else if (this.th < 0) { if (vf > 1) acc = -48 * Math.min(1, -this.th); else acc = this.th * S.acc * .5 * (1 - clamp(-vf / (top * .3), 0, 1)) }
      vf += acc * dt; vf -= vf * .12 * dt + Math.sign(vf) * Math.min(Math.abs(vf), 1.5 * dt);
      const grip = this.hb ? 1.1 : S.grip * (1 + clamp(this.speed / 30, 0, 1) * .3); vl *= Math.exp(-grip * dt);
      const rate = S.tank ? S.steer : S.steer * clamp(Math.abs(vf) / 7, 0, 1) / (1 + Math.abs(vf) / S.top * .9) * (this.hb ? 1.6 : 1);
      this.h -= this.st * rate * Math.sign(vf || 1) * dt * (S.tank && Math.abs(vf) < .5 ? 1.5 : 1)
    } else { vl *= Math.exp(-.2 * dt); this.vy -= 22 * (G.grav || 1) * dt }
    const nfx = Math.sin(this.h), nfz = Math.cos(this.h), nrx = -Math.cos(this.h), nrz = Math.sin(this.h);
    this.vx = nfx * vf + nrx * vl; this.vz = nfz * vf + nrz * vl; this.vf = vf; this.vl = vl;
    this.x += this.vx * dt; this.z += this.vz * dt;
    if (!grounded || this.vy > 0) { this.y += this.vy * dt; this.vy -= 0; if (this.y <= 0) { if (this.vy < -8) { this.hurt(-this.vy * .8); sfx('crash', .5); FX.puff(this.x, .3, this.z, 6, 'smoke', 3) } this.y = 0; this.vy = 0 } }
    // choques con edificios
    for (const off of [-this.S.len * .33, 0, this.S.len * .33]) {
      const h = pushOut(this.x + nfx * off, this.z + nfz * off, S.w * .5 + .25);
      if (h) {
        this.x += h.dx; this.z += h.dz; const vn = this.vx * h.nx + this.vz * h.nz; if (vn < 0) { this.vx -= 1.25 * vn * h.nx; this.vz -= 1.25 * vn * h.nz; const imp = -vn;
          if (imp > 5) { sfx('crash', clamp(imp / 30, .1, 1) * clamp(1 - dist(this, G.player) / 90, 0, 1)); FX.puff(this.x + h.nx * -1, 1, this.z, 4, 'spark', 5); if (imp > 9) this.hurt((imp - 9) * 1.6 / (S.m > 2 ? 3 : 1), 'w') }
          const crush = (imp - (S.m > 2 ? 3 : 15)) * S.m * 4; if (crush > 0 && h.b) { const hp0 = h.b.hp; damageBuilding(h.b, crush); if (this.driver === 'player') G.heat += 1.5 } }
      }
    }
    if (grounded && this.driver !== 'ai' || (this.ai && Math.abs(vl) > 4)) {
      if ((Math.abs(vl) > 3.2 || (this.hb && this.speed > 8)) && this.speed > 6) { A.skidT -= dt; if (A.skidT <= 0 || true) { for (const s of [-1, 1]) FX.skid(this.x - nfx * S.len * .3 + nrx * s * S.w * .45, this.z - nfz * S.len * .3 + nrz * s * S.w * .45, this.h); if (Math.random() < .4) FX.puff(this.x - nfx * S.len * .3, .3, this.z - nfz * S.len * .3, 1, 'smoke', 2) } }
    }
    if (this.hp < S.hp * .35 && Math.random() < dt * 8) FX.puff(this.x + nfx * S.len * .3, 1.1, this.z + nfz * S.len * .3, 1, this.hp < S.hp * .15 ? 'fire' : 'smoke', 2);
    if (this.nit && this.driver === 'player') { FX.puff(this.x - nfx * S.len * .5, .6, this.z - nfz * S.len * .5, 2, 'blue', 6); FX.puff(this.x - nfx * S.len * .5, .6, this.z - nfz * S.len * .5, 1, 'fire', 5) }
    if (this.driver !== 'player' && this.driver !== 'ai') { this.th = 0; this.st = 0; vf = this.vf }
    this.roll += (clamp(-vl * .02, -.25, .25) - this.roll) * Math.min(1, dt * 6); this.pitch += (clamp(-(this.th > 0 ? 1 : this.th < 0 ? -1.2 : 0) * .03, -.06, .06) - this.pitch) * Math.min(1, dt * 5); this.spin += vf * dt / .4; this.sync();
    if (this.u.sir) { this.sirT += dt; const f = Math.floor(this.sirT * 6) % 2; this.u.sir[0].material.color.set(f ? '#f00' : '#400'); this.u.sir[1].material.color.set(f ? '#004' : '#33f') }
  }
  sync() {
    this.mesh.position.set(this.x, this.y, this.z); this.mesh.rotation.y = this.h; this.u.body.rotation.z = this.roll; this.u.body.rotation.x = this.pitch + (this.flip || 0);
    for (const w of this.u.wheels) w.rotation.x = this.spin; for (const f of this.u.front) f.rotation.y = -this.st * .45;
    if (this.u.turret && this.turAim !== undefined) this.u.turret.rotation.y = this.turAim - this.h
  }
  /* IA */
  drive(dt) {
    const a = this.ai, fx = Math.sin(this.h), fz = Math.cos(this.h), pl = G.player;
    if (a.mode === 'cop') {
      const tx = pl.veh ? pl.veh.x + pl.veh.vx * .5 : pl.x, tz = pl.veh ? pl.veh.z + pl.veh.vz * .5 : pl.z, d = Math.hypot(tx - this.x, tz - this.z);
      if (G.heat < 25 && d > 90) { a.mode = 'traffic'; a.axis = Math.abs(fx) > Math.abs(fz) ? 'x' : 'z'; a.dir = Math.sign(a.axis === 'x' ? fx : fz) || 1; a.next = null; return }
      const diff = angDiff(Math.atan2(tx - this.x, tz - this.z), this.h);
      if (this.speed < 2.5 && d > 6) this.stuck += dt; else this.stuck = Math.max(0, this.stuck - dt);
      if (this.stuck > 1.2) { this.rev = 1.1; this.stuck = 0 }
      if (this.rev > 0) { this.rev -= dt; this.th = -1; this.st = clamp(diff * 2, -1, 1) } else { this.th = d < 7 && this.speed > 20 ? .3 : 1; this.st = -clamp(diff * 2.2, -1, 1) }
      this.nit = 0; a.fire = (a.fire || 0) - dt;
      if (G.heat >= 60 && a.fire <= 0 && d < 45) { a.fire = 1.3; G.hooks.shootAt && G.hooks.shootAt(this.x + fx * 1.5, 1.3, this.z + fz * 1.5, 'foe', 5) }
      return
    }
    // tráfico por carriles
    const c = RW / 2, rc = v => Math.round((v - c) / P) * P + c;
    if (a.next == null) { const al = a.axis === 'z' ? this.z : this.x; a.next = a.dir > 0 ? (Math.floor((al - c) / P) + 1) * P + c : (Math.ceil((al - c) / P) - 1) * P + c; a.v = a.v || rand(10, 17) }
    const al = a.axis === 'z' ? this.z : this.x;
    if (a.dir > 0 ? al >= a.next - 1 : al <= a.next + 1) {
      const r = Math.random(); let nx = a.axis, nd = a.dir; if (r > .55) { nx = a.axis === 'z' ? 'x' : 'z'; nd = Math.random() < .5 ? 1 : -1 }
      a.axis = nx; a.dir = nd; const al2 = nx === 'z' ? this.z : this.x; a.next = (nx === (nx === 'z' ? 'z' : 'x')) ? rc(al2) + nd * P : 0
    }
    const lane = a.axis === 'z' ? rc(this.x) - a.dir * RW / 4 : rc(this.z) + a.dir * RW / 4;
    const tx = a.axis === 'z' ? lane : this.x + a.dir * 14, tz = a.axis === 'z' ? this.z + a.dir * 14 : lane;
    const diff = angDiff(Math.atan2(tx - this.x, tz - this.z), this.h); this.st = -clamp(diff * 2.2, -1, 1);
    let brake = false; const look = 9 + Math.max(0, this.vf) * .7;
    const chk = (ox, oz) => { const dx = ox - this.x, dz = oz - this.z, f = dx * fx + dz * fz, l = Math.abs(dx * -fz + dz * fx); return f > 0 && f < look && l < 2.4 };
    for (const v of G.vehicles) if (v !== this && !v.dead && chk(v.x, v.z)) { brake = true; break }
    if (!brake) for (const p of G.peds) if (!p.dead && chk(p.x, p.z)) { brake = true; break }
    if (!brake && chk(pl.x, pl.z)) brake = true;
    this.th = brake ? -1 : (this.vf < a.v ? .7 : 0); this.hb = 0;
    if (this.speed < 1.5 && brake) { this.stuck += dt; if (this.stuck > 3) { this.stuck = 0; a.dir = -a.dir; a.next = null; this.h += Math.PI } } else this.stuck = 0
  }
}

/* ---------- jugador ---------- */
export const player = {
  x: 7, z: 7, y: 0, vy: 0, h: 0, hp: 100, armor: SAVE.armor, veh: null, model: null, t: 0, moving: false, dead: false, rad: .5, hgt: 1.9, kind: 'player', bt: 100, btOn: false, dive: 0, fireCd: 0, weapon: 'pistol', aimT: 0, kills: 0,
  init() { this.model = makeHuman({ pants: '#16161c', shirt: '#111118', skin: '#e0a98a', hair: '#22d3ee', hero: 1 }); A.scene.add(this.model.g); G.player = this },
  hurt(d) { if (this.dead) return; d *= .6; this.lastHit = G.t; if (this.armor > 0) { this.armor = Math.max(0, this.armor - d * .6); d *= .4 } this.hp -= d; G.hooks.hurt && G.hooks.hurt(d); if (this.hp <= 0) { this.dead = true; G.hooks.wasted && G.hooks.wasted() } },
  enter(v) {
    if (v.ai) { const dx = v.x - this.x; if (G.hooks.carjack) G.hooks.carjack(v) } v.ai = null; v.driver = 'player'; this.veh = v; this.model.g.visible = false; if (v.type === 'police') G.heat += 10; sfx('ok')
  },
  exit(force) {
    const v = this.veh; if (!v) return; const rx = -Math.cos(v.h), rz = Math.sin(v.h); this.x = v.x + rx * (v.S.w * .5 + 1.2); this.z = v.z + rz * (v.S.w * .5 + 1.2); const h = pushOut(this.x, this.z, .5); if (h) { this.x += h.dx; this.z += h.dz }
    this.y = 0; v.driver = null; this.veh = null; this.model.g.visible = true; v.th = 0
  },
  update(dt, pdt, I, camYaw) { if (!this.dead && G.t - (this.lastHit || 0) > 6 && this.hp < 100) this.hp = Math.min(100, this.hp + 4 * dt);
    if (this.dead) return; this.t += pdt; this.fireCd -= dt;
    if (this.veh) {
      const v = this.veh; this.x = v.x; this.z = v.z; v.th = I.y; v.st = I.x; v.hb = I.hb ? 1 : 0;
      const mx = 100 + (SAVE.nitro - 1) * 40; v.nitE = Math.min(mx, v.nitE);
      if (I.nit && v.nitE > 2 && v.speed > 3) { v.nit = 1; v.nitE -= 32 * pdt } else { v.nit = 0; v.nitE = Math.min(mx, v.nitE + 7 * pdt) }
      this.h = v.h; engineSnd(Math.min(1.6, v.speed / v.S.top), Math.max(0, v.th)); return
    }
    this.px0 = this.x; this.pz0 = this.z; engineOff(); const sp = I.run ? 8.5 : 5; let ix = I.x, iz = I.y; const m = Math.hypot(ix, iz);
    if (m > .05) { if (m > 1) { ix /= m; iz /= m } const fx = Math.sin(camYaw), fz = Math.cos(camYaw), rx = -Math.cos(camYaw), rz = Math.sin(camYaw); const dx = fx * iz + rx * ix, dz = fz * iz + rz * ix; this.x += dx * sp * pdt * (this.dive > 0 ? 1.8 : 1); this.z += dz * sp * pdt * (this.dive > 0 ? 1.8 : 1); const th = Math.atan2(dx, dz); this.h += angDiff(th, this.h) * Math.min(1, pdt * 14); this.moving = true } else this.moving = false;
    if (I.jump && this.y <= 0 && !this.dive) { this.vy = 7.5 * (G.grav < 1 ? 1.5 : 1); sfx('ok', .3) } this.vy -= 22 * (G.grav || 1) * pdt; this.y += this.vy * pdt; if (this.y < 0) { this.y = 0; this.vy = 0 }
    if (this.dive > 0) { this.dive -= dt; }
    const h = pushOut(this.x, this.z, .5); if (h) { this.x += h.dx; this.z += h.dz }
    const wc = chunkAt(this.x, this.z); if (wc && wc.kind === 0 && !this.veh) { this.x = this.px0; this.z = this.pz0 }
    const mg = this.model.g; mg.position.set(this.x, this.y, this.z); mg.rotation.y = this.h; mg.rotation.x = this.dive > 0 ? -1.2 : 0; animHuman(this.model, this.t, this.moving ? (I.run ? 1.1 : .7) : 0, this.aimT > 0); this.aimT -= dt
  }
};

/* ---------- peatones con IA ---------- */
const NAMES = ['Lucía', 'Marco', 'Dani', 'Rosa', 'Tito', 'Nuria', 'Beto', 'Karla', 'Paco', 'Vale', 'Ivo', 'Sami', 'Greta', 'Rafa', 'Mía', 'Óscar'];
const TRAITS = [['valiente', 'se enfrenta a los problemas'], ['cobarde', 'siempre huye y se asusta fácil'], ['amable', 'ayuda a todos y da propinas'], ['codicioso', 'solo piensa en dinero'], ['bromista', 'hace chistes de todo'], ['paranoico', 'cree que lo vigilan']];
const nodePos = (cx, cz, ix, iz) => [cx * P + (ix ? P - 1.3 : RW + 1.3), cz * P + (iz ? P - 1.3 : RW + 1.3)];
export function nearestNode(x, z) { const cx = Math.floor(x / P), cz = Math.floor(z / P), ix = (x - cx * P) > (RW + P) / 2 ? 1 : 0, iz = (z - cz * P) > (RW + P) / 2 ? 1 : 0; return { cx, cz, ix, iz } }
function nextNode(n, prev) {
  const o = []; o.push({ cx: n.cx, cz: n.cz, ix: 1 - n.ix, iz: n.iz }, { cx: n.cx, cz: n.cz, ix: n.ix, iz: 1 - n.iz });
  o.push(n.ix ? { cx: n.cx + 1, cz: n.cz, ix: 0, iz: n.iz } : { cx: n.cx - 1, cz: n.cz, ix: 1, iz: n.iz }); o.push(n.iz ? { cx: n.cx, cz: n.cz + 1, ix: n.ix, iz: 0 } : { cx: n.cx, cz: n.cz - 1, ix: n.ix, iz: 1 });
  const f = prev ? o.filter(q => !(q.cx === prev.cx && q.cz === prev.cz && q.ix === prev.ix && q.iz === prev.iz)) : o; return pick(f.length ? f : o)
}
// Variantes de enemigo: pandillero normal, bruto (cuerpo a cuerpo, aguanta), francotirador (largo alcance), corredor (rápido y frágil)
const PV = {
  civ: { hp: 30, s: 1, sp: 4, fire: [.7, 1.6], dmg: 6, near: 11, range: 40, xp: 10, cash: [15, 90] },
  gang: { hp: 45, s: 1, sp: 4, fire: [.7, 1.6], dmg: 6, near: 11, range: 40, xp: 10, cash: [30, 120] },
  brute: { hp: 130, s: 1.35, sp: 3.4, fire: [1.4, 2.2], dmg: 4, near: 2, range: 14, melee: 9, xp: 40, cash: [150, 350], shirt: '#5a0a5a' },
  sniper: { hp: 40, s: 1, sp: 2.2, fire: [2.2, 3.2], dmg: 15, near: 50, range: 80, xp: 30, cash: [100, 250], shirt: '#0a3a1a', acc: .4 },
  runner: { hp: 28, s: .88, sp: 7, fire: [1, 1.8], dmg: 4, near: 6, range: 25, melee: 5, xp: 20, cash: [60, 160], shirt: '#b45f06' }
};
export class Ped {
  constructor(x, z, hostile, variant) {
    this.variant = hostile ? (variant || 'gang') : 'civ'; const V = PV[this.variant]; this.V = V; this.aggro = false;
    this.x = x; this.z = z; this.y = 0; this.h = rand(0, 6); this.hp = hostile ? Math.round(V.hp * (G.diff || 1)) : 30; this.hostile = !!hostile; this.name = pick(NAMES); const tr = pick(TRAITS); this.trait = tr[0]; this.traitD = tr[1]; this.state = 'walk'; this.fear = 0; this.mem = []; this.dead = false; this.rad = .5; this.hgt = 1.9; this.kind = 'ped'; this.t = rand(0, 9); this.node = nearestNode(x, z); this.prev = null; this.tg = null; this.vx = 0; this.vz = 0; this.vy = 0; this.rag = 0; this.bub = null; this.fireCd = rand(1, 2); this.rem = 12; this.mood = 'tranquilo'; this.talk = 0; this.pickTarget();
    const skin = pick(['#e0a98a', '#c68863', '#8d5a3b', '#f1c9a5']), shirt = hostile ? (V.shirt || pick(['#7a0c0c', '#222', '#0d3b66'])) : pick(['#e63946', '#457b9d', '#f4a261', '#2a9d8f', '#e9c46a', '#9b5de5', '#f15bb5', '#fff']);
    this.u = makeHuman({ pants: pick(['#1d3557', '#333', '#6b705c', '#8d99ae']), shirt, skin, hair: pick(['#222', '#5a3a1a', '#d9b24a', '#aa2222', '#777']), bandana: hostile }); this.mesh = this.u.g; if (V.s !== 1) this.mesh.scale.setScalar(V.s); A.scene.add(this.mesh); G.peds.push(this); this.sync()
  }
  pickTarget() { const n = nextNode(this.node, this.prev); this.prev = this.node; this.node = n; const [tx, tz] = nodePos(n.cx, n.cz, n.ix, n.iz); this.tg = { x: tx, z: tz } }
  remember(s) { if (this.mem.length > 3) this.mem.shift(); this.mem.push(s) }
  say(t, d = 2.5) { this.bub = { t, d } }
  scare(x, z) { if (this.dead || this.rag > 0) return; if (this.hostile) return; if (this.trait === 'valiente' && Math.random() < .5) return; this.fear = 1; this.mood = 'asustado'; this.state = 'flee'; this.th = { x, z }; if (this.trait === 'cobarde' || this.trait === 'paranoico') if (Math.random() < .004) this.say(pick(['¡Auxilio!', '¡Llamen a la policía!', '¡Están locos!'])); if (Math.random() < .02 && G.heat < 60) { G.heat += 4; this.say('📞 Llamando a la policía...') } }
  hurt(d, dir, src) {
    if (this.dead) return; this.hp -= d; this.fear = 1; this.mood = 'herido';
    if (src === 'p') { this.remember('el jugador me hizo daño'); G.heat += 8 }
    if (this.hp <= 0) { this.die(dir) } else if (d > 12) { this.rag = 1.8; this.vx = (dir ? dir.x : 0) * d * .5; this.vz = (dir ? dir.z : 0) * d * .5; this.vy = clamp(d * .25, 3, 11); this.state = 'rag' } else { this.state = 'flee'; this.th = { x: this.x - (dir ? dir.x : 0) * 5, z: this.z - (dir ? dir.z : 0) * 5 } }
  }
  die(dir) { this.dead = true; this.state = 'dead'; this.rem = 8; this.vx = (dir ? dir.x : 0) * 4; this.vz = (dir ? dir.z : 0) * 4; this.vy = 6; this.rag = 0; G.hooks.pedDown && G.hooks.pedDown(this); this.mesh.rotation.x = -Math.PI / 2 }
  profile() { return `${this.name}, ${this.trait} (${this.traitD}), estado de ánimo: ${this.mood}. ${this.mem.length ? 'Recuerdas: ' + this.mem.join('; ') + '.' : ''}${this.hostile ? ' Eres pandillero.' : ''}` }
  step(dt) {
    this.t += dt; if (this.bub) { this.bub.d -= dt; if (this.bub.d <= 0) this.bub = null }
    if (this.dead) { this.rem -= dt; this.y = Math.max(0, this.y + this.vy * dt); this.vy -= 20 * dt; if (this.y <= 0) { this.y = 0; this.vy = 0; this.vx *= .85; this.vz *= .85 } this.x += this.vx * dt; this.z += this.vz * dt; this.mesh.position.set(this.x, this.y + .2, this.z); if (this.rem < 0) this.remove = true; return }
    if (this.state === 'rag') { this.rag -= dt; this.y += this.vy * dt; this.vy -= 22 * (G.grav || 1) * dt; if (this.y <= 0) { this.y = 0; this.vy = 0; this.vx *= .88; this.vz *= .88 } this.x += this.vx * dt; this.z += this.vz * dt; this.mesh.rotation.x = -1.4; if (this.rag <= 0) { this.state = 'flee'; this.mesh.rotation.x = 0; this.th = { x: this.x + rand(-9, 9), z: this.z + rand(-9, 9) } } const h = pushOut(this.x, this.z, .45); if (h) { this.x += h.dx; this.z += h.dz } this.sync(); return }
    this.fear = Math.max(0, this.fear - dt * .12); const pl = G.player, dp = Math.hypot(pl.x - this.x, pl.z - this.z); let sp = 1.7, tx = this.tg ? this.tg.x : this.x, tz = this.tg ? this.tg.z : this.z, moving = true;
    if (this.state === 'talk') { moving = false; this.talk -= dt; this.h += angDiff(Math.atan2(pl.x - this.x, pl.z - this.z), this.h) * .1; if (this.talk <= 0) this.state = 'walk' }
    else if (this.hostile && (this.aggro || (G.hooks.hostileOn && G.hooks.hostileOn())) && dp < (this.V.range > 60 ? 95 : 60) && !pl.dead) {
      const V = this.V; this.state = 'fight'; tx = pl.x; tz = pl.z; sp = V.sp; this.fireCd -= dt; if (dp < V.near + 4) { moving = dp > V.near; sp = V.sp * .5 }
      if (V.melee && dp < 2.6) { this.meleeT = (this.meleeT || 0) - dt; if (this.meleeT <= 0) { this.meleeT = .9; pl.hurt(V.melee * (1 + (G.diff - 1) * .5)); G.shake += .3; sfx('hit', .6) } }
      if (dp < V.range && this.fireCd <= 0) { this.fireCd = rand(V.fire[0], V.fire[1]); const dx = pl.x - this.x, dz = pl.z - this.z, d = Math.hypot(dx, dz) || 1; G.hooks.shootAt && G.hooks.shootAt(this.x + dx / d * .6, 1.4, this.z + dz / d * .6, 'foe', V.dmg * (1 + (G.diff - 1) * .5), pl.veh ? pl.veh.x : pl.x, pl.veh ? pl.veh.z : pl.z, V.acc) }
    } else if (this.state === 'flee') { tx = this.th.x + (this.x - this.th.x) * 3; tz = this.th.z + (this.z - this.th.z) * 3; sp = 6.2; if (this.fear <= .05) { this.state = 'walk'; this.mood = 'nervioso'; this.node = nearestNode(this.x, this.z); this.prev = null; this.pickTarget() } }
    else { if (Math.hypot(tx - this.x, tz - this.z) < .8) this.pickTarget(); if (dp < 6 && Math.random() < dt * .05) { if (this.mood === 'asustado') this.say('...'); else if (this.trait === 'bromista') this.say(pick(['¡Bonito coche!', 'Ey, famoso 😎', 'Dame un autógrafo'])) } }
    if (moving) { const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz) || 1; this.x += dx / d * sp * dt; this.z += dz / d * sp * dt; this.h += angDiff(Math.atan2(dx, dz), this.h) * Math.min(1, dt * 10) }
    const h = pushOut(this.x, this.z, .45); if (h) { this.x += h.dx; this.z += h.dz; if (this.state === 'walk') this.stuckT = (this.stuckT || 0) + dt; if (this.stuckT > 1.5) { this.stuckT = 0; this.node = nearestNode(this.x, this.z); this.prev = null; this.pickTarget() } }
    animHuman(this.u, this.t * (sp / 1.7 > 2 ? 1.4 : 1), moving ? clamp(sp / 4, .3, 1.1) : 0, this.state === 'fight'); this.sync()
  }
  sync() { this.mesh.position.set(this.x, this.y, this.z); this.mesh.rotation.y = this.h; if (this.state !== 'rag' && !this.dead) this.mesh.rotation.x = 0 }
}

/* ---------- proyectiles ---------- */
export class Proj {
  constructor(o) {
    Object.assign(this, { type: 'bullet', team: 'p', life: 3, grav: 0, r: 0, pow: 0, dmg: 10, x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, dead: false }, o);
    let m; switch (this.type) {
      case 'bullet': m = new THREE.Mesh(bx(.1, .1, 1.4), bmat('#ffe066')); break; case 'rocket': m = new THREE.Mesh(bx(.3, .3, 1.2), mat('#aaa')); break;
      case 'fireball': m = new THREE.Mesh(bx(1, 1, 1), bmat(this.color || '#ff8a00')); break; case 'skull': m = new THREE.Mesh(bx(1, 1, 1), mat('#222')); break;
      case 'tnt': m = new THREE.Mesh(bx(.8, .8, .8), mat('#d33')); break; case 'meteor': m = new THREE.Mesh(bx(4, 4, 4), bmat('#ff6a00')); break; default: m = new THREE.Mesh(bx(.4, .4, .4), bmat('#fff'))
    } this.mesh = m; A.scene.add(m); G.projs.push(this); this.sync()
  }
  sync() { this.mesh.position.set(this.x, this.y, this.z); if (this.type === 'bullet' || this.type === 'rocket') this.mesh.lookAt(this.x + this.vx, this.y + this.vy, this.z + this.vz); else this.mesh.rotation.y += .1 }
  step(dt) {
    this.life -= dt; this.vy -= this.grav * dt; this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt; this.sync();
    if (this.type === 'rocket') FX.puff(this.x, this.y, this.z, 1, 'smoke', 1); if (this.type === 'fireball' || this.type === 'meteor' || this.type === 'skull') FX.puff(this.x, this.y, this.z, this.type === 'meteor' ? 3 : 1, this.color === '#c050ff' ? 'purple' : 'fire', 2);
    if (this.life <= 0) return this.hit(null);
    if (this.y <= .15) return this.hit(null); const b = buildingAtPoint(this.x, this.y, this.z); if (b) return this.hit(b, 'b');
    const pl = G.player, foe = this.team === 'foe';
    if (foe) { if (!pl.dead) { const tgt = pl.veh || pl; if (pl.veh ? Math.hypot(pl.veh.x - this.x, pl.veh.z - this.z) < pl.veh.rad && this.y < 2.4 : (Math.hypot(pl.x - this.x, pl.z - this.z) < .7 && this.y < pl.y + 1.9 && this.y > pl.y)) return this.hit(tgt, 'e') } }
    for (const v of G.vehicles) { if (v.dead || (!foe && v === pl.veh)) continue; if (this.type === 'bullet' && foe && v.ai && v.ai.mode === 'cop') continue; if (Math.hypot(v.x - this.x, v.z - this.z) < v.rad && this.y < 2.4) return this.hit(v, 'e') }
    if (!foe || this.type !== 'bullet') for (const p of G.peds) { if (p.dead || (foe && p.hostile)) continue; if (Math.hypot(p.x - this.x, p.z - this.z) < .7 && this.y < p.y + 1.9) return this.hit(p, 'e') }
    if (!foe) for (const b of G.bosses) { if (b.dead) continue; if (Math.hypot(b.x - this.x, b.z - this.z) < b.rad && Math.abs(this.y - b.y) < b.rad + 1) return this.hit(b, 'e') }
  }
  hit(t, k) {
    if (this.dead) return; this.dead = true; this.mesh.visible = false;
    if (this.type === 'bullet') { FX.puff(this.x, this.y, this.z, 3, 'spark', 4); if (t && k === 'e') { if (t === pl()) t.hurt(this.dmg); else { if (this.team === 'p') { this.dmg *= G.hooks.dmgMul ? G.hooks.dmgMul() : 1; G.hooks.hitmark && G.hooks.hitmark(t, this.dmg * (t.kind === 'ped' ? 2.5 : 1), this.x, this.y, this.z) } if (t.kind === 'ped') t.hurt(this.dmg * 2.5, { x: this.vx * .05, z: this.vz * .05 }, this.team === 'p' ? 'p' : 'n'); else t.hurt(this.dmg, this.team === 'p' ? 'p' : 'n'); if (this.team === 'p') G.heat += 1.2 } } else if (k === 'b') damageBuilding(t, 2); sfx('hit', .3) }
    else if (this.r > 0) explode(this.x, Math.max(.5, this.y), this.z, this.r, this.pow, this.team); if (t && k === 'e' && this.r > 0 && t.kind === 'boss' && this.team === 'p') t.hurt(this.pow * .5)
  }
}
const pl = () => G.player;

/* ---------- jefes y mods ---------- */
function raidTarget(x, z) {
  let best = { x, z };
  let distance = 32;
  nearBuildings(x, z, distance, building => {
    const d = Math.hypot(building.x - x, building.z - z);
    if (!building.dead && building.h0 * building.hf > 2 && d < distance) {
      best = building;
      distance = d;
    }
  });
  return best;
}

export class Boss {
  constructor(kind, x, z) {
    this.kind = kind; this.x = x; this.z = z; this.y = 0; this.dead = false; this.t = rand(0, 9); this.cd = 2; this.hf = 0; this.fuse = -1; this.vx = 0; this.vz = 0;
    if (kind === 'creeper') { this.hp = 20; this.max = 20; this.rad = 1.1; this.nm = 'Creeper'; const g = new THREE.Group(); part(g, 1.1, 1.6, .8, '#2f9a2f', 0, 1, 0); part(g, 1.2, 1.2, 1.2, '#4cd04c', 0, 2.3, 0); part(g, .25, .25, .05, '#111', -.3, 2.4, .61); part(g, .25, .25, .05, '#111', .3, 2.4, .61); part(g, .3, .45, .05, '#111', 0, 2.0, .61); for (const [a, b] of [[-.35, .55], [.35, .55], [-.35, -.55], [.35, -.55]]) part(g, .4, .5, .4, '#2f9a2f', a, .25, b); this.g = g; this.head = g }
    else if (kind === 'segador') { this.hp = this.max = Math.round(380 * G.diff); this.rad = 2; this.nm = 'El Segador'; this.y = 2; this.bt = 3; this.st = 0; const g = new THREE.Group(); part(g, 1.6, 3, 1, '#151320', 0, 2, 0); part(g, 1.1, 1.1, 1.1, '#e8e8f0', 0, 4, 0); part(g, .25, .25, .05, '#ff2050', -.28, 4.05, .56, 1); part(g, .25, .25, .05, '#ff2050', .28, 4.05, .56, 1); part(g, .2, 4.2, .2, '#4a3a2a', 1.3, 2.6, .4); part(g, 1.8, .25, .15, '#9aa7c0', 1.9, 4.6, .4); this.g = g }
    else if (kind === 'golem') { this.hp = this.max = Math.round(320 * G.diff); this.rad = 2.4; this.nm = 'Gólem de hierro'; const g = new THREE.Group(); part(g, 2.2, 2.6, 1.4, '#b8b8b8', 0, 3, 0); part(g, 1.2, 1.1, 1.1, '#c9c9c9', 0, 4.9, .1); part(g, .35, .2, .05, '#ff3030', -.3, 5, .66, 1); part(g, .35, .2, .05, '#ff3030', .3, 5, .66, 1); part(g, .3, .7, .3, '#7a9a5a', 0, 4.5, .7); this.armL = new THREE.Group(); this.armR = new THREE.Group(); for (const [a, s] of [[this.armL, -1], [this.armR, 1]]) { a.position.set(s * 1.7, 4, 0); g.add(a); part(a, .8, 3, .8, '#a8a8a8', 0, -1.3, 0) } part(g, .9, 2, .9, '#999', -.6, 1, 0); part(g, .9, 2, .9, '#999', .6, 1, 0); this.g = g }
    else if (kind === 'wither') { this.hp = Math.round(220 * G.diff); this.max = this.hp; this.rad = 4; this.nm = 'Wither'; this.y = 14; const g = new THREE.Group(); const sk = (x, y, s) => { const h = new THREE.Group(); h.position.set(x, y, 0); g.add(h); part(h, s, s, s, '#2a2a2a', 0, 0, 0); part(h, s * .22, s * .18, .1, '#eee', -s * .22, s * .08, s / 2, 1); part(h, s * .22, s * .18, .1, '#eee', s * .22, s * .08, s / 2, 1); part(h, s * .5, s * .15, .1, '#111', 0, -s * .25, s / 2); return h }; part(g, .8, 5, .8, '#3b3b3b', 0, -1.5, 0); for (let i = 0; i < 3; i++)part(g, 4.5, .5, .8, '#666', 0, i * 1.1 - 2.2, 0); part(g, .6, 2.5, .6, '#444', 0, -5.2, 0); this.heads = [sk(0, 1.5, 2.2), sk(-3, 1, 1.6), sk(3, 1, 1.6)]; this.g = g }
    else if (kind === 'dragon') { this.hp = Math.round(500 * G.diff); this.max = this.hp; this.rad = 5; this.nm = 'Ender Dragon'; this.y = 30; this.a = rand(0, 6); this.cx = x; this.cz = z; const g = new THREE.Group(); this.segs = []; for (let i = 0; i < 10; i++) { const s = i === 0 ? 4 : 3.4 - i * .18; const m = part(g, s, s * .8, s * 1.3, i === 0 ? '#14101c' : '#1f1530', 0, 0, 0); m.userData.s = s; this.segs.push(m) } const head = this.segs[0]; part(head, .6, .6, .2, '#e8a0ff', -.9, .5, 1.3, 1); part(head, .6, .6, .2, '#e8a0ff', .9, .5, 1.3, 1); part(head, 2.4, .6, 1.6, '#14101c', 0, -.7, 1.5); this.wings = []; for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(s * 1.5, .8, 0); this.segs[2].add(w); part(w, 14, .25, 5, '#2a1440', s * 7, 0, 0); part(w, 14, .3, .4, '#8a2be2', s * 7, .1, -2.4); this.wings.push([w, s]) } this.g = g }
    else if (kind === 'heli') { this.hp = this.max = Math.round(160 * G.diff); this.rad = 3; this.nm = 'Helicóptero'; this.y = 14; this.a = rand(0, 6); const g = new THREE.Group(); part(g, 2.4, 2.2, 5, '#222c3a', 0, 2, 0); part(g, .5, .5, 5, '#222c3a', 0, 2, -4.5); part(g, 2, 1.2, 1.5, '#66aaff', 0, 2.5, 2.2, 1); this.rotor = new THREE.Group(); this.rotor.position.y = 3.6; part(this.rotor, 14, .08, .5, '#111', 0, 0, 0); part(this.rotor, .5, .08, 14, '#111', 0, 0, 0); g.add(this.rotor); this.g = g }
    A.scene.add(this.g); G.bosses.push(this); this.sync()
  }
  hurt(d) { if (this.dead) return; this.hp -= d; this.hf = .12; if (this.hp <= 0) this.die() }
  die() { if (this.dead) return; this.dead = true; this.g.visible = false; if (this.kind === 'creeper') { explode(this.x, 1, this.z, 11, 95, 'foe'); sfx('hiss', .4) } else { explode(this.x, this.y, this.z, 24, 160, 'foe'); FX.puff(this.x, this.y, this.z, 60, this.kind === 'dragon' ? 'purple' : 'fire', 14); G.hooks.bossDown && G.hooks.bossDown(this) } }
  step(dt) {
    if (this.dead) return; const pl = G.player; this.t += dt; this.hf = Math.max(0, this.hf - dt); const dx = pl.x - this.x, dz = pl.z - this.z, d = Math.hypot(dx, dz) || 1;
    if (this.kind === 'creeper') {
      if (this.fuse < 0) { const sp = 3.6; this.x += dx / d * sp * dt; this.z += dz / d * sp * dt; const h = pushOut(this.x, this.z, .6); if (h) { this.x += h.dx; this.z += h.dz } this.g.rotation.y = Math.atan2(dx, dz); this.g.position.y = Math.abs(Math.sin(this.t * 8)) * .15; if (d < 6) { this.fuse = 1.4; sfx('hiss', clamp(1 - d / 60, .1, 1)) } }
      else { this.fuse -= dt; const k = 1 + (1.4 - this.fuse) * .3; this.g.scale.set(k, k, k); this.g.traverse(o => { if (o.isMesh) o.visible = true }); if (this.fuse <= 0) { this.dead = true; this.g.visible = false; explode(this.x, 1.2, this.z, 11, 95, 'foe') } }
      this.sync(); return
    }
    this.cd -= dt;
    if (this.kind === 'segador') {
      this.g.rotation.y = Math.atan2(dx, dz); this.y = 2 + Math.sin(this.t * 2) * .5; this.bt -= dt;
      if (this.st > 0) { this.st -= dt; if (this.st <= 0) { explode(this.x, .5, this.z, 8, 42 * G.diff, 'foe'); FX.puff(this.x, 1, this.z, 24, 'purple', 9); G.shake += .8 } }
      else if (this.bt <= 0) { this.bt = rand(3.2, 4.5); const a = rand(0, 6.28); FX.puff(this.x, 2, this.z, 16, 'purple', 6); this.x = pl.x + Math.cos(a) * 9; this.z = pl.z + Math.sin(a) * 9; FX.puff(this.x, 2, this.z, 16, 'purple', 6); this.st = .8; sfx('roar', .4) }
      else if (d > 14) { this.x += dx / d * 5 * dt; this.z += dz / d * 5 * dt }
      this.sync(); return
    }
    if (this.kind === 'golem') {
      this.g.rotation.y = Math.atan2(dx, dz); const sw = Math.sin(this.t * 4) * .5;
      if (this.slam > 0) { this.slam -= dt; this.armL.rotation.x = this.armR.rotation.x = -2.6 + Math.max(0, .5 - this.slam) * 5; if (this.slam <= 0) { explode(this.x + Math.sin(this.g.rotation.y) * 3, .5, this.z + Math.cos(this.g.rotation.y) * 3, 9, 45 * G.diff, 'foe'); FX.puff(this.x, .5, this.z, 20, 'smoke', 8); G.shake += 1 } }
      else { if (d > 5) { const sp = 4.2 + (this.hp < this.max / 2 ? 1.5 : 0); this.x += dx / d * sp * dt; this.z += dz / d * sp * dt; const h = pushOut(this.x, this.z, 1.4); if (h) { this.x += h.dx; this.z += h.dz } this.armL.rotation.x = sw; this.armR.rotation.x = -sw } else if (this.cd <= 0) { this.cd = 2.6; this.slam = .9; sfx('roar', .5) } if (this.cd <= 0 && d >= 5 && d < 30) { this.cd = 5; for (let i = 0; i < 3; i++) new Proj({ type: 'skull', team: 'foe', x: this.x, y: 4, z: this.z, vx: dx / d * 20 + rand(-4, 4), vy: 2, vz: dz / d * 20 + rand(-4, 4), grav: 6, life: 2, r: 5, pow: 30 }) } }
      this.sync(); return
    }
    if (this.kind === 'heli') {
      this.a += dt * .6; const R = 22, tx = pl.x + Math.cos(this.a) * R, tz = pl.z + Math.sin(this.a) * R; this.x += (tx - this.x) * dt * 1.2; this.z += (tz - this.z) * dt * 1.2; this.y = 14 + Math.sin(this.t * 2) * .6; this.g.rotation.y = Math.atan2(pl.x - this.x, pl.z - this.z); this.rotor.rotation.y += dt * 40;
      if (this.cd <= 0) { this.cd = .7; const T = .8; new Proj({ type: 'bullet', team: 'foe', x: this.x, y: this.y, z: this.z, vx: (pl.x - this.x) / T, vy: (1 - this.y) / T, vz: (pl.z - this.z) / T, life: T + .2, r: 0, dmg: 12 }); sfx('rocket', clamp(1 - d / 150, 0, 1)) }
      this.sync(); return
    }
    if (this.kind === 'wither') {
      if (d > 28) { this.x += dx / d * 7 * dt; this.z += dz / d * 7 * dt } else if (d < 16) { this.x -= dx / d * 4 * dt; this.z -= dz / d * 4 * dt }
      this.y = 15 + Math.sin(this.t * 1.5) * 2; this.g.rotation.y = Math.atan2(dx, dz); this.heads[1].rotation.y = Math.sin(this.t * 2) * .5; this.heads[2].rotation.y = -Math.sin(this.t * 2) * .5;
      if (this.cd <= 0) { this.cd = this.hp < this.max / 2 ? .8 : 1.3; const tg = raidTarget(pl.x + rand(-18, 18), pl.z + rand(-18, 18)); const T = 1.5; sfx('rocket', clamp(1 - d / 150, 0, 1)); new Proj({ type: 'skull', team: 'foe', x: this.x, y: this.y, z: this.z, vx: (tg.x - this.x) / T, vy: -this.y / T, vz: (tg.z - this.z) / T, life: T + .2, r: 9, pow: 55 }) }
    } else {
      this.a += dt * .55; this.cx += (pl.x - this.cx) * dt * .35; this.cz += (pl.z - this.cz) * dt * .35; const R = 55; const pos = (a, i) => ({ x: this.cx + Math.cos(a) * R, z: this.cz + Math.sin(a) * R * .85, y: 28 + 14 * Math.sin(a * 1.3) - 4 }); const hp = pos(this.a); this.x = hp.x; this.z = hp.z; this.y = hp.y;
      this.segs.forEach((s, i) => { const p = pos(this.a - i * .08); s.position.set(p.x - this.x, p.y - this.y, p.z - this.z); if (i > 0) { const q = pos(this.a - (i - 1) * .08); s.lookAt(this.x + q.x - this.x, this.y + q.y - this.y, this.z + q.z - this.z) } });
      const nx = pos(this.a + .1); this.segs[0].lookAt(nx.x, nx.y, nx.z); for (const [w, s] of this.wings) w.rotation.z = s * Math.sin(this.t * 4) * .7;
      if (this.cd <= 0) { this.cd = 2.4; for (let i = 0; i < 3; i++) { const {x: tx, z: tz} = raidTarget(pl.x + rand(-24, 24), pl.z + rand(-24, 24)), T = 1.4; new Proj({ type: 'fireball', color: '#c050ff', team: 'foe', x: this.x, y: this.y, z: this.z, vx: (tx - this.x) / T, vy: -this.y / T, vz: (tz - this.z) / T, life: T + .2, r: 10, pow: 60 }) } sfx('rocket', clamp(1 - d / 150, 0, 1)) }
    }
    this.sync()
  }
  sync() { if (this.kind === 'dragon') { this.g.position.set(this.x, this.y, this.z) } else this.g.position.set(this.x, this.y, this.z) }
}

export class Pickup {
  constructor(x, z, val, kind) { this.x = x; this.z = z; this.val = val; this.kind = kind || 'cash'; this.t = rand(0, 6); this.life = kind ? 60 : 90; const PC = { hp: '#ff4d6d', ar: '#4cc9f0', frenzy: '#ffe066', dmg: '#ff8a00' }; this.m = new THREE.Mesh(kind ? bx(.9, .9, .9) : bx(.7, .35, .02), bmat(kind ? PC[kind] : '#4cff7a')); this.m.scale.set(1.2, 1.2, 1.2); this.m.position.set(x, 1, z); A.scene.add(this.m); G.pickups.push(this) }
}

/* ---------- bucle de actores ---------- */
export function stepActors(dt, pdt) {
  for (const v of G.vehicles) v.step(v.driver === 'player' ? pdt : dt);
  const vs = G.vehicles; for (let i = 0; i < vs.length; i++) { const a = vs[i]; if (a.dead) continue; for (let j = i + 1; j < vs.length; j++) { const b = vs[j]; if (b.dead) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), m = (a.S.len + b.S.len) * .42; if (d < m && d > .01 && Math.abs(a.y - b.y) < 2) { const nx = dx / d, nz = dz / d, rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; const push = (m - d) * .5; a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push; if (rv < 0) { const ma = a.S.m, mb = b.S.m, j2 = -(1.3) * rv / (1 / ma + 1 / mb); a.vx -= j2 / ma * nx; a.vz -= j2 / ma * nz; b.vx += j2 / mb * nx; b.vz += j2 / mb * nz; const imp = -rv; if (imp > 4) { sfx('crash', clamp(imp / 25, .1, 1) * clamp(1 - dist(a, G.player) / 90, 0, 1)); FX.puff((a.x + b.x) / 2, 1, (a.z + b.z) / 2, 3, 'spark', 4); a.hurt(imp * 1.4 * mb / ma, a === G.player.veh ? 'p' : 'n'); b.hurt(imp * 1.4 * ma / mb, a === G.player.veh ? 'p' : 'n'); if (a === G.player.veh || b === G.player.veh) G.heat += 1 } } } } }
  for (const v of vs) { if (v.dead || v.speed < 3.5) continue; for (const p of G.peds) { if (p.dead || p.state === 'rag') continue; const dx = p.x - v.x, dz = p.z - v.z; if (Math.abs(dx) > 4 || Math.abs(dz) > 4) continue; const f = dx * Math.sin(v.h) + dz * Math.cos(v.h), l = Math.abs(-dx * Math.cos(v.h) + dz * Math.sin(v.h)); if (f > -v.S.len * .5 && f < v.S.len * .6 && l < v.S.w * .6 + .4) { p.hurt(v.speed * 2.2, { x: v.vx / (v.speed || 1), z: v.vz / (v.speed || 1) }, v === G.player.veh ? 'p' : 'n'); if (v === G.player.veh) { p.remember('el jugador me atropelló con un coche'); sfx('hit', .6) } } } }
  for (const p of G.peds) p.step(dt); for (const b of G.bosses) b.step(dt); for (const q of G.projs) q.step(dt);
  for (const k of G.pickups) { k.t += dt; k.life -= dt; k.m.position.y = 1 + Math.sin(k.t * 3) * .2; k.m.rotation.y += dt * 3; const d = Math.hypot(G.player.x - k.x, G.player.z - k.z); const mg = (G.hooks.magnet ? G.hooks.magnet() : 0); if (mg && d < 14 && d > 1) { k.x += (G.player.x - k.x) / d * 16 * dt; k.z += (G.player.z - k.z) / d * 16 * dt } if (d < (G.player.veh ? 4 : 2.2)) { k.life = -1; if (k.kind !== 'cash') G.hooks.powerup(k.kind); else G.hooks.addMoney(k.val, '+$' + k.val) } }
  const cl = (arr, fn) => { for (let i = arr.length - 1; i >= 0; i--) if (fn(arr[i])) arr.splice(i, 1) };
  cl(G.vehicles, v => { if (v.dead && v.mesh.parent) { A.scene.remove(v.mesh) } return v.dead });
  cl(G.peds, p => { if (p.remove) { A.scene.remove(p.mesh); return true } return false });
  cl(G.bosses, b => { if (b.dead) { A.scene.remove(b.g); return true } return false });
  cl(G.projs, q => { if (q.dead) { A.scene.remove(q.mesh); return true } return false });
  cl(G.pickups, k => { if (k.life <= 0) { A.scene.remove(k.m); return true } return false });
  cl(A.wrecks, w => { w.t -= dt; if (Math.random() < dt * 5) FX.puff(w.x, 1.2, w.z, 1, 'fire', 2); if (w.t <= 0) { A.scene.remove(w.m); return true } return false });
}
export function despawnFar(px, pz, R) {
  for (const v of G.vehicles) if (!v.dead && v !== G.player.veh && v.driver !== 'player' && Math.hypot(v.x - px, v.z - pz) > R) { v.dead = true; v.mesh.visible = false; v.silent = true }
  for (const p of G.peds) if (Math.hypot(p.x - px, p.z - pz) > R) p.remove = true;
  for (const b of G.bosses) if (b.kind === 'creeper' && Math.hypot(b.x - px, b.z - pz) > R * 1.3) { b.dead = true; b.g.visible = false }
}
export function disposeAll() { for (const v of G.vehicles) A.scene.remove(v.mesh); for (const p of G.peds) A.scene.remove(p.mesh); for (const b of G.bosses) A.scene.remove(b.g); for (const q of G.projs) A.scene.remove(q.mesh); for (const k of G.pickups) A.scene.remove(k.m); G.vehicles.length = G.peds.length = G.bosses.length = G.projs.length = G.pickups.length = 0 }
