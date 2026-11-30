import { THREE, G, P, SAVE, save, rand, clamp, lerp, col, sfx } from './core.js';
import { W, nearBuildings, chunkAt, pushOut } from './world.js';
import { player } from './actors.js';
import { track, addXP } from './fun.js';

// Fase 1 (día/noche, atracos) y fase 2 (recursos, crafteo, pesca, mascota).
export const SYS = { robbing: null, heist: null, fish: null, pet: null, skyT: -9, scene: null, toast: () => { }, feed: () => { } };
const NIGHT = ['#04061a', '#121a44', '#1c2150'];
export const INV_NAMES = { madera: '🪵', piedra: '🪨', hierro: '⛓', pescado: '🐟', carne: '🍖' };

export function initSystems(o) {
  Object.assign(SYS, { toast: o.toast, feed: o.feed, scene: o.scene });
  G.robbed = new Set(); G.dayT = G.dayT ?? .3;
  if (SAVE.pet) spawnPet();
}

/* ---------- día y noche ---------- */
export function clockText() {
  const m = Math.floor(((G.dayT ?? .3) * 1440) % 1440), h = Math.floor(m / 60), mi = m % 60;
  return '🕒 ' + String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0') + (h >= 6 && h < 19 ? ' ☀' : ' 🌙');
}
export function dayNight(dt) {
  G.dayT = ((G.dayT ?? .3) + dt / 360) % 1;
  const a = (G.dayT - .25) * Math.PI * 2, day = clamp(Math.sin(a) * 2.2, 0, 1), T = G.theme;
  if (!T || !W.sun) return;
  W.sun.intensity = lerp(.15, T.sunI, day); W.hemi.intensity = lerp(.3, T.hemiI, day);
  if (W.scene && W.scene.fog) W.scene.fog.color.copy(col(T.fog)).lerp(col('#0a0d2a'), 1 - day);
  if (G.t - SYS.skyT > .5) { SYS.skyT = G.t; skyBlend(day, T) }
}
function skyBlend(day, T) {
  const sg = W.sky.geometry, pa = sg.attributes.position, ca = sg.attributes.color;
  const c0 = col(T.sky[0]).clone().lerp(col(NIGHT[0]), 1 - day), c1 = col(T.sky[1]).clone().lerp(col(NIGHT[1]), 1 - day), c2 = col(T.sky[2]).clone().lerp(col(NIGHT[2]), 1 - day), tmp = new THREE.Color();
  for (let i = 0; i < pa.count; i++) { const y = pa.getY(i) / 1500; if (y > 0) tmp.copy(c1).lerp(c0, Math.pow(y, .6)); else tmp.copy(c1).lerp(c2, Math.min(1, -y * 4 + .3)); ca.setXYZ(i, tmp.r, tmp.g, tmp.b) }
  ca.needsUpdate = true;
}

/* ---------- atracos ---------- */
function edgeDist(b) { return Math.hypot(Math.max(Math.abs(player.x - b.x) - b.hw, 0), Math.max(Math.abs(player.z - b.z) - b.hd, 0)) }
export function nearTarget() {
  let best = null, bd = 4.5;
  nearBuildings(player.x, player.z, 7, b => {
    if (!b.kind || b.dead) return;
    const dx = Math.max(Math.abs(player.x - b.x) - b.hw, 0), dz = Math.max(Math.abs(player.z - b.z) - b.hd, 0), d = Math.hypot(dx, dz);
    if (d < bd) { bd = d; best = b }
  });
  return best
}
export function startRob(b) {
  if (G.robbed.has(b.id)) { SYS.toast('Ya no hay dinero aquí', 1.2); return true }
  if (b.kind === 'bank') { if (SYS.heist) return true; SYS.heist = { b, t: 22 }; SYS.toast('🏦 ASALTO AL BANCO · aguanta 22 s', 2.2); G.heat += 20 }
  else { if (SYS.robbing) return true; SYS.robbing = { b, t: 5 }; SYS.toast('🏪 ATRACANDO · 5 s', 1.5); G.heat += 10 }
  sfx('horn'); return true
}
export function updateRob(dt) {
  const r = SYS.robbing;
  if (r) {
    const d = edgeDist(r.b);
    if (d > 4 || r.b.dead) { SYS.robbing = null; SYS.toast('Te fuiste: atraco cancelado', 1.4) }
    else { r.t -= dt; if (r.t <= 0) { const pay = 150 + Math.round(Math.random() * 350); G.robbed.add(r.b.id); G.heat += 15; SYS.robbing = null; track('rob'); addXP(40); G.hooks.addMoney(pay, 'Tienda robada +$' + pay) } }
  }
  const h = SYS.heist;
  if (h) {
    const b = h.b, d = Math.hypot(player.x - b.x, player.z - b.z);
    if (d > b.hw + 8 || b.dead) { SYS.heist = null; SYS.toast('Asalto cancelado', 1.4) }
    else { h.t -= dt; G.heat += 4 * dt; if (h.t <= 0) { const pay = 3000 + Math.round(Math.random() * 3000); G.robbed.add(b.id); G.heat += 40; SYS.heist = null; track('rob'); addXP(200); G.hooks.addMoney(pay, 'Banco +$' + pay); SYS.toast('💰 BANCO ASALTADO +$' + pay, 2.5) } }
  }
}

