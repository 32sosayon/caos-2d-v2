import { THREE, G, P, RW, SAVE, save, THEMES, MODES, rand, ri, clamp, lerp, pick, col, auInit, sfx, engineOff, radio } from './core.js';
import { initWorld, applyTheme, updateChunks, buildingAtPoint, nearBuildings, pushOut, W, initRust, RUST } from './world.js';
import { cargarMapaCompartido } from './mapa.js';
import { People } from './people.js';
import { initEvents, updateEvents, EV, EVENTS, startEvent } from './events.js';
import { updateGlitch, initSystems, dayNight, updateRob, updateFish, updatePet, spawnPet, nearTarget, nearRes, nearWater, harvest, startRob, startFish, promptText, clockText, SYS, RECIPES, craft, INV_NAMES } from './systems.js';
import { MIX, speak, LORE, checkLore, PERKS, perk, perkChoices, takePerk, GANGS, turf, owned, gangWin, CROPS, farmSlots, plots, startArena, arenaKill, updateMix, svText, svReset } from './mix.js';
import { FUN, xpNeed, recalc, dmgMul, addXP, onKill, track, initChallenges, chalText, PU, randPU, applyPU, updateFun, buffText } from './fun.js';
import { initActors, updateFx, stepActors, despawnFar, disposeAll, player, Vehicle, VT, Ped, Proj, Boss, Pickup, FX, explode, nearestNode } from './actors.js';

const $ = id => document.getElementById(id);
const cv = $('c'); const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: SAVE.quality >= 2, powerPreference: 'high-performance' });
const scene = new THREE.Scene(); const pcam = new THREE.PerspectiveCamera(65, 1, .3, 1500), ocam = new THREE.OrthographicCamera(-1, 1, 1, -1, -800, 2500);
let cam = pcam;
/* aspecto más realista (experimental con #aces y #shadows en la URL); granulado y viñeta siempre */
if (location.hash.includes('aces')) { renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.4 }
W.shadows = location.hash.includes('shadows') && SAVE.quality >= 2 && !(matchMedia('(pointer:coarse)').matches); // experimental: #shadows
function setupShadows() { if (!W.shadows) return; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; const sh = W.sun.shadow; W.sun.castShadow = true; sh.mapSize.set(2048, 2048); const c = sh.camera; c.left = c.bottom = -90; c.right = c.top = 90; c.near = 10; c.far = 700; sh.bias = -.0004; sh.normalBias = .6 }
const touchDev = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
function resize() { renderer.setPixelRatio([.7, 1, Math.min(devicePixelRatio, 1.5)][SAVE.quality] || 1); renderer.setSize(innerWidth, innerHeight, false); pcam.aspect = innerWidth / innerHeight; pcam.updateProjectionMatrix(); setOrtho() }
let orthoH = 38; function setOrtho() { const a = innerWidth / innerHeight; ocam.left = -orthoH * a; ocam.right = orthoH * a; ocam.top = orthoH; ocam.bottom = -orthoH; ocam.updateProjectionMatrix() }
addEventListener('resize', resize);
cargarMapaCompartido(); People.density = .45;
initWorld(scene); setupShadows(); initActors(scene); player.init();
const ST = { paused: true, started: false, mode: SAVE.mode, mission: null, myCar: null, lastMission: 0, drift: 0, driftT: 0, driftShown: 0, dirT: 5, spawnT: 0, hudT: 0, wasted: 0, btOn: false, kills: 0, nearPed: null, talkPed: null, feed: [], toastT: 0, camMode: 0, camNames: ['Persecución', 'Lejana', 'Primera persona', '2D desde arriba', 'Isométrica', 'Cine TV', '2D lateral'], radio: false };
G.input = { x: 0, y: 0 };

/* ---------- ayudantes de UI ---------- */
function toast(t, d = 1.6) { const e = $('toast'); e.textContent = t; e.style.opacity = 1; ST.toastT = d }
function feed(t) { ST.feed.push({ t, d: 3 }); if (ST.feed.length > 5) ST.feed.shift() }
G.hooks.addMoney = (n, label) => { n = Math.round(n * (1 + .15 * perk('greed'))); SAVE.money += n; if (n >= 25 && !label) popup('+$' + n, player.x, 3, player.z, '#7dff7d'); SAVE.stats.earned = (SAVE.stats.earned || 0) + n; sfx('cash', .6); if (label) feed(label); if (ST.mission && ST.mission.type === 'rampage' && label && label.startsWith('Edificio')) ST.mission.n++ };
G.hooks.bdestroy = b => { track('build'); addXP(15); SAVE.stats.destroyed = (SAVE.stats.destroyed || 0) + 1; G.heat += 5; G.hooks.addMoney(Math.round(40 + b.h0 * 4), 'Edificio destruido +$' + Math.round(40 + b.h0 * 4)) };
G.hooks.pedDown = p => {
  const V = p.V, c = ri(V.cash[0], V.cash[1]); new Pickup(p.x, p.z, c); if (ST.mission && ST.mission.type === 'bounty' && p.hostile) ST.mission.n++;
  if (p.hostile) { player.bt = Math.min(100, player.bt + 25); ST.kills++; onKill(p.variant !== 'gang'); if (perk('vamp')) player.hp = Math.min(100, player.hp + 3 * perk('vamp')); if (perk('boom')) explode(p.x, 1, p.z, 3 + perk('boom'), 20 + 8 * perk('boom'), 'p'); if (p.variant !== 'gang') { FX.puff(p.x, 1, p.z, 12, 'spark', 5); G.shake += .4 } popup('+$' + c, p.x, 2.4, p.z, '#7dff7d'); if (Math.random() < (p.variant === 'gang' ? .12 : .5)) new Pickup(p.x + 1, p.z + 1, 0, randPU()); if (FUN.amb && p.amb) FUN.amb.left-- }
  else if (Math.random() < .04) new Pickup(p.x, p.z, 0, 'hp')
};
G.hooks.powerup = k => applyPU(k, player);
G.hooks.dmgMul = dmgMul;
G.hooks.magnet = () => FUN.buffs.dmg > 0 || FUN.buffs.frenzy > 0 || perk('magnet') ? 1 : 0;
G.hooks.hitmark = (t, d, x, y, z) => { sfx('tick', .6); const c = $('cross'); c.style.borderColor = '#ff4040'; c.style.transform = 'scale(1.4)'; clearTimeout(c._t); c._t = setTimeout(() => { c.style.borderColor = ''; c.style.transform = '' }, 90); popup(String(Math.round(d)), x, y + 1, z, '#fff') };
G.hooks.carDown = v => { if (v.arena) arenaKill(); if (v.loot) { FUN.truck = null; for (let i = 0; i < 9; i++) new Pickup(v.x + rand(-6, 6), v.z + rand(-6, 6), ri(150, 350)); new Pickup(v.x + 2, v.z, 0, randPU()); new Pickup(v.x - 2, v.z, 0, 'dmg'); track('truck'); addXP(180); toast('💰 CAMIÓN BLINDADO DESTRUIDO', 2.2); sfx('level') } else if (!v.silent) new Pickup(v.x, v.z, ri(30, 150)) };
G.hooks.copDown = () => { G.heat += 10 };
G.hooks.bossDown = b => { const pay = Math.round(b.kind === 'golem' ? 1500 : b.kind === 'heli' ? 1800 : b.kind === 'segador' ? 2000 : 2500); G.hooks.addMoney(pay, b.nm + ' derrotado +$' + pay); for (let i = 0; i < 8; i++)new Pickup(b.x + rand(-8, 8), b.z + rand(-8, 8), ri(100, 300)); for (let i = 0; i < 3; i++) new Pickup(b.x + rand(-5, 5), b.z + rand(-5, 5), 0, randPU()); toast(b.nm.toUpperCase() + ' DERROTADO', 2.4); SAVE.stats.bosses = (SAVE.stats.bosses || 0) + 1; track('boss'); addXP(b.kind === 'golem' ? 250 : 500); if (FUN.boss === b) FUN.boss = null; save() };
G.hooks.hurt = d => { const h = $('hurt'); h.style.opacity = Math.min(1, d / 25 + .3); setTimeout(() => h.style.opacity = 0, 200) };
G.hooks.wasted = () => { svReset(); FUN.combo = 0; FUN.buffs.frenzy = FUN.buffs.dmg = 0; ST.wasted = 3.5; $('wasted').style.display = 'flex'; $('wasted').textContent = 'WASTED'; if (ST.mission) failMission('Has muerto') };
G.hooks.hostileOn = () => ST.mode === 'maxpain' || G.heat > 35;
G.hooks.carjack = v => { G.heat += 12; const p = new Ped(v.x + 2, v.z, false); p.scare(v.x, v.z); p.say('¡Mi coche!', 3); p.remember('el jugador me robó el coche') };
G.hooks.shootAt = (x, y, z, team, dmg, tx, tz, acc) => { const pl = player; tx = tx ?? pl.x; tz = tz ?? pl.z; const ty = pl.veh ? 1.2 : 1.1 + pl.y; let dx = tx - x, dy = ty - y, dz = tz - z; const d = Math.hypot(dx, dy, dz) || 1; dx /= d; dy /= d; dz /= d; const s = acc ?? .045; dx += rand(-s, s); dy += rand(-s, s); dz += rand(-s, s); new Proj({ type: 'bullet', team, x, y, z, vx: dx * 60, vy: dy * 60, vz: dz * 60, life: 1.5, dmg }); sfx('shot', clamp(1 - d / 90, 0, .6)) };

