// Nucleo en Rust (WebAssembly): genera los chunks del mundo (calles, aceras, cesped en bloques,
// arboles, farolas y la lista de edificios). JS solo lee los buffers. Sin dependencias.

struct B {
    pos: Vec<f32>,
    nor: Vec<f32>,
    col: Vec<f32>,
    idx: Vec<u32>,
}

impl B {
    const fn new() -> B {
        B { pos: Vec::new(), nor: Vec::new(), col: Vec::new(), idx: Vec::new() }
    }
    fn clear(&mut self) {
        self.pos.clear();
        self.nor.clear();
        self.col.clear();
        self.idx.clear();
    }
}

struct State {
    a: B,
    g: B,
    bld: Vec<f32>,
    params: [f32; 64],
}

static mut S: State = State { a: B::new(), g: B::new(), bld: Vec::new(), params: [0.0; 64] };

fn st() -> &'static mut State {
    unsafe { &mut *std::ptr::addr_of_mut!(S) }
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
}

fn hash(x: i32, z: i32, s: u32) -> u32 {
    let mut h = (x as u32)
        .wrapping_mul(374761393)
        .wrapping_add((z as u32).wrapping_mul(668265263))
        .wrapping_add(s.wrapping_mul(1442695041));
    h = (h ^ (h >> 13)).wrapping_mul(1274126177);
    h ^ (h >> 16)
}

type V3 = [f32; 3];

const FACES: [(V3, [V3; 4]); 6] = [
    ([1.0, 0.0, 0.0], [[0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5], [0.5, -0.5, 0.5]]),
    ([-1.0, 0.0, 0.0], [[-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5], [-0.5, 0.5, -0.5], [-0.5, -0.5, -0.5]]),
    ([0.0, 1.0, 0.0], [[-0.5, 0.5, -0.5], [-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 0.5, -0.5]]),
    ([0.0, -1.0, 0.0], [[-0.5, -0.5, 0.5], [-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5]]),
    ([0.0, 0.0, 1.0], [[-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5]]),
    ([0.0, 0.0, -1.0], [[0.5, -0.5, -0.5], [-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5]]),
];

fn rot(v: V3, rx: f32, ry: f32) -> V3 {
    let (sx, cx) = rx.sin_cos();
    let y1 = v[1] * cx - v[2] * sx;
    let z1 = v[1] * sx + v[2] * cx;
    let (sy, cy) = ry.sin_cos();
    [v[0] * cy + z1 * sy, y1, -v[0] * sy + z1 * cy]
}

fn bx(b: &mut B, x: f32, y: f32, z: f32, w: f32, h: f32, d: f32, c: V3, ry: f32, rx: f32) {
    let base = (b.pos.len() / 3) as u32;
    for (k, face) in FACES.iter().enumerate() {
        let n = face.0;
        let cs = face.1;
        let nn = rot(n, rx, ry);
        let mut pts = [[0.0f32; 3]; 4];
        for i in 0..4 {
            let p = rot([cs[i][0] * w, cs[i][1] * h, cs[i][2] * d], rx, ry);
            pts[i] = [p[0] + x, p[1] + y, p[2] + z];
        }
        let u = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]];
        let v = [pts[2][0] - pts[0][0], pts[2][1] - pts[0][1], pts[2][2] - pts[0][2]];
        let cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        if cr[0] * nn[0] + cr[1] * nn[1] + cr[2] * nn[2] < 0.0 {
            pts.reverse();
        }
        for p in pts.iter() {
            b.pos.extend_from_slice(p);
            b.nor.extend_from_slice(&nn);
            b.col.extend_from_slice(&c);
        }
        let o = base + (k as u32) * 4;
        b.idx.extend_from_slice(&[o, o + 1, o + 2, o, o + 2, o + 3]);
    }
}

fn quad_top(b: &mut B, x0: f32, z0: f32, x1: f32, z1: f32, y: f32, c: V3) {
    let o = (b.pos.len() / 3) as u32;
    let pts = [[x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0]];
    for p in pts.iter() {
        b.pos.extend_from_slice(p);
        b.nor.extend_from_slice(&[0.0, 1.0, 0.0]);
        b.col.extend_from_slice(&c);
    }
    b.idx.extend_from_slice(&[o, o + 1, o + 2, o, o + 2, o + 3]);
}

