import { THREE, G, P, RW, SAVE, save, rand, ri, pick, clamp, sfx } from './core.js';
import { Ped, Vehicle, Boss, Pickup, FX, player, nearestNode } from './actors.js';
import { FUN, addXP, track } from './fun.js';

// Mezcla de ideas de los otros juegos del autor (Bahía Omega, Neon Coast, Caos Voxel) y de géneros clásicos.
export const MIX = { ctx: null, scene: null, portal: null, arena: null, sv: { wave: 0, toSpawn: 0, rest: 4, boss: false }, nextPortal: 120, nextArena: 200, income: 0, pend: 0 };

/* ---------- voz (Bahía Omega: NPC que hablan por TTS) ---------- */
export function speak(t, pitch = 1) {
  try { if (!SAVE.tts || !('speechSynthesis' in window)) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'es-ES'; u.pitch = pitch; u.rate = 1.02; u.volume = SAVE.vol; speechSynthesis.speak(u) } catch (e) { }
}

/* ---------- diario de 9 capítulos (Bahía Omega) ---------- */
export const LORE = [
  ['I · La Marea', 'Una noche sin luna el mar escupió cubos de colores sobre la bahía. Nadie supo de dónde venían.'],
  ['II · Los Cuervos', 'Cinco bandas se repartieron las calles al amanecer. Tú no pediste permiso a ninguna.'],
  ['III · El Banco Hueco', 'El banco central guardaba más cubos que dinero. Alguien los estaba recolectando.'],
  ['IV · Portales', 'Anillos de luz se abren a veces sobre el asfalto. Quien los cruza vuelve sin sombra y con los bolsillos llenos.'],
  ['V · El Gólem', 'Un gigante de hierro camina de noche. Dicen que lo forjaron con las puertas de la vieja cárcel.'],
  ['VI · La Arena', 'En el viejo puerto se celebran choques a muerte entre coches. El premio es respeto, no dinero.'],
  ['VII · El Segador', 'Una figura con guadaña aparece donde hay demasiado caos. Se mueve entre parpadeos.'],
  ['VIII · Raíces', 'Bajo el asfalto crecen cultivos de cristal. Quien los cuida cobra sin disparar un tiro.'],
  ['IX · El Último Cubo', 'Reúne la ciudad entera y descubrirás que el caos era un sistema. Y que tú eras su centro.']
];
export function checkLore() { const n = Math.min(LORE.length, Math.max(0, SAVE.lvl - 1)); while ((SAVE.lore || 0) < n) { SAVE.lore = (SAVE.lore || 0) + 1; const c = LORE[SAVE.lore - 1]; MIX.ctx.toast('📖 Diario: ' + c[0], 2.6); speak(c[1], .9); save() } }

/* ---------- mejoras tipo roguelike (al subir de nivel / terminar oleada) ---------- */
export const PERKS = {
  dmg: { n: '💥 Daño +12%', d: 'Tus disparos hacen más daño' }, rate: { n: '⚡ Cadencia +10%', d: 'Disparas más rápido' },
  regen: { n: '💗 Regeneración', d: 'Recuperas vida en combate' }, magnet: { n: '🧲 Imán', d: 'Atraes billetes y cubos' },
  greed: { n: '💰 Codicia +15%', d: 'Más dinero de todo' }, boom: { n: '💣 Muerte explosiva', d: 'Los enemigos explotan al morir' },
  vamp: { n: '🩸 Vampiro', d: 'Curas vida al abatir' }
};
export const perk = k => (SAVE.perks && SAVE.perks[k]) || 0;
export function perkChoices() { const ks = Object.keys(PERKS).filter(k => perk(k) < 5); const o = []; while (o.length < 3 && ks.length) o.push(ks.splice(Math.floor(Math.random() * ks.length), 1)[0]); return o }
export function takePerk(k) { SAVE.perks = SAVE.perks || {}; SAVE.perks[k] = perk(k) + 1; save() }

/* ---------- bandas y territorios (Neon Coast) ---------- */
export const GANGS = [['Neon Saints', '#ff3da8'], ['Los Cuervos', '#7a4dff'], ['Marea Azul', '#2f7bff'], ['Dragones de Jade', '#22c06a'], ['Toro Dorado', '#ffc21a']];
export const turf = i => (SAVE.turf && SAVE.turf[i]) || 0;
export const owned = () => GANGS.filter((g, i) => turf(i) >= 3).length;
export function gangWin(i) { SAVE.turf = SAVE.turf || [0, 0, 0, 0, 0]; const was = turf(i) >= 3; SAVE.turf[i] = Math.min(3, turf(i) + 1); if (!was && SAVE.turf[i] >= 3) MIX.ctx.toast('🏴 ¡Territorio de ' + GANGS[i][0] + ' tuyo! Renta pasiva', 2.6); save() }

/* ---------- granja (economía pasiva) ---------- */
export const CROPS = [{ n: '🌽 Maíz', c: 40, t: 60, v: 130 }, { n: '🎃 Calabaza', c: 120, t: 150, v: 420 }, { n: '💎 Cristal', c: 400, t: 300, v: 1600 }];
export const plots = () => Math.min(6, 2 + Math.floor(SAVE.lvl / 3));
export function farmSlots() { SAVE.farm = SAVE.farm || []; while (SAVE.farm.length < plots()) SAVE.farm.push(null); return SAVE.farm }