/* ---------- entrada ---------- */
const K = {}; const T = { jx: 0, jy: 0, btn: {} };
const keyMap = { arrowup: 'w', arrowdown: 's', arrowleft: 'a', arrowright: 'd' };
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return; let k = e.key.toLowerCase(); k = keyMap[k] || k; if (e.code === 'Space') { K.space = 1; e.preventDefault() } if (K[k]) return; K[k] = 1; auInit();
  if (ST.paused) { if (k === 'escape' && ST.started) closeMenu(); return }
  const m = { f: act, e: act, q: toggleBT, v: nextCam, g: throwTNT, x: nextWeapon, c: callCar, m: () => startMission(), b: () => openMenu('shop'), r: toggleRadio, escape: () => openMenu('play'), h: () => sfx('horn') }[k]; if (m) m(); if (k === 'enter' || k === 'j') K.fire = 1
});
addEventListener('blur', () => { for (const k in K) K[k] = 0; T.btn = {}; drag = null });
addEventListener('keyup', e => { let k = e.key.toLowerCase(); k = keyMap[k] || k; K[k] = 0; if (e.code === 'Space') K.space = 0; if (k === 'enter' || k === 'j') K.fire = 0 });
let drag = null; cv.addEventListener('pointerdown', e => { auInit(); if (ST.paused) return; if (e.button === 0 && !touchDev) K.fire = 1; if (e.button === 2 || touchDev) drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; else drag = { x: e.clientX, y: e.clientY, id: e.pointerId, left: 1 } });
addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; if (touchDev || !drag.left || Math.abs(dx) + Math.abs(dy) > 0) { CAM.yaw -= dx * .006; CAM.pitch = clamp(CAM.pitch + dy * .004, -.2, 1.2); CAM.free = 2 } });
addEventListener('pointerup', e => { if (drag && e.pointerId === drag.id) drag = null; if (!touchDev && e.button === 0) K.fire = 0 }); cv.addEventListener('contextmenu', e => e.preventDefault());
if (touchDev) {
  $('touch').style.display = 'block'; const joy = $('joy'), knob = $('knob'); let jid = null;
  const jm = e => { const r = joy.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let dx = (e.clientX - cx) / 55, dy = (e.clientY - cy) / 55; const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m } T.jx = dx; T.jy = -dy; knob.style.left = 45 + dx * 45 + 'px'; knob.style.top = 45 + dy * 45 + 'px' };
  joy.addEventListener('pointerdown', e => { jid = e.pointerId; try { joy.setPointerCapture(e.pointerId) } catch (_) { } jm(e); auInit(); e.stopPropagation() }); joy.addEventListener('pointermove', e => { if (e.pointerId === jid) jm(e) }); const je = e => { if (e.pointerId === jid) { jid = null; T.jx = T.jy = 0; knob.style.left = knob.style.top = '45px' } }; joy.addEventListener('pointerup', je); joy.addEventListener('pointercancel', je);
  const mk = (id, txt, x, y, s, hold, fn) => { const b = document.createElement('div'); b.className = 'tb' + (s ? ' s' : ''); b.textContent = txt; b.style.cssText = `right:${x}px;bottom:${y}px`; if (s === 2) { b.style.cssText = `right:${x}px;top:${y}px` } $('touch').appendChild(b); b.addEventListener('pointerdown', e => { e.stopPropagation(); auInit(); b.classList.add('on'); if (hold) T.btn[id] = 1; else fn() }); const up = () => { b.classList.remove('on'); if (hold) T.btn[id] = 0 }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up) };
  mk('fire', '🔫\nFUEGO', 20, 150, 0, 1); mk('nit', '🔥\nNITRO', 94, 100, 0, 1); mk('hb', '🛑\nFRENO', 20, 80, 0, 1); mk('jump', '⤒\nSALTO', 20, 20, 0, 1); mk('act', '🚪\nACCIÓN', 94, 24, 0, 0, () => { const p = ST.nearPed; if (!player.veh && p && !nearCar()) talk(); else act() });
  mk('cam', '📷', 10, 16, 2, 0, nextCam); mk('bt', '⏱', 62, 16, 2, 0, toggleBT); mk('menu', '☰', 114, 16, 2, 0, () => openMenu('play')); mk('wp', '🔫', 166, 16, 2, 0, nextWeapon); mk('ms', '📍', 218, 16, 2, 0, () => startMission()); mk('tnt', '💣', 270, 16, 2, 0, throwTNT); mk('car', '🚗', 322, 16, 2, 0, callCar);
  document.querySelectorAll('.tb.s').forEach(b => { b.style.right = ''; }); let li = 0; document.querySelectorAll('.tb.s').forEach(b => { b.style.right = '210px'; b.style.top = (170 + li * 48) + 'px'; b.style.bottom = ''; li++ }); document.querySelectorAll('.tb.s').forEach((b, i) => { b.style.right = '12px'; b.style.top = (172 + i * 48) + 'px' })
}
function readInput() {
  const I = G.input; let x = (K.d ? 1 : 0) - (K.a ? 1 : 0) + T.jx, y = (K.w ? 1 : 0) - (K.s ? 1 : 0) + T.jy; I.x = clamp(x, -1, 1); I.y = clamp(y, -1, 1);
  I.hb = K.space || T.btn.hb; I.nit = K.shift || T.btn.nit; I.run = K.shift || (Math.hypot(T.jx, T.jy) > .9); I.jump = K.space || T.btn.jump; I.fire = K.fire || T.btn.fire
}

/* ---------- acciones ---------- */
const nearCar = () => { let b = null, bd = 5; for (const v of G.vehicles) { if (v.dead || v.S.tank && false) continue; const d = Math.hypot(v.x - player.x, v.z - player.z); if (d < bd) { bd = d; b = v } } return b };
function act() { if (player.dead) return; if (player.veh) { player.exit(); return } const v = nearCar(); if (v) { player.enter(v); return } if (ST.nearPed) { talk(); return } const b = nearTarget(); if (b && startRob(b)) return; const r = nearRes(); if (r) { harvest(r); return } if (nearWater()) { startFish(); return } talk() }
function toggleBT() { if (ST.btOn) { ST.btOn = false; return } if (player.bt < 20) { toast('SIN ENERGÍA'); return } ST.btOn = true; sfx('bt'); if (!player.veh) { player.dive = .7; player.vy = 5.5 } toast('TIEMPO BALA', 1) }
function nextCam() { ST.camMode = (ST.camMode + 1) % ST.camNames.length; CAM.free = 0; $('camname').textContent = '📷 ' + ST.camNames[ST.camMode]; toast(ST.camNames[ST.camMode], .9); applyCamEnv() }
const WEAPONS = ['pistol', 'mini', 'rocket']; const WN = { pistol: 'Pistola', mini: 'Minigun', rocket: 'Lanzacohetes' };
function nextWeapon() { for (let i = 1; i <= 3; i++) { const w = WEAPONS[(WEAPONS.indexOf(player.weapon) + i) % 3]; if (SAVE.weapons[w]) { player.weapon = w; break } } toast(WN[player.weapon], .8) }
function throwTNT() { const d = aimDir(); new Proj({ type: 'tnt', team: 'p', x: player.x, y: 1.6 + player.y, z: player.z, vx: d.x * 14 + (player.veh ? player.veh.vx : 0), vy: 7, vz: d.z * 14 + (player.veh ? player.veh.vz : 0), grav: 20, life: 1.7, r: 14, pow: 100 }); G.heat += 3 }
function toggleRadio() { ST.radio = !ST.radio; radio(ST.radio); toast(ST.radio ? '📻 RADIO ON' : '📻 RADIO OFF', .8) }
function callCar() {
  if (ST.myCar && !ST.myCar.dead && ST.myCar !== player.veh) { ST.myCar.dead = true; ST.myCar.silent = true; ST.myCar.mesh.visible = false }
  const f = CAM.fwd(); let x = player.x + f.x * 12, z = player.z + f.z * 12; const h = pushOut(x, z, 3); if (h) { x += h.dx * 2; z += h.dz * 2 }
  const v = new Vehicle(SAVE.car, x, z, Math.atan2(-f.x, -f.z) + Math.PI, null, null); v.h = Math.atan2(f.x, f.z); ST.myCar = v; sfx('ok'); toast('🚗 ' + VT[SAVE.car].n, 1)
}
const _v3 = new THREE.Vector3(), _ray = new THREE.Raycaster();
function aimDir() {
  if (ST.camMode >= 3 && ST.camMode !== 5 || player.veh && ST.camMode === 2) { const h = player.veh ? player.veh.h : player.h; return { x: Math.sin(h), y: 0, z: Math.cos(h) } }
  const f = new THREE.Vector3(); pcam.getWorldDirection(f); let best = null, bd = 1e9; const consider = (x, y, z) => { const dx = x - pcam.position.x, dy = y - pcam.position.y, dz = z - pcam.position.z, d = Math.hypot(dx, dy, dz); if (d > 90 || d < 3) return; const c = (dx * f.x + dy * f.y + dz * f.z) / d; if (c > .93 && d < bd) { bd = d; best = [x, y, z] } };
  if (touchDev || true) { for (const p of G.peds) if (!p.dead && p.hostile) consider(p.x, 1.2, p.z); for (const b of G.bosses) if (!b.dead) consider(b.x, b.y + 1, b.z); for (const v of G.vehicles) if (!v.dead && v.ai && v.ai.mode === 'cop') consider(v.x, 1.2, v.z) }
  const mz = new THREE.Vector3(player.x, 1.4 + player.y, player.z); let tgt;
  if (best) tgt = new THREE.Vector3(...best); else tgt = pcam.position.clone().addScaledVector(f, 70);
  const d = tgt.sub(mz).normalize(); return { x: d.x, y: d.y, z: d.z }
}
function shoot() {
  if (player.dead || player.fireCd > 0) return; const fr = (FUN.buffs.frenzy > 0 ? .5 : 1) * Math.max(.4, 1 - .1 * perk('rate')); const d = aimDir(), v = player.veh; let w = player.weapon, sp = 0; player.aimT = .4;
  if (v && v.S.tank) w = 'rocket'; const ox = player.x + d.x * 1.2, oy = (v ? 1.6 : 1.4) + player.y, oz = player.z + d.z * 1.2;
  if (!d.y && d.y !== 0) d.y = 0; if (!player.veh) player.h = Math.atan2(d.x, d.z);
  if (w === 'pistol') { sp = .02; player.fireCd = .24 * fr; mk('bullet', 90, 22) } else if (w === 'mini') { sp = .07; player.fireCd = .06 * fr; mk('bullet', 95, 9) } else { player.fireCd = (v && v.S.tank ? 1.1 : 1) * fr; mk('rocket', 55, 0, 10, v && v.S.tank ? 90 : 75) }
  function mk(t, s, dmg, r = 0, pow = 0) { const dx = d.x + rand(-sp, sp), dy = d.y + rand(-sp, sp), dz = d.z + rand(-sp, sp), n = Math.hypot(dx, dy, dz); new Proj({ type: t, team: 'p', x: ox, y: oy, z: oz, vx: dx / n * s, vy: dy / n * s, vz: dz / n * s, life: 2.5, dmg, r, pow }) }
  sfx(w === 'rocket' ? 'rocket' : 'shot', .8); G.heat += w === 'rocket' ? .8 : .25; if (v && v.S.tank) { v.turAim = Math.atan2(d.x, d.z); G.shake += .15 }
}

