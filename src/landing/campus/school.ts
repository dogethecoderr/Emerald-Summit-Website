// Emerald High itself, wall by wall. Seen from the front the camera looks south,
// so +z is north and +x is west; one unit is about 2 meters and the school's 16
// degree turn is taken out. Footprints are from a satellite photo of March 8,
// 2026; the fronts, colors, windows, roofs and planting are matched by eye to
// photos of the finished buildings (none of them shipped). Building letters are
// the school's own.
import * as THREE from 'three';
import { Builder, M, type Face, type PartOpts, type Pt } from './builder';
import type { Bed } from './town';
import type { Lamp } from './surface';

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const C = {
  white: 0xe6e9e8,
  off: 0xd9dbd8,
  band: 0x9a938a,
  lgray: 0xb4b6b6,
  char: 0x4b4947,
  corr: 0x6d6863,
  green: 0x07703a,
  dgreen: 0x0a5b32,
  lime: 0x93d565,
  frame: 0x57514c,
  conc: 0xc4c1b9,
  conc2: 0xa9a69f,
  asph: 0x3f4144,
  roof: 0xe9e9e6,
  tan: 0xc9b99c,
  steel: 0xb65a30,
  mulch: 0x5b3a27,
  black: 0x17181a,
  red: 0xb3261e,
  yellow: 0xe2b21d,
  wood: 0x8a6a44,
};
/** Wall planes by the way they face. */
const E = (c: number): Face => ({ ax: 'x', c, s: -1 });
const W = (c: number): Face => ({ ax: 'x', c, s: 1 });
const N = (c: number): Face => ({ ax: 'z', c, s: 1 });
const S = (c: number): Face => ({ ax: 'z', c, s: -1 });

type LampSpot = [x: number, y: number, z: number, power: number, phase: number];
/** Raised lettering: the wall it is on, where along it, and how tall the letters are. */
export interface Sign {
  text: string;
  F: Face;
  u: number;
  y: number;
  h: number;
  c: number;
  phase: number;
  big?: boolean;
}
type Row = [y0: number, y1: number, color: number, mat?: number];

