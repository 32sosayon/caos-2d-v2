// Nucleo en Rust (WebAssembly): planificador de mapas.
// Decide que hay en cada chunk (agua, ciudad, playa, desierto, montana, puente...) para 4 mapas
// (Minecraft, Vice City, San Andreas, Leonida) y devuelve la lista de objetos a construir.
// JS solo dibuja. Sin dependencias, ABI "C" simple.

const P: f32 = 56.0;
const RW: f32 = 14.0;

// tipos de chunk
const WATER: u32 = 0;
const CITY: u32 = 1;
const SUBURB: u32 = 2;
const BEACH: u32 = 3;
const PARK: u32 = 4;
const DESERT: u32 = 5;
const FOREST: u32 = 6;
const MOUNTAIN: u32 = 7;
const STRIP: u32 = 8;
const AIRPORT: u32 = 9;
const BRIDGE: u32 = 10;
const VILLAGE: u32 = 11;
const PLAINS: u32 = 12;
const SNOW: u32 = 13;
const DOWNTOWN: u32 = 14;
const LOWCITY: u32 = 15;

// suelos
const G_GRASS: u32 = 0;
const G_SAND: u32 = 1;
const G_DIRT: u32 = 2;
const G_SNOW: u32 = 3;
const G_CONCRETE: u32 = 4;

// objetos
const T_BUILDING: f32 = 1.0;
const T_HOUSE: f32 = 2.0;
const T_TREE: f32 = 3.0;
const T_LAMP: f32 = 4.0;
const T_ROCKBLOCK: f32 = 5.0;
const T_UMBRELLA: f32 = 6.0;
const T_CASINO: f32 = 7.0;
const T_ROCK: f32 = 9.0;
const T_FLOWER: f32 = 10.0;
const T_FIELD: f32 = 11.0;
const T_RUNWAY: f32 = 12.0;

struct State {
    map: u32,
    seed: u32,
    out: Vec<f32>,
}

static mut S: State = State { map: 0, seed: 1337, out: Vec::new() };

fn st() -> &'static mut State {
    unsafe { &mut *std::ptr::addr_of_mut!(S) }
}

fn hash(x: i32, z: i32, s: u32) -> u32 {
    let mut h = (x as u32)
        .wrapping_mul(374761393)
        .wrapping_add((z as u32).wrapping_mul(668265263))
        .wrapping_add(s.wrapping_mul(1442695041));
    h = (h ^ (h >> 13)).wrapping_mul(1274126177);
    h ^ (h >> 16)
}

fn h2(x: i32, z: i32, s: u32) -> f32 {
    (hash(x, z, s) as f64 / 4294967296.0) as f32
}