/* ---------- cámara ---------- */
const CAM = { yaw: 0, pitch: .3, free: 0, pos: new THREE.Vector3(0, 20, -20), look: new THREE.Vector3(), fov: 65, cine: { t: 0, off: new THREE.Vector3(20, 8, 20) }, yawS: 0, fwd() { return { x: Math.sin(this.yaw), z: Math.cos(this.yaw) } } };
function applyCamEnv() { const two = ST.camMode === 3 || ST.camMode === 4 || ST.camMode === 6; cam = two ? ocam : pcam; W.sky.visible = !two; scene.fog = two ? null : new THREE.FogExp2(col(G.theme.fog).clone(), G.theme.fogD); scene.background = two ? col(G.theme.fog) : null; orthoH = ST.camMode === 6 ? 24 : ST.camMode === 4 ? 34 : 42; setOrtho() }
function camBlocked(x, y, z) { let r = false; nearBuildings(x, z, 2, b => { if (Math.abs(x - b.x) < b.hw + .6 && Math.abs(z - b.z) < b.hd + .6 && y < b.h0 * b.hf + .5) r = true }); return r }
function updateSun() { if (!W.shadows) return; const d = G.theme.sunDir; W.sun.target.position.set(player.x, 0, player.z); W.sun.position.set(player.x + d[0] * 200, Math.max(60, d[1] * 200), player.z + d[2] * 200); W.sun.target.updateMatrixWorld() }
function updateCam(dt) {
  const v = player.veh, tx = player.x, tz = player.z, ty = (v ? v.y + 1.2 : player.y + 1.5); const spd = v ? v.speed : 0, sr = v ? clamp(spd / v.S.top, 0, 1.5) : 0; const m = ST.camMode;
  let head = v ? v.h : CAM.yaw; if (v) { const vh = spd > 6 ? Math.atan2(v.vx, v.vz) : v.h; let dd = vh - v.h; while (dd > Math.PI) dd -= 6.283; while (dd < -Math.PI) dd += 6.283; head = v.h + dd * .55; if (v.vf < -3) head = v.h + Math.PI }
  if (CAM.free > 0) CAM.free -= dt; if (v) { if (CAM.free <= 0) { let d = head - CAM.yaw; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; CAM.yaw += d * Math.min(1, dt * (3 + sr * 2)) } }
  let fov = 62 + sr * 20 + (v && v.nit ? 12 : 0) + (ST.btOn ? -10 : 0) + (G.fovAdd || 0);
  if (m === 0 || m === 1) {
    const far = m === 1, dist = far ? 24 : (v ? 8.5 + sr * 1.5 : 5.5), pit = far ? .75 : (v ? .26 : CAM.pitch), side = !v && !far ? 1.1 : 0; let dd = dist; const f = { x: Math.sin(CAM.yaw), z: Math.cos(CAM.yaw) }, r = { x: -f.z * -1, z: f.x * -1 };
    for (let i = 0; i < 8; i++) { const cp = Math.cos(pit); const px = tx - f.x * dd * cp + (-Math.cos(CAM.yaw)) * side * -1, py = ty + Math.sin(pit) * dd + .5, pz = tz - f.z * dd * cp + Math.sin(CAM.yaw) * side * -1; if (!camBlocked(px, py, pz)) { CAM.tp = [px, py, pz]; break } dd *= .8; CAM.tp = [tx, ty + 2 + (8 - i), tz] }
    const k = Math.min(1, dt * 9); CAM.pos.x += (CAM.tp[0] - CAM.pos.x) * k; CAM.pos.y += (CAM.tp[1] - CAM.pos.y) * k; CAM.pos.z += (CAM.tp[2] - CAM.pos.z) * k; CAM.look.set(tx + f.x * (v ? 6 + sr * 6 : 3), ty + (far ? -2 : .2), tz + f.z * (v ? 6 + sr * 6 : 3));
    pcam.position.copy(CAM.pos); pcam.lookAt(CAM.look); pcam.rotateZ(v ? -v.roll * 1.5 : 0)
  } else if (m === 2) {
    const h = v ? v.h : player.h, fx = Math.sin(h), fz = Math.cos(h); pcam.position.set(tx + fx * .4, ty + (v ? .15 : .25), tz + fz * .4); pcam.lookAt(tx + fx * 30 + (v ? 0 : Math.sin(CAM.yaw) * 20), ty + .1 + (v ? 0 : -CAM.pitch * 20 + 6), tz + fz * 30); if (!v) { CAM.yaw = h } fov += 8
  } else if (m === 3) { ocam.position.set(tx + (v ? v.vx * .5 : 0), 300, tz + (v ? v.vz * .5 : 0)); ocam.up.set(0, 0, -1); ocam.lookAt(ocam.position.x, 0, ocam.position.z); orthoH = 36 + sr * 16; setOrtho() }
  else if (m === 4) { ocam.position.set(tx + 200, 220, tz + 200); ocam.up.set(0, 1, 0); ocam.lookAt(tx, 0, tz); orthoH = 30 + sr * 12; setOrtho() }
  else if (m === 6) { ocam.position.set(tx, 10, tz + 200); ocam.up.set(0, 1, 0); ocam.lookAt(tx, 10, tz); orthoH = 20 + sr * 10; setOrtho() }
  else if (m === 5) {
    const c = CAM.cine; c.t -= dt; if (c.t <= 0 || Math.hypot(CAM.pos.x - tx, CAM.pos.z - tz) > 55) { c.t = rand(3, 6); const a = rand(0, 6.28), d = rand(14, 32); const h = v ? v.h : player.h; const ahead = v ? 12 + spd * .4 : 4; CAM.tp = [tx + Math.sin(h) * ahead + Math.cos(a) * d, rand(2.5, 11), tz + Math.cos(h) * ahead + Math.sin(a) * d]; c.fov = rand(36, 55); if (camBlocked(...CAM.tp)) CAM.tp[1] = 30 }
    const k = Math.min(1, dt * 1.5); if (!CAM.tp) CAM.tp = [tx + 15, 8, tz + 15]; CAM.pos.x += (CAM.tp[0] - CAM.pos.x) * k; CAM.pos.y += (CAM.tp[1] - CAM.pos.y) * k; CAM.pos.z += (CAM.tp[2] - CAM.pos.z) * k; CAM.look.x += (tx - CAM.look.x) * Math.min(1, dt * 8); CAM.look.y += (ty - CAM.look.y) * Math.min(1, dt * 8); CAM.look.z += (tz - CAM.look.z) * Math.min(1, dt * 8);
    pcam.position.copy(CAM.pos); pcam.lookAt(CAM.look); fov = (c.fov || 45) - 8 + sr * 12
  }
  if (cam === pcam) { pcam.fov += (fov - pcam.fov) * Math.min(1, dt * 4); pcam.updateProjectionMatrix() }
  if (G.shake > .01) { const s = G.shake * (cam === ocam ? 2 : .5); cam.position.x += rand(-s, s); cam.position.y += rand(-s, s) * .6; cam.position.z += rand(-s, s); G.shake *= Math.pow(.02, dt) }
  W.sky.position.copy(cam.position)
}