/** The whole school. Times are on the build clock: 0 to 16 the first campus, 100 to 108 the second tower and the stadium, 200 to 204 the arts center's steel. */
export function school() {
  const b = new Builder(11);
  const signs: Sign[] = [];
  const lamps: LampSpot[] = [];
  const beds: Bed[] = [];
  const trees: { x: number; z: number; k: number; s: number; at: number }[] = [];

  /** Window on a wall plane: bronze frame, uneven mullions like the real ones, glass with a fake room behind it. */
  function win(F: Face, u0: number, u1: number, y0: number, y1: number, o: { out?: number; frame?: number; t?: number; cols?: number; rows?: number } = {}) {
    const fr = 0.055,
      out = o.out ?? 0.03,
      f = o.frame ?? C.frame,
      w = u1 - u0,
      h = y1 - y0,
      A = { t: o.t ?? 0.8, dur: 1 };
    b.on(F, u0, u1, y0, y1, out - 0.06, out, C.black, M.glass, A);
    const O0 = out - 0.02,
      O1 = out + 0.05;
    for (const [a, c, d, e] of [
      [u0 - fr, u1 + fr, y0 - fr, y0],
      [u0 - fr, u1 + fr, y1, y1 + fr],
      [u0 - fr, u0, y0, y1],
      [u1, u1 + fr, y0, y1],
    ])
      b.on(F, a, c, d, e, O0, O1 + 0.03, f, M.metal, A);
    const cols = o.cols ?? Math.max(1, Math.round(w / 0.62)),
      cw = w / cols;
    for (let i = 0; i < cols; i++) {
      if (i) b.on(F, u0 + i * cw - 0.03, u0 + i * cw + 0.03, y0, y1, O0, O1, f, M.metal, A);
      if (o.rows) {
        for (let r = 1; r < o.rows; r++)
          b.on(F, u0 + i * cw, u0 + (i + 1) * cw, y0 + (h * r) / o.rows - 0.022, y0 + (h * r) / o.rows + 0.022, O0, O1 - 0.015, f, M.metal, A);
        continue;
      }
      const cuts =
        h > 1.4
          ? [[0.22, 0.56, 0.78], [0.38, 0.72], [0.15, 0.45, 0.86], [0.3, 0.62]][(i * 7 + ((b.rnd() * 4) | 0)) % 4]
          : [[0.34], [0.66], [0.34, 0.66], [0.5]][(i + ((b.rnd() * 3) | 0)) % 4];
      for (const c of cuts) b.on(F, u0 + i * cw, u0 + (i + 1) * cw, y0 + h * c - 0.022, y0 + h * c + 0.022, O0, O1 - 0.015, f, M.metal, A);
      if (b.rnd() < 0.45) b.on(F, u0 + (i + 0.5) * cw - 0.02, u0 + (i + 0.5) * cw + 0.02, y0, y0 + h * cuts[0], O0, O1 - 0.015, f, M.metal, A);
    }
  }
  /** Horizontal facade bands, hung panel by panel. rows: [y0,y1,color,mat?] */
  function bands(F: Face, u0: number, u1: number, rows: Row[], o: { len?: number; th?: number; out?: number; t?: number } = {}) {
    const n = Math.max(1, Math.round((u1 - u0) / (o.len ?? 4.6))),
      th = o.th ?? 0.32,
      out = o.out ?? 0;
    // Short of the corner, so the next wall's end stays behind this one's face.
    u0 += 0.006;
    u1 -= 0.006;
    rows.forEach(([y0, y1, c, m], r) => {
      for (let i = 0; i < n; i++)
        b.on(F, lerp(u0, u1, i / n), lerp(u0, u1, (i + 1) / n), y0, y1, out - th, out, c, m ?? M.panel, { t: (o.t ?? 0.35) + 0.3 * (r / rows.length) + 0.12 * (i / n) });
    });
  }
  function doors(F: Face, u: number, n: number, o: { c?: number } = {}) {
    for (let i = 0; i < n; i++) {
      const a = u + i * 0.58;
      b.on(F, a, a + 0.54, 0.02, 1.2, 0, 0.05, o.c ?? 0x7d776f, M.metal, { t: 0.85 });
      b.on(F, a + 0.12, a + 0.42, 0.62, 1.08, 0.05, 0.06, C.black, M.glass, { t: 0.85 });
      b.on(F, a + 0.44, a + 0.48, 0.5, 0.66, 0.05, 0.09, 0xcfcfcf, M.metal, { t: 0.85 });
    }
  }
  function frame(x0: number, x1: number, z0: number, z1: number, h: number, floors: number, bay: number, a = 0, e = 0.35, c: number = C.steel) {
    const gone = c === C.steel || c === 0x8f9391 ? b.t1 + 1.6 : undefined;
    if (gone) b.box(x0 + 0.25, 0.1, z0 + 0.25, x1 - 0.25, h - 0.45, z1 - 0.25, 0x25282a, 0, { at: b.t1 + 0.6, how: 'rise', dur: 0.4 });
    const nx = Math.max(1, Math.round((x1 - x0) / bay)),
      nz = Math.max(1, Math.round((z1 - z0) / bay)),
      fh = h / floors;
    for (let f = 0; f < floors; f++) {
      const t = a + ((e - a) * f) / floors;
      for (let i = 0; i <= nx; i++)
        for (let j = 0; j <= nz; j++) {
          const x = lerp(x0, x1, i / nx),
            z = lerp(z0, z1, j / nz);
          b.box(x - 0.11, f * fh, z - 0.11, x + 0.11, (f + 1) * fh, z + 0.11, c, M.metal, { t: t + 0.04 * (i / nx), how: 'rise', gone });
        }
      const y = (f + 1) * fh - 0.25;
      for (let i = 0; i <= nx; i++) {
        const x = lerp(x0, x1, i / nx);
        b.box(x - 0.08, y, z0, x + 0.08, y + 0.24, z1, c, M.metal, { t: t + 0.06, gone });
      }
      for (let j = 0; j <= nz; j++) {
        const z = lerp(z0, z1, j / nz);
        b.box(x0, y, z - 0.08, x1, y + 0.24, z + 0.08, c, M.metal, { t: t + 0.08, gone });
      }
    }
  }
  /** White membrane roof with parapet, yellow walk pads, and the machinery that sits on the real ones. */
  function roof(
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    y: number,
    o: { par?: number; trim?: number; t?: number; bare?: boolean; walk?: boolean; units?: number } = {},
  ) {
    const p = o.par ?? 0.4,
      c = o.trim ?? C.off,
      t = o.t ?? 0.72;
    // Set in from the walls: two faces in one plane flicker.
    b.box(x0 + 0.04, y - 0.2, z0 + 0.04, x1 - 0.04, y, z1 - 0.04, C.roof, M.roof, { t });
    for (const [a, d, e, f] of [
      [x0 + 0.02, z0 + 0.02, x1 - 0.02, z0 + 0.28],
      [x0 + 0.02, z1 - 0.28, x1 - 0.02, z1 - 0.02],
      [x0 + 0.02, z0 + 0.02, x0 + 0.28, z1 - 0.02],
      [x1 - 0.28, z0 + 0.02, x1 - 0.02, z1 - 0.02],
    ])
      b.box(a, y - 0.1, d, e, y + p, f, c, M.plain, { t: t + 0.05 });
    if (o.bare) return;
    const w = x1 - x0,
      d = z1 - z0,
      lx = w > d;
    if (o.walk !== false) {
      const zc = (z0 + z1) / 2,
        xc = (x0 + x1) / 2;
      if (lx) {
        b.box(x0 + w * 0.08, y, zc - 0.22, x1 - w * 0.1, y + 0.025, zc + 0.18, C.yellow, M.roof, { t: t + 0.08 });
        for (let i = 0; i < w / 9; i++) {
          const x = x0 + 4 + i * 9;
          b.box(x, y, zc - 2.4, x + 0.34, y + 0.025, zc, C.yellow, M.roof, { t: t + 0.08 });
        }
      } else b.box(xc - 0.2, y, z0 + 1, xc + 0.2, y + 0.025, z1 - 1, C.yellow, M.roof, { t: t + 0.08 });
    }
    const units = o.units ?? Math.round((w * d) / 60);
    for (let i = 0; i < units; i++) {
      const x = lerp(x0 + 2, x1 - 2, (i + 0.5) / units) + (b.rnd() - 0.5) * 2,
        z = lerp(z0 + 2, z1 - 2, 0.32 + b.rnd() * 0.36),
        k = b.rnd(),
        T = { t: t + 0.12 };
      if (k < 0.4) {
        const L = 1.5 + b.rnd(),
          H = 0.8 + b.rnd() * 0.4;
        b.box(x - L / 2, y + 0.12, z - 0.6, x + L / 2, y + H, z + 0.6, 0xb9ab94, M.corrV, T);
        b.box(x - L / 2 - 0.05, y + H, z - 0.65, x + L / 2 + 0.05, y + H + 0.06, z + 0.65, 0xa99c86, 0, T);
        b.cyl(x - L * 0.2, y + H + 0.06, z, 0.3, 0.3, 0.12, 0x55524e, M.metal, T);
        b.box(x + L / 2, y + 0.2, z - 0.35, x + L / 2 + 0.8, y + 0.6, z + 0.35, 0xc9cbca, M.metal, T);
      } else if (k < 0.7)
        for (let j = 0; j < 3; j++) {
          b.box(x + j * 0.72 - 0.9, y + 0.1, z - 0.32, x + j * 0.72 - 0.3, y + 0.82, z + 0.32, 0x9da1a1, M.corrV, T);
          b.cyl(x + j * 0.72 - 0.6, y + 0.82, z, 0.22, 0.22, 0.05, 0x3a3b3c, M.metal, T);
        }
      else {
        b.cyl(x, y, z, 0.2, 0.2, 0.5, 0xb9bcbc, M.metal, T);
        b.cyl(x, y + 0.5, z, 0.3, 0.14, 0.3, 0x8d9191, M.metal, T);
        b.cyl(x + 0.9, y, z + 0.4, 0.09, 0.09, 0.4, 0xc9caca, M.metal, T);
      }
    }
  }
  const seam = (x0: number, x1: number, z0: number, z1: number, y: number, h: number, c: number, along: 'x' | 'z', o: PartOpts = {}) => {
    b.box(x0, y, z0, x1, y + h, z1, c, M.plain, o);
    const n = Math.round((along === 'x' ? x1 - x0 : z1 - z0) / 0.5);
    for (let i = 1; i < n; i++) {
      if (along === 'x') {
        const x = lerp(x0, x1, i / n);
        b.box(x - 0.02, y + h, z0 + 0.05, x + 0.02, y + h + 0.05, z1 - 0.05, c, M.metal, o);
      } else {
        const z = lerp(z0, z1, i / n);
        b.box(x0 + 0.05, y + h, z - 0.02, x1 - 0.05, y + h + 0.05, z + 0.02, c, M.metal, o);
      }
    }
  };

  function tower(x0: number, cz: number, id: 'F' | 'G') {
    const F = id === 'F',
      L = 48,
      x1 = x0 + L,
      s0 = cz - 7.5,
      n0 = cz + 7.5,
      H = 8.6;
    const Ea = E(x0),
      No = N(n0),
      So = S(s0),
      We = W(x1);
    b.box(x0 - 0.2, 0, s0 - 0.2, x1 + 0.2, 0.12, n0 + 0.2, C.conc2, M.conc, { t: 0, how: 'rise' });
    frame(x0 + 0.5, x1 - 0.5, s0 + 0.5, n0 - 0.5, H - 0.3, 3, 4.8, 0.02, 0.4);
    for (const y of [2.8, 5.6])
      for (let i = 0; i < 6; i++) b.box(x0 + 0.4 + i * 7.87, y - 0.15, s0 + 0.4, x0 + 0.4 + (i + 1) * 7.87, y, n0 - 0.4, C.conc2, M.conc, { t: y / 14 + 0.02 * i });
    const G1: Row = [0, 1.55, C.dgreen];
    const rows: Row[] = [G1, [1.55, 3.6, C.white], [3.6, 4.5, C.band], [4.5, 6.35, C.white], [6.35, 7.25, C.band], [7.25, 9, C.white]];
    // East front: blank white with two gray bands, small windows beside the glass corner.
    bands(Ea, s0, cz + 1.2, rows, { t: 0.42 });
    for (const y of [3.62, 6.37]) win(Ea, cz - 0.95, cz + 0.55, y, y + 0.86, { cols: 3, t: 0.8 });
    doors(Ea, cz - 6.2, 2);
    doors(Ea, cz - 1.6, 2);
    b.on(Ea, cz - 2, cz - 0.1, 1.2, 1.6, 0.01, 0.06, C.dgreen, 0, { t: 0.8 });
    // The corner: taller, white with green bands that wrap round, a two-tier window wall, a dark cap that tilts up.
    const cx0 = x0 - 0.55,
      cx1 = x0 + 3.1,
      u0 = cz + 1.1,
      ug = cz + 1.75,
      u1 = cz + 5.1,
      u2 = n0 + 0.45,
      Ce = E(cx0),
      Cn = N(u2);
    const strip: Row[] = [[0, 3.95, C.white], [3.95, 4.95, C.green], [4.95, 6.85, C.white], [6.85, 7.6, C.green], [7.6, 9.3, C.white]];
    const pan: Row[] = [[2.6, 3.85, C.white], [3.85, 5.25, C.green], [5.25, 6.75, C.white], [6.75, 7.65, C.green], [7.65, 9.3, C.white]];
    bands(Ce, u0, ug, strip, { t: 0.46 });
    bands(Ce, u1, u2, [[0, 1.3, C.lgray], [1.3, 2.6, C.green], ...pan], { t: 0.5 });
    bands(Cn, cx0, cx1, [[0, 2.6, C.white], ...pan], { t: 0.5 });
    bands(S(u0), cx0, x0, [[0, 9.3, C.white]], { t: 0.5 });
    bands(W(cx1), n0 - 1, u2, [[0, 9.3, C.white]], { t: 0.5 });
    b.box(cx0 + 0.1, 9.1, u0 + 0.1, cx1 - 0.1, 9.3, u2 - 0.1, C.roof, M.roof, { t: 0.7 });
    b.on(Ce, ug, u1, 0, 9.3, -0.34, -0.22, C.frame, M.metal, { t: 0.55 });
    win(Ce, ug, u1, 0.05, 2.62, { out: -0.12, cols: 5, t: 0.74 });
    win(Ce, ug, u1, 3.0, 5.35, { out: -0.12, cols: 5, t: 0.78 });
    win(Ce, ug, u1, 5.75, 8.1, { out: -0.12, cols: 5, t: 0.82 });
    b.on(Ce, ug, u1, 5.35, 5.75, -0.2, -0.04, C.band, M.panel, { t: 0.8 });
    b.on(Ce, ug, u1, 2.62, 3.0, -0.2, -0.04, C.band, 0, { t: 0.8 });
    b.on(Ce, ug, u1, 8.1, 9.3, -0.2, F ? -0.02 : 0, F ? C.green : C.white, M.panel, { t: 0.84 });
    const k0 = cx0 - 0.22,
      k1 = cx1 + 0.5,
      q0 = u0 - 0.15,
      q1 = u2 + 0.25;
    b.hull([[k0, 9.2, q1], [k1, 9.2, q1], [k1, 9.2, q0], [k0, 9.2, q0]], [[k0, 10.05, q1], [k1, 9.7, q1], [k1, 9.7, q0], [k0, 10.05, q0]], C.char, M.panel, { t: 0.9 });
    signs.push({ text: id, F: Ce, u: u2 - 0.95, y: 8.35, h: 0.62, c: 0x8b8d8e, phase: F ? 1 : 2 });
    // Box on level 2 at the corner: lime on F, white with a gray band on G.
    const bx0 = cx1 + 0.06,
      bx1 = x0 + (F ? 8.6 : 6.6),
      bo = 1.9;
    bands(No, bx0, bx1, F ? [[2.95, 4.2, C.white], [4.2, 6.6, C.lime]] : [[2.95, 3.9, C.white], [3.9, 4.9, C.band], [4.9, 6.9, C.white]], { out: bo, t: 0.6, th: 0.3 });
    const by = F ? 6.6 : 6.9;
    for (const f of [E(bx0 - 0.02), W(bx1)]) b.on(f, n0 + 0.02, n0 + bo - 0.31, 2.95, by, -0.28, 0, F ? C.lime : C.white, M.panel, { t: 0.62 });
    b.box(bx0, by - 0.25, n0, bx1, by - 0.15, n0 + bo - 0.1, 0xb8a88f, M.roof, { t: 0.7 });
    b.box(bx0, 2.85, n0, bx1, 2.95, n0 + bo, C.white, 0, { t: 0.6 });
    if (F) win(N(n0 + bo), bx0 + 3.4, bx0 + 4.5, 3.2, 4.0, { cols: 2, t: 0.8 });
    // North side: ribbon windows, then the long dark metal portal with green and white bays set back inside it.
    const ps = x0 + (F ? 19.5 : 7.4),
      pe = x1 + 0.4;
    bands(No, cx1, ps, rows, { t: 0.44 });
    bands(No, ps, pe - 1, [G1, [1.55, 3.4, C.white], [3.4, 4.6, F ? C.white : C.off], [4.6, 6.2, C.white], [6.2, 7.3, C.band], [7.3, 8.3, C.white]], { t: 0.46 });
    for (let x = cx1 + (F ? 6 : 4.4), i = 0; x + 2.9 < pe - 1; x += 3.9, i++) {
      if (Math.abs(x + 1.5 - ps) < 2) continue;
      for (const [f, y] of [
        [0, 1.45],
        [1, 3.62],
        [2, 6.4],
      ])
        if ((i * 3 + f) % 7 !== 5) win(No, x, x + 2.9, y, y + 0.84, { t: 0.78 + 0.03 * f });
    }
    const po = 2.1;
    b.on(No, ps, ps + 0.95, 0, 8.95, 0, po, C.corr, M.corrV, { t: 0.62, off: [0, 9, 4] });
    b.on(No, pe - 0.95, pe, 0, 8.95, 0, po, C.corr, M.corrV, { t: 0.7, off: [0, 9, 4] });
    for (let i = 0; i < 7; i++) b.on(No, lerp(ps, pe, i / 7), lerp(ps, pe, (i + 1) / 7), 8.05, 8.95, 0, po + 0.1, C.char, M.panel, { t: 0.72 + 0.02 * i });
    b.on(No, ps, pe, 7.95, 8.05, 0, po, 0x837c74, 0, { t: 0.74 });
    for (const gx of F ? [ps + 9.5] : [ps + 9, ps + 25]) {
      bands(No, gx, gx + 6.4, [[2.0, 8.0, 0x7f7870]], { out: 1.05, t: 0.66, len: 7 });
      b.on(No, gx, gx + 6.4, 1.9, 2.0, 0, 1.05, 0x6d6760, 0, { t: 0.66 });
      for (const f of [E(gx), W(gx + 6.4)]) b.on(f, n0, n0 + 1.05, 2, 8, -0.2, 0, 0x7f7870, M.panel, { t: 0.66 });
      for (const y of [3.3, 5.8]) for (const k of [0.9, 3.7]) win(N(n0 + 1.05), gx + k, gx + k + 1.7, y, y + 0.9, { cols: 3, t: 0.84 });
      b.on(N(n0 + 1.05), gx + 2.7, gx + 3.6, 2.1, 7.9, 0, 0.04, C.green, M.panel, { t: 0.8 });
    }
    // South side and west end.
    bands(So, x0, x1, rows, { t: 0.44 });
    for (let i = 0; i < 11; i++)
      for (const [f, y] of [
        [0, 1.45],
        [1, 3.62],
        [2, 6.4],
      ])
        if ((i * 2 + f) % 6 !== 4) win(So, x0 + 2 + i * 4.1, x0 + 4.9 + i * 4.1, y, y + 0.84, { t: 0.8 });
    bands(We, s0, n0, rows, { t: 0.46 });
    for (const y of [3.62, 6.37]) win(We, cz - 1.5, cz + 1.5, y, y + 0.86, { t: 0.82 });
    roof(x0, x1, s0, n0, H, { units: 13, t: 0.76, par: 0.45 });
    b.box(x1 - 6, H, cz, x1 - 0.8, H + 1.5, cz + 5, C.corr, M.corrV, { t: 0.86 });
    seam(x1 - 6.3, x1 - 0.5, cz - 0.3, cz + 5.3, H + 1.5, 0.12, 0x8a8d90, 'x', { t: 0.9 });
    // Canopy wrapped round the corner on thin posts.
    const a0 = x0 - 3.3,
      z2 = n0 + 3.4,
      T = { t: 0.9 };
    seam(a0, x0 + 0.1, s0 - 0.7, z2, 2.62, 0.3, 0x67625e, 'z', T);
    seam(x0 + 0.1, x0 + 9.2, n0 + 0.02, z2, 2.62, 0.3, 0x67625e, 'x', T);
    b.box(a0 - 0.1, 2.5, s0 - 0.8, a0, 3.0, z2 + 0.1, 0x6b6561, M.metal, T);
    b.box(a0, 2.5, z2, x0 + 9.3, 3.0, z2 + 0.1, 0x6b6561, M.metal, T);
    for (let i = 0; i < 7; i++)
      b.box(a0 + 0.12, 0, lerp(s0, z2 - 0.3, i / 6) - 0.09, a0 + 0.3, 2.6, lerp(s0, z2 - 0.3, i / 6) + 0.09, 0x6b6561, M.metal, { t: 0.86, how: 'rise' });
    for (let i = 1; i < 4; i++) b.box(a0 + i * 4, 0, z2 - 0.32, a0 + i * 4 + 0.18, 2.6, z2 - 0.14, 0x6b6561, M.metal, { t: 0.86, how: 'rise' });
    for (let i = 0; i < 4; i++) lamps.push([x0 - 1.7, 2.3, lerp(s0 + 1, z2 - 2, i / 3), 3.4, F ? 1 : 2]);
  }

  // ---------- the bare lot (always there) ----------
  // ---------- phase 1: beats 0..16 ----------
  // Paving goes down in big squares from the quad outwards.
  b.crew(0, 5, 0.9);
  const slab = (x0: number, x1: number, z0: number, z1: number, h = 0.05) => {
    const nx = Math.max(1, Math.round((x1 - x0) / 9.6)),
      nz = Math.max(1, Math.round((z1 - z0) / 9.6));
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const a = lerp(x0, x1, i / nx),
          c = lerp(x0, x1, (i + 1) / nx),
          d = lerp(z0, z1, j / nz),
          e = lerp(z0, z1, (j + 1) / nz);
        b.box(a, -0.2, d, c, h, e, C.conc, M.pave, { t: Math.min(1, Math.hypot((a + c) / 2, (d + e) / 2 - 8) / 70), off: [0, 5, 0], skipBottom: true });
      }
  };
  slab(-5, 51, -8, 30);
  slab(-9, 51, -47, -8);
  slab(-44, -5, 21, 30);
  b.crew(1, 4);
  b.slab(
    [[-44, 29.9], [-7, 29.9], [-3.5, 31.5], [-1, 36], [-0.2, 42], [1.5, 47.5], [5.5, 51.2], [11, 52.4], [50.5, 52.4], [50.5, 29.9]],
    -0.1,
    0.05,
    C.conc,
    M.pave,
    { t: 0.3 },
  );
  // Front lot and drives.
  b.crew(0, 3);
  b.slab([[-48, 29.6], [84, 29.6], [84, 64.5], [-48, 64.5]], -0.2, -0.02, C.asph, M.asphalt, { t: 0.1 });
  b.box(-17, -0.2, 64, -11, -0.02, 70, C.asph, M.asphalt, { t: 0.1 });
  b.box(51, -0.2, -6, 84, -0.02, 30, C.asph, M.asphalt, { t: 0.2 });
  b.crew(3, 6);
  {
    const rc: Pt[] = [[-44, 30], [-7, 30], [-3.5, 31.6], [-1, 36.1], [-0.2, 42.1], [1.5, 47.6], [5.5, 51.3], [11, 52.5], [50.5, 52.5]];
    for (let i = 0; i < rc.length - 1; i++) b.bar([rc[i][0], 0.03, rc[i][1]], [rc[i + 1][0], 0.03, rc[i + 1][1]], 0.14, i ? C.red : C.red, 0, { t: i / 8 });
  }
  const paint = (x0: number, z0: number, x1: number, z1: number, w = 0.06, c = 0xe9ebec) => {
    const d = Math.hypot(x1 - x0, z1 - z0) || 1,
      nx = (-(z1 - z0) / d) * w,
      nz = ((x1 - x0) / d) * w;
    b.quad([x0 - nx, -0.008, z0 - nz], [x0 + nx, -0.008, z0 + nz], [x1 + nx, -0.008, z1 + nz], [x1 - nx, -0.008, z1 - nz], c, 0, {
      t: 0.5 + b.rnd() * 0.4,
      off: [0, -0.3, 0],
    });
  };
  const stall = (x0: number, x1: number, z0: number, z1: number, n: number, sk = 0) => {
    for (let i = 0; i <= n; i++) {
      const x = lerp(x0, x1, i / n);
      paint(x, z0, x + sk, z1);
    }
  };
  // accessible stalls by the gym with blue lines and hatching, then two double rows
  for (let i = 0; i < 10; i++) {
    const x = -40 + i * 2.9;
    paint(x, 34.6, x, 37.4, 0.06, 0x3b7fd0);
    paint(x + 1.5, 34.6, x + 1.5, 37.4, 0.06, 0x3b7fd0);
    b.box(x + 0.45, -0.012, 36.2, x + 1.05, -0.005, 36.8, 0x2f6fc4, 0, { t: 0.8, off: [0, -0.3, 0] });
    for (let k = 0; k < 5; k++) paint(x + 1.55, 34.7 + k * 0.5, x + 2.85, 35.2 + k * 0.5, 0.045);
  }
  b.box(-43, -0.1, 37.6, -12, 0.1, 38.4, 0xb9b6ae, M.conc, { t: 0.5 });
  stall(-42, -14, 38.6, 41.4, 22);
  stall(-44, -9, 47.2, 50, 26);
  stall(-44, -9, 50.1, 52.9, 26);
  paint(-44, 50.05, -9, 50.05);
  stall(-44, -9, 59.6, 62.4, 26);
  stall(20, 82, 59.6, 62.4, 46);
  stall(54, 82, 52, 54.6, 20);
  for (let i = 0; i < 12; i++) paint(-8 + i * 0.9, 54.6, -7.4 + i * 0.9, 56.2, 0.06);
  for (let i = 0; i < 16; i++) paint(-4.4 + i * 0.12, 53 + i * 0.75, -2.2 + i * 0.12, 53.3 + i * 0.75, 0.1);
  for (const [x, z, r] of [[-24, 44.4, 1], [-34, 44.4, 1], [-20, 56.6, -1], [14, 56, -1], [30, 56, -1], [44, 55.4, 1]]) {
    paint(x - 0.9 * r, z, x + 0.5 * r, z, 0.06);
    b.tris([[[x + 0.5 * r, -0.006, z - 0.3 * r], [x + 0.5 * r, -0.006, z + 0.3 * r], [x + 1.1 * r, -0.006, z]]], 0xe9ebec, 0, { t: 0.7, off: [0, -0.3, 0] });
  }
  // Planter islands with yellow curbs.
  const island = (ring: Pt[], yel = true) => {
    b.slab(ring, -0.1, 0.12, C.mulch, M.mulch, { t: 0.6 });
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i],
        q = ring[(i + 1) % ring.length];
      b.bar([p[0], 0.06, p[1]], [q[0], 0.06, q[1]], 0.18, yel ? C.yellow : 0xbdbab2, 0, { t: 0.6 });
    }
    beds.push({ ring, thick: 1.5, at: 13 });
  };
  island([
    [-9.4, 45.4],
    [-5.2, 47],
    [-3.4, 50.4],
    [-5.4, 52.6],
    [-8.6, 52],
    [-10.4, 48.6],
  ]);
  island([
    [-13, 39.6],
    [-10.2, 40],
    [-9.4, 41.6],
    [-11.2, 42.8],
    [-13, 42.2],
  ]);
  island([[13, 58.8], [18.6, 58.8], [18.6, 62.6], [13, 62.6]], false);
  island([[50.6, 56.6], [54, 56.6], [54, 62.4], [50.6, 62.4]], false);

  // ---------- Gymnasium (M) and lockers (L): beats 0..4 ----------
  b.crew(0.2, 4, 0.9);
  {
    const [x0, x1, z0, z1] = [-42.8, -5.2, -1.7, 21.3];
    b.box(x0 - 0.2, 0, z0 - 0.2, x1 + 0.2, 0.1, z1 + 0.2, C.conc2, M.conc, { t: 0, how: 'rise' });
    frame(x0 + 0.5, x1 - 0.5, z0 + 0.5, z1 - 0.5, 5.2, 1, 5.4, 0.02, 0.24);
    frame(-38, -15, 2.2, 15.8, 8.2, 2, 5.8, 0.1, 0.4);
    const tan = 0xcfc6b6;
    bands(N(z1), x0, -19.4, [[0, 1.55, C.dgreen], [1.55, 4.1, tan]], { t: 0.44 });
    bands(N(z1), -19.4, -13.8, [[0, 4.1, 0xa39a8e]], { t: 0.5 });
    bands(N(z1), x0, x1, [[4.1, 5.0, C.white], [5.0, 5.55, C.band], [5.55, 6.0, C.white]], { t: 0.6 });
    win(N(z1), -38, -27.5, 5.02, 5.52, { rows: 2, cols: 22, t: 0.84, frame: 0x8b8f90 });
    win(N(z1), -13.6, -10.9, 0.1, 3.7, { cols: 5, t: 0.8 });
    win(N(z1), -7.9, -5.5, 0.1, 3.7, { cols: 4, t: 0.8 });
    doors(N(z1 + 0.12), -13.4, 2, { c: 0x8c8379 });
    doors(N(z1 + 0.12), -7.6, 2, { c: 0x8c8379 });
    doors(N(z1), -27.6, 4, { c: 0x8c8379 });
    doors(N(z1), -38.6, 2, { c: 0x8c8379 });
    b.box(-10.9, 0, z1, -7.9, 2.35, z1 + 1.2, C.lime, M.panel, { t: 0.8 });
    win(N(z1 + 1.2), -10.1, -8.7, 0.95, 1.6, { cols: 3, t: 0.9, frame: 0xc9ccca });
    b.box(-10.3, 0.84, z1 + 1.2, -8.5, 0.92, z1 + 1.5, 0xc4c7c6, M.metal, { t: 0.92 });
    bands(E(x0), z0, z1, [[0, 1.55, C.dgreen], [1.55, 3.4, C.white], [3.4, 4.2, C.band], [4.2, 6, C.white]], { t: 0.46 });
    bands(W(x1), z0, z1, [[0, 1.4, C.band], [1.4, 3.2, C.white], [3.2, 4.0, C.band], [4.0, 6.0, C.white]], { t: 0.46 });
    bands(S(z0), x0, x1, [[0, 1.4, C.band], [1.4, 6, C.white]], { t: 0.46 });
    win(W(x1), 14.5, 19.8, 0.1, 2.9, { t: 0.86 });
    doors(W(x1 + 0.12), 16.4, 3, { c: 0x8c8379 });
    roof(x0, x1, z0, z1, 5.55, { units: 5, t: 0.66, walk: false });
    bands(N(16.3), -38.6, -14.4, [[5.4, 6.9, C.white], [6.9, 7.5, C.band], [7.5, 8.6, C.white]], { t: 0.6 });
    bands(S(1.7), -38.6, -14.4, [[5.4, 8.6, C.white]], { t: 0.6 });
    bands(E(-38.6), 1.7, 16.3, [[5.4, 6.9, C.white], [6.9, 7.5, C.band], [7.5, 8.6, C.white]], { t: 0.6 });
    bands(W(-14.4), 1.7, 16.3, [[5.4, 6.9, C.white], [6.9, 7.5, C.band], [7.5, 8.6, C.white]], { t: 0.6 });
    roof(-38.6, -14.4, 1.7, 16.3, 8.2, { units: 6, t: 0.76 });
    bands(N(20.4), -13.8, x1, [[5.4, 7.0, C.white]], { t: 0.66 });
    bands(W(x1 - 0.1), 9, 20.4, [[5.4, 7.0, C.white]], { t: 0.66 });
    bands(S(9), -13.8, x1, [[5.4, 7.0, C.white]], { t: 0.66 });
    roof(-13.8, x1 - 0.1, 9, 20.4, 6.7, { units: 2, t: 0.78 });
    // The long canopy with the name on it.
    const T = { t: 0.88 };
    for (let i = 0; i < 6; i++) {
      const a = lerp(-43.6, -4.4, i / 6),
        c = lerp(-43.6, -4.4, (i + 1) / 6);
      b.box(a, 4.0, 21.3, c, 4.12, 26.0, 0x8c857c, 0, { t: 0.84 + 0.02 * i });
      b.box(a, 4.12, 21.3, c, 4.72, 26.05, 0xb5b3ae, M.roof, { t: 0.84 + 0.02 * i });
      b.box(a, 3.98, 26.0, c, 4.86, 26.2, C.char, M.panel, { t: 0.86 + 0.02 * i });
    }
    b.box(-4.45, 3.98, 21.3, -4.3, 4.86, 26.2, C.char, M.panel, T);
    b.box(-43.75, 3.98, 21.3, -43.6, 4.86, 26.2, C.char, M.panel, T);
    for (let i = 0; i < 8; i++) {
      const x = lerp(-42.4, -5.4, i / 7);
      b.cyl(x, 0, 25.2, 0.34, 0.24, 0.5, C.conc2, M.conc, { t: 0.8, how: 'rise' });
      b.cyl(x, 0.4, 25.2, 0.1, 0.1, 3.6, 0x5a5550, M.metal, { t: 0.82 });
      b.bar([x, 3.1, 25.2], [x - 0.9, 4, 25.2], 0.1, 0x5a5550, M.metal, T);
      b.bar([x, 3.1, 25.2], [x + 0.9, 4, 25.2], 0.1, 0x5a5550, M.metal, T);
      if (i < 7) {
        lamps.push([x + 2.6, 3.7, 23.4, 5.2, 1]);
        b.box(x + 2.3, 3.95, 23.2, x + 2.9, 3.99, 23.6, 0xffe2b0, M.lamp, T);
      }
    }
    signs.push({ text: 'GYMNASIUM', F: N(26.2), u: -10.6, y: 4.42, h: 0.46, c: 0xc9cbcc, phase: 1 });
    // Lockers and weight room behind: block walls, dark trim, translucent canopy on the quad side.
    b.crew(2, 5);
    const [a0, a1, c0, c1] = [-42, -10, -21.3, -8.3];
    for (const f of [N(c1), S(c0)])
      bands(f, a0, a1, [[0, 1.4, C.band], [1.4, 3.9, C.white], [3.9, 4.6, C.corr, M.corrH]], { t: 0.3 });
    for (const f of [E(a0), W(a1)])
      bands(f, c0, c1, [[0, 3.9, C.lgray], [3.9, 4.6, C.corr, M.corrH]], { t: 0.3 });
    roof(a0, a1, c0, c1, 4.2, { units: 4, t: 0.7, trim: C.corr });
    for (let i = 0; i < 6; i++) win(S(c0), a0 + 2 + i * 5, a0 + 5 + i * 5, 2.2, 3.1, { t: 0.8 });
    b.box(-10, 0, -19, -7.4, 3.2, -13.5, C.lgray, M.panel, { t: 0.5 });
    roof(-10, -7.4, -19, -13.5, 3.2, { bare: true, t: 0.7, trim: C.corr });
    seam(-10, -7.6, -13.5, -8.6, 2.8, 0.1, 0x77736f, 'z', { t: 0.86 });
    win(W(a1), -12.8, -9.2, 0.1, 2.2, { t: 0.84 });
  }

  // ---------- Library (E): beats 4..8 ----------
  b.crew(4, 8, 0.9);
  {
    const [x0, x1, z0, z1] = [9, 34, 7.8, 19.8];
    b.box(x0 - 0.2, 0, z0 - 0.2, x1, 0.1, z1 + 0.2, C.conc2, M.conc, { t: 0, how: 'rise' });
    frame(x0 + 0.5, x1 - 0.5, z0 + 0.5, z1 - 0.5, 6.6, 2, 4.8, 0.02, 0.32);
    bands(E(x0), z0, 10.4, [[0, 1.2, C.band], [1.2, 2.9, C.white], [2.9, 3.4, C.lgray], [3.4, 3.9, 0x3f9a3f], [3.9, 5.1, C.lgray], [5.1, 7, C.white]], { t: 0.4 });
    bands(E(x0 - 0.35), 10.4, 14.4, [[0, 7.05, C.dgreen]], { t: 0.46, th: 0.5 });
    b.on(N(14.4), x0 - 0.35, x0, 0, 7.05, -0.1, 0, C.dgreen, 0, { t: 0.5 });
    b.on(S(10.4), x0 - 0.35, x0, 0, 7.05, -0.1, 0, C.dgreen, 0, { t: 0.5 });
    // Glass corner in gray panels.
    const gx = 6.9,
      gz0 = 14.4,
      gz1 = 20.6;
    bands(E(gx), gz0, gz0 + 0.75, [[0, 6, C.lgray]], { t: 0.5 });
    bands(E(gx), gz1 - 0.75, gz1, [[0, 6, 0x8f8f8e]], { t: 0.5 });
    b.on(E(gx), gz0, gz1 - 0.006, 5.0, 6, -0.3, 0, C.lgray, M.panel, { t: 0.6 });
    b.on(E(gx), gz0 + 0.75, gz1 - 0.75, 2.55, 2.95, -0.3, 0, C.frame, 0, { t: 0.6 });
    b.on(E(gx), gz0 + 0.75, gz1 - 0.75, 0, 5, -0.36, -0.24, C.frame, 0, { t: 0.5 });
    const g = [[0.8, 1.75], [1.98, 3.9], [4.14, 5.45]];
    for (const [a, c] of g) {
      win(E(gx), gz0 + a, gz0 + c, 0.08, 2.55, { rows: 6, cols: c - a > 1.5 ? 2 : 1, out: -0.1, t: 0.78 });
      win(E(gx), gz0 + a, gz0 + c, 2.98, 5.0, { rows: 5, cols: 1, out: -0.1, t: 0.82 });
    }
    doors(E(gx - 0.02), gz0 + 2.35, 2, { c: 0x77716a });
    // The gray column owns the corner: the north wall starts just behind its face.
    b.on(N(gz1), gx + 0.02, 12.4, 0, 6, -0.3, -0.2, 0x5e5a56, 0, { t: 0.5 });
    b.on(N(gz1), gx + 0.02, 12.4, 5.0, 6, -0.3, 0, 0x5e5a56, M.panel, { t: 0.6 });
    win(N(gz1), gx + 0.35, 12, 0.08, 2.5, { out: -0.05, cols: 8, t: 0.8 });
    win(N(gz1), gx + 0.35, 12, 2.9, 4.95, { out: -0.05, cols: 8, t: 0.84 });
    b.on(N(gz1), gx + 0.02, 12.4, 2.5, 2.9, -0.2, 0, 0x5e5a56, 0, { t: 0.7 });
    b.on(W(12.4), z1, gz1, 0, 6, -0.3, 0, 0x5e5a56, 0, { t: 0.6 });
    b.on(S(gz0), gx, x0, 0, 6, -0.3, 0, C.lgray, M.panel, { t: 0.6 });
    b.hull(
      [[gx - 0.12, 6, gz1 + 0.12], [12.5, 6, gz1 + 0.12], [12.5, 6, gz0 - 0.1], [gx - 0.12, 6, gz0 - 0.1]],
      [[gx - 0.12, 6.12, gz1 + 0.12], [12.5, 6.5, gz1 + 0.12], [12.5, 6.5, gz0 - 0.1], [gx - 0.12, 6.12, gz0 - 0.1]],
      0x55524f,
      0,
      { t: 0.9 },
    );
    signs.push({ text: 'LIBRARY', F: E(gx), u: (gz0 + gz1) / 2, y: 5.5, h: 0.42, c: 0xf0f1f0, phase: 1 });
    bands(N(z1), 12.4, 22, [[0, 1.4, C.band], [1.4, 2.8, C.white], [2.8, 5.4, 0x6f6863, M.corrV], [5.4, 7, C.white]], { t: 0.46 });
    win(N(z1), 13.4, 16.4, 3.4, 4.6, { t: 0.82 });
    win(N(z1), 17.4, 20.4, 3.4, 4.6, { t: 0.82 });
    win(N(z1), 13.4, 16.2, 0.7, 1.9, { t: 0.82 });
    win(N(z1), 17.2, 20.6, 0.7, 1.9, { t: 0.82 });
    bands(N(z1), 22, x1, [[5, 7, C.white]], { t: 0.5 });
    // South side over the promenade: gray base, white, bays with green stripes that stick out.
    bands(S(z0), x0, x1, [[0, 1.4, C.band], [1.4, 3, C.white], [3, 5.6, C.off], [5.6, 7, C.white]], { t: 0.42 });
    for (const [a, c] of [[x0 + 1.4, x0 + 8.2], [x0 + 10.4, x0 + 17.2]]) {
      bands(S(z0), a, c, [[2.9, 3.5, C.white], [3.5, 4.2, 0x3f9a3f], [4.2, 5.4, C.white], [5.4, 6.0, 0x3f9a3f], [6.0, 6.6, C.white]], { out: 1.0, t: 0.6 });
      for (const f of [E(a), W(c)]) b.on(f, z0 - 1, z0, 2.9, 6.6, -0.2, 0, C.white, M.panel, { t: 0.62 });
      b.box(a, 2.8, z0 - 1, c, 2.9, z0, C.band, 0, { t: 0.62 });
      b.box(a, 6.5, z0 - 1, c, 6.6, z0, C.roof, M.roof, { t: 0.62 });
      win(S(z0 - 1), a + 0.5, c - 0.5, 4.3, 5.25, { t: 0.84 });
      win(S(z0), a + 0.4, c - 0.6, 0.9, 2.1, { t: 0.84 });
    }
    b.box(x0 + 18.6, 0, z0 - 0.7, x0 + 22.6, 7.6, z0, C.dgreen, M.panel, { t: 0.7 });
    roof(x0, x1, z0, z1, 6.7, { units: 6, t: 0.76 });
    signs.push({ text: 'E', F: E(x0), u: 8.6, y: 6.2, h: 0.5, c: 0x8b8d8e, phase: 1 });
    lamps.push([5.6, 2.6, 17.5, 3, 1]);
  }
  // ---------- Student Union (D) ----------
  {
    const [x0, x1, z0, z1] = [22, 51, 16.3, 29.7];
    frame(x0 + 0.5, x1 - 0.5, z0 + 0.5, z1 - 0.5, 6.2, 1, 5.6, 0.02, 0.3, 0x8f9391);
    const f = E(x0),
      a = 20.1,
      e = 28.1;
    b.on(f, 19.8, 20.35, 0, 6, -0.3, 0, C.white, M.panel, { t: 0.44 });
    b.on(f, e - 0.1, z1, 0, 6, -0.3, 0, C.white, M.panel, { t: 0.44 });
    b.on(f, a, e, 0, 6, -0.4, -0.3, C.frame, 0, { t: 0.44 });
    const bays = [[20.45, 22.35], [22.55, 25.55], [25.75, 27.9]];
    bays.forEach(([p, q], i) => {
      b.on(f, p, q, 4.4, 5.75, -0.2, -0.05, 0xd7e2dc, M.trans, { t: 0.7 });
      win(f, p, q, 2.2, 4.25, { rows: 5, cols: Math.round((q - p) / 0.36), out: -0.08, t: 0.76 });
      win(f, p, q, 0.06, 2.05, { rows: i === 1 ? 2 : 4, cols: Math.round((q - p) / 0.45), out: -0.08, t: 0.78, frame: i === 1 ? 0xdfe2e0 : C.frame });
      b.on(f, p - 0.12, p, 0, 5.8, -0.2, 0.06, C.frame, M.metal, { t: 0.6 });
      b.on(f, q, q + 0.12, 0, 5.8, -0.2, 0.06, C.frame, M.metal, { t: 0.6 });
      b.on(f, p, q, 4.25, 4.4, -0.2, 0.04, C.frame, 0, { t: 0.6 });
      b.on(f, p, q, 2.05, 2.2, -0.2, 0.04, C.frame, 0, { t: 0.6 });
    });
    b.box(19.6, 5.95, 19.4, 26, 6.75, 28.9, 0x5c5854, M.panel, { t: 0.86 });
    b.box(19.7, 5.9, 19.5, 22, 5.96, 28.8, 0x837d76, 0, { t: 0.86 });
    signs.push(
      { text: 'STUDENT UNION', F: E(19.6), u: 23.4, y: 6.36, h: 0.42, c: 0xf0f1f0, phase: 1 },
      { text: 'D', F: E(19.6), u: 27.4, y: 6.36, h: 0.36, c: 0xf0f1f0, phase: 1 },
    );
    bands(N(z1), 24, x1, [[0, 1.4, C.band], [1.4, 6.6, C.white]], { t: 0.46 });
    bands(S(z0), 34, x1, [[0, 1.4, C.band], [1.4, 6.6, C.white]], { t: 0.46 });
    bands(W(x1), z0, z1, [[0, 6.6, C.white]], { t: 0.46 });
    roof(24, x1, z0, z1, 6.55, { units: 5, t: 0.74, walk: false, trim: 0x5c5854 });
    b.box(31, 6.5, 19.4, 46, 7.35, 26.6, 0xe4e7e4, M.panel, { t: 0.84 });
    b.hull(
      [[31.2, 7.35, 26.4], [45.8, 7.35, 26.4], [45.8, 7.35, 19.6], [31.2, 7.35, 19.6]],
      [[32, 7.75, 25.4], [45, 7.75, 25.4], [45, 7.75, 20.6], [32, 7.75, 20.6]],
      0x9fc7bd,
      M.trans,
      { t: 0.88 },
    );
    lamps.push([20.8, 5.2, 21.5, 4, 1], [20.8, 5.2, 26.5, 4, 1]);
  }
  // ---------- Administration (A): beats 5..9 ----------
  b.crew(5, 9, 0.9);
  {
    const x0 = 8.75,
      z0 = 28.4,
      z1 = 43.3;
    b.box(x0, 0, z0, 42.5, 0.1, z1, C.conc2, M.conc, { t: 0, how: 'rise' });
    frame(x0 + 0.5, 17, z0 + 0.5, z1 - 0.5, 5.8, 2, 4.8, 0.02, 0.32);
    frame(23.5, 42, 31.6, 42.4, 4.8, 2, 4.8, 0.05, 0.34);
    // quad corner: white and gray bands with the letter A; the corrugated box that hangs over the passage
    bands(E(x0), 29.9, 33.4, [[0, 1.3, C.white], [1.3, 2.3, C.lgray], [2.3, 3.4, C.white], [3.4, 4.4, C.lgray], [4.4, 5.2, C.off]], { t: 0.42 });
    win(E(x0), 31.3, 33.2, 1.45, 1.95, { t: 0.82 });
    win(E(x0), 31.3, 33.2, 3.55, 4.25, { t: 0.82 });
    doors(E(x0 - 0.02), 29.95, 1);
    signs.push({ text: 'A', F: E(x0), u: 30.6, y: 4.82, h: 0.5, c: 0xf0f1f0, phase: 1 });
    b.box(9.1, 2.6, 26.9, 15.2, 5.9, 30, C.corr, M.corrV, { t: 0.66 });
    b.on(S(26.9), 9.9, 12.2, 3.3, 5.3, 0.0, 0.03, C.green, 0, { t: 0.78 });
    win(S(26.9), 9.95, 12.15, 3.3, 4.55, { cols: 4, t: 0.84 });
    b.on(E(9.1), 27.5, 28.9, 3.3, 5.3, 0, 0.03, C.green, 0, { t: 0.78 });
    win(E(9.1), 27.55, 28.85, 3.3, 4.55, { cols: 3, t: 0.84 });
    bands(S(z0), x0, 15.2, [[0, 1.3, C.white], [1.3, 2.6, C.band]], { t: 0.42 });
    bands(S(z0), 15.2, 22, [[0, 2.5, 0xa39a8e], [2.5, 4.6, C.lime], [4.6, 5.6, C.white]], { t: 0.46 });
    win(S(z0), 15.6, 21.6, 0.2, 2.1, { t: 0.82 });
    win(S(z0), 15.6, 18.2, 2.8, 4.4, { t: 0.82 });
    win(S(z0), 18.8, 21.6, 2.8, 4.4, { t: 0.82 });
    // tall volume: ribbed gray, clerestory windows, and the tilted dark roof that lifts towards the street
    bands(E(x0), 37.6, z1, [[0, 3.2, C.white], [3.2, 5.7, C.corr, M.corrH]], { t: 0.5, len: 6 });
    bands(E(x0), 33.4, 37.6, [[0, 1.3, C.band], [2.6, 3.2, C.white], [3.2, 5.0, C.corr, M.corrH]], { t: 0.5, len: 6 });
    bands(N(z1), x0, 17.2, [[0, 1.4, C.band], [1.4, 3.2, C.white], [3.2, 5.7, C.corr, M.corrH]], { t: 0.52, len: 5 });
    bands(W(17.2), 34, z1, [[4.6, 5.7, C.corr, M.corrH]], { t: 0.54, len: 10 });
    for (let i = 0; i < 5; i++) {
      const p = 35.4 + i * 1.62,
        y1 = lerp(6.05, 6.72, i / 4);
      b.on(E(x0), p - 0.12, p + 0.12, 5.0 + (i > 1 ? 0.7 : 0), y1 + 0.2, -0.3, 0, C.white, 0, { t: 0.72 });
      if (i < 4) win(E(x0), p + 0.14, p + 1.48, i > 1 ? 5.75 : 5.1, y1, { cols: 3, rows: 1, t: 0.84 });
    }
    for (let i = 0; i < 5; i++) {
      const p = x0 + 0.1 + i * 1.75;
      b.on(N(z1), p - 0.12, p + 0.12, 5.7, 7, -0.3, 0, C.white, 0, { t: 0.72 });
      if (i < 4) win(N(z1), p + 0.14, p + 1.6, 5.75, 6.72, { cols: 3, rows: 2, t: 0.84 });
    }
    {
      const a = x0 - 1.15,
        c = 18.4,
        s = 26.6,
        n = 44.7,
        ys = 5.75,
        yn = 6.95,
        th = 0.62;
      b.hull(
        [[a, yn, n], [c, yn, n], [c, ys, s], [a, ys, s]],
        [[a, yn + th, n], [c, yn + th, n], [c, ys + th, s], [a, ys + th, s]],
        C.char,
        M.panel,
        { t: 0.92, off: [0, 13, 0] },
      );
      b.quad(
        [a + 0.25, yn + th + 0.015, n - 0.25],
        [c - 0.25, yn + th + 0.015, n - 0.25],
        [c - 0.25, ys + th + 0.015, s + 0.25],
        [a + 0.25, ys + th + 0.015, s + 0.25],
        0xc9cdd0,
        M.roof,
        { t: 0.94, off: [0, 13, 0] },
      );
    }
    // lime wall with the ticket window
    b.box(8.2, 0, 37.7, 8.6, 3.15, z1 + 0.5, C.lime, M.panel, { t: 0.7, off: [-5, 5, 0] });
    win(E(8.2), 39.0, 41.2, 0.85, 1.75, { cols: 5, t: 0.88, frame: 0xc9ccca });
    b.box(7.9, 0.72, 38.8, 8.2, 0.8, 41.4, 0xc4c7c6, M.metal, { t: 0.9 });
    signs.push({ text: 'ADMINISTRATION', F: E(8.2), u: 40.6, y: 2.42, h: 0.38, c: 0x8d918f, phase: 1 });
    // main doors in the recess
    b.on(E(9.4), 33.4, 37.6, 0, 3.0, -0.2, 0, C.frame, 0, { t: 0.6 });
    win(E(9.4), 33.7, 37.5, 1.3, 2.7, { rows: 4, cols: 8, t: 0.82 });
    doors(E(9.38), 33.8, 6, { c: 0x5d5751 });
    // north wing
    bands(N(z1), 17.2, 29.6, [[0, 1.4, C.band], [1.4, 3.3, C.white], [3.3, 5.3, C.white]], { t: 0.5 });
    for (let i = 0; i < 6; i++) {
      win(N(z1), 18.2 + i * 1.9, 18.9 + i * 1.9, 3.7, 4.55, { cols: 1, t: 0.84 });
      if (i % 2 === 0) win(N(z1), 18.2 + i * 1.9, 20 + i * 1.9, 0.75, 1.6, { cols: 3, t: 0.84 });
    }
    bands(N(42.6), 29.6, 42.5, [[0, 1.4, C.band], [1.4, 4.8, C.white]], { t: 0.5 });
    bands(S(31.4), 23, 42.5, [[0, 1.4, C.band], [1.4, 4.8, C.white]], { t: 0.5 });
    bands(W(42.5), 31.4, 42.6, [[0, 4.8, C.white]], { t: 0.5 });
    bands(W(23), 28.4, 31.4, [[0, 5.4, C.white]], { t: 0.5 });
    roof(17.2, 29.6, 30, z1, 5.1, { units: 4, t: 0.76 });
    roof(29.6, 42.5, 31.4, 42.6, 4.6, { units: 4, t: 0.76 });
    b.box(x0, 5.0, 29.9, 17.2, 5.2, 34, C.roof, M.roof, { t: 0.7 });
    b.box(24, 5.1, 34, 28, 6.3, 38, C.corr, M.corrV, { t: 0.84 });
    b.box(27.6, 2.4, 42.6, 37.6, 3.35, 46.4, 0x67625d, M.corrH, { t: 0.8 });
    b.box(27.6, 0, 42.6, 30.4, 2.4, 46.2, 0x7f7870, M.panel, { t: 0.74 });
    bands(N(43.4), 30.4, 37.6, [[0, 1.2, C.dgreen], [1.2, 2.4, C.white]], { t: 0.74 });
    win(N(43.4), 31, 36, 0.95, 1.9, { t: 0.86 });
    b.on(N(46.4), 30.6, 32.2, 2.5, 3.2, 0, 0.1, 0x10151b, M.lamp, { t: 0.9 });
    b.box(37.4, 0, 46, 37.7, 2.4, 46.3, 0x5a5550, M.metal, { t: 0.8 });
    roof(27.6, 37.6, 42.7, 46.4, 3.37, { bare: true, t: 0.86, par: 0.12 });
    b.box(39.6, 3.0, 41.4, 47.6, 3.5, 47, 0x5c5854, M.panel, { t: 0.86 });
    for (const [x, z] of [
      [40, 46.6],
      [43.6, 46.6],
      [47.2, 46.6],
      [47.2, 42],
    ])
      b.box(x - 0.14, 0, z - 0.14, x + 0.14, 3, z + 0.14, 0x5a5550, M.metal, { t: 0.8, how: 'rise' });
    lamps.push([33.5, 2.2, 45, 4, 1], [43.6, 2.7, 44.4, 5, 1]);
    // entrance canopy: lettering on its north face, plain on the east, three round concrete columns
    b.crew(14, 16, 0.9);
    const K: PartOpts = { t: 0.5, off: [0, 9, 0] };
    b.box(1.5, 3.05, 30.7, 8.75, 3.95, 38.0, C.char, M.panel, K);
    b.box(1.7, 3.95, 30.9, 8.75, 4.0, 37.8, 0xa9a8a4, M.roof, K);
    b.box(1.7, 2.98, 30.9, 8.75, 3.05, 37.8, 0x6d6862, M.corrV, K);
    for (const z of [32.2, 34.4, 36.6]) b.box(1.7, 2.72, z - 0.12, 8.75, 3.0, z + 0.12, 0x5f5954, M.metal, K);
    for (const x of [3.1, 4.95, 6.8]) {
      b.cyl(x, 0, 35.6, 0.3, 0.3, 2.0, 0xa8a49c, M.conc, { t: 0.2, how: 'rise' }, 20);
      b.cyl(x, 2.0, 35.6, 0.15, 0.15, 0.9, 0x6d6862, M.metal, { t: 0.4 });
      b.bar([x, 2.35, 35.6], [x - 1.1, 2.98, 34.6], 0.12, 0x6d6862, M.metal, { t: 0.5 });
      b.bar([x, 2.35, 35.6], [x + 0.9, 2.98, 36.9], 0.12, 0x6d6862, M.metal, { t: 0.5 });
    }
    signs.push({ text: 'EMERALD HIGH SCHOOL', F: N(38.0), u: 5.12, y: 3.5, h: 0.52, c: 0xc6c9cb, phase: 1, big: true });
    lamps.push([4, 2.6, 33.4, 4.5, 1], [7, 2.6, 36.6, 4.5, 1], [7, 1.4, 41, 2.2, 1]);
  }
  // ---------- Visual arts (C) ----------
  b.crew(6, 9.5, 0.9);
  {
    const [x0, x1, z0, z1] = [51.5, 78.4, 4, 28.4];
    frame(x0 + 0.5, x1 - 0.5, z0 + 0.5, z1 - 0.5, 5.2, 2, 6, 0.02, 0.3);
    for (const [f, a, c] of [[E(x0), z0, z1], [W(x1), z0, z1], [N(z1), x0, x1], [S(z0), x0, x1]] as [Face, number, number][]) {
      bands(f, a, c, [[0, 2.2, 0x8f8a83], [2.2, 5.6, C.white]], { t: 0.42 });
      for (let i = 0; i < 13; i++) {
        const u = lerp(a + 1, c - 2.4, b.rnd()),
          y = 2.6 + ((b.rnd() * 4) | 0) * 0.72;
        b.on(f, u, u + 0.7 + b.rnd() * 0.9, y, y + 0.6, 0, 0.05, b.rnd() < 0.7 ? C.green : 0x3f9a3f, 0, { t: 0.74, how: 'pop' });
      }
      for (let i = 0; i < 4; i++) win(f, lerp(a, c, (i + 0.25) / 4), lerp(a, c, (i + 0.25) / 4) + 2.8, 3.1, 4.3, { t: 0.82 });
    }
    roof(x0, x1, z0, z1, 5.3, { units: 9, t: 0.76 });
  }

  // ---------- Tower F: beats 8..12.5 ----------
  b.crew(8, 12.4, 0.9);
  tower(1.2, -12.5, 'F');

  // ---------- grounds: beats 12..15 ----------
  b.crew(12, 14.6, 0.7);
  const post = (x: number, z: number, lit?: boolean) => {
    const t = 0.2 + b.rnd() * 0.6;
    b.cyl(x, 0, z, 0.2, 0.2, 0.12, C.conc, M.conc, { t, how: 'rise' });
    b.cyl(x, 0.1, z, 0.055, 0.045, 2.35, C.black, M.metal, { t, how: 'rise' }, 8);
    b.cyl(x, 2.4, z, 0.05, 0.2, 0.16, C.black, M.metal, { t }, 10);
    b.cyl(x, 2.62, z, 0.3, 0.1, 0.05, C.black, M.metal, { t }, 14);
    b.cyl(x, 2.56, z, 0.2, 0.2, 0.05, 0xfff0d0, M.lamp, { t }, 12);
    if (lit) lamps.push([x, 2.45, z, 1.6, 1]);
  };
  for (const z of [-3.6, 5.6]) for (let i = 0; i < 7; i++) post(8 + i * 6, z, i < 2);
  for (const x of [13.5, 18.2]) for (const z of [21.4, 26]) post(x, z, true);
  for (const [x, z] of [
    [-3.4, 14],
    [-3.6, 4],
    [-4.6, -10],
    [-5, -20],
    [-6, -32],
    [-6, -42],
    [0.6, 24],
    [5, 27.4],
    [0.8, 44.6],
    [8, 47.4],
    [16, 48],
    [26, 48.6],
  ])
    post(x, z, true);
  // planting beds with mulch, trees in tan squares
  const bed = (x0: number, z0: number, x1: number, z1: number, n = 0, k = 0, wall = false) => {
    const ring: Pt[] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    b.slab(ring, 0, 0.09, C.mulch, M.mulch, { t: 0.3 });
    beds.push({ ring, thick: 1, at: 14 });
    if (wall)
      for (const [a, c, d, e] of [
        [x0 - 0.3, z0, x0, z1],
        [x0, z0 - 0.3, x1, z0],
      ])
        b.box(a, 0, c, d, 0.42, e, 0xcfccc3, M.conc, { t: 0.4, how: 'rise' });
    for (let i = 0; i < n; i++) trees.push({ x: lerp(x0, x1, (i + 0.5) / n), z: (z0 + z1) / 2, k, s: 0.9 + b.rnd() * 0.3, at: 13.2 + b.rnd() * 1.4 });
  };
  const pit = (x: number, z: number, k = 0) => {
    b.box(x - 1.1, 0.04, z - 1.1, x + 1.1, 0.075, z + 1.1, 0xc2a472, M.dirt, { t: 0.3 });
    trees.push({ x, z, k, s: 1 + b.rnd() * 0.25, at: 13 + b.rnd() * 1.5 });
  };
  for (let i = 0; i < 8; i++) {
    pit(12 + i * 4.6, -0.6, 1);
    pit(12 + i * 4.6, 3.6, 1);
  }
  bed(11, -4.6, 20, -2.4);
  bed(24, -4.6, 46, -2.6, 3);
  bed(9.5, 5.2, 18, 7.4);
  bed(20, 5.4, 26.5, 7.4);
  bed(-3.6, 5.4, 0.6, 8.6, 1, 0, true);
  bed(-4.2, 11, -1.2, 15.4, 1);
  bed(2.2, 9, 5.4, 11.4, 1, 0, true);
  bed(-3, 18, 0.6, 21, 1);
  bed(13.2, 23, 16.4, 25, 1);
  bed(3.4, 24.4, 7.4, 27, 1, 2);
  bed(-3.8, 31.8, -0.8, 34, 1, 2);
  bed(1.6, 40, 6.4, 43.6, 2, 2);
  bed(9.6, 44.6, 16, 46.8, 3);
  bed(3.4, 46.4, 8.4, 49.4, 2, 2);
  bed(18.6, 44.4, 26.4, 46.2, 3);
  bed(14, 49.4, 24, 51, 2);
  for (const [x, z] of [
    [-3.6, -2],
    [-3.2, -7],
    [-5, -13.5],
    [-5.4, -17],
  ])
    pit(x, z);
  bed(-5, -3.8, -2.4, -4.6);
  for (let i = 0; i < 5; i++) trees.push({ x: -40 + i * 6, z: 39.1, k: 0, s: 0.7, at: 13.6 });
  // angular sage benches
  const bench = (x: number, z: number, r: number) => {
    const g = new THREE.BoxGeometry(1.1, 0.07, 0.24),
      m = (y: number, dx = 0, sx = 1) =>
        new THREE.Matrix4()
          .makeRotationY(r)
          .setPosition(x + Math.cos(r) * dx, y, z - Math.sin(r) * dx)
          .multiply(new THREE.Matrix4().makeScale(sx, 1, 1));
    b.geo(g, m(0.28), 0x6f8f86, M.metal, { t: 0.7 });
    const leg = new THREE.BoxGeometry(0.07, 0.3, 0.24);
    for (const s of [-0.5, 0.5]) b.geo(leg, m(0.15, s), 0x6f8f86, M.metal, { t: 0.7 });
  };
  for (const [x, z, r] of [
    [12.6, 24, 1.57],
    [17, 24, 1.57],
    [14.8, 22.3, 0],
    [14.8, 25.7, 0],
    [1, 12, 1.2],
    [-0.2, 3, 0.4],
    [2, 22, 0.2],
    [30, 4.8, 0],
    [38, 4.8, 0],
    [22, 4.8, 0],
  ])
    bench(x, z, r);
  // black picket fence and gates from the gym to the entrance canopy
  {
    const fence = (p: Pt, q: Pt, gone?: number) => {
      const h = 1.1;
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]),
        n = Math.round(d / 0.2);
      for (const y of [0.12, h - 0.12]) b.bar([p[0], y, p[1]], [q[0], y, q[1]], 0.05, C.black, M.metal, { t: 0.6, gone });
      for (let i = 0; i <= n; i++) {
        const x = lerp(p[0], q[0], i / n),
          z = lerp(p[1], q[1], i / n),
          w = i % 12 ? 0.018 : 0.05;
        b.box(x - w, 0, z - w, x + w, h + (i % 12 ? 0 : 0.08), z + w, C.black, M.metal, { t: 0.5 + 0.3 * (i / n), how: 'rise', gone });
      }
    };
    fence([-5, 22.4], [-2.4, 26.2]);
    fence([-2.4, 26.2], [-0.4, 30.4]);
    fence([1.4, 32.2], [2.2, 32.2]);
    // The edge of the first campus, taken down for the stadium.
    fence([-9, -47], [-44, -47], 102);
  }
  b.cyl(2.8, 0, 44.4, 0.07, 0.03, 7.6, 0xc9ccce, M.metal, { t: 0.7, how: 'rise' });
  b.cyl(2.8, 0, 44.4, 0.4, 0.4, 0.2, C.conc, M.conc, { t: 0.6, how: 'rise' });
  // tall lot lights
  for (const [x, z] of [[-34, 44], [-18, 44], [-2.4, 55.6], [-34, 57], [-14, 57], [20, 57], [38, 57], [58, 57], [74, 50]]) {
    b.cyl(x, 0, z, 0.24, 0.24, 0.45, C.conc, M.conc, { t: 0.5, how: 'rise' });
    b.cyl(x, 0.4, z, 0.08, 0.05, 4.6, C.black, M.metal, { t: 0.6, how: 'rise' }, 8);
    b.box(x - 0.5, 4.95, z - 0.14, x + 0.5, 5.03, z + 0.14, C.black, M.metal, { t: 0.7 });
    b.box(x - 0.45, 4.92, z - 0.1, x + 0.45, 4.95, z + 0.1, 0xfff0d8, M.lamp, { t: 0.7 });
    lamps.push([x, 4.8, z, 3.2, 1]);
  }

  // ---------- phase 2: tower G, bridge, stadium, tennis (beats 100..112) ----------
  b.crew(100, 103.8, 0.9);
  tower(0.6, -33.3, 'G');
  b.crew(103, 104, 0.8);
  {
    const x0 = 20.8,
      x1 = 24.4,
      z0 = -25.7,
      z1 = -20.1;
    b.box(x0, 2.8, z0, x1, 3.2, z1, C.dgreen, M.panel, { t: 0.4 });
    b.box(x0 - 0.2, 5.0, z0, x1 + 0.2, 5.7, z1, C.dgreen, M.panel, { t: 0.8 });
    for (const x of [x0 + 0.1, x1 - 0.2])
      for (let i = 0; i < 4; i++) {
        const z = lerp(z0 + 0.4, z1 - 0.4, i / 3);
        b.box(x, 3.2, z - 0.07, x + 0.1, 5, z + 0.07, 0x4a4744, M.metal, { t: 0.6 });
        b.box(x, 3.9, z0, x + 0.05, 3.95, z1, 0x4a4744, M.metal, { t: 0.6 });
      }
    for (const z of [z0 + 1.4, z1 - 1.4]) b.cyl((x0 + x1) / 2, 0, z, 0.4, 0.4, 2.8, 0xa8a49c, M.conc, { t: 0.1, how: 'rise' }, 18);
  }
  b.crew(104, 106, 1);
  {
    const SX = 3.4,
      SZ = -94.2,
      ring = (r: number, n = 40) => {
        const p: Pt[] = [];
        for (let i = 0; i <= n / 2; i++) {
          const a = -Math.PI / 2 + (i / (n / 2)) * Math.PI + Math.PI / 2;
          p.push([SX + Math.cos(a) * r, SZ + 17.5 + Math.sin(a) * r]);
        }
        for (let i = 0; i <= n / 2; i++) {
          const a = (i / (n / 2)) * Math.PI + Math.PI;
          p.push([SX + Math.cos(a) * r, SZ - 17.5 + Math.sin(a) * r]);
        }
        return p;
      };
    for (const r of [19.4, 25.3]) {
      const p = ring(r);
      p.forEach((a, i) => b.lines.push(a[0], 0, a[1], 105, p[(i + 1) % p.length][0], 0, p[(i + 1) % p.length][1], 105));
    }
    b.slab(ring(25.3), -0.1, 0.03, 0xa2432f, M.track, { t: 0 });
    b.slab(ring(19.4), -0.1, 0.045, 0x2f7d33, M.turf, { t: 0.12 });
    // bleachers: aluminum rows on a frame, press box
    b.crew(105, 107.4, 0.8);
    const stand = (x: number, dir: number, rows: number, len: number, z: number) => {
      for (let r = 0; r < rows; r++) {
        const a = x + dir * r * 0.86,
          y = 0.55 + r * 0.42;
        b.box(a, y - 0.05, z - len / 2, a + dir * 0.42, y, z + len / 2, 0xb8c0c6, M.seat, { t: 0.1 + 0.6 * (r / rows) });
        b.box(a + dir * 0.42, y - 0.24, z - len / 2, a + dir * 0.86, y - 0.19, z + len / 2, 0x8e979d, M.seat, { t: 0.1 + 0.6 * (r / rows) });
      }
      for (let i = 0; i <= 9; i++) {
        const zz = lerp(z - len / 2, z + len / 2, i / 9);
        b.bar([x, 0.3, zz], [x + dir * rows * 0.86, 0.3 + rows * 0.42, zz], 0.1, 0x8b9399, M.metal, { t: 0.05 });
        b.box(x + dir * rows * 0.86 - 0.06, 0, zz - 0.06, x + dir * rows * 0.86 + 0.06, 0.8 + rows * 0.42, zz + 0.06, 0x8b9399, M.metal, { t: 0.05, how: 'rise' });
      }
      b.box(x + dir * rows * 0.86, 0.9 + rows * 0.42, z - len / 2, x + dir * (rows * 0.86 + 0.05), 1.3 + rows * 0.42, z + len / 2, 0x8b9399, M.corrV, { t: 0.7 });
    };
    stand(-22.6, -1, 13, 36, SZ);
    b.box(-37, 0, SZ - 5, -34.6, 7.6, SZ + 5, C.off, M.panel, { t: 0.8 });
    win(W(-34.6), SZ - 4.4, SZ + 4.4, 6, 7.1, { t: 0.95 });
    stand(29.4, 1, 6, 30, SZ + 3);
    for (const x of [-38.5, 36.4])
      for (const z of [SZ - 21, SZ + 22]) {
        b.cyl(x, 0, z, 0.22, 0.12, 15.5, 0xaeb3b6, M.metal, { t: 0.7, how: 'rise' }, 10);
        const s = x < 0 ? 1 : -1;
        for (let r = 0; r < 3; r++) {
          b.box(x - 0.08, 14.2 + r * 0.6, z - 1.7, x + 0.08, 14.28 + r * 0.6, z + 1.7, 0x9aa0a3, M.metal, { t: 0.9 });
          for (let i = 0; i < 6; i++)
            b.box(x + s * 0.08, 14.05 + r * 0.6, z - 1.55 + i * 0.56, x + s * 0.3, 14.45 + r * 0.6, z - 1.15 + i * 0.56, 0xf4f8ff, M.lamp, { t: 0.92 });
        }
      }
    for (const s of [-1, 1]) {
      const z = SZ + s * 27.4,
        Y: PartOpts = { t: 0.8, how: 'rise' };
      b.cyl(SX, 0, z + s * 0.8, 0.1, 0.1, 1.55, C.yellow, 0, Y);
      b.box(SX - 1.45, 1.5, z - 0.05, SX + 1.45, 1.62, z + 0.05, C.yellow, 0, { t: 0.85 });
      for (const k of [-1.4, 1.4]) b.cyl(SX + k, 1.55, z, 0.05, 0.05, 3.6, C.yellow, 0, { t: 0.9 }, 8);
    }
    // scoreboard at the south end
    b.box(SX - 4.6, 2.4, SZ - 47.6, SX + 4.6, 6.4, SZ - 47, C.dgreen, 0, { t: 0.95 });
    for (const k of [-3, 3]) b.box(SX + k - 0.15, 0, SZ - 47.5, SX + k + 0.15, 2.4, SZ - 47.2, 0x6b6561, M.metal, { t: 0.9, how: 'rise' });
    // booth, restroom block
    for (const [x, z, w, d] of [[-27, -62, 8.4, 3.8], [-27.6, -69.8, 6.7, 6.2], [22, -53, 7.3, 6]]) {
      b.box(x - w / 2, 0, z - d / 2, x + w / 2, 2.3, z + d / 2, 0x8d8a83, M.panel, { t: 0.6 });
      b.box(x - w / 2 - 0.4, 2.3, z - d / 2 - 0.4, x + w / 2 + 0.4, 3.1, z + d / 2 + 0.4, x > 0 ? C.white : C.dgreen, M.panel, { t: 0.75 });
    }
    signs.push({ text: 'TICKET BOOTH', F: N(-59.7), u: -27, y: 2.7, h: 0.4, c: 0xf0f1f0, phase: 2 });
    // tennis: blue courts, green surround, dark windscreen
    b.crew(105.5, 107.6, 0.8);
    for (const [x, z, w, d] of [[45.6, -106, 18, 64], [38, -64, 10, 19]]) {
      b.box(x - w / 2, -0.1, z - d / 2, x + w / 2, 0.02, z + d / 2, 0x2f7a4d, M.turf, { t: 0.1 });
      for (const s of [-1, 1]) {
        b.box(x + (s * w) / 2 - 0.03, 0, z - d / 2, x + (s * w) / 2 + 0.03, 1.7, z + d / 2, 0x174a38, 0, { t: 0.7, how: 'rise' });
        b.box(x - w / 2, 0, z + (s * d) / 2 - 0.03, x + w / 2, 1.7, z + (s * d) / 2 + 0.03, 0x174a38, 0, { t: 0.7, how: 'rise' });
      }
    }
    const court = (x: number, z: number) => {
      b.box(x - 2.75, 0, z - 6, x + 2.75, 0.03, z + 6, 0x2f7fb8, M.turf, { t: 0.3 });
      const L = (a: number, c: number, d: number, e: number) => b.box(x + a, 0.03, z + c, x + d, 0.04, z + e, 0xeef2f2, 0, { t: 0.5 });
      L(-2.75, -6, -2.69, 6);
      L(2.69, -6, 2.75, 6);
      L(-2.05, -6, -2, 6);
      L(2, -6, 2.05, 6);
      L(-2.75, -6, 2.75, -5.94);
      L(-2.75, 5.94, 2.75, 6);
      L(-2, -3.2, 2, -3.14);
      L(-2, 3.14, 2, 3.2);
      L(-0.03, -3.2, 0.03, 3.2);
      b.box(x - 3, 0, z - 0.02, x + 3, 0.5, z + 0.02, 0x20262a, 0, { t: 0.6, how: 'rise' });
    };
    for (const z of [-83, -99, -115, -130]) for (const x of [41.4, 49.8]) court(x, z);
    court(38, -64);
    // The bare lot behind the lockers, kept for a swimming pool that is not paid for yet: packed dirt inside a
    // screened fence, with a way in from the south. The school has no ball field.
    b.crew(105, 106.6);
    b.slab([[-43.4, -50], [-12, -50], [-12, -25.4], [-43.4, -25.4]], -0.12, -0.04, 0xa8916f, M.dirt, { t: 0.1 });
    const screen = (p: Pt, q: Pt) => {
      const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.6));
      b.box(p[0] - 0.02, 0.06, p[1] - 0.02, q[0] + 0.02, 0.92, q[1] + 0.02, 0x23463a, 0, { t: 0.7, how: 'rise' });
      for (let i = 0; i <= n; i++) b.cyl(lerp(p[0], q[0], i / n), -0.05, lerp(p[1], q[1], i / n), 0.035, 0.035, 1.05, 0x9aa0a3, M.metal, { t: 0.5, how: 'rise' }, 6);
    };
    screen([-43.4, -25.4], [-12, -25.4]);
    screen([-12, -50], [-12, -25.4]);
    screen([-43.4, -50], [-43.4, -25.4]);
    screen([-43.4, -50], [-30, -50]);
    screen([-24.5, -50], [-12, -50]);
    // south lot
    b.box(-62, -0.2, -137.5, -40.5, 0, -82, C.asph, M.asphalt, { t: 0 });
    for (let r = 0; r < 4; r++)
      for (let i = 0; i <= 34; i++) {
        const x = -61 + r * 5.4 + (r % 2 ? -1.4 : 0);
        b.box(x, 0, -136 + i * 1.55, x + 2.6, 0.012, -135.9 + i * 1.55, 0xe9ebec, 0, { t: 0.5 });
      }
    b.crew(102, 105);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) b.box(-9 + i * 14, -0.2, -47 - (j + 1) * 5, -9 + (i + 1) * 14, 0.012, -47 - j * 5, C.conc, M.pave, { t: 0.3 });
    for (const [x, z] of [
      [-6.4, -26],
      [-6.4, -36],
    ])
      pit(x, z);
  }
  // ---------- phase 3: performing arts center frame (beats 200..204) ----------
  b.crew(200, 204, 0.9);
  {
    const AX = 61,
      AZ = 42.5;
    // Only the steel is up; the finished building stays a drawing around it.
    b.outline([AX - 13.6, AX + 13.6], [0, 6.8], [AZ - 9.1, AZ + 9.1], 290);
    b.outline([AX - 1.7, AX + 11.7], [0, 11.4], [AZ - 6.7, AZ + 6.7], 290);
    b.box(AX - 14, -0.1, AZ - 9.4, AX + 14, 0.2, AZ + 9.4, C.conc2, M.conc, { t: 0 });
    frame(AX - 13.2, AX + 13.2, AZ - 8.7, AZ + 8.7, 6.4, 2, 4.4, 0.05, 0.6, 0xdfe2e4);
    frame(AX - 1.3, AX + 11.3, AZ - 6.3, AZ + 6.3, 11, 4, 4.2, 0.3, 0.9, 0xdfe2e4);
    for (let i = 0; i < 6; i++) {
      const x = AX - 13.2 + i * 4.4;
      b.bar([x, 0.2, AZ + 8.7], [x + 4.4, 3.1, AZ + 8.7], 0.12, 0xdfe2e4, M.metal, { t: 0.7 });
      b.bar([x, 6.2, AZ + 8.7], [x + 4.4, 3.3, AZ + 8.7], 0.12, 0xdfe2e4, M.metal, { t: 0.8 });
    }
  }
  return {
    b,
    signs,
    lamps: lamps.map(([x, y, z, power, phase]): Lamp => ({ x, y, z, power, phase: phase === 2 ? 2 : 1 })),
    beds,
    trees: trees.map(({ x, z, k, s, at }) => ({ x, z, kind: k, size: s, at })),
  };
}