fn tree(b: &mut B, kind: i32, x: f32, z: f32, r: &mut Rng) {
    match kind {
        0 => {
            let h = 5.0 + r.next() * 3.0;
            let mut tx = x;
            let mut tz = z;
            let lean = r.next() * 6.28;
            for i in 0..4 {
                let f = i as f32;
                bx(b, tx, f * h / 4.0 + h / 8.0, tz, 0.55 - f * 0.06, h / 4.0 + 0.1, 0.55 - f * 0.06, [0.54, 0.42, 0.26], 0.0, 0.0);
                tx += lean.sin() * 0.25;
                tz += lean.cos() * 0.25;
            }
            for i in 0..7 {
                let a = i as f32 / 7.0 * 6.28;
                bx(b, tx + a.sin() * 1.5, h - 0.1, tz + a.cos() * 1.5, 0.7, 0.14, 3.2, [0.18, 0.62, 0.29], a, 0.5);
            }
            bx(b, tx, h + 0.2, tz, 0.8, 0.5, 0.8, [0.15, 0.43, 0.23], 0.0, 0.0);
        }
        1 => {
            let h = 2.5 + r.next() * 2.0;
            bx(b, x, h / 2.0, z, 0.8, h, 0.8, [0.25, 0.56, 0.29], 0.0, 0.0);
            bx(b, x + 0.8, h * 0.6, z, 1.0, 0.5, 0.5, [0.25, 0.56, 0.29], 0.0, 0.0);
            bx(b, x + 1.15, h * 0.6 + 0.6, z, 0.5, 1.2, 0.5, [0.25, 0.56, 0.29], 0.0, 0.0);
        }
        2 => {
            bx(b, x, 1.5, z, 1.0, 3.0, 1.0, [0.42, 0.29, 0.16], 0.0, 0.0);
            bx(b, x, 4.2, z, 3.4, 3.0, 3.4, [0.18, 0.54, 0.18], 0.0, 0.0);
            bx(b, x, 6.3, z, 2.0, 1.4, 2.0, [0.23, 0.66, 0.23], 0.0, 0.0);
        }
        _ => {
            bx(b, x, 2.0, z, 0.5, 4.0, 0.5, [0.23, 0.18, 0.16], 0.0, 0.0);
            bx(b, x + 0.6, 3.6, z, 1.6, 0.25, 0.25, [0.23, 0.18, 0.16], 0.0, 0.0);
        }
    }
}

fn pc(p: &[f32; 64], i: usize) -> V3 {
    [p[i], p[i + 1], p[i + 2]]
}

#[no_mangle]
pub extern "C" fn params_ptr() -> *mut f32 {
    st().params.as_mut_ptr()
}