/* ---------- misiones ---------- */
const markerMesh = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 120, 14, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: .35, side: THREE.DoubleSide, depthWrite: false })); markerMesh.visible = false; scene.add(markerMesh);
const nextMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 60, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#7ff0ff', transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false })); nextMesh.visible = false; scene.add(nextMesh);
const icen = v => Math.round((v - RW / 2) / P) * P + RW / 2;
function randNodeFar(minD, maxD) { for (let i = 0; i < 30; i++) { const a = rand(0, 6.28), d = rand(minD, maxD); const x = icen(player.x + Math.cos(a) * d), z = icen(player.z + Math.sin(a) * d); const dd = Math.hypot(x - player.x, z - player.z); if (dd > minD * .6) return [x, z] } return [icen(player.x + minD), icen(player.z)] }
function startMission(type) {
  if (ST.mission) { toast('Ya tienes una misión', 1); return } const types = ST.mode === 'race' ? ['race'] : ST.mode === 'maxpain' ? ['bounty', 'rampage'] : ['deliver', 'race', 'rampage', 'bounty']; type = type || pick(types);
  if (type === 'deliver') { const [x, z] = randNodeFar(250, 500), d = Math.hypot(x - player.x, z - player.z); ST.mission = { type, x, z, t: d / 17 + 22, pay: Math.round(d * 1.2 + 250), txt: '📦 ENTREGA URGENTE' } }
  else if (type === 'race') { const pts = []; let cx = icen(player.x), cz = icen(player.z), dx = 1, dz = 0, tot = 0; for (let i = 0; i < 6; i++) { if (Math.random() < .5) { const t = dx; dx = dz * (Math.random() < .5 ? 1 : -1); dz = t * (Math.random() < .5 ? 1 : -1); if (!dx && !dz) dx = 1 } const n = ri(2, 3); cx += dx * P * n; cz += dz * P * n; tot += P * n; pts.push([cx, cz]) } ST.mission = { type, pts, i: 0, t: tot / 26 + 20, pay: 600 + Math.round(tot * .8), txt: '🏁 CARRERA CALLEJERA' } }
  else if (type === 'rampage') { ST.mission = { type, n: 0, goal: 6, t: 70, pay: 1100, txt: '💥 DESTRUCCIÓN: derriba 6 edificios' } }
  else { ST.mission = { type: 'bounty', n: 0, goal: 6, t: 100, pay: Math.round(1300 * (1 + .08 * (SAVE.lvl - 1))), txt: '☠ CAZARRECOMPENSAS: abate 6 pandilleros' }; for (let i = 0; i < 6; i++) { const a = rand(0, 6.28), d = rand(25, 50); const nd = nearestNode(player.x + Math.cos(a) * d, player.z + Math.sin(a) * d); const p = new Ped(nd.cx * P + RW + 2, nd.cz * P + RW + 2, true, i === 0 ? 'brute' : i === 1 ? 'runner' : 'gang'); p.bounty = 1; p.aggro = true } }
  ST.mission.pay = Math.round(ST.mission.pay * (1 + .08 * (SAVE.lvl - 1))); if (type === 'bounty') ST.mission.pay = Math.round(ST.mission.pay / (1 + .08 * (SAVE.lvl - 1))); toast(ST.mission.txt.slice(2), 1.8); sfx('ok')
}
function endMission(ok, why) { const m = ST.mission; ST.mission = null; markerMesh.visible = nextMesh.visible = false; ST.lastMission = G.t; if (ok) { G.hooks.addMoney(m.pay, ''); toast('MISIÓN COMPLETA +$' + m.pay, 2.2); addXP(100 + m.pay / 20); if (m.type === 'bounty') player.bt = 100 } else toast('MISIÓN FALLIDA', 1.8) }
const failMission = why => endMission(false, why);
function updateMission(dt) {
  const m = ST.mission; if (!m) { if (ST.mode === 'missions' && G.t - ST.lastMission > 8 && ST.started && !ST.paused) startMission(); markerMesh.visible = nextMesh.visible = false; return }
  m.t -= dt; if (m.t <= 0) return failMission('tiempo');
  if (m.type === 'deliver') { markerMesh.position.set(m.x, 40, m.z); markerMesh.visible = true; if (Math.hypot(player.x - m.x, player.z - m.z) < 10) endMission(true) }
  else if (m.type === 'race') { const [x, z] = m.pts[m.i]; markerMesh.position.set(x, 40, z); markerMesh.visible = true; if (m.pts[m.i + 1]) { nextMesh.position.set(m.pts[m.i + 1][0], 30, m.pts[m.i + 1][1]); nextMesh.visible = true } else nextMesh.visible = false; if (Math.hypot(player.x - x, player.z - z) < 13) { m.i++; sfx('ok'); m.t += 6; if (m.i >= m.pts.length) endMission(true) } }
  else if (m.type === 'rampage') { markerMesh.visible = false; if (m.n >= m.goal) endMission(true) }
  else if (m.type === 'bounty') { markerMesh.visible = false; if (m.n >= m.goal) endMission(true) }
}
function missionText() { const m = ST.mission; if (!m) return ''; let s = m.txt + ' · ⏱ ' + Math.max(0, m.t | 0) + 's'; if (m.type === 'deliver') s += ' · ' + Math.round(Math.hypot(player.x - m.x, player.z - m.z)) + ' m'; if (m.type === 'race') s += ' · punto ' + (m.i + 1) + '/' + m.pts.length; if (m.goal) s += ' · ' + m.n + '/' + m.goal; return s + ' · $' + m.pay }

/* ---------- diálogo con IA gratuita ---------- */
const LOCAL = {
  hola: { valiente: ['Ey, ¿qué tal? No me asustas.', 'Buenas. Cuidado por aquí.'], cobarde: ['H-hola... ¿no vas a hacerme nada?', 'Ay, hola, tengo prisa.'], amable: ['¡Hola! ¡Qué día tan bonito!', 'Buenas, ¿necesitas algo?'], codicioso: ['Hola. ¿Tienes dinero?', 'Hola, el tiempo es dinero.'], bromista: ['¡Eh, el del peinado azul!', 'Hola, ¿vienes por el autógrafo?'], paranoico: ['¿Quién te envía? ¿Nos vigilan?', 'Shh... hay cámaras.'] },
  trabajo: ['Hay un trabajo, mira tu mapa.', 'Te paso un encargo, no me falles.'], chiste: ['¿Qué hace un creeper en una discoteca? ¡Explotar en la pista!', '¿Por qué el Wither no tiene amigos? Porque los destruye.'], amenaza: ['¡Aléjate de mí!', 'No tienes idea con quién hablas.'], propina: ['¡Gracias! Eres un crack.', 'Uy, qué detalle.']
};
function localReply(p, k) { const v = LOCAL[k]; return Array.isArray(v) ? pick(v) : pick(v[p.trait] || v.amable) }
async function askAI(p, k, txt) {
  if (!SAVE.ai || !navigator.onLine) return localReply(p, k);
  const prompt = `Eres ${p.profile()} Vives en una ciudad de videojuego estilo GTA con bloques. El jugador te dice: "${txt}". Responde en español, en personaje, máximo 20 palabras, sin comillas ni emojis.`;
  try { const ctrl = new AbortController(); const to = setTimeout(() => ctrl.abort(), 7000); const r = await fetch('https://text.pollinations.ai/' + encodeURIComponent(prompt) + '?model=openai', { signal: ctrl.signal }); clearTimeout(to); let t = (await r.text()).trim(); if (!t || t.length > 400 || t[0] === '{' || t[0] === '<') return localReply(p, k); return t.slice(0, 170) } catch (e) { return localReply(p, k) }
}
function talk() {
  if (player.veh || player.dead) return; let b = null, bd = 4.5; for (const p of G.peds) { if (p.dead || p.hostile) continue; const d = Math.hypot(p.x - player.x, p.z - player.z); if (d < bd) { bd = d; b = p } } if (!b) return;
  ST.talkPed = b; b.state = 'talk'; b.talk = 30; ST.paused = true; $('talk').style.display = 'block'; $('tn').textContent = `${b.name} · ${b.trait}`; $('tt').textContent = b.mood === 'asustado' ? '😨 ...' : 'Te mira...';
  const acts = [['👋 Saludar', 'hola', 'Hola, ¿cómo estás?'], ['💼 Pedir trabajo', 'trabajo', 'Necesito un trabajo o encargo'], ['😂 Chiste', 'chiste', 'Cuéntame un chiste'], ['💵 Propina $20', 'propina', 'Toma una propina'], ['😠 Amenazar', 'amenaza', 'Dame tu dinero o te irá mal'], ['✖ Cerrar', 'x', '']]; const box = $('tb'); box.innerHTML = '';
  for (const [l, k, t] of acts) { const bt = document.createElement('button'); bt.textContent = l; bt.onclick = async () => { if (k === 'x') return closeTalk(); if (k === 'propina') { if (SAVE.money < 20) { $('tt').textContent = 'No tienes suficiente dinero.'; return } SAVE.money -= 20; b.remember('el jugador me dio una propina'); b.mood = 'contento' } if (k === 'amenaza') { b.remember('el jugador me amenazó'); b.mood = 'asustado'; b.fear = 1 } $('tt').textContent = '...'; const r = await askAI(b, k, t); $('tt').textContent = r; b.say(r, 4); speak(r, b.trait === 'cobarde' ? 1.4 : b.trait === 'valiente' ? .8 : 1); if (k === 'trabajo') { setTimeout(() => { if (!ST.mission) { closeTalk(); startMission() } }, 1800) } if (k === 'amenaza') { setTimeout(() => { closeTalk(); if (b.trait === 'valiente') { b.hostile = true; b.hp = 60 } else b.scare(player.x, player.z) }, 1500) } }; box.appendChild(bt) }
}
function closeTalk() { $('talk').style.display = 'none'; if (ST.talkPed && ST.talkPed.state === 'talk') ST.talkPed.state = 'walk'; ST.talkPed = null; if (!$('menu').style.display || $('menu').style.display === 'none') ST.paused = false }

