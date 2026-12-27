// Turns thousands of boxes and slabs into one mesh. Every part carries the
// moment it is built, so the graphics card puts the campus together (surface.ts)
// and scrolling costs the processor nothing.
import * as THREE from 'three';
import { clamp01, rng } from '../../components/verse/worlds/kit';

export type Vec3 = [number, number, number];
export type Pt = [number, number];

/** What a part is made of; surface.ts draws each one. */
export const M = {
  plain: 0, panel: 1, corrV: 2, corrH: 3, pave: 4, asphalt: 5, roof: 6, glass: 7, turf: 8, track: 9,
  mulch: 10, lamp: 11, trans: 12, metal: 13, house: 14, conc: 15, leaf: 16, dirt: 17, seat: 18,
} as const;

/** A wall plane: at x = c or z = c, facing the way `s` says. */
export interface Face { ax: 'x' | 'z'; c: number; s: 1 | -1 }

export interface PartOpts {
  /** When it is in place, on the build clock; otherwise `t` (0..1) inside the crew's shift. */
  at?: number;
  t?: number;
  dur?: number;
  /** set: lowered in from `off`. rise: grows from its base. pop: swells from its middle. */
  how?: 'set' | 'rise' | 'pop';
  /** When it is taken away again. */
  gone?: number;
  off?: Vec3;
  skipBottom?: boolean;
}

const HOW = { set: 0, rise: 1, pop: 2 };
const NEVER = 550;
/** Two surfaces closer than this flicker from far away, so the later one is moved out by STEP: about a centimeter. */
const TOUCH = 0.0035;
const STEP = 0.005;
/** Parts smaller than this cast no shadow: it would be thinner than one shadow dot. */
const FINE = 0.13;

const FACES: [Vec3, Vec3[]][] = [
  [[1, 0, 0], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]]],
  [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]],
  [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]],
  [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
  [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]],
  [[0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]],
];

export class Builder {
  readonly rnd: () => number;
  /** The time now on the build clock, for parts placed in the current shift. */
  t0 = 0;
  t1 = 0;
  dur = 1;
  /** Edges of the bigger boxes, for the blueprint: x, y, z and the time the real part stands there. */
  readonly lines: number[] = [];
  private n = 0;
  private cap = 8192;
  private pos = new Float32Array(this.cap * 3);
  private nor = new Int8Array(this.cap * 4);
  private col = new Uint8Array(this.cap * 4);
  private piv = new Int16Array(this.cap * 4);
  private when = new Uint16Array(this.cap * 4);
  private off = new Int8Array(this.cap * 4);
  private big: number[] = [];
  private small: number[] = [];
  /** Every flat side so far, by the plane it lies in: from u0, to u1, from v0, to v1, color and material, where the plane is. */
  private planes = new Map<number, number[][]>();

  constructor(seed: number) {
    this.rnd = rng(seed);
  }

  /** Parts added next are put in between a and b. */
  crew(a: number, b: number, dur = 1) {
    this.t0 = a;
    this.t1 = b;
    this.dur = dur;
  }

  private time(o: PartOpts) {
    return o.at ?? this.t0 + (this.t1 - this.t0) * clamp01(o.t ?? 0) + this.rnd() * 0.12;
  }

  private grow() {
    this.cap *= 2;
    const bigger = <T extends Float32Array | Int8Array | Uint8Array | Int16Array | Uint16Array>(a: T, size: number) => {
      const b = new (a.constructor as new (n: number) => T)(this.cap * size);
      b.set(a as never);
      return b;
    };
    this.pos = bigger(this.pos, 3);
    this.nor = bigger(this.nor, 4);
    this.col = bigger(this.col, 4);
    this.piv = bigger(this.piv, 4);
    this.when = bigger(this.when, 4);
    this.off = bigger(this.off, 4);
  }

