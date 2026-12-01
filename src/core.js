import * as THREE from 'three';
export { THREE };
export const P = 56, RW = 14;
export const rand = (a, b) => a + Math.random() * (b - a);
export const ri = (a, b) => Math.floor(rand(a, b + 1));
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const pick = a => a[Math.floor(Math.random() * a.length)];
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
export const hash = (x, z, s = 0) => { let h = (x * 374761393 + z * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 };
const cc = {};
export const col = s => typeof s === 'string' ? (cc[s] || (cc[s] = new THREE.Color(s))) : s;

export const G = { diff: 1, grav: 1, hooks: {}, vehicles: [], peds: [], bosses: [], projs: [], pickups: [], destroyed: new Set(), dmg: new Map(), chunks: new Map(), heat: 0, shake: 0, timeScale: 1, theme: null, t: 0, player: null };

export const THEMES = {
  gta6: { name: 'GTA VI · Leonida', emoji: '🌴', desc: 'Atardecer tropical, torres de cristal, palmeras y neón.', sky: ['#1b0b3a', '#ff4f8b', '#ffb347'], fog: '#ff9a8a', fogD: .0035, ground: '#7d8a72', road: '#2d2d36', walk: '#cfc8bb', line: '#f5e04b', pal: ['#7fd6ea', '#f7a1c4', '#b8a5e3', '#ffd89a', '#8fd3c8', '#e6e6ea'], tex: 'glass', hMin: 8, hMax: 75, wMin: 11, wMax: 15, bP: .82, tree: 'palm', treeP: .55, hemi: ['#ffc4a8', '#4a2f5e'], hemiI: .95, sun: '#ffcf9a', sunI: 1.1, sunDir: [-.5, .4, -.6], neon: .5, traffic: 1, peds: 1, scale: [0, 3, 7, 10] },
  vice: { name: 'Vice City · 1986', emoji: '🌆', desc: 'Rosa y turquesa, edificios bajos, neón retro y palmeras.', sky: ['#2b1055', '#ff6ec7', '#ffd1a6'], fog: '#ff9ed8', fogD: .004, ground: '#e8d8b0', road: '#34303f', walk: '#f3e6d0', line: '#7ff0ff', pal: ['#ff9ed8', '#7fe8e0', '#ffe28a', '#c9a3ff', '#ffffff', '#ff8a8a'], tex: 'pastel', hMin: 6, hMax: 28, wMin: 11, wMax: 15, bP: .85, tree: 'palm', treeP: .8, hemi: ['#ffc0e8', '#503070'], hemiI: .95, sun: '#ffb0d8', sunI: 1, sunDir: [.5, .3, -.6], neon: 1, traffic: 1, peds: 1.2, scale: [0, 4, 7, 11] },
  sa: { name: 'San Andreas', emoji: '🏜️', desc: 'Sol de mediodía, casas bajas, barrios y desierto.', sky: ['#3a7bd5', '#8ec5fc', '#ffe9c4'], fog: '#e8dcc0', fogD: .0026, ground: '#b89b6a', road: '#3b3b3b', walk: '#d8d0c0', line: '#f0d040', pal: ['#e8cfa8', '#d9a87c', '#c97b5a', '#eadfc8', '#b0a090', '#9db4a0'], tex: 'stucco', hMin: 4, hMax: 20, wMin: 9, wMax: 15, bP: .78, tree: 'cactus', treeP: .5, hemi: ['#fff0d0', '#806040'], hemiI: .9, sun: '#fff2d0', sunI: 1.3, sunDir: [.3, .9, -.4], neon: 0, traffic: .9, peds: 1, scale: [0, 2, 7, 9] },
  mc: { name: 'Minecraft', emoji: '🟩', desc: 'Todo de bloques: pueblos, creepers y mods.', sky: ['#4a90e8', '#9cd0ff', '#d8eeff'], fog: '#cfe6ff', fogD: .0024, ground: '#5aa93e', road: '#7a7a7a', walk: '#9a9a9a', line: '#d0d0d0', pal: ['#8b6b4a', '#9e9e9e', '#b5651d', '#c9b37e', '#7e7e7e', '#a05a3c'], tex: 'blocks', hMin: 6, hMax: 30, wMin: 9, wMax: 14, bP: .6, tree: 'voxel', treeP: .9, hemi: ['#ffffff', '#6a8a50'], hemiI: 1, sun: '#fff6d8', sunI: 1, sunDir: [.4, .8, .3], neon: 0, traffic: .6, peds: 1, scale: [0, 2, 4, 7, 9] },
  nfs: { name: 'Need for Speed · Noche', emoji: '🏁', desc: 'Calles mojadas de noche, neón y mucho tráfico.', sky: ['#02030a', '#10143a', '#3a1a5a'], fog: '#14102a', fogD: .006, ground: '#1a1d24', road: '#15161c', walk: '#30323c', line: '#ffffff', pal: ['#2a2f45', '#3a2a4a', '#1f3a4a', '#2a2a2a', '#40303a'], tex: 'night', hMin: 10, hMax: 60, wMin: 11, wMax: 15, bP: .85, tree: 'voxel', treeP: .2, hemi: ['#6070c0', '#101020'], hemiI: .55, sun: '#8899ff', sunI: .4, sunDir: [-.3, .6, -.3], neon: 1, traffic: 1.7, peds: .5, scale: [0, 3, 7, 10] },
  aurora: { name: 'Aurora · Ciudad de hielo y luz', emoji: '🌌', secret: 1, desc: 'Ciudad original: auroras boreales, torres de cristal verde y violeta, nieve brillante. Secreto.', sky: ['#0b1a4a', '#2fb5a0', '#a06bff'], fog: '#3d7a9a', fogD: .0034, ground: '#cfe9f2', road: '#1d2a3a', walk: '#8fb7c9', line: '#7dffcf', pal: ['#2ee6b8', '#8a5cff', '#3aa0ff', '#c9f7ff', '#ff7ad9', '#1fbf9a'], tex: 'night', hMin: 12, hMax: 80, wMin: 10, wMax: 15, bP: .8, tree: 'bare', treeP: .35, hemi: ['#b8fff0', '#5a3aa0'], hemiI: 1.25, sun: '#bfe6ff', sunI: .95, sunDir: [-.3, .5, .4], neon: 1, traffic: .8, peds: .7, scale: [0, 2, 5, 9] },
  noir: { name: 'Max Pain · Noir', emoji: '🔫', desc: 'Ciudad nevada, noche azul y tiempo bala.', sky: ['#0a0e14', '#1c2733', '#3a4756'], fog: '#232d38', fogD: .008, ground: '#d8dde2', road: '#2a2d33', walk: '#bfc6cc', line: '#aab', pal: ['#4a525c', '#5a5048', '#3e4650', '#6a6a70'], tex: 'noir', hMin: 10, hMax: 50, wMin: 11, wMax: 15, bP: .85, tree: 'bare', treeP: .5, hemi: ['#a0b0d0', '#303844'], hemiI: .6, sun: '#aabbdd', sunI: .5, sunDir: [-.4, .6, -.4], neon: .3, traffic: .8, peds: .8, scale: [0, 3, 5, 8] }
};
export const MODES = {
  free: { name: 'Libre', desc: 'Sin presión: explora, conduce y gana dinero.' },
  missions: { name: 'Misiones', desc: 'Entregas, carreras y trabajos sin parar.' },
  race: { name: 'Carreras (NFS)', desc: 'Carreras callejeras seguidas, tráfico denso y nitro.' },
  chaos: { name: 'Caos total', desc: 'Wither, dragón, creepers y meteoros cada rato.' },
  survivors: { name: 'Oleadas', desc: 'Sobrevive oleadas infinitas cada vez más duras. Entre oleadas eliges una mejora.' },
  aventura: { name: 'Aventura', desc: 'Todo mezclado: emboscadas, camiones blindados, jefes, sucesos, retos y nivel que sube la dificultad.' },
  glitch: { name: 'Fallos controlados', desc: 'El mundo se rompe a ratos: coches que rebotan, tiempo lento, gravedad rara. Un fallo cada 14–22 s.' },
  maxpain: { name: 'Max Pain', desc: 'Pandilleros te atacan, tiempo bala recarga al matar.' }
};
const def = { inv: { madera: 0, piedra: 0, hierro: 0, pescado: 0, carne: 0 }, pet: 0, money: 500, cars: ['sport'], car: 'sport', nitro: 1, armor: 0, weapons: { pistol: 1, rocket: 0, mini: 0 }, theme: 'gta6', mode: 'free', quality: 2, seed: 1337, ai: 0, vol: .6, lvl: 1, xp: 0, chal: [], perks: {}, turf: [0, 0, 0, 0, 0], farm: [], lore: 0, play: 0, tts: 1, stats: { destroyed: 0, earned: 0, kills: 0, bosses: 0 } };
if (matchMedia('(pointer:coarse)').matches) def.quality = 1;
let stored = {}; try { stored = JSON.parse(localStorage.getItem('caos3d') || '{}') } catch (e) { }
export const SAVE = Object.assign(def, stored);
for (const k of ['inv', 'weapons', 'stats']) SAVE[k] = Object.assign({}, { inv: def.inv, weapons: def.weapons, stats: def.stats }[k], stored[k] || {});
for (const k of Object.keys(SAVE.inv)) if (!(SAVE.inv[k] >= 0)) SAVE.inv[k] = 0;
if (!(SAVE.money >= 0)) SAVE.money = 500; if (!Array.isArray(SAVE.cars) || !SAVE.cars.length) SAVE.cars = ['sport']; if (!SAVE.cars.includes(SAVE.car)) SAVE.car = SAVE.cars[0]; if (!THEMES[SAVE.theme]) SAVE.theme = 'mc'; if (!MODES[SAVE.mode]) SAVE.mode = 'aventura'; if (!Array.isArray(SAVE.chal)) SAVE.chal = [];
if (SAVE.v !== 4) { SAVE.v = 4; if (SAVE.mode === 'free') SAVE.mode = 'aventura'; SAVE.ai = 0 }
export const save = () => { try { localStorage.setItem('caos3d', JSON.stringify(SAVE)) } catch (e) { } };

/* ---------- audio ---------- */
export const AU = { ctx: null, last: {} };
export function auInit() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return }
  try { AU.ctx = new (window.AudioContext || window.webkitAudioContext)() } catch (e) { return }
  const c = AU.ctx; AU.master = c.createGain(); AU.master.gain.value = SAVE.vol; AU.master.connect(c.destination);
  AU.eg = c.createGain(); AU.eg.gain.value = 0; AU.eo = c.createOscillator(); AU.eo.type = 'sawtooth';
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; AU.eo.connect(f); f.connect(AU.eg); AU.eg.connect(AU.master); AU.eo.start();
  const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++)d[i] = Math.random() * 2 - 1; AU.nb = b;
}
function noise(dur, fq, v) { const c = AU.ctx; const s = c.createBufferSource(); s.buffer = AU.nb; s.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = fq; const g = c.createGain(); g.gain.setValueAtTime(v, c.currentTime); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + dur); s.connect(f); f.connect(g); g.connect(AU.master); s.start(); s.stop(c.currentTime + dur) }
function tone(fq, dur, type, v, to, delay = 0) { const c = AU.ctx, t = c.currentTime + delay; const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(fq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(AU.master); o.start(t); o.stop(t + dur + .05) }
export function sfx(k, v = 1) {
  if (!AU.ctx || v < .03) return; const n = AU.ctx.currentTime; if (AU.last[k] && n - AU.last[k] < .05) return; AU.last[k] = n;
  switch (k) {
    case 'boom': noise(1, 350, v); tone(70, .7, 'sine', v * .9, 25); break;
    case 'shot': noise(.1, 3500, v * .35); tone(500, .07, 'square', v * .08, 120); break;
    case 'cash': tone(880, .1, 'square', .08 * v); tone(1320, .15, 'square', .08 * v, 0, .08); break;
    case 'hit': noise(.15, 900, v * .5); break;
    case 'crash': noise(.25, 700, v * .6); break;
    case 'rocket': noise(.4, 1500, v * .4); tone(200, .4, 'sawtooth', v * .1, 60); break;
    case 'horn': tone(330, .35, 'square', .1 * v); tone(415, .35, 'square', .1 * v); break;
    case 'hiss': noise(.6, 5000, v * .25); break;
    case 'bt': tone(90, .6, 'sine', .3 * v, 40); break;
    case 'level': [523, 659, 784, 1047].forEach((f, i) => tone(f, .25, 'triangle', .12 * v, 0, i * .1)); break;
    case 'combo': tone(700, .06, 'square', .06 * v); tone(1050, .1, 'square', .06 * v, 0, .05); break;
    case 'alarm': for (let i = 0; i < 4; i++) tone(i % 2 ? 520 : 780, .18, 'sawtooth', .09 * v, 0, i * .2); break;
    case 'power': tone(400, .3, 'triangle', .12 * v, 1200); break;
    case 'tick': tone(1500, .03, 'square', .04 * v); break;
    case 'roar': noise(1.2, 400, v * .6); tone(60, 1.1, 'sawtooth', v * .25, 30); break;
    case 'ok': tone(660, .08, 'triangle', .1 * v); tone(990, .12, 'triangle', .1 * v, 0, .07); break;
  }
}
export function engineSnd(sp, thr) { if (!AU.ctx) return; const t = AU.ctx.currentTime; AU.eo.frequency.setTargetAtTime(38 + sp * 150, t, .08); AU.eg.gain.setTargetAtTime(sp >= 0 ? .05 + thr * .06 : 0, t, .1) }
export function engineOff() { if (AU.ctx) AU.eg.gain.setTargetAtTime(0, AU.ctx.currentTime, .1) }
export function radio(on) {
  if (AU.rt) { clearInterval(AU.rt); AU.rt = 0 } if (!on || !AU.ctx) return; let i = 0; const sc = (G.theme && G.theme.scale) || [0, 3, 7, 10];
  AU.rt = setInterval(() => { if (!AU.ctx) return; const bar = (i >> 4) % 4, root = [55, 49, 62, 44][bar]; const m = n => root * Math.pow(2, n / 12);
    if (i % 4 === 0) tone(m(0), .22, 'sawtooth', .07, m(0) * .9);
    const n = sc[(i * 3 + (i >> 2)) % sc.length] + 24 + (i % 8 > 5 ? 12 : 0); if (i % 2 === 0) tone(m(n), .12, 'triangle', .05);
    if (i % 8 === 4) noise(.08, 6000, .12); if (i % 8 === 0) noise(.12, 300, .3); i++
  }, 150)
}