/* ---------- mejora roguelike ---------- */
function openPerk() {
  MIX.pend--; const o = perkChoices(); if (!o.length) return; ST.paused = true; engineOff(); const el = $('perk'); el.style.display = 'flex'; const bx = $('perkb'); bx.innerHTML = '';
  for (const k of o) { const b = document.createElement('button'); b.className = 'btn'; b.innerHTML = '<b>' + PERKS[k].n + '</b><br><small>' + PERKS[k].d + ' · nivel ' + (perk(k) + 1) + '</small>'; b.onclick = () => { takePerk(k); el.style.display = 'none'; sfx('level', .6); if (MIX.pend > 0) { openPerk(); return } if ($('menu').style.display !== 'flex') { ST.paused = false; last = performance.now() } }; bx.appendChild(b) }
}
/* ---------- menú y tienda ---------- */
let tab = 'play';
function openMenu(t) { ST.paused = true; $('menu').style.display = 'flex'; showTab(t || 'play'); engineOff() }
function closeMenu() { $('menu').style.display = 'none'; ST.paused = false; last = performance.now(); auInit() }
function showTab(t) {
  tab = t; const tabs = [['play', '▶'], ['retos', '🏆'], ['granja', '🌱'], ['diario', '📖'], ['shop', '🛒'], ['mods', '🧟'], ['craft', '🔨'], ['set', '⚙']]; $('tabs').innerHTML = ''; for (const [k, l] of tabs) { const b = document.createElement('button'); b.className = 'btn' + (k === t ? ' on' : ''); b.textContent = l; b.onclick = () => showTab(k); $('tabs').appendChild(b) }
  const B = $('body'); B.innerHTML = ''; const h = (s, tag = 'h2') => { const e = document.createElement(tag); e.textContent = s; B.appendChild(e) };
  const grid = () => { const g = document.createElement('div'); g.className = 'grid'; B.appendChild(g); return g }; const card = (g, title, desc, on, fn) => { const c = document.createElement('div'); c.className = 'card' + (on ? ' on' : ''); c.innerHTML = `<b>${title}</b><small>${desc}</small>`; c.onclick = fn; g.appendChild(c) };
  const money = document.createElement('div'); money.style.cssText = 'color:#7dff7d;font:bold 18px Arial;margin:6px 0'; money.textContent = '💵 $' + SAVE.money.toLocaleString(); B.appendChild(money);
  if (t === 'play') {
    const go0 = document.createElement('button'); go0.id = 'go'; go0.className = 'btn'; go0.textContent = '▶ JUGAR'; go0.onclick = () => startGame(); B.appendChild(go0); let g = grid(); for (const [k, v] of Object.entries(THEMES)) if (!v.secret || SAVE.egg) card(g, v.emoji + ' ' + v.name.split(' · ')[0], '', SAVE.theme === k, () => { SAVE.theme = k; showTab('play') });
    g = grid(); for (const [k, v] of Object.entries(MODES)) card(g, v.name, '', ST.mode === k, () => { ST.mode = SAVE.mode = k; showTab('play') });
    g = grid(); card(g, '🕹 Clásico 2D', '', false, () => { location.href = 'classic.html' }); card(g, '🗺 Bajo de Mena (mapa real)', 'Calles y edificios reales (OpenStreetMap) · pelea, coches, avioneta y sabotaje', false, () => { location.href = 'bajo/index.html' }); if (SAVE.egg) card(g, '🥚 Secreto encontrado', 'Ciudad Aurora desbloqueada', true, () => { });
    const go = document.createElement('button'); go.id = 'go'; go.className = 'btn'; go.textContent = ST.started ? '▶ APLICAR Y CONTINUAR' : '▶ JUGAR'; go.onclick = () => startGame(); B.appendChild(go)
  } else if (t === 'granja') {
    h('Granja · ' + plots() + ' parcelas (más con el nivel)'); const gf = grid(), fs = farmSlots(), nowT = SAVE.play || 0;
    fs.forEach((s, i) => {
      if (!s) { for (const [ci, c] of CROPS.entries()) card(gf, 'Parcela ' + (i + 1) + ': plantar ' + c.n, 'Cuesta $' + c.c + ' · crece ' + c.t + ' s de juego · vale $' + c.v, false, () => { if (SAVE.money < c.c) { toast('Falta dinero', 1); return } SAVE.money -= c.c; fs[i] = { c: ci, t0: nowT }; save(); sfx('ok'); showTab('granja') }) }
      else { const c = CROPS[s.c], left = Math.ceil(c.t - (nowT - s.t0)); if (left <= 0) card(gf, 'Parcela ' + (i + 1) + ': ' + c.n + ' LISTO', 'Toca para cosechar +$' + c.v, true, () => { G.hooks.addMoney(c.v, ''); addXP(c.v / 10); fs[i] = null; save(); showTab('granja') }); else card(gf, 'Parcela ' + (i + 1) + ': ' + c.n, 'Creciendo · faltan ' + left + ' s (el tiempo corre mientras juegas)', false, () => { }) }
    });
    const dg = document.createElement('div'); dg.style.cssText = 'font:14px/1.5 Arial;color:#ccc;margin-top:8px'; dg.textContent = 'Economía pasiva: planta, juega y cosecha. Además, cada territorio de banda que dominas da renta cada minuto.'; B.appendChild(dg)
  } else if (t === 'diario') {
    h('Diario · ' + (SAVE.lore || 0) + '/' + LORE.length + ' capítulos (se desbloquean al subir de nivel)'); for (let i = 0; i < LORE.length; i++) { const d = document.createElement('div'); d.style.cssText = 'font:14px/1.5 Arial;margin:6px 0;color:' + (i < (SAVE.lore || 0) ? '#fff' : '#666'); d.textContent = i < (SAVE.lore || 0) ? LORE[i][0] + ' — ' + LORE[i][1] : '🔒 Capítulo ' + (i + 1) + ' · nivel ' + (i + 2); if (i < (SAVE.lore || 0)) d.onclick = () => speak(LORE[i][1], .9); B.appendChild(d) }
  } else if (t === 'retos') {
    h('Nivel ' + SAVE.lvl + ' · XP ' + SAVE.xp + '/' + xpNeed(SAVE.lvl)); const dd = document.createElement('div'); dd.style.cssText = 'font:14px/1.5 Arial;color:#ccc'; dd.textContent = 'Daño +' + Math.round((SAVE.lvl - 1) * 7) + '% · enemigos y jefes +' + Math.round((G.diff - 1) * 100) + '% de vida. Subir de nivel cura y da dinero. Abatidos: ' + (SAVE.stats.kills || 0) + ' · Jefes: ' + (SAVE.stats.bosses || 0); B.appendChild(dd);
    h('Retos activos'); const gc = grid(); for (const c of SAVE.chal) card(gc, '🏆 ' + chalText(c), 'Al completarlo se sustituye por otro', false, () => { });
    h('Cómo se gana XP'); const d2 = document.createElement('div'); d2.style.cssText = 'font:14px/1.5 Arial;color:#ccc'; d2.textContent = 'Abatir enemigos (combos x cada vez más), misiones, atracos, jefes, camiones blindados (punto dorado), emboscadas y destruir edificios. Los cubos de colores dan vida, chaleco, daño x2 o disparo x2.'; B.appendChild(d2);
    h('Bandas (vence sus emboscadas 3 veces para dominarlas · ' + owned() + '/5)'); const gg = grid(); GANGS.forEach((gn, i) => card(gg, gn[0], 'Respeto ' + turf(i) + '/3' + (turf(i) >= 3 ? ' · TUYO (+$120/min)' : ''), turf(i) >= 3, () => { }));
    h('Mejoras activas'); const dp = document.createElement('div'); dp.style.cssText = 'font:14px/1.5 Arial;color:#ccc'; dp.textContent = Object.keys(PERKS).filter(k => perk(k)).map(k => PERKS[k].n + ' x' + perk(k)).join(' · ') || 'Ninguna: al subir de nivel o superar una oleada eliges una.'; B.appendChild(dp)
  } else if (t === 'shop') {
    h('Coches'); let g = grid(); for (const [k, v] of Object.entries(VT)) { if (!v.price && k !== 'sport') continue; const own = SAVE.cars.includes(k); card(g, v.n + (own ? ' ✓' : ' · $' + v.price), `Vel ${v.top * 3.6 | 0} km/h · Resistencia ${v.hp}`, SAVE.car === k, () => { if (own) { SAVE.car = k; save(); showTab('shop'); toast('Coche elegido (tecla C)', 1) } else if (SAVE.money >= v.price) { SAVE.money -= v.price; SAVE.cars.push(k); SAVE.car = k; save(); sfx('cash'); showTab('shop') } else toast('Falta dinero', 1) }) }
    g = grid(); card(g, '🐶 Perro · $300', SYS.pet ? 'Ya lo tienes: te sigue' : 'Te sigue y te ayuda', !!SYS.pet, () => { if (SYS.pet) { toast('Ya tienes perro', 1); return } if (SAVE.money < 300) { toast('Falta dinero', 1); return } SAVE.money -= 300; spawnPet(); save(); showTab('shop') });
    h('Mejoras'); g = grid(); const up = (name, desc, price, ok, fn) => card(g, name + ' · $' + price, desc, false, () => { if (!ok()) return; if (SAVE.money < price) { toast('Falta dinero', 1); return } SAVE.money -= price; fn(); save(); sfx('cash'); showTab('shop') });
    up('Nitro nivel ' + (SAVE.nitro + 1), 'Más depósito de nitro', SAVE.nitro * 800, () => SAVE.nitro < 3, () => SAVE.nitro++); up('Chaleco +50', 'Armadura (máx 100)', 600, () => SAVE.armor < 100, () => { SAVE.armor = Math.min(100, SAVE.armor + 50); player.armor = SAVE.armor });
    up('Curarse', 'Vida al 100%', 100, () => true, () => player.hp = 100); up('Minigun' + (SAVE.weapons.mini ? ' ✓' : ''), 'Arma automática', 5000, () => !SAVE.weapons.mini, () => SAVE.weapons.mini = 1); up('Lanzacohetes' + (SAVE.weapons.rocket ? ' ✓' : ''), 'Destruye edificios', 3000, () => !SAVE.weapons.rocket, () => SAVE.weapons.rocket = 1)
  } else if (t === 'mods') {
    h('Invoca mods delante de ti (cuesta dinero, ¡y los derrotas para ganarlo!)'); const g = grid(); const sp = (name, desc, price, fn) => card(g, name + ' · $' + price, desc, false, () => { if (SAVE.money < price) { toast('Falta dinero', 1); return } SAVE.money -= price; save(); closeMenu(); fn() });
    const ahead = d => { const f = CAM.fwd(); return [player.x + f.x * d, player.z + f.z * d] };
    sp('☠ Wither', 'Jefe volador que destruye edificios (+$2500)', 400, () => { const [x, z] = ahead(30); new Boss('wither', x, z); toast('¡WITHER INVOCADO!') }); sp('🐉 Ender Dragon', 'Jefe que escupe fuego morado (+$2500)', 900, () => { const [x, z] = ahead(30); new Boss('dragon', x, z); toast('¡ENDER DRAGON!') });
    sp('💚 5 Creepers', 'Corren hacia ti y explotan', 150, () => { for (let i = 0; i < 5; i++) { const [x, z] = ahead(30); new Boss('creeper', x + rand(-8, 8), z + rand(-8, 8)) } toast('¡CREEPERS!') }); sp('☄ Meteoros', 'Lluvia de fuego', 300, () => { for (let i = 0; i < 8; i++)setTimeout(() => meteor(), i * 400); toast('¡METEOROS!') });
    sp('💀 El Segador', 'Jefe que parpadea y golpea el suelo (+$2000)', 1200, () => { const [x, z] = ahead(30); new Boss('segador', x, z); toast('¡EL SEGADOR!') });
    sp('💣 5 TNT', 'Cae del cielo cerca', 100, () => { for (let i = 0; i < 5; i++) { const [x, z] = ahead(20); new Proj({ type: 'tnt', team: 'p', x: x + rand(-8, 8), y: 40, z: z + rand(-8, 8), vx: 0, vy: 0, vz: 0, grav: 20, life: 6, r: 14, pow: 100 }) } })
    const g2 = grid(); h('Sucesos'); for (const [k, n] of Object.entries(EVENTS)) card(g2, n, '', false, () => { closeMenu(); startEvent(k) }); card(g2, '🏟 Arena de choques', 'Destruye coches en 70 s', false, () => { closeMenu(); startArena() })
  } else if (t === 'craft') {
    h('Tu inventario'); const d0 = document.createElement('div'); d0.style.cssText = 'font:16px Arial'; d0.textContent = Object.entries(SAVE.inv).map(([k, v]) => (INV_NAMES[k] || '') + ' ' + k + ': ' + v).join('   '); B.appendChild(d0);
    h('Crafteo'); const g3 = grid(); RECIPES.forEach((r, i) => card(g3, r.n, r.d + ' · ' + Object.entries(r.c).map(([k, v]) => v + ' ' + k).join(', '), false, () => { if (craft(i)) showTab('craft') }));
    h('Cómo recoger'); const d1 = document.createElement('div'); d1.style.cssText = 'font:14px Arial;color:#ccc'; d1.textContent = 'Acércate a un árbol o una roca y pulsa E. Pesca junto al agua con E. Atraca una tienda (💰) o el banco (🏦) con E.'; B.appendChild(d1);
  } else if (t === 'set') {
    h('Gráficos'); let g = grid(); ['Bajo (rápido)', 'Medio', 'Alto'].forEach((n, i) => card(g, n, 'Distancia de dibujado ' + (2 + i) + ' bloques', SAVE.quality === i, () => { SAVE.quality = i; W.R = 2 + i; resize(); showTab('set') }));
    h('IA de los NPC'); g = grid(); card(g, SAVE.ai ? 'IA en línea: ACTIVADA' : 'IA en línea: apagada', 'Usa una API de texto gratuita (Pollinations). Solo envía el texto del diálogo del NPC. Si no hay internet usa respuestas locales.', SAVE.ai, () => { SAVE.ai = SAVE.ai ? 0 : 1; showTab('set') });
    h('Voz'); g = grid(); card(g, SAVE.tts ? 'Voz de NPC y diario: ACTIVADA' : 'Voz: apagada', 'Lee en voz alta el diario y las respuestas de los NPC (si el dispositivo tiene síntesis de voz).', SAVE.tts, () => { SAVE.tts = SAVE.tts ? 0 : 1; showTab('set') });
    h('Volumen'); g = grid(); [.2, .5, .8, 1].forEach(v => card(g, Math.round(v * 100) + '%', '', SAVE.vol === v, () => { SAVE.vol = v; auInit(); showTab('set') }));
    h('Mundo'); g = grid(); card(g, '🎲 Nuevo mundo (otra semilla)', 'Genera una ciudad infinita distinta y borra la destrucción.', false, () => { SAVE.seed = ri(1, 99999); G.destroyed.clear(); G.dmg.clear(); save(); toast('Semilla ' + SAVE.seed, 1.2) }); card(g, '🗑 Borrar partida', 'Dinero, coches y mejoras.', false, () => { localStorage.removeItem('caos3d'); location.reload() })
  } else {
    const d = document.createElement('div'); d.style.cssText = 'font:15px/1.6 Arial'; d.innerHTML = '<b>PC:</b> WASD/flechas mover o conducir · Espacio salto / freno de mano (derrape) · Shift correr / nitro · <b>F</b> entrar/salir del coche · <b>E</b> hablar con un NPC · <b>J/clic</b> disparar · <b>G</b> TNT · <b>X</b> cambiar arma · <b>Q</b> tiempo bala (Max Pain) · <b>V</b> cambiar cámara (3D, 1ª persona, 2D arriba, isométrica, cine, 2D lateral) · <b>C</b> llamar tu coche · <b>M</b> misión · <b>B</b> tienda · <b>R</b> radio · arrastra el ratón para girar la cámara.<br><b>Móvil:</b> joystick + botones. <br><b>Dinero:</b> misiones (entregas, carreras, destrucción, cazarrecompensas), derrapes, destruir edificios, derrotar jefes y recoger billetes. Gástalo en coches, armas y mods.<br><br><i>El mundo es infinito y se genera al avanzar; los mundos “Vice City”, “San Andreas”, etc. son estilos inspirados, no los mapas oficiales.</i>'; B.appendChild(d)
  }
}
function meteor() { const x = player.x + rand(-45, 45), z = player.z + rand(-45, 45); new Proj({ type: 'meteor', team: 'foe', x: x + 40, y: 90, z: z + 40, vx: -26, vy: -58, vz: -26, life: 4, r: 18, pow: 200 }) }
function findStart() {
  if (!RUST.ok) return [7, 7];
  for (let rr = 0; rr < 12; rr++) for (let i = -rr; i <= rr; i++) for (let j = -rr; j <= rr; j++) {
    if (Math.abs(i) !== rr && Math.abs(j) !== rr) continue;
    const k = RUST.ex.kind_at(i, j); if (k !== 0 && k !== 7 && k !== 10) return [i * P + RW / 2 + 1, j * P + P / 2];
  }
  return [7, 7];
}
function startGame() {
  const first = !ST.started; ST.mode = SAVE.mode; const changed = G.theme !== THEMES[SAVE.theme] || first; save(); closeMenu();
  if (changed) { applyTheme(SAVE.theme); const drv = player.veh; if (drv) player.exit(); disposeAll(); const sp = findStart(); player.x = sp[0]; player.z = sp[1]; player.hp = 100; player.armor = SAVE.armor; while (updateChunks(player.x, player.z, 99) > 0); ST.myCar = null; callCar(); const v = ST.myCar; v.x = sp[0]; v.z = sp[1] + 14; v.h = 0; v.sync(); player.enter(v); radio(ST.radio) } else applyTheme(SAVE.theme === G.theme?.key ? SAVE.theme : SAVE.theme);
  ST.started = true; initChallenges(); recalc(); FUN.nextAmb = Math.max(FUN.nextAmb, 35); applyCamEnv(); G.heat = 0; $('camname').textContent = '📷 ' + ST.camNames[ST.camMode]; toast(THEMES[SAVE.theme].name, 2); if (ST.mode === 'race') setTimeout(() => startMission('race'), 2500); if (ST.mode === 'maxpain') toast('MAX PAIN · pulsa Q', 2.4); if (ST.mode === 'aventura') setTimeout(() => toast('Nv ' + SAVE.lvl + ' · completa retos y sube de nivel', 2.4), 2300)
}