fn vnoise(x: f32, z: f32, s: u32) -> f32 {
    let xi = x.floor();
    let zi = z.floor();
    let xf = x - xi;
    let zf = z - zi;
    let x0 = xi as i32;
    let z0 = zi as i32;
    let a = h2(x0, z0, s);
    let b = h2(x0 + 1, z0, s);
    let c = h2(x0, z0 + 1, s);
    let d = h2(x0 + 1, z0 + 1, s);
    let u = xf * xf * (3.0 - 2.0 * xf);
    let v = zf * zf * (3.0 - 2.0 * zf);
    a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

fn fbm(x: f32, z: f32, s: u32) -> f32 {
    let mut t = 0.0;
    let mut amp = 0.5;
    let mut f = 1.0;
    let mut n = 0.0;
    for i in 0..4u32 {
        t += vnoise(x * f, z * f, s.wrapping_add(i * 101)) * amp;
        n += amp;
        amp *= 0.5;
        f *= 2.0;
    }
    t / n
}

struct Rng(u32);

impl Rng {
    fn next(&mut self) -> f32 {
        self.0 = self.0.wrapping_add(0x6D2B79F5);
        let a = self.0;
        let mut t = (a ^ (a >> 15)).wrapping_mul(1 | a);
        t = t.wrapping_add((t ^ (t >> 7)).wrapping_mul(61 | t)) ^ t;
        ((t ^ (t >> 14)) as f64 / 4294967296.0) as f32
    }
    fn range(&mut self, a: f32, b: f32) -> f32 {
        a + self.next() * (b - a)
    }
}

fn sq(v: f32) -> f32 {
    v * v
}

/* ---------------- mapas ---------------- */

fn zone_mc(cx: i32, cz: i32, s: u32) -> (u32, u32, u32) {
    let x = cx as f32;
    let z = cz as f32;
    let h = fbm(x * 0.07, z * 0.07, s);
    let t = fbm(x * 0.045 + 100.0, z * 0.045 + 100.0, s.wrapping_add(9));
    let roads = (if cz.rem_euclid(7) == 0 { 1 } else { 0 }) | (if cx.rem_euclid(7) == 0 { 2 } else { 0 });
    // aldeas: una por celda de 5x5 chunks
    let gx = cx.div_euclid(5);
    let gz = cz.div_euclid(5);
    let vx = gx * 5 + 1 + (h2(gx, gz, s.wrapping_add(3)) * 3.0) as i32;
    let vz = gz * 5 + 1 + (h2(gx, gz, s.wrapping_add(4)) * 3.0) as i32;
    let has_v = h2(gx, gz, s.wrapping_add(5)) < 0.65;
    if h < 0.36 {
        if roads == 1 || roads == 3 {
            return (BRIDGE, 1, 0);
        }
        if roads == 2 {
            return (BRIDGE, 2, 0);
        }
        return (WATER, 0, 0);
    }
    if h > 0.7 {
        return (MOUNTAIN, 0, if t < 0.35 { G_SNOW } else { G_GRASS });
    }
    if has_v && (cx - vx).abs() <= 1 && (cz - vz).abs() <= 1 {
        let town = h2(gx, gz, s.wrapping_add(6)) < 0.3 && cx == vx && cz == vz;
        return (if town { CITY } else { VILLAGE }, 3, if t > 0.65 { G_SAND } else { G_GRASS });
    }
    if t < 0.33 {
        return (SNOW, roads, G_SNOW);
    }
    if t > 0.66 {
        return (DESERT, roads, G_SAND);
    }
    if fbm(x * 0.2 + 50.0, z * 0.2, s.wrapping_add(11)) > 0.55 {
        return (FOREST, roads, G_GRASS);
    }
    (PLAINS, roads, G_GRASS)
}

fn zone_vice(cx: i32, cz: i32, s: u32) -> (u32, u32, u32) {
    let x = cx as f32;
    let z = cz as f32;
    if cx.abs() > 24 || cz.abs() > 24 {
        return (WATER, 0, 0);
    }
    let n = fbm(x * 0.15, z * 0.15, s) - 0.5;
    let main = sq((x + 9.0) / 9.5) + sq(z / 15.0) + n * 0.5 < 1.0;
    let beach_is = sq((x - 7.0) / 3.4) + sq(z / 16.0) + n * 0.3 < 1.0;
    let isle = sq((x - 1.5) / 1.6) + sq((z + 5.0) / 1.8) < 1.0;
    if main {
        if x < -13.0 && z > 5.0 {
            return (AIRPORT, 3, G_CONCRETE);
        }
        if z < -7.0 {
            return (DOWNTOWN, 3, G_CONCRETE);
        }
        if z > 3.0 {
            return (SUBURB, 3, G_GRASS);
        }
        if h2(cx, cz, s.wrapping_add(7)) < 0.12 {
            return (PARK, 3, G_GRASS);
        }
        return (CITY, 3, G_CONCRETE);
    }
    if beach_is {
        if x >= 10.0 {
            return (BEACH, 0, G_SAND);
        }
        if x >= 9.0 {
            return (BEACH, 2, G_SAND);
        }
        return (LOWCITY, 3, G_CONCRETE);
    }
    if isle {
        return (PARK, 0, G_GRASS);
    }
    if (cz == -9 || cz == 0 || cz == 9) && x > -6.0 && x < 6.0 {
        return (BRIDGE, 1, 0);
    }
    (WATER, 0, 0)
}

fn zone_sa(cx: i32, cz: i32, s: u32) -> (u32, u32, u32) {
    let x = cx as f32;
    let z = cz as f32;
    let n = fbm(x * 0.1, z * 0.1, s) - 0.5;
    let land = x.abs() < 25.0 + n * 4.0 && z.abs() < 25.0 + n * 4.0;
    if !land {
        return (WATER, 0, 0);
    }
    let hw = (if cz == 0 || cz == -12 || cz == -5 { 1 } else { 0 }) | (if cx == 2 { 2 } else { 0 });
    if x >= -15.0 && x <= -13.0 && z < -2.0 {
        if cz == -12 || cz == -5 {
            return (BRIDGE, 1, 0);
        }
        return (WATER, 0, 0);
    }
    let ls = sq((x - 8.0) / 11.0) + sq((z - 12.0) / 9.0);
    if ls < 1.0 {
        if z >= 19.0 {
            return (BEACH, hw, G_SAND);
        }
        if ls < 0.22 {
            return (DOWNTOWN, 3, G_CONCRETE);
        }
        if x > 13.0 {
            return (SUBURB, 3, G_DIRT);
        }
        if h2(cx, cz, s.wrapping_add(7)) < 0.1 {
            return (PARK, 3, G_GRASS);
        }
        return (CITY, 3, G_CONCRETE);
    }
    if x < -15.0 && z < -2.0 {
        if sq((x + 20.0) / 3.5) + sq((z + 14.0) / 3.5) < 1.0 {
            return (DOWNTOWN, 3, G_CONCRETE);
        }
        return (CITY, 3, G_CONCRETE);
    }
    let lv = sq((x - 13.0) / 6.0) + sq((z + 14.0) / 6.0);
    if lv < 1.0 {
        if cx == 13 || cx == 14 {
            return (STRIP, 3, G_CONCRETE);
        }
        return (SUBURB, 3, G_SAND);
    }
    if sq((x + 8.0) / 5.0) + sq((z - 8.0) / 5.0) + n < 1.0 {
        return (MOUNTAIN, 0, G_GRASS);
    }
    if x > 4.0 && z < -3.0 {
        return (DESERT, hw, G_SAND);
    }
    if x < 0.0 && z > -2.0 && fbm(x * 0.25, z * 0.25, s.wrapping_add(21)) > 0.5 {
        return (FOREST, hw, G_GRASS);
    }
    (PLAINS, hw, G_GRASS)
}

fn zone_g6(cx: i32, cz: i32, s: u32) -> (u32, u32, u32) {
    let x = cx as f32;
    let z = cz as f32;
    let n = fbm(x * 0.07, z * 0.07, s);
    if n < 0.3 && (x * x + z * z) > 9.0 {
        if cx.rem_euclid(4) == 0 {
            return (BRIDGE, 2, 0);
        }
        if cz.rem_euclid(4) == 0 {
            return (BRIDGE, 1, 0);
        }
        return (WATER, 0, 0);
    }
    if n < 0.36 && (x * x + z * z) > 9.0 {
        return (BEACH, 3, G_SAND);
    }
    if x * x + z * z < 16.0 {
        return (DOWNTOWN, 3, G_CONCRETE);
    }
    if h2(cx, cz, s.wrapping_add(7)) < 0.12 {
        return (PARK, 3, G_GRASS);
    }
    if n > 0.68 {
        return (SUBURB, 3, G_GRASS);
    }
    (CITY, 3, G_CONCRETE)
}

fn zone(cx: i32, cz: i32) -> (u32, u32, u32) {
    let s = st();
    match s.map {
        1 => zone_vice(cx, cz, s.seed),
        2 => zone_sa(cx, cz, s.seed),
        3 => zone_g6(cx, cz, s.seed),
        _ => zone_mc(cx, cz, s.seed),
    }
}

/* ---------------- objetos ---------------- */

fn prop(o: &mut Vec<f32>, t: f32, x: f32, z: f32, w: f32, d: f32, h: f32, var: f32, rot: f32, col: f32, lot: f32) {
    o.extend_from_slice(&[t, x, z, w, d, h, var, rot, col, lot]);
}

fn tree_var(map: u32, kind: u32, r: &mut Rng) -> f32 {
    match map {
        0 => match kind {
            DESERT => 2.0,
            SNOW => 3.0,
            _ => {
                if r.next() < 0.3 {
                    5.0
                } else {
                    1.0
                }
            }
        },
        2 => match kind {
            DESERT => 2.0,
            FOREST => 3.0,
            PLAINS | MOUNTAIN => 1.0,
            _ => 0.0,
        },
        _ => 0.0,
    }
}

fn heights(map: u32, kind: u32) -> (f32, f32) {
    match (map, kind) {
        (0, CITY) => (10.0, 32.0),
        (0, _) => (5.0, 9.0),
        (1, DOWNTOWN) => (30.0, 75.0),
        (1, LOWCITY) => (6.0, 16.0),
        (1, _) => (6.0, 22.0),
        (2, DOWNTOWN) => (28.0, 80.0),
        (2, _) => (6.0, 24.0),
        (_, DOWNTOWN) => (40.0, 100.0),
        _ => (10.0, 45.0),
    }
}

#[no_mangle]
pub extern "C" fn set_map(map: u32, seed: u32) {
    let s = st();
    s.map = map;
    s.seed = seed;
}

#[no_mangle]
pub extern "C" fn kind_at(cx: i32, cz: i32) -> u32 {
    zone(cx, cz).0
}

#[no_mangle]
pub extern "C" fn roads_at(cx: i32, cz: i32) -> u32 {
    zone(cx, cz).1
}

#[no_mangle]
pub extern "C" fn plan_chunk(cx: i32, cz: i32) {
    let (kind, roads, ground) = zone(cx, cz);
    let s = st();
    let map = s.map;
    let mut r = Rng(hash(cx, cz, s.seed.wrapping_add(77)));
    let o = &mut s.out;
    o.clear();
    o.extend_from_slice(&[kind as f32, roads as f32, ground as f32, 0.0, 0.0, 0.0, 0.0, 0.0]);
    let ox = cx as f32 * P;
    let oz = cz as f32 * P;
    let bx0 = ox + RW;
    let bz0 = oz + RW;
    let inner = P - RW;
    let cxm = bx0 + inner / 2.0;
    let czm = bz0 + inner / 2.0;
    match kind {
        CITY | DOWNTOWN | LOWCITY => {
            let (hmin, hmax) = heights(map, kind);
            if r.next() < 0.12 && kind != LOWCITY {
                let h = r.range(hmin, hmax);
                prop(o, T_BUILDING, cxm, czm, 32.0, 32.0, h, (r.next() * 3.0).floor(), 0.0, (r.next() * 8.0).floor(), 0.0);
            } else {
                for i in 0..2 {
                    for j in 0..2 {
                        let lx = bx0 + 10.5 + i as f32 * 21.0;
                        let lz = bz0 + 10.5 + j as f32 * 21.0;
                        let li = (i * 2 + j + 1) as f32;
                        if r.next() < 0.12 {
                            prop(o, T_TREE, lx - 3.0, lz - 3.0, 0.0, 0.0, 0.0, tree_var(map, kind, &mut r), 0.0, 0.0, 0.0);
                            prop(o, T_TREE, lx + 4.0, lz + 3.0, 0.0, 0.0, 0.0, tree_var(map, kind, &mut r), 0.0, 0.0, 0.0);
                            continue;
                        }
                        let w = r.range(11.0, 15.0);
                        let d = r.range(11.0, 15.0);
                        let k = r.next();
                        let h = hmin + k * k * (hmax - hmin);
                        let style = if map == 0 { (r.next() * 3.0).floor() } else if kind == DOWNTOWN { if r.next() < 0.7 { 2.0 } else { 1.0 } } else if map == 1 { 0.0 } else { (r.next() * 3.0).floor() };
                        let neon = if (map == 1 || map == 3) && r.next() < 0.5 { 1.0 } else { 0.0 };
                        prop(o, T_BUILDING, lx, lz, w, d, h, style, neon, (r.next() * 8.0).floor(), li);
                    }
                }
            }
            for t in 0..4 {
                let a = bx0 + 4.0 + t as f32 * 11.0;
                if r.next() < 0.6 {
                    prop(o, T_TREE, a, bz0 + 1.6, 0.0, 0.0, 0.0, tree_var(map, kind, &mut r), 0.0, 0.0, 0.0);
                }
            }
            prop(o, T_LAMP, bx0 + 1.6, bz0 + 1.6, 0.0, 0.0, 0.0, if map == 0 { 1.0 } else { 0.0 }, 0.0, 0.0, 0.0);
            prop(o, T_LAMP, ox + P - 1.6, bz0 + 1.6, 0.0, 0.0, 0.0, if map == 0 { 1.0 } else { 0.0 }, 0.0, 0.0, 0.0);
            prop(o, T_LAMP, bx0 + 1.6, oz + P - 1.6, 0.0, 0.0, 0.0, if map == 0 { 1.0 } else { 0.0 }, 0.0, 0.0, 0.0);
        }
        SUBURB | VILLAGE => {
            for i in 0..2 {
                for j in 0..2 {
                    let lx = bx0 + 10.5 + i as f32 * 21.0 + r.range(-2.0, 2.0);
                    let lz = bz0 + 10.5 + j as f32 * 21.0 + r.range(-2.0, 2.0);
                    if kind == VILLAGE && r.next() < 0.3 {
                        prop(o, T_FIELD, lx, lz, 14.0, 14.0, 0.0, 0.0, 0.0, 0.0, 0.0);
                        continue;
                    }
                    let w = r.range(8.0, 12.0);
                    let d = r.range(8.0, 11.0);
                    let h = r.range(4.0, 6.5);
                    let var = if map == 0 { (r.next() * 2.0).floor() } else { 2.0 + (r.next() * 2.0).floor() };
                    prop(o, T_HOUSE, lx, lz, w, d, h, var, if r.next() < 0.5 { 0.0 } else { 1.5708 }, (r.next() * 8.0).floor(), (i * 2 + j + 1) as f32);
                    prop(o, T_TREE, lx + w / 2.0 + 2.5, lz + r.range(-3.0, 3.0), 0.0, 0.0, 0.0, tree_var(map, kind, &mut r), 0.0, 0.0, 0.0);
                }
            }
            prop(o, T_LAMP, bx0 + 1.6, bz0 + 1.6, 0.0, 0.0, 0.0, if map == 0 { 1.0 } else { 0.0 }, 0.0, 0.0, 0.0);
        }
        STRIP => {
            let h = r.range(14.0, 30.0);
            prop(o, T_CASINO, cxm + 2.0, czm + 2.0, 30.0, 26.0, h, (r.next() * 4.0).floor(), 0.0, (r.next() * 8.0).floor(), 9.0);
            for t in 0..4 {
                prop(o, T_TREE, bx0 + 2.0, bz0 + 4.0 + t as f32 * 10.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
                prop(o, T_LAMP, bx0 + 4.0 + t as f32 * 10.0, bz0 + 1.6, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
            }
        }
        BEACH => {
            for _ in 0..7 {
                prop(o, T_TREE, ox + r.range(16.0, P - 4.0), oz + r.range(4.0, P - 4.0), 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
            }
            for _ in 0..6 {
                prop(o, T_UMBRELLA, ox + r.range(18.0, P - 4.0), oz + r.range(4.0, P - 4.0), 0.0, 0.0, 0.0, (r.next() * 4.0).floor(), 0.0, 0.0, 0.0);
            }
        }
        PARK | PLAINS | FOREST | SNOW | DESERT => {
            let n = match kind {
                FOREST => 16,
                PARK => 6,
                DESERT => 4,
                SNOW => 7,
                _ => 3,
            };
            let x0 = if roads & 2 != 0 { RW + 2.0 } else { 3.0 };
            let z0 = if roads & 1 != 0 { RW + 2.0 } else { 3.0 };
            for _ in 0..n {
                prop(o, T_TREE, ox + r.range(x0, P - 3.0), oz + r.range(z0, P - 3.0), 0.0, 0.0, 0.0, tree_var(map, kind, &mut r), 0.0, 0.0, 0.0);
            }
            if kind == DESERT {
                for _ in 0..3 {
                    let w = r.range(2.0, 6.0);
                    prop(o, T_ROCK, ox + r.range(x0, P - 5.0), oz + r.range(z0, P - 5.0), w, w * 0.8, r.range(1.5, 4.0), 0.0, 0.0, 0.0, 0.0);
                }
            }
            if kind == PLAINS && map == 0 {
                for _ in 0..8 {
                    prop(o, T_FLOWER, ox + r.range(x0, P - 2.0), oz + r.range(z0, P - 2.0), 0.0, 0.0, 0.0, (r.next() * 3.0).floor(), 0.0, 0.0, 0.0);
                }
            }
            if kind == PLAINS && map == 2 && r.next() < 0.5 {
                prop(o, T_FIELD, ox + P / 2.0 + 4.0, oz + P / 2.0 + 4.0, 30.0, 30.0, 0.0, 1.0, 0.0, 0.0, 0.0);
            }
        }
        MOUNTAIN => {
            let mut w = P - 4.0;
            let mut h = r.range(4.0, 8.0);
            let mut x = ox + P / 2.0;
            let mut z = oz + P / 2.0;
            for k in 0..6 {
                let cap = if ground == G_SNOW && k >= 3 { 1.0 } else { 0.0 };
                prop(o, T_ROCKBLOCK, x, z, w, w * r.range(0.8, 1.0), h, cap, 0.0, 0.0, 0.0);
                w -= r.range(6.0, 10.0);
                if w < 6.0 {
                    break;
                }
                h += r.range(4.0, 9.0);
                x += r.range(-3.0, 3.0);
                z += r.range(-3.0, 3.0);
            }
        }
        AIRPORT => {
            prop(o, T_RUNWAY, ox + P / 2.0 + RW / 2.0, oz + P / 2.0 + RW / 2.0, P - RW - 4.0, 12.0, 0.0, 0.0, 0.0, 0.0, 0.0);
        }
        _ => {}
    }
}

#[no_mangle]
pub extern "C" fn out_ptr() -> *const f32 {
    st().out.as_ptr()
}

#[no_mangle]
pub extern "C" fn out_len() -> u32 {
    st().out.len() as u32
}