/* ---------- recursos (árboles y rocas) ---------- */
export function nearRes() {
  let best = null, bd = 4.5; const cx = Math.floor(player.x / P), cz = Math.floor(player.z / P);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const ch = G.chunks.get((cx + i) + ',' + (cz + j)); if (!ch || !ch.props) continue;
    for (const p of ch.props) { const d = Math.hypot(p.x - player.x, p.z - player.z); if (d < bd) { bd = d; best = p } }
  }
  return best
}
export function harvest(p) {
  if ((p.cd || 0) > G.t) { SYS.toast('Aún no vuelve a dar', 1); return }
  p.cd = G.t + 25; let msg;
  if (p.t === 'tree') { const n = 1 + Math.floor(Math.random() * 3); SAVE.inv.madera += n; msg = '🪵 +' + n + ' madera' }
  else { const n = 1 + Math.floor(Math.random() * 2); SAVE.inv.piedra += n; msg = '🪨 +' + n + ' piedra'; if (Math.random() < .3) { SAVE.inv.hierro += 1; msg += ' · ⛓ +1 hierro' } }
  track('res'); addXP(4); save(); sfx('ok'); SYS.feed(msg)
}

/* ---------- pesca ---------- */
export function nearWater() {
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, c = chunkAt(player.x + Math.cos(a) * 7, player.z + Math.sin(a) * 7); if (c && c.kind === 0) return true }
  return false
}
export function startFish() { if (SYS.fish) return; SYS.fish = { t: rand(3, 6) }; SYS.toast('🎣 Pescando...', 1.5) }
export function updateFish(dt) {
  const f = SYS.fish; if (!f) return;
  if (!nearWater()) { SYS.fish = null; SYS.toast('Te alejaste del agua', 1); return }
  f.t -= dt;
  if (f.t <= 0) { SYS.fish = null; if (Math.random() < .2) { SYS.toast('🥾 Solo sacaste una bota', 1.5); return } SAVE.inv.pescado += 1; track('fish'); addXP(15); save(); sfx('cash', .3); SYS.toast('🐟 ¡Pescado!', 1.5) }
}

/* ---------- mascota (perro) ---------- */
export function spawnPet() {
  if (SYS.pet || !SYS.scene) return;
  const g = new THREE.Group(), mat = c => new THREE.MeshLambertMaterial({ color: c });
  const add = (w, h, d, c, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); b.position.set(x, y, z); g.add(b); return b };
  add(.5, .35, .9, '#c9975b', 0, .55, 0); add(.38, .38, .38, '#c9975b', 0, .8, .55); add(.12, .12, .1, '#222', 0, .85, .76); add(.1, .2, .12, '#8a5a2b', .15, .9, .6);
  const tail = add(.08, .08, .4, '#c9975b', 0, .7, -.5);
  const legs = [[-.15, .15], [.15, .15], [-.15, -.3], [.15, -.3]].map(([x, z]) => add(.12, .3, .12, '#8a5a2b', x, .15, z));
  SYS.scene.add(g); SYS.pet = { g, tail, legs, x: player.x - 2, z: player.z, t: 0 }; SAVE.pet = 1; save()
}
export function updatePet(dt) {
  const p = SYS.pet; if (!p) return; p.t += dt;
  const bx = player.x - Math.sin(player.h) * 2.2, bz = player.z - Math.cos(player.h) * 2.2, dx = bx - p.x, dz = bz - p.z, d = Math.hypot(dx, dz);
  if (d > 40) { p.x = bx; p.z = bz }
  else if (d > 1.6) { const sp = Math.min(7, 2 + d * 1.2) * dt; p.x += dx / d * sp; p.z += dz / d * sp; p.g.rotation.y = Math.atan2(dx, dz) }
  const h = pushOut(p.x, p.z, .4); if (h) { p.x += h.dx; p.z += h.dz }
  p.g.position.set(p.x, 0, p.z); p.tail.rotation.y = Math.sin(p.t * 12) * .6;
  const w = d > 1.6 ? Math.sin(p.t * 14) * .6 : 0; p.legs[0].rotation.x = w; p.legs[1].rotation.x = -w; p.legs[2].rotation.x = -w; p.legs[3].rotation.x = w;
}