/* ---------- directores / aparición ---------- */
function spawnRing(minD, maxD, fn) { for (let i = 0; i < 12; i++) { const a = rand(0, 6.28), d = rand(minD, maxD), x = player.x + Math.cos(a) * d, z = player.z + Math.sin(a) * d; if (fn(x, z)) return true } return false }
function director(dt) {
  const T = G.theme, q = [.6, 1, 1.3][SAVE.quality]; ST.spawnT -= dt; if (ST.spawnT > 0) return; ST.spawnT = .25;
  const mult = ST.mode === 'race' ? 1.7 : 1, tgtV = Math.round(6 * T.traffic * mult * q), tgtP = Math.round(14 * T.peds * q); let nv = 0, np = 0, nc = 0, ng = 0; for (const v of G.vehicles) { if (!v.dead && v.ai) { nv++; if (v.ai.mode === 'cop') nc++ } } for (const p of G.peds) { np++; if (p.hostile) ng++ }
  if (nv - nc < tgtV) spawnRing(70, 140, (x, z) => { const cx = Math.floor(x / P), cz = Math.floor(z / P), cc = G.chunks.get(cx + ',' + cz), ax = Math.random() < .5 ? 'x' : 'z', dir = Math.random() < .5 ? 1 : -1, c = RW / 2; if (!cc || cc.kind === 0 || cc.kind === 7) return false; let px, pz, h; if (ax === 'z') { px = cx * P + c - dir * RW / 4; pz = cz * P + rand(RW + 3, P - 3); h = dir > 0 ? 0 : Math.PI } else { px = cx * P + rand(RW + 3, P - 3); pz = cz * P + c + dir * RW / 4; h = dir > 0 ? Math.PI / 2 : -Math.PI / 2 } if (G.vehicles.some(v => !v.dead && Math.hypot(v.x - px, v.z - pz) < 9)) return false; const type = pick(['sedan', 'sedan', 'sedan', 'van', 'muscle', 'sport', 'truck']); new Vehicle(type, px, pz, h, type === 'sedan' || type === 'van' ? pick(['#c0392b', '#2980b9', '#27ae60', '#f1c40f', '#8e44ad', '#ecf0f1', '#34495e', '#e67e22']) : null, { mode: 'traffic', axis: ax, dir, next: null }); return true });
  if (np < tgtP) spawnRing(25, 110, (x, z) => { const n = nearestNode(x, z), px = n.cx * P + (n.ix ? P - 1.3 : RW + 1.3), pz = n.cz * P + (n.iz ? P - 1.3 : RW + 1.3); { const cc = G.chunks.get(n.cx + ',' + n.cz); if (!cc || cc.kind === 0 || cc.kind === 7) return false; } new Ped(px, pz, false); return true });
  const stars = Math.min(5, Math.floor(G.heat / 40)); if (stars > 0 && nc < stars * 2) spawnRing(60, 110, (x, z) => { const cx = Math.floor(x / P), cz = Math.floor(z / P); const px = cx * P + RW / 2 - 3.5, pz = cz * P + rand(RW + 3, P - 3); new Vehicle('police', px, pz, 0, null, { mode: 'cop' }); return true });
  if (ST.mode === 'maxpain' && ng < 5) spawnRing(30, 60, (x, z) => { const n = nearestNode(x, z); new Ped(n.cx * P + RW + 2, n.cz * P + RW + 2, true); return true });
  if (ST.mode === 'aventura' && ST.started) adventure(.25);
  if (ST.mode === 'chaos') { ST.dirT -= .25; if (ST.dirT <= 0) { ST.dirT = rand(7, 13); const r = Math.random(), c = G.bosses.filter(b => !b.dead); if (r < .22 && !c.some(b => b.kind === 'wither')) { const f = CAM.fwd(); new Boss('wither', player.x + f.x * 30, player.z + f.z * 30); toast('¡WITHER!') } else if (r < .38 && !c.some(b => b.kind === 'dragon')) { new Boss('dragon', player.x, player.z); toast('¡ENDER DRAGON!') } else if (r < .6) { for (let i = 0; i < 4; i++) { const a = rand(0, 6.28); new Boss('creeper', player.x + Math.cos(a) * 35, player.z + Math.sin(a) * 35) } toast('¡CREEPERS!') } else if (r < .85) { for (let i = 0; i < 6; i++)setTimeout(meteor, i * 450); toast('¡METEOROS!') } else G.heat += 30 } }
}

