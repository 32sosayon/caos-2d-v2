import { THREE, G, SAVE, rand, pick, col, sfx, clamp } from './core.js';
import { W } from './world.js';
import { Pickup, FX, player } from './actors.js';

// Sucesos originales: dioses, entidades de otro plano y visiones psicodélicas.
export const EV = { cur: null, next: 40, psy: 0, target: 0, t: 0, hud: '', ctx: null, list: [], orbs: [] };
export const EVENTS = { grieta: '🌀 La Grieta', ciervo: '🦌 Dios Ciervo', serpiente: '🐍 Serpiente de luz', gravedad: '🪐 Gravedad dormida' };
const PH = ['Bienvenido.', 'Todo es uno.', 'Mira más hondo.', 'Recuerda.', 'No estás solo.', 'Respira.', 'Eres patrón.', 'Sigue la luz.', 'Ya estabas aquí.'];
export function initEvents(ctx) { EV.ctx = ctx }
const add = o => { W.scene.add(o); EV.list.push(o); return o };
const MB = c => new THREE.MeshBasicMaterial({ color: c });
const rainbow = (t, off = 0) => new THREE.Color().setHSL((t * .15 + off) % 1, .9, .6);
function orb(x, y, z, hue) {
  const g = new THREE.Group(); g.position.set(x, y, z); const m = new THREE.Mesh(new THREE.OctahedronGeometry(.9), MB('#fff')); g.add(m); const b = new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, 40, 6), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .35 })); b.position.y = 20; g.add(b); g.userData.hue = hue; add(g); EV.orbs.push(g); return g
}
function elf(i) {
  const g = new THREE.Group(); const a = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, 0), new THREE.MeshBasicMaterial({ color: '#fff', wireframe: true })); const b = new THREE.Mesh(new THREE.OctahedronGeometry(.7), MB('#fff')); g.add(a, b); g.userData = { a, b, i }; add(g); return g
}
function stag() {
  const g = new THREE.Group(), M = (c, e) => new THREE.MeshLambertMaterial({ color: c, emissive: e || '#000' }); const p = (w, h, d, c, x, y, z, e) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), e ? MB(c) : M(c)); m.position.set(x, y, z); g.add(m); return m };
  p(3, 3, 6, '#2b1d14', 0, 5, 0); p(1.2, 3, 1.2, '#2b1d14', 0, 7, 3.2); p(1.8, 1.8, 2.4, '#3a2a1e', 0, 8.7, 4.2);
  for (const x of [-1, 1]) for (const z of [-2.2, 2.2]) p(.8, 4, .8, '#1f1510', x * 1.1, 2, z);
  for (const s of [-1, 1]) { p(.3, 4.5, .3, '#ffd23f', s * .8, 11, 4, 1); p(2.6, .3, .3, '#ffd23f', s * 1.8, 12.2, 4, 1); p(2, .3, .3, '#ffe9a0', s * 2.4, 13.4, 4, 1); p(.3, 2, .3, '#ffd23f', s * 3.2, 13.2, 4, 1) }
  p(.7, .7, .1, '#fff', -.45, 9, 5.45, 1); p(.7, .7, .1, '#fff', .45, 9, 5.45, 1); g.scale.setScalar(1.4); return g
}
export function startEvent(name) {
  if (EV.cur || !EV.ctx) return; const c = EV.ctx, e = EV.cur = { name, t: 0, timer: 70, got: 0, done: false }; const f = c.fwd(), px = player.x, pz = player.z; EV.orbs = [];
  if (name === 'grieta') {
    c.say('Algo se abre en el cielo'); EV.target = 1; e.rift = add(new THREE.Group()); e.rift.position.set(px + f.x * 70, 45, pz + f.z * 70);
    for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(8 + i * 5, .6, 8, 48), MB('#fff')); r.userData.i = i; e.rift.add(r) }
    e.elves = []; for (let i = 0; i < 6; i++) e.elves.push(elf(i)); for (let i = 0; i < 6; i++) { const a = rand(0, 6.28), d = rand(30, 90); orb(px + Math.cos(a) * d, 3, pz + Math.sin(a) * d, i / 6) }
  } else if (name === 'ciervo') {
    c.say('El Dios Ciervo despierta'); EV.target = .35; e.timer = 90; e.s = add(stag()); const a = rand(0, 6.28); e.s.position.set(px + Math.cos(a) * 50, 0, pz + Math.sin(a) * 50); e.dir = a + Math.PI; e.near = 0; e.flow = []
  } else if (name === 'serpiente') {
    c.say('La Serpiente de luz cruza'); EV.target = .6; e.timer = 45; e.seg = []; for (let i = 0; i < 36; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(2.4 - i * .03, 2.4 - i * .03, 2.4 - i * .03), MB('#fff')); add(m); e.seg.push(m) } e.a = rand(0, 6.28); e.drop = 1
  } else if (name === 'gravedad') {
    c.say('La gravedad se duerme'); EV.target = .3; e.timer = 28; G.grav = .25; for (const v of G.vehicles) if (!v.dead && Math.hypot(v.x - px, v.z - pz) < 70) v.vy = rand(8, 16)
  }
  sfx('bt', 1)
}
function endEvent(win) {
  const e = EV.cur; if (!e) return; const c = EV.ctx; G.grav = 1; EV.target = 0; for (const o of EV.list) { W.scene.remove(o) } EV.list.length = 0; EV.orbs = []; EV.hud = '';
  if (win) { const pay = { grieta: 1000, ciervo: 500, serpiente: 400, gravedad: 0 }[e.name]; if (pay) { c.money(pay); c.say('+$' + pay) } if (e.name === 'ciervo') { player.hp = 100; player.armor = Math.min(100, player.armor + 25) } }
  EV.cur = null; EV.next = rand(90, 150)
}
export function updateEvents(dt, enabled) {
  EV.t += dt; const e = EV.cur, c = EV.ctx; if (!c) return;
  if (!e) { if (enabled) { EV.next -= dt; if (EV.next <= 0) startEvent(pick(['grieta', 'ciervo', 'serpiente', 'gravedad'])) } }
  else {
    e.t += dt; e.timer -= dt; const px = player.x, pz = player.z;
    if (e.name === 'grieta') {
      e.rift.children.forEach((r, i) => { r.rotation.x += dt * (.4 + i * .3); r.rotation.y += dt * (.6 - i * .2); r.material.color.copy(rainbow(EV.t, i * .15)) });
      e.elves.forEach((g, i) => { const a = EV.t * .7 + i * 1.047, R = 9 + (i % 2) * 5; g.position.set(px + Math.cos(a) * R, 7 + Math.sin(EV.t * 1.3 + i) * 3 + (i % 3) * 2, pz + Math.sin(a) * R); g.userData.a.rotation.x += dt; g.userData.a.rotation.y += dt * 1.4; g.userData.b.rotation.y -= dt * 2; g.userData.a.material.color.copy(rainbow(EV.t, i * .17)); g.userData.b.material.color.copy(rainbow(EV.t + 3, i * .17)) });
      if (Math.floor(e.t / 6) !== e.ph) { e.ph = Math.floor(e.t / 6); c.say(pick(PH), 1.6) }
      e.got = 6 - EV.orbs.length; EV.hud = '🌀 ' + e.got + '/6 · ' + Math.max(0, e.timer | 0) + 's'; if (EV.orbs.length === 0) return endEvent(true)
    } else if (e.name === 'ciervo') {
      e.s.position.x += Math.cos(e.dir) * 3 * dt; e.s.position.z += Math.sin(e.dir) * 3 * dt; e.s.rotation.y = Math.atan2(Math.cos(e.dir), Math.sin(e.dir)); e.s.children.forEach((m, i) => { if (i > 5) m.material.color.copy(rainbow(EV.t, i * .03)) });
      if (Math.random() < dt * 8 && e.flow.length < 70) { const m = new THREE.Mesh(new THREE.BoxGeometry(.5, .5, .5), MB('#fff')); m.material.color.copy(rainbow(EV.t * 3, Math.random())); m.position.set(e.s.position.x + rand(-3, 3), .25, e.s.position.z + rand(-3, 3)); add(m); e.flow.push(m) }
      const d = Math.hypot(e.s.position.x - px, e.s.position.z - pz); e.near = d < 12 ? e.near + dt : Math.max(0, e.near - dt); EV.hud = '🦌 ' + Math.round(d) + ' m'; if (Math.random() < dt * 2) FX.puff(e.s.position.x, 12, e.s.position.z, 1, 'spark', 1);
      if (e.near > 3.5) { c.say('El Ciervo te bendice'); FX.puff(e.s.position.x, 6, e.s.position.z, 40, 'green', 8); return endEvent(true) }
    } else if (e.name === 'serpiente') {
      e.a += dt * .5; const R = 75; const pos = a => new THREE.Vector3(px + Math.cos(a) * R, 42 + Math.sin(a * 3) * 9, pz + Math.sin(a) * R * .8); e.seg.forEach((m, i) => { const p = pos(e.a - i * .045); m.position.copy(p); m.material.color.copy(rainbow(EV.t, i * .03)); m.rotation.y += dt });
      e.drop -= dt; if (e.drop <= 0) { e.drop = 2.2; const h = pos(e.a); const k = new Pickup(px + rand(-35, 35), pz + rand(-35, 35), 150); FX.puff(h.x, h.y, h.z, 8, 'spark', 4) } EV.hud = '🐍 ' + Math.max(0, e.timer | 0) + 's'
    } else if (e.name === 'gravedad') {
      if (Math.random() < dt * .6) { const vs = G.vehicles.filter(v => !v.dead); if (vs.length) { const v = pick(vs); v.vy = rand(8, 14) } } EV.hud = '🪐 ' + Math.max(0, e.timer | 0) + 's'
    }
    for (const o of EV.orbs) { o.rotation.y += dt * 2; o.position.y = 3 + Math.sin(EV.t * 2 + o.position.x) * .6; o.children[0].material.color.copy(rainbow(EV.t * 2, o.userData.hue)); if (Math.hypot(o.position.x - px, o.position.z - pz) < 3.2) { W.scene.remove(o); EV.orbs.splice(EV.orbs.indexOf(o), 1); c.money(100); sfx('ok'); FX.puff(o.position.x, 3, o.position.z, 10, 'purple', 5); break } }
    if (e.timer <= 0) return endEvent(false)
  }
  // psicodelia: sube y baja suave
  EV.psy += (EV.target - EV.psy) * Math.min(1, dt * .8); const ps = EV.psy, cv = c.canvas, ov = c.overlay;
  if (false && ps > .02) { /* efecto psicodelico (hue-rotate/saturate) desactivado a peticion del usuario */ cv.style.filter = `hue-rotate(${(EV.t * 35) % 360}deg) saturate(${1 + ps * 1.4}) contrast(${1 + ps * .12})`; ov.style.opacity = ps * .45; G.fovAdd = Math.sin(EV.t * 1.3) * 7 * ps; if (W.scene.fog) W.scene.fog.color.setHSL((EV.t * .05) % 1, .6, .55); W.sky.material.color.setHSL((EV.t * .04) % 1, .5, .75); for (const ch of G.chunks.values()) ch.group.scale.y = 1 + .025 * ps * Math.sin(EV.t * 2 + ch.cx + ch.cz) }
  else if (EV.wasOn) { cv.style.filter = ''; ov.style.opacity = 0; G.fovAdd = 0; W.sky.material.color.set('#fff'); if (G.theme && W.scene.fog) W.scene.fog.color.set(G.theme.fog); for (const ch of G.chunks.values()) ch.group.scale.y = 1 }
  EV.wasOn = ps > .02
}
