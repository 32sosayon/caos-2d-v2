import { G, SAVE, save, rand, ri, pick, clamp, sfx } from './core.js';

// Progresión (nivel/XP), combos, potenciadores y retos. Estado en SAVE para que persista.
export const FUN = { combo: 0, comboT: 0, comboMax: 0, buffs: { frenzy: 0, dmg: 0 }, ctx: { toast() { }, feed() { } }, amb: null, wave: 0, truck: null, boss: null, nextAmb: 45, nextTruck: 80, nextBoss: 150, hud: '' };
export const xpNeed = l => 80 + l * l * 30;
export const recalc = () => { G.diff = 1 + .09 * (SAVE.lvl - 1) };
export const dmgMul = () => (1 + .07 * (SAVE.lvl - 1) + .12 * ((SAVE.perks && SAVE.perks.dmg) || 0)) * (FUN.buffs.dmg > 0 ? 2 : 1);

export function addXP(n) {
  n = Math.round(n); if (n <= 0) return; SAVE.xp += n;
  while (SAVE.xp >= xpNeed(SAVE.lvl)) {
    SAVE.xp -= xpNeed(SAVE.lvl); SAVE.lvl++; recalc(); const pay = 300 * SAVE.lvl; SAVE.money += pay;
    if (G.player) { G.player.hp = 100; G.player.armor = Math.min(100, (G.player.armor || 0) + 20) }
    sfx('level'); FUN.ctx.toast('⭐ ¡NIVEL ' + SAVE.lvl + '! +$' + pay, 2.4); FUN.ctx.feed('⭐ Nivel ' + SAVE.lvl + ' · más daño, enemigos más duros'); if (FUN.ctx.levelUp) FUN.ctx.levelUp()
  }
}

/* ---------- combo ---------- */
export function onKill(big) {
  FUN.combo++; FUN.comboT = 4.5; if (FUN.combo > FUN.comboMax) FUN.comboMax = FUN.combo; track('combo', FUN.combo);
  SAVE.stats.kills = (SAVE.stats.kills || 0) + 1; track('kills');
  if (FUN.combo >= 3) { const b = Math.min(FUN.combo, 12) * 15; G.hooks.addMoney(b, ''); sfx('combo', .7); if (FUN.combo % 3 === 0) FUN.ctx.feed('🔥 COMBO x' + FUN.combo + ' +$' + b) }
  addXP((big ? 40 : 10) * (1 + Math.min(FUN.combo, 10) * .1))
}

/* ---------- retos ---------- */
const CH = [
  { id: 'kills', t: n => 'Abate ' + n + ' enemigos', stat: 'kills', n: [8, 20], pay: 500, xp: 80 },
  { id: 'rob', t: n => 'Atraca ' + n + ' tiendas', stat: 'rob', n: [2, 4], pay: 800, xp: 100 },
  { id: 'drift', t: n => 'Gana $' + n + ' derrapando', stat: 'drift', n: [300, 900], pay: 700, xp: 80 },
  { id: 'build', t: n => 'Destruye ' + n + ' edificios', stat: 'build', n: [4, 10], pay: 800, xp: 90 },
  { id: 'boss', t: n => 'Derrota ' + n + ' jefe' + (n > 1 ? 's' : ''), stat: 'boss', n: [1, 2], pay: 2000, xp: 300 },
  { id: 'res', t: n => 'Recoge ' + n + ' recursos', stat: 'res', n: [5, 10], pay: 400, xp: 50 },
  { id: 'fish', t: n => 'Pesca ' + n + ' peces', stat: 'fish', n: [2, 4], pay: 400, xp: 50 },
  { id: 'truck', t: n => 'Destruye ' + n + ' camión blindado', stat: 'truck', n: [1, 1], pay: 2200, xp: 200 },
  { id: 'combo', t: n => 'Combo de ' + n + ' seguidos', stat: 'combo', n: [5, 9], pay: 900, xp: 120, max: 1 },
  { id: 'ambush', t: n => 'Sobrevive ' + n + ' emboscada' + (n > 1 ? 's' : ''), stat: 'ambush', n: [1, 2], pay: 1200, xp: 150 },
  { id: 'pu', t: n => 'Recoge ' + n + ' potenciadores', stat: 'pu', n: [2, 4], pay: 500, xp: 60 }
];
const def = id => CH.find(c => c.id === id);
export const chalText = c => { const d = def(c.id); return d ? d.t(c.goal) + ' · ' + Math.min(c.n, c.goal) + '/' + c.goal : '' };
function newChal() {
  const have = SAVE.chal.map(c => c.id), d = pick(CH.filter(c => !have.includes(c.id))), sc = 1 + (SAVE.lvl - 1) * .12;
  return { id: d.id, goal: Math.max(d.n[0], Math.round(ri(d.n[0], d.n[1]) * (d.max || d.n[1] <= 2 ? 1 : sc))), n: 0 }
}
export function initChallenges() { SAVE.chal = SAVE.chal.filter(c => def(c.id)); while (SAVE.chal.length < 3) SAVE.chal.push(newChal()) }
export function track(stat, v = 1) {
  for (let i = 0; i < SAVE.chal.length; i++) {
    const c = SAVE.chal[i], d = def(c.id); if (!d || d.stat !== stat) continue;
    c.n = d.max ? Math.max(c.n, v) : c.n + v;
    if (c.n >= c.goal) {
      const pay = Math.round(d.pay * (1 + .1 * (SAVE.lvl - 1))); SAVE.chal.splice(i, 1); SAVE.chal.push(newChal());
      G.hooks.addMoney(pay, ''); addXP(d.xp); sfx('level', .6); FUN.ctx.toast('🏆 RETO: ' + d.t(c.goal) + ' · +$' + pay, 2.6); break
    }
  }
}

/* ---------- potenciadores ---------- */
export const PU = {
  hp: { e: '❤', c: '#ff4d6d', n: 'Botiquín' }, ar: { e: '🛡', c: '#4cc9f0', n: 'Chaleco' },
  frenzy: { e: '⚡', c: '#ffe066', n: 'FRENESÍ: disparo x2' }, dmg: { e: '🔥', c: '#ff8a00', n: 'FUEGO: daño x2' }
};
export const randPU = () => pick(['hp', 'hp', 'ar', 'frenzy', 'dmg']);
export function applyPU(kind, pl) {
  sfx('power'); track('pu'); FUN.ctx.toast(PU[kind].e + ' ' + PU[kind].n, 1.4);
  if (kind === 'hp') pl.hp = Math.min(100, pl.hp + 45); else if (kind === 'ar') { pl.armor = Math.min(100, (pl.armor || 0) + 35); SAVE.armor = Math.max(SAVE.armor, 0) }
  else FUN.buffs[kind] = 14
}
export function updateFun(dt) {
  if (FUN.comboT > 0) { FUN.comboT -= dt; if (FUN.comboT <= 0) FUN.combo = 0 }
  for (const k in FUN.buffs) if (FUN.buffs[k] > 0) FUN.buffs[k] -= dt
}
export const buffText = () => Object.entries(FUN.buffs).filter(([, v]) => v > 0).map(([k, v]) => PU[k].e + Math.ceil(v)).join(' ');