/* ---------- modo Aventura: emboscadas, camiones blindados y jefes ---------- */
function startAmbush() {
  const n = Math.min(10, 3 + Math.floor(SAVE.lvl / 2) + FUN.wave); FUN.wave++; const list = [];
  for (let i = 0; i < n; i++) {
    const v = i === 0 && SAVE.lvl >= 2 ? 'brute' : i === 1 && SAVE.lvl >= 3 ? 'sniper' : i % 4 === 2 ? 'runner' : 'gang';
    spawnRing(26, 48, (x, z) => { const nd = nearestNode(x, z), cc = G.chunks.get(nd.cx + ',' + nd.cz); if (!cc || cc.kind === 0 || cc.kind === 7) return false; const p = new Ped(nd.cx * P + RW + 2, nd.cz * P + RW + 2, true, v); p.aggro = true; p.amb = true; list.push(p); return true })
  }
  if (!list.length) return; const gi = ri(0, 4); FUN.amb = { left: list.length, n: list.length, t: 80, gang: gi }; speak('Emboscada de ' + GANGS[gi][0], .8); G.heat = Math.max(G.heat, 10); sfx('alarm'); toast('⚠ ¡' + GANGS[gi][0].toUpperCase() + ' TE EMBOSCA! ' + list.length + ' enemigos', 2.4)
}
function startTruck() {
  if (FUN.truck && !FUN.truck.dead) return;
  spawnRing(80, 130, (x, z) => { const cx = Math.floor(x / P), cz = Math.floor(z / P), cc = G.chunks.get(cx + ',' + cz); if (!cc || cc.kind === 0 || cc.kind === 7) return false; const ax = Math.random() < .5 ? 'x' : 'z', dir = Math.random() < .5 ? 1 : -1, c = RW / 2; let px, pz, h; if (ax === 'z') { px = cx * P + c - dir * RW / 4; pz = cz * P + rand(RW + 3, P - 3); h = dir > 0 ? 0 : Math.PI } else { px = cx * P + rand(RW + 3, P - 3); pz = cz * P + c + dir * RW / 4; h = dir > 0 ? Math.PI / 2 : -Math.PI / 2 }
    const v = new Vehicle('truck', px, pz, h, '#c9a227', { mode: 'traffic', axis: ax, dir, next: null }); v.ai.v = 20; v.loot = true; v.hp = v.S.hp * 1.6 * G.diff; FUN.truck = v; return true });
  if (FUN.truck) { toast('💰 ¡CAMIÓN BLINDADO! Sigue el punto dorado', 2.4); sfx('alarm') }
}
function startBoss() {
  if (G.bosses.some(b => !b.dead && b.kind !== 'creeper')) return; const L = SAVE.lvl, k = L >= 4 && Math.random() < .3 ? 'segador' : L >= 6 && Math.random() < .5 ? 'dragon' : L >= 3 && Math.random() < .6 ? 'wither' : L >= 2 && Math.random() < .3 ? 'heli' : 'golem', f = CAM.fwd();
  const b = new Boss(k, player.x + f.x * 40, player.z + f.z * 40); FUN.boss = b; sfx('roar'); toast('☠ ¡JEFE: ' + b.nm.toUpperCase() + '!', 2.6)
}
function adventure(dt) {
  if (ST.mission || EV.cur) return;
  if (FUN.amb) { FUN.amb.t -= dt; if (FUN.amb.left <= 0 || FUN.amb.t <= 0) { const a = FUN.amb; FUN.amb = null; if (a.left <= 0) { const pay = 300 + a.n * 140; G.hooks.addMoney(pay, ''); addXP(60 + a.n * 20); track('ambush'); gangWin(a.gang); toast('✅ EMBOSCADA SUPERADA +$' + pay, 2.2); sfx('level'); new Pickup(player.x + 2, player.z + 2, 0, randPU()) } else toast('Los pandilleros se dispersan', 1.6) } return }
  FUN.nextAmb -= dt; FUN.nextTruck -= dt; FUN.nextBoss -= dt;
  if (FUN.nextBoss <= 0) { FUN.nextBoss = rand(170, 240); startBoss() } else if (FUN.nextAmb <= 0) { FUN.nextAmb = rand(55, 95); startAmbush() } else if (FUN.nextTruck <= 0) { FUN.nextTruck = rand(110, 170); startTruck() }
}
/* ---------- textos flotantes ---------- */
const pops = []; for (let i = 0; i < 10; i++) { const e = document.createElement('div'); e.className = 'pop'; document.body.appendChild(e); pops.push({ e, t: 0 }) }
function popup(t, x, y, z, c) { const p = pops.find(q => q.t <= 0) || pops[0]; p.t = 1; p.x = x; p.y = y; p.z = z; p.e.textContent = t; p.e.style.color = c || '#fff' }
const _pv = new THREE.Vector3();
function updatePops(dt) { for (const p of pops) { if (p.t <= 0) continue; p.t -= dt * 1.1; p.y += dt * 1.6; _pv.set(p.x, p.y, p.z).project(cam); if (p.t <= 0 || _pv.z > 1) { p.e.style.display = 'none'; p.t = Math.min(p.t, 0); continue } p.e.style.display = 'block'; p.e.style.opacity = Math.min(1, p.t * 2); p.e.style.left = (_pv.x * .5 + .5) * innerWidth + 'px'; p.e.style.top = (-_pv.y * .5 + .5) * innerHeight + 'px' } }
const setH = (id, h) => { const e = $(id); if (e._h !== h) { e._h = h; e.innerHTML = h } };

/* ---------- HUD ---------- */
const mini = $('mini').firstElementChild.getContext('2d'); const bubs = []; for (let i = 0; i < 6; i++) { const b = document.createElement('div'); b.className = 'bub'; document.body.appendChild(b); bubs.push(b) }
const sv = new THREE.Vector3();
function hud(dt) {
  $('money').textContent = '$' + SAVE.money.toLocaleString(); const st = Math.min(5, Math.floor(G.heat / 25)); setH('stars', [0, 1, 2, 3, 4].map(i => `<span style="color:${i < st ? (Math.floor(G.t * 4) % 2 ? '#ffd23f' : '#ff8a00') : 'rgba(255,255,255,.25)'}">★</span>`).join(''));
  $('hp').firstChild.style.width = clamp(player.hp, 0, 100) + '%'; $('ar').style.display = player.armor > 0 ? 'block' : 'none'; $('bt').style.display = (ST.btOn || player.bt < 100) ? 'block' : 'none'; $('ar').firstChild.style.width = clamp(player.armor, 0, 100) + '%'; $('bt').firstChild.style.width = player.bt + '%';
  const v = player.veh; $('speed').innerHTML = v ? Math.round(v.speed * 3.6) + '<small> km/h</small>' : ''; $('nit').style.display = v ? 'block' : 'none'; if (v) $('nit').firstChild.style.width = clamp(v.nitE / (100 + (SAVE.nitro - 1) * 40) * 100, 0, 100) + '%';
  $('camname').style.display = 'block'; $('camname').textContent = clockText(); $('wep').style.display = 'block'; $('wep').textContent = (player.veh && player.veh.S.tank ? 'Cañón' : WN[player.weapon]) + ' ' + buffText() + '  ' + Object.entries(SAVE.inv).filter(([k, v]) => v > 0).map(([k, v]) => (INV_NAMES[k] || k) + v).join(' ');
  $('lvl').textContent = 'Nv ' + SAVE.lvl; $('xp').firstChild.style.width = clamp(SAVE.xp / xpNeed(SAVE.lvl) * 100, 0, 100) + '%'; const cb = $('combo'); if (FUN.combo >= 2) { cb.style.display = 'block'; cb.textContent = '🔥 COMBO x' + FUN.combo } else cb.style.display = 'none';
  setH('chal', ST.mode === 'survivors' ? svText() : MIX.arena ? '🏟 Arena: quedan ' + MIX.arena.left + ' · ' + Math.ceil(MIX.arena.t) + 's' : FUN.amb ? '⚠ Emboscada: quedan ' + Math.max(0, FUN.amb.left) + ' · ' + Math.ceil(FUN.amb.t) + 's' : SAVE.chal.map(chalText).join('<br>')); const ms = $('mission'); const mt = missionText() || EV.hud || promptText(); ms.style.display = mt ? 'block' : 'none'; ms.textContent = mt;
  const bs = G.bosses.filter(b => !b.dead && b.kind !== 'creeper'); setH('bosses', bs.map(b => `<div>${b.nm}</div><div class="bar"><i style="width:${Math.max(0, b.hp / b.max * 100)}%"></i></div>`).join(''));
  setH('feed', ST.feed.map(f => `<div>${f.t}</div>`).join('')); for (const f of ST.feed) f.d -= dt; ST.feed = ST.feed.filter(f => f.d > 0);
  $('cross').style.display = (!player.veh && ST.camMode < 3) || (ST.camMode === 2) ? 'block' : 'none'; if (ST.toastT > 0) { ST.toastT -= dt; if (ST.toastT <= 0) $('toast').style.opacity = 0 }
  const dr = $('drift'); if (ST.drift > 15) { dr.style.display = 'block'; dr.textContent = 'DERRAPE $' + Math.floor(ST.drift * 1.2) } else dr.style.display = 'none';
  // minimapa
  const c = mini, S = .5, cx = 75, cy = 75; c.fillStyle = '#10141c'; c.fillRect(0, 0, 150, 150); c.strokeStyle = '#3a3f4d'; c.lineWidth = 5; c.beginPath(); const x0 = Math.floor((player.x - 160) / P), x1 = Math.ceil((player.x + 160) / P), z0 = Math.floor((player.z - 160) / P), z1 = Math.ceil((player.z + 160) / P);
  for (let i = x0; i <= x1; i++) { const sx = cx + (i * P + RW / 2 - player.x) * S; c.moveTo(sx, 0); c.lineTo(sx, 150) } for (let j = z0; j <= z1; j++) { const sy = cy + (j * P + RW / 2 - player.z) * S; c.moveTo(0, sy); c.lineTo(150, sy) } c.stroke();
  const dot = (x, z, col, r = 2) => { c.fillStyle = col; c.fillRect(cx + (x - player.x) * S - r, cy + (z - player.z) * S - r, r * 2, r * 2) };
  for (const p of G.peds) dot(p.x, p.z, p.hostile ? '#f33' : '#bbb', 1); for (const q of G.vehicles) if (!q.dead) dot(q.x, q.z, q.ai && q.ai.mode === 'cop' ? '#4af' : '#fa4', 2); for (const b of G.bosses) if (!b.dead) dot(b.x, b.z, '#c050ff', 4); for (const k of G.pickups) dot(k.x, k.z, k.kind && k.kind !== 'cash' ? '#ff0' : '#4f4', k.kind && k.kind !== 'cash' ? 2 : 1); if (FUN.truck && !FUN.truck.dead) { let dx = (FUN.truck.x - player.x) * S, dz = (FUN.truck.z - player.z) * S; const d = Math.hypot(dx, dz), mx = 68; if (d > mx) { dx *= mx / d; dz *= mx / d } c.fillStyle = '#ffd23f'; c.fillRect(cx + dx - 4, cy + dz - 4, 8, 8) }
  const m = ST.mission; if (m) { const tg = m.type === 'deliver' ? [m.x, m.z] : m.type === 'race' ? m.pts[m.i] : null; if (tg) { let dx = (tg[0] - player.x) * S, dz = (tg[1] - player.z) * S; const d = Math.hypot(dx, dz), mx = 68; if (d > mx) { dx *= mx / d; dz *= mx / d } c.fillStyle = '#ffd23f'; c.fillRect(cx + dx - 4, cy + dz - 4, 8, 8) } }
  c.fillStyle = '#fff'; c.save(); c.translate(cx, cy); c.rotate(-(player.veh ? player.veh.h : player.h) + Math.PI); c.beginPath(); c.moveTo(0, -6); c.lineTo(4, 5); c.lineTo(-4, 5); c.fill(); c.restore();
  // burbujas
  let bi = 0; for (const p of G.peds) { if (!p.bub || bi >= bubs.length) continue; sv.set(p.x, 2.5, p.z).project(cam); const e = bubs[bi++]; if (sv.z > 1 || Math.abs(sv.x) > 1.1) { e.style.display = 'none'; continue } e.style.display = 'block'; e.textContent = p.bub.t; e.style.left = (sv.x * .5 + .5) * innerWidth + 'px'; e.style.top = (-sv.y * .5 + .5) * innerHeight + 'px' } for (; bi < bubs.length; bi++)bubs[bi].style.display = 'none';
}