  private vert(x: number, y: number, z: number, n: Vec3, hex: number, mat: number, piv: Vec3, at: number, o: PartOpts, off: Vec3) {
    if (this.n === this.cap) this.grow();
    const i = this.n * 4;
    this.pos.set([x, y, z], this.n * 3);
    for (let k = 0; k < 3; k++) {
      this.nor[i + k] = Math.round(n[k] * 127);
      this.piv[i + k] = Math.round(piv[k] * 40);
      this.off[i + k] = Math.max(-127, Math.min(127, Math.round(off[k] * 8)));
    }
    this.col[i] = hex >> 16;
    this.col[i + 1] = (hex >> 8) & 255;
    this.col[i + 2] = hex & 255;
    this.col[i + 3] = mat;
    // Times are kept to a hundredth, from -100 up.
    this.when[i] = Math.round((at + 100) * 100);
    this.when[i + 1] = Math.round((o.dur ?? this.dur) * 100);
    this.when[i + 2] = Math.round(((o.gone ?? NEVER) + 100) * 100);
    this.when[i + 3] = HOW[o.how ?? 'set'];
    return this.n++;
  }

  /** Where a side at `c`, facing `s` along `axis`, can go without lying in the same plane as a different surface. */
  private clear(axis: 0 | 1 | 2, s: 1 | -1, c: number, u0: number, u1: number, v0: number, v1: number, look: number) {
    const slot = (at: number) => (axis * 2 + (s > 0 ? 1 : 0)) * 1e7 + Math.round(at / TOUCH) + 5e6;
    const taken = (at: number) => {
      for (let k = slot(at) - 1; k <= slot(at) + 1; k++)
        for (const p of this.planes.get(k) ?? [])
          if (p[4] !== look && Math.abs(p[5] - at) < TOUCH && Math.min(u1, p[1]) - Math.max(u0, p[0]) > 0.002 && Math.min(v1, p[3]) - Math.max(v0, p[2]) > 0.002) return true;
      return false;
    };
    for (let i = 0; i < 6 && taken(c); i++) c += s * STEP;
    const side = [u0, u1, v0, v1, look, c];
    const list = this.planes.get(slot(c));
    if (list) list.push(side);
    else this.planes.set(slot(c), [side]);
    return c;
  }

  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, hex: number, mat: number = M.plain, o: PartOpts = {}) {
    if (x0 > x1) [x0, x1] = [x1, x0];
    if (y0 > y1) [y0, y1] = [y1, y0];
    if (z0 > z1) [z0, z1] = [z1, z0];
    const at = this.time(o);
    const piv: Vec3 = [(x0 + x1) / 2, o.how === 'rise' ? y0 : (y0 + y1) / 2, (z0 + z1) / 2];
    const off: Vec3 = o.how === 'rise' || o.how === 'pop' ? [0, 0, 0] : (o.off ?? [0, 9 + this.rnd() * 3, 0]);
    const [X, Y, Z] = [[x0, x1], [y0, y1], [z0, z1]];
    const [, middle, longest] = [x1 - x0, y1 - y0, z1 - z0].sort((a, b) => a - b);
    const list = middle < FINE ? this.small : this.big;
    const look = hex * 32 + mat;
    const sides = [
      [this.clear(0, -1, x0, y0, y1, z0, z1, look), this.clear(0, 1, x1, y0, y1, z0, z1, look)],
      [y0, this.clear(1, 1, y1, x0, x1, z0, z1, look)],
      [this.clear(2, -1, z0, x0, x1, y0, y1, look), this.clear(2, 1, z1, x0, x1, y0, y1, look)],
    ];
    for (const [n, corners] of FACES) {
      if (o.skipBottom && n[1] < 0) continue;
      const b = this.n;
      for (const [i, j, k] of corners) this.vert(sides[0][i], sides[1][j], sides[2][k], n, hex, mat, piv, at, o, off);
      list.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    if (longest > 1.6 && middle > 0.75 && o.gone === undefined && at > -50) this.outline(X, Y, Z, at);
  }

  /** The drawing of a box that is planned for `at`. */
  outline(X: number[], Y: number[], Z: number[], at: number) {
    // The four edges of the lid and of the base, and the four corners.
    for (const [a, b] of [[0, 1], [1, 3], [3, 2], [2, 0]]) {
      for (const y of Y) this.lines.push(X[a & 1], y, Z[a >> 1], at, X[b & 1], y, Z[b >> 1], at);
      this.lines.push(X[a & 1], Y[0], Z[a >> 1], at, X[a & 1], Y[1], Z[a >> 1], at);
    }
  }

  /** A box on a wall: u runs along the wall, `out` away from it. */
  on(f: Face, u0: number, u1: number, y0: number, y1: number, o0: number, o1: number, hex: number, mat: number = M.plain, o: PartOpts = {}) {
    const a = f.c + f.s * o0;
    const b = f.c + f.s * o1;
    const off: Vec3 | undefined = o.off ?? (o.how ? undefined : [f.ax === 'x' ? f.s * 5 : 0, 5 + this.rnd() * 3, f.ax === 'z' ? f.s * 5 : 0]);
    if (f.ax === 'x') this.box(a, y0, u0, b, y1, u1, hex, mat, { ...o, off });
    else this.box(u0, y0, a, u1, y1, b, hex, mat, { ...o, off });
  }

  /** Any list of triangles, flat shaded: roofs, ramps, slabs. */
  tris(list: Vec3[][], hex: number, mat: number = M.plain, o: PartOpts = {}) {
    const lo: Vec3 = [Infinity, Infinity, Infinity];
    const hi: Vec3 = [-Infinity, -Infinity, -Infinity];
    for (const t of list) for (const p of t) for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], p[k]);
      hi[k] = Math.max(hi[k], p[k]);
    }
    const at = this.time(o);
    const piv: Vec3 = [(lo[0] + hi[0]) / 2, o.how === 'rise' ? lo[1] : (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
    const off: Vec3 = o.off ?? (o.how ? [0, 0, 0] : [0, 10, 0]);
    const middle = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]].sort((a, b) => a - b)[1];
    const index = middle < FINE ? this.small : this.big;
    for (const [p, q, r] of list) {
      const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
      const n: Vec3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const l = Math.hypot(...n) || 1;
      const unit: Vec3 = [n[0] / l, n[1] / l, n[2] / l];
      for (const s of [p, q, r]) index.push(this.vert(s[0], s[1], s[2], unit, hex, mat, piv, at, o, off));
    }
  }

  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, hex: number, mat?: number, o?: PartOpts) {
    this.tris([[a, b, c], [a, c, d]], hex, mat, o);
  }

  /** A convex solid between a bottom ring and a top ring, counterclockwise seen from above. */
  hull(bottom: Vec3[], top: Vec3[], hex: number, mat?: number, o?: PartOpts) {
    const list: Vec3[][] = [];
    bottom.forEach((p, i) => {
      const j = (i + 1) % bottom.length;
      list.push([p, bottom[j], top[i]], [bottom[j], top[j], top[i]]);
      if (i > 0 && i < bottom.length - 1) list.push([top[0], top[i], top[i + 1]], [bottom[0], bottom[i + 1], p]);
    });
    this.tris(list, hex, mat, o);
  }

  /** A flat shape at height y1, with sides down to y0. */
  slab(ring: Pt[], y0: number, y1: number, hex: number, mat?: number, o: PartOpts = {}) {
    let flat = ring.map((p) => new THREE.Vector2(p[0], p[1]));
    if (THREE.ShapeUtils.area(flat) < 0) flat = flat.reverse();
    const [xs, zs] = [ring.map((p) => p[0]), ring.map((p) => p[1])];
    y1 = this.clear(1, 1, y1, Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs), hex * 32 + (mat ?? M.plain));
    const list: Vec3[][] = THREE.ShapeUtils.triangulateShape(flat, []).map(([a, b, d]) => [a, d, b].map((i): Vec3 => [flat[i].x, y1, flat[i].y]));
    flat.forEach((a, i) => {
      const b = flat[(i + 1) % flat.length];
      list.push([[a.x, y0, a.y], [a.x, y1, a.y], [b.x, y1, b.y]], [[a.x, y0, a.y], [b.x, y1, b.y], [b.x, y0, b.y]]);
    });
    this.tris(list, hex, mat, { off: [0, -0.4, 0], ...o });
  }

  cyl(x: number, y0: number, z: number, r0: number, r1: number, h: number, hex: number, mat: number = M.plain, o: PartOpts = {}, sides = 10) {
    const ring = (r: number, y: number) => Array.from({ length: sides }, (_, i): Vec3 => {
      const a = (-i / sides) * Math.PI * 2;
      return [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
    });
    this.hull(ring(r0, y0), ring(r1, y0 + h), hex, mat, o);
  }

  /** A square bar between two points. */
  bar(a: Vec3, b: Vec3, w: number, hex: number, mat: number = M.plain, o: PartOpts = {}) {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    const d = B.clone().sub(A).normalize();
    const side = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const u = new THREE.Vector3().crossVectors(d, side).normalize().multiplyScalar(w / 2);
    const v = new THREE.Vector3().crossVectors(d, u).normalize().multiplyScalar(w / 2);
    const ring = (p: THREE.Vector3) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => p.clone().addScaledVector(u, i).addScaledVector(v, j).toArray() as Vec3);
    const p = ring(A);
    const q = ring(B);
    const list: Vec3[][] = [];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      list.push([p[i], p[j], q[j]], [p[i], q[j], q[i]]);
    }
    list.push([p[0], p[2], p[1]], [p[0], p[3], p[2]], [q[0], q[1], q[2]], [q[0], q[2], q[3]]);
    this.tris(list, hex, mat, o);
  }

  /** A ready-made shape, moved by `matrix`: benches, lettering. */
  geo(g: THREE.BufferGeometry, matrix: THREE.Matrix4, hex: number, mat: number = M.plain, o: PartOpts = {}) {
    const p = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(matrix).attributes.position;
    const at = (i: number): Vec3 => [p.getX(i), p.getY(i), p.getZ(i)];
    this.tris(Array.from({ length: p.count / 3 }, (_, i) => [at(i * 3), at(i * 3 + 1), at(i * 3 + 2)]), hex, mat, o);
  }

  /** The finished parts as two meshes on the same points: the big parts cast shadows, the small ones do not. */
  meshes(material: THREE.Material, depth: THREE.Material) {
    const n = this.n;
    const points = {
      position: new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3),
      normal: new THREE.BufferAttribute(this.nor.slice(0, n * 4), 4, true),
      aCol: new THREE.BufferAttribute(this.col.slice(0, n * 4), 4),
      aPiv: new THREE.BufferAttribute(this.piv.slice(0, n * 4), 4),
      aWhen: new THREE.BufferAttribute(this.when.slice(0, n * 4), 4),
      aOff: new THREE.BufferAttribute(this.off.slice(0, n * 4), 4),
    };
    const [big, small] = [this.big, this.small].map((index) => {
      const g = new THREE.BufferGeometry();
      for (const [name, a] of Object.entries(points)) g.setAttribute(name, a);
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1));
      const m = new THREE.Mesh(g, material);
      m.receiveShadow = true;
      m.frustumCulled = false;
      return m;
    });
    big.castShadow = true;
    big.customDepthMaterial = depth;
    return { big, small };
  }
}

/** One color and one material over a whole shape, in the form surface.ts reads. */
export function paint(g: THREE.BufferGeometry, hex: number, mat: number = M.plain) {
  const out = g.index ? g.toNonIndexed() : g;
  const n = out.attributes.position.count;
  const c = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) c.set([hex >> 16, (hex >> 8) & 255, hex & 255, mat], i * 4);
  out.setAttribute('aCol', new THREE.BufferAttribute(c, 4));
  out.deleteAttribute('uv');
  return out;
}