#[no_mangle]
pub extern "C" fn gen_chunk(cx: i32, cz: i32, seed: u32) {
    let s = st();
    s.a.clear();
    s.g.clear();
    s.bld.clear();
    let p = s.params;
    let ground = pc(&p, 0);
    let road = pc(&p, 3);
    let walk = pc(&p, 6);
    let line = pc(&p, 9);
    let (w_min, w_max, h_min, h_max, b_p) = (p[14], p[15], p[12], p[13], p[16]);
    let tkind = p[17] as i32;
    let tree_p = p[18];
    let pal_n = (p[20] as usize).max(1).min(8);
    let mut r = Rng(hash(cx, cz, seed));
    let pf: f32 = 56.0;
    let rw: f32 = 14.0;
    let ox = cx as f32 * pf;
    let oz = cz as f32 * pf;
    let a = &mut s.a;
    bx(a, ox + pf / 2.0, -0.25, oz + pf / 2.0, pf, 0.5, pf, ground, 0.0, 0.0);
    bx(a, ox + rw / 2.0, 0.03, oz + pf / 2.0, rw, 0.06, pf, road, 0.0, 0.0);
    bx(a, ox + rw + (pf - rw) / 2.0, 0.03, oz + rw / 2.0, pf - rw, 0.06, rw, road, 0.0, 0.0);
    let mut t = rw + 1.0;
    while t < pf - 1.0 {
        bx(a, ox + rw / 2.0, 0.07, oz + t + 1.5, 0.3, 0.02, 3.0, line, 0.0, 0.0);
        bx(a, ox + t + 1.5, 0.07, oz + rw / 2.0, 3.0, 0.02, 0.3, line, 0.0, 0.0);
        t += 6.0;
    }
    bx(a, ox + rw + (pf - rw) / 2.0, 0.1, oz + rw + (pf - rw) / 2.0, pf - rw, 0.2, pf - rw, walk, 0.0, 0.0);
    let mut gx = ox + rw + 2.5;
    while gx < ox + pf - 2.5 {
        let mut gz = oz + rw + 2.5;
        while gz < oz + pf - 2.5 {
            let v = 0.85 + r.next() * 0.3;
            quad_top(a, gx, gz, gx + 3.0, gz + 3.0, 0.215, [ground[0] * v, ground[1] * v, ground[2] * v]);
            gz += 3.0;
        }
        gx += 3.0;
    }
    let big = r.next() < 0.12;
    let mut lots: Vec<(f32, f32, f32, i32)> = Vec::new();
    if big {
        lots.push((ox + rw + (pf - rw) / 2.0, oz + rw + (pf - rw) / 2.0, 34.0, 0));
    } else {
        for i in 0..2 {
            for j in 0..2 {
                lots.push((ox + rw + 10.5 + i as f32 * 21.0, oz + rw + 10.5 + j as f32 * 21.0, 15.0, i * 2 + j + 1));
            }
        }
    }
    for lot in lots.iter() {
        let (lx, lz, mw, li) = *lot;
        if r.next() > b_p {
            if r.next() < 0.6 {
                let k = if tkind == 1 { 2 } else { tkind };
                tree(a, k, lx - 3.0, lz - 3.0, &mut r);
                tree(a, k, lx + 4.0, lz + 3.0, &mut r);
            }
            continue;
        }
        let w = mw.min(w_min + r.next() * (w_max - w_min));
        let d = mw.min(w_min + r.next() * (w_max - w_min));
        let rr = r.next();
        let h = h_min + rr * r.next() * (h_max - h_min);
        let ci = ((r.next() * pal_n as f32) as usize).min(pal_n - 1);
        let c = pc(&p, 24 + ci * 3);
        let neon = if r.next() < p[19] { 1.0 } else { 0.0 };
        s.bld.extend_from_slice(&[lx, lz, w, d, h, c[0], c[1], c[2], li as f32, neon]);
    }
    let ex = ox + rw + 1.6;
    let ex1 = ox + pf - 1.6;
    let ez = oz + rw + 1.6;
    let ez1 = oz + pf - 1.6;
    for _ in 0..4 {
        let aa = ex + 4.0 + r.next() * (pf - rw - 8.0);
        if r.next() < tree_p {
            tree(a, tkind, aa, ez, &mut r);
        }
        if r.next() < tree_p {
            let zz = ez + 4.0 + r.next() * (pf - rw - 8.0);
            tree(a, tkind, ex1, zz, &mut r);
        }
        if r.next() < tree_p * 0.5 {
            tree(a, tkind, aa, ez1, &mut r);
        }
    }
    let lamps = [(ex, ez), (ex1, ez), (ex, ez1), (ex1, ez1), (ox + pf / 2.0 + rw / 2.0, ez), (ex, oz + pf / 2.0 + rw / 2.0)];
    for lamp in lamps.iter() {
        bx(a, lamp.0, 3.2, lamp.1, 0.22, 6.4, 0.22, [0.33, 0.33, 0.33], 0.0, 0.0);
        bx(&mut s.g, lamp.0, 6.5, lamp.1, 0.9, 0.3, 0.9, [1.0, 0.96, 0.72], 0.0, 0.0);
    }
}

#[no_mangle]
pub extern "C" fn a_pos_ptr() -> *const f32 { st().a.pos.as_ptr() }
#[no_mangle]
pub extern "C" fn a_pos_len() -> u32 { st().a.pos.len() as u32 }
#[no_mangle]
pub extern "C" fn a_nor_ptr() -> *const f32 { st().a.nor.as_ptr() }
#[no_mangle]
pub extern "C" fn a_col_ptr() -> *const f32 { st().a.col.as_ptr() }
#[no_mangle]
pub extern "C" fn a_idx_ptr() -> *const u32 { st().a.idx.as_ptr() }
#[no_mangle]
pub extern "C" fn a_idx_len() -> u32 { st().a.idx.len() as u32 }
#[no_mangle]
pub extern "C" fn g_pos_ptr() -> *const f32 { st().g.pos.as_ptr() }
#[no_mangle]
pub extern "C" fn g_pos_len() -> u32 { st().g.pos.len() as u32 }
#[no_mangle]
pub extern "C" fn g_nor_ptr() -> *const f32 { st().g.nor.as_ptr() }
#[no_mangle]
pub extern "C" fn g_col_ptr() -> *const f32 { st().g.col.as_ptr() }
#[no_mangle]
pub extern "C" fn g_idx_ptr() -> *const u32 { st().g.idx.as_ptr() }
#[no_mangle]
pub extern "C" fn g_idx_len() -> u32 { st().g.idx.len() as u32 }
#[no_mangle]
pub extern "C" fn bld_ptr() -> *const f32 { st().bld.as_ptr() }
#[no_mangle]
pub extern "C" fn bld_len() -> u32 { st().bld.len() as u32 }