/* ---------- bucle ---------- */
let last = performance.now(), frameN = 0;
function update(raw) {
  G.t += raw; readInput(); const I = G.input;
  if (ST.wasted > 0) { ST.wasted -= raw; if (ST.wasted <= 0) { $('wasted').style.display = 'none'; const pl = player; SAVE.money = Math.round(SAVE.money * .9); pl.dead = false; pl.hp = 100; pl.armor = SAVE.armor; if (pl.veh) pl.exit(); pl.x = icen(pl.x) + 6; pl.z = icen(pl.z) + 6; G.heat = 0; for (const v of G.vehicles) if (v.ai && v.ai.mode === 'cop') v.ai.mode = 'traffic' } }
  if (ST.btOn) { player.bt -= 16 * raw; if (player.bt <= 0) { player.bt = 0; ST.btOn = false } } else player.bt = Math.min(100, player.bt + 3 * raw); document.body.classList.toggle('bt', ST.btOn);
  const target = (ST.btOn ? .2 : 1) * (SYS.slowT > 0 ? .4 : 1); G.timeScale += (target - G.timeScale) * Math.min(1, raw * 6); const dt = raw * G.timeScale, pdt = raw * (ST.btOn ? .55 : 1);
  player.update(raw, pdt, I, CAM.yaw); if (I.fire && !ST.paused) shoot();
  stepActors(dt, pdt); updateFx(dt);
  G.heat = clamp(G.heat - (G.heat > 0 ? 2.2 : 0) * dt, 0, 130);
  updateChunks(player.x, player.z, frameN < 3 ? 6 : 1); if (frameN % 60 === 0) despawnFar(player.x, player.z, 200);
  director(raw); updateMission(raw); updateRob(raw); updateFish(raw); updatePet(raw); dayNight(raw); updateGlitch(raw, ST.mode === 'glitch' && ST.started && !ST.paused);
  // dinero por derrape
  const v = player.veh; if (v && Math.abs(v.vl) > 4 && v.speed > 14 && v.y < .1) { ST.drift += Math.abs(v.vl) * raw * 3.5; ST.driftT = 0 } else if (ST.drift > 0) { ST.driftT += raw; if (ST.driftT > .9) { const pay = Math.floor(ST.drift * 1.2); if (pay >= 25) { G.hooks.addMoney(pay, 'DERRAPE +$' + pay); track('drift', pay); addXP(pay / 10) } ST.drift = 0 } }
  let b = null, bd = 4.5; for (const p of G.peds) if (!p.dead && !p.hostile) { const d = Math.hypot(p.x - player.x, p.z - player.z); if (d < bd) { bd = d; b = p } } ST.nearPed = player.veh ? null : b;
  for (const p of G.peds) if (!p.dead && Math.random() < raw * .02 && p.state === 'walk' && !p.bub && Math.hypot(p.x - player.x, p.z - player.z) < 14) { if (p.mem.length && Math.random() < .5) p.say(p.mem[p.mem.length - 1].replace('el jugador me ', 'Ese tipo me ').replace('vi ', 'Vi ')) }
  updateEvents(raw, ST.started && !ST.mission && ST.mode !== 'maxpain' && !FUN.amb); updateFun(raw); updatePops(raw); updateSun(); if (ST.started) updateMix(raw, ST.mode); if (!player.dead && perk('regen')) player.hp = Math.min(100, player.hp + perk('regen') * 1.5 * raw); if (MIX.pend > 0 && !player.dead && !ST.wasted) openPerk(); updateCam(raw); if (frameN % 3 === 0) hud(raw * 3); if (frameN % 120 === 0) save(); frameN++
}
function frame(now) { const raw = Math.min(.05, (now - last) / 1000); last = now; if (!ST.paused) update(raw); else if (ST.talkPed) { updateCam(raw) } renderer.render(scene, cam); requestAnimationFrame(frame) }
W.R = 2 + SAVE.quality; resize(); applyTheme(SAVE.theme); applyCamEnv(); player.weapon = 'pistol'; initEvents({ fwd: () => CAM.fwd(), say: (s, d) => toast(s, d || 2.2), money: n => G.hooks.addMoney(n, ''), canvas: cv, overlay: $('psy') });
initSystems({ scene, toast, feed }); FUN.ctx = { toast, feed }; FUN.ctx.levelUp = () => { MIX.pend++; checkLore() }; MIX.ctx = { toast, feed, spawnRing, startEvent, startBoss }; MIX.scene = scene; recalc(); initChallenges();
/* huevo de pascua: toca 7 veces el dinero (o escribe AURORA) para desbloquear la ciudad secreta */
let eggN = 0, eggT = 0, eggBuf = ''; function egg() { if (SAVE.egg) { toast('Ya encontraste el secreto 🌌', 1.4); return } SAVE.egg = 1; SAVE.money += 7777; save(); sfx('level'); toast('🥚 ¡SECRETO! Ciudad Aurora desbloqueada · +$7777', 3.2); addXP(300) }
$('money').style.pointerEvents = 'auto'; $('money').addEventListener('pointerdown', () => { const n = performance.now(); eggN = n - eggT < 1200 ? eggN + 1 : 1; eggT = n; if (eggN >= 7) { eggN = 0; egg() } });
addEventListener('keydown', e => { if (e.key.length === 1) { eggBuf = (eggBuf + e.key.toLowerCase()).slice(-6); if (eggBuf === 'aurora') egg() } });
document.addEventListener('visibilitychange', () => { if (document.hidden && ST.started && !ST.paused) { openMenu('play'); save() } });
window.__caos = { MIX, startArena, takePerk, FUN, startAmbush, startTruck, startBoss, addXP, track, harvest: (typeof harvest !== "undefined" ? harvest : null), nearRes, nearWater, SYS, G, ST, player, startGame, CAM, SAVE, EV, startEvent, RUST, setCam: m => { ST.camMode = m; applyCamEnv() }, Boss, Vehicle, Ped, explode, update };
requestAnimationFrame(frame);
(async () => { await initRust(); const q = new URLSearchParams(location.hash.replace(/^#auto&?/, '')); if (q.get('theme')) SAVE.theme = q.get('theme'); if (q.get('mode')) SAVE.mode = q.get('mode'); ST.mode = SAVE.mode; startGame(); if (q.get('cam')) window.__caos.setCam(+q.get('cam')); if (q.get('ev')) startEvent(q.get('ev')); if (location.hash.startsWith('#auto')) setTimeout(() => dispatchEvent(new KeyboardEvent('keydown', { key: 'w' })), 300) })();