/* ---------- portal DMT (Bahía Omega) ---------- */
function spawnPortal() {
  return; /* portal DMT/psicodelico retirado a peticion del usuario */
  if (MIX.portal) return; const a = rand(0, 6.28), d = rand(35, 60), g = new THREE.Group();
  for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(3 + i * 1.2, .35, 8, 32), new THREE.MeshBasicMaterial({ color: '#fff' })); r.userData.i = i; g.add(r) }
  g.position.set(player.x + Math.cos(a) * d, 4, player.z + Math.sin(a) * d); MIX.scene.add(g); MIX.portal = { g, t: 70 }; MIX.ctx.toast('🌀 Portal DMT cerca: cruza el anillo', 2.4); sfx('alarm', .5)
}
function updatePortal(dt) {
  const p = MIX.portal; if (!p) return; p.t -= dt; const T = G.t;
  p.g.children.forEach((r, i) => { r.rotation.x += dt * (.8 + i * .4); r.rotation.y += dt * (1.1 - i * .3); r.material.color.setHSL((T * .25 + i * .2) % 1, .9, .6) });
  if (Math.hypot(player.x - p.g.position.x, player.z - p.g.position.z) < 5 || p.t <= 0) { const hit = p.t > 0; MIX.scene.remove(p.g); MIX.portal = null; if (hit) { MIX.ctx.startEvent('grieta'); addXP(60) } }
}

/* ---------- arena de choques (Bahía Omega) ---------- */
export function startArena() {
  if (MIX.arena) return; const n = 5 + Math.min(4, Math.floor(SAVE.lvl / 3)); let made = 0;
  for (let i = 0; i < n; i++) MIX.ctx.spawnRing(28, 55, (x, z) => { const cx = Math.floor(x / P), cz = Math.floor(z / P), cc = G.chunks.get(cx + ',' + cz); if (!cc || cc.kind === 0 || cc.kind === 7) return false; const v = new Vehicle(pick(['muscle', 'sedan', 'sport']), cx * P + RW / 2, cz * P + rand(RW + 3, P - 3), rand(0, 6.28), '#ff7a00', { mode: 'cop' }); v.arena = true; v.hp = v.S.hp * .8 * G.diff; made++; return true });
  if (!made) return; MIX.arena = { left: made, n: made, t: 70 }; G.heat = Math.min(G.heat, 20); MIX.ctx.toast('🏟 ARENA DE CHOQUES: destruye ' + made + ' coches (usa un coche)', 2.6); sfx('alarm')
}
export function arenaKill() { const a = MIX.arena; if (!a) return; a.left--; MIX.ctx.feed('🏟 Quedan ' + a.left); if (a.left <= 0) { const pay = 700 + a.n * 160; G.hooks.addMoney(pay, ''); addXP(80 + a.n * 15); MIX.arena = null; MIX.ctx.toast('🏆 ARENA SUPERADA +$' + pay, 2.4); sfx('level'); MIX.pend++ } }

/* ---------- oleadas (estilo survivors) ---------- */
export function svTick(dt) {
  const s = MIX.sv; const alive = G.peds.filter(p => !p.dead && p.sv).length, boss = G.bosses.some(b => !b.dead && b.kind !== 'creeper');
  if (s.toSpawn <= 0 && alive === 0 && !boss) {
    if (s.wave > 0 && s.active) { s.active = false; const pay = 150 * s.wave; G.hooks.addMoney(pay, ''); addXP(40 + 15 * s.wave); MIX.ctx.toast('✅ OLEADA ' + s.wave + ' SUPERADA +$' + pay, 2.2); sfx('level'); MIX.pend++; s.rest = 7 }
    s.rest -= dt; if (s.rest <= 0) { s.wave++; s.active = true; s.toSpawn = 3 + s.wave * 2; s.bossNow = s.wave % 5 === 0; MIX.ctx.toast('☠ OLEADA ' + s.wave, 1.8); sfx('alarm') }
  }
  if (s.active && s.bossNow) { s.bossNow = false; MIX.ctx.startBoss() }
  if (s.active && s.toSpawn > 0 && alive < 12) {
    const w = s.wave, v = w >= 2 && Math.random() < .25 ? 'brute' : w >= 3 && Math.random() < .2 ? 'sniper' : Math.random() < .3 ? 'runner' : 'gang';
    MIX.ctx.spawnRing(22, 45, (x, z) => { const n = nearestNode(x, z), cc = G.chunks.get(n.cx + ',' + n.cz); if (!cc || cc.kind === 0 || cc.kind === 7) return false; const p = new Ped(n.cx * P + RW + 2, n.cz * P + RW + 2, true, v); p.aggro = true; p.sv = true; s.toSpawn--; return true })
  }
}
export const svText = () => { const s = MIX.sv; return '☠ Oleada ' + s.wave + (s.active ? ' · quedan ' + (s.toSpawn + G.peds.filter(p => !p.dead && p.sv).length) : ' · descanso') };
export function svReset() { const s = MIX.sv; for (const p of G.peds) if (p.sv) p.remove = true; s.toSpawn = 0; s.active = false; s.rest = 6; s.wave = Math.max(0, s.wave - 1) }

/* ---------- bucle general ---------- */
export function updateMix(dt, mode) {
  SAVE.play = (SAVE.play || 0) + dt; updatePortal(dt);
  MIX.income += dt; if (MIX.income >= 60) { MIX.income = 0; const n = owned(); if (n) { const pay = n * 120; G.hooks.addMoney(pay, '🏴 Renta de territorios +$' + pay) } }
  if (MIX.arena) { MIX.arena.t -= dt; if (MIX.arena.t <= 0) { MIX.arena = null; MIX.ctx.toast('La arena se cierra', 1.6) } }
  if (mode === 'aventura' && !MIX.arena && !FUN.amb) { MIX.nextPortal -= dt; MIX.nextArena -= dt; if (MIX.nextPortal <= 0) { MIX.nextPortal = rand(130, 190); spawnPortal() } else if (MIX.nextArena <= 0) { MIX.nextArena = rand(220, 300); startArena() } }
  if (mode === 'survivors') svTick(dt)
}