/* ---------- crafteo ---------- */
export const RECIPES = [
  { n: '🍖 Comer pescado', d: 'Recupera 40 de vida', c: { pescado: 1 }, f: pl => { pl.hp = Math.min(100, pl.hp + 40) } },
  { n: '🦺 Chaleco', d: '+30 de armadura', c: { madera: 2, piedra: 2 }, f: pl => { SAVE.armor = Math.min(100, SAVE.armor + 30); pl.armor = SAVE.armor } },
  { n: '🔧 Reparar coche', d: 'Pon a tope el coche en el que estás', c: { hierro: 2, madera: 1 }, f: pl => { if (!pl.veh) return false; pl.veh.hp = pl.veh.S.hp } }
];
export function craft(i) {
  const r = RECIPES[i];
  for (const k in r.c) if ((SAVE.inv[k] || 0) < r.c[k]) { SYS.toast('Te faltan materiales', 1.2); return false }
  if (r.f(player) === false) { SYS.toast('Súbete a un coche', 1.2); return false }
  for (const k in r.c) SAVE.inv[k] -= r.c[k];
  save(); sfx('ok'); SYS.toast('Hecho: ' + r.n, 1.4); return true
}

/* ---------- texto de ayuda en pantalla ---------- */
export function promptText() {
  if (SYS.robbing) return '🏪 Atracando... ' + Math.ceil(SYS.robbing.t) + 's';
  if (SYS.heist) return '🏦 ASALTO · ' + Math.ceil(SYS.heist.t) + 's';
  if (player.veh) return '';
  const b = nearTarget(); if (b) return b.kind === 'bank' ? 'E: asaltar ' + b.name : 'E: atracar ' + b.name;
  const r = nearRes(); if (r) return r.t === 'tree' ? 'E: talar árbol' : 'E: picar roca';
  if (nearWater()) return 'E: pescar';
  return '';
}

/* ---------- modo "fallos controlados" (efectos originales, uno cada 14-22 s) ---------- */
const GLITCHES = [
  { n: 'coches rebotando', run: () => { for (const v of G.vehicles) if (!v.dead && !v.driver && Math.random() < .5) v.vy = 9 } },
  { n: 'tiempo lento', run: () => { SYS.slowT = 4 } },
  { n: 'gravedad rara', run: () => { G.grav = .35; SYS.gravT = 6 } },
  { n: 'colores rotos', run: () => { SYS.colorT = 5 } },
  { n: 'temblor', run: () => { G.shake = Math.min(2, G.shake + 1.2) } }
];
export function updateGlitch(dt, on) {
  SYS.slowT = Math.max(0, (SYS.slowT || 0) - dt);
  if (SYS.gravT > 0) { SYS.gravT -= dt; if (SYS.gravT <= 0) G.grav = 1 }
  if (SYS.colorT > 0) { SYS.colorT -= dt; document.body.style.filter = SYS.colorT > 0 ? `hue-rotate(${(G.t * 90) % 360}deg) saturate(2)` : '' }
  if (!on) return;
  SYS.next = (SYS.next ?? 10) - dt;
  if (SYS.next <= 0) { SYS.next = rand(14, 22); const g = GLITCHES[Math.floor(Math.random() * GLITCHES.length)]; g.run(); SYS.toast('⚠ FALLO: ' + g.n, 2) }
}
