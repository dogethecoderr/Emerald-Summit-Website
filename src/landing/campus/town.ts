// What stands around the school: the real streets, homes and parks of east
// Dublin (townMap.json, from OpenStreetMap: tenths of a unit, each point after
// the first given as a step), the hills, and the trees, grass and cars.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TAU, rng } from '../../components/verse/worlds/kit';
import { Builder, M, paint, type Pt, type Vec3 } from './builder';
import type { Surfaces } from './surface';
import map from './townMap.json';

const ALWAYS = { at: -99 };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const onCampus = (x: number, z: number) => x > -66 && x < 84 && z > -140 && z < 63;

/** Undoes the steps of townMap.json. */
function points(steps: number[], from: number): Pt[] {
  const out: Pt[] = [];
  let [x, z] = [0, 0];
  for (let i = from; i < steps.length; i += 2) {
    x += steps[i];
    z += steps[i + 1];
    out.push([x / 10, z / 10]);
  }
  return out;
}

/** Whether a point is inside a ring, or closer to it than `near`. */
function inside(ring: Pt[], x: number, z: number, near = 0) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [p, q] = [ring[i], ring[j]];
    const [dx, dz] = [q[0] - p[0], q[1] - p[1]];
    if (near) {
      const k = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - p[0] - dx * k, z - p[1] - dz * k) < near) return true;
    }
    if (p[1] > z !== q[1] > z && x < (dx * (z - p[1])) / dz + p[0]) hit = !hit;
  }
  return hit;
}

export interface StreetTree { x: number; z: number; size: number }
export interface StreetCar { x: number; z: number; turn: number }

/** A pitched roof between two corners given along (u) and across (v) the house. */
function gable(at: (u: number, y: number, v: number) => Vec3, u0: number, u1: number, v0: number, v1: number, alongU: boolean, y: number, h: number, over: number): Vec3[][] {
  [u0, u1, v0, v1] = [u0 - over, u1 + over, v0 - over, v1 + over];
  const [a, b, c, d] = alongU
    ? [at(u0, y, v0), at(u1, y, v0), at(u1, y, v1), at(u0, y, v1)]
    : [at(u1, y, v0), at(u1, y, v1), at(u0, y, v1), at(u0, y, v0)];
  const [r0, r1] = alongU
    ? [at(u0 + over, y + h, (v0 + v1) / 2), at(u1 - over, y + h, (v0 + v1) / 2)]
    : [at((u0 + u1) / 2, y + h, v0 + over), at((u0 + u1) / 2, y + h, v1 - over)];
  return [[a, r0, b], [b, r0, r1], [c, r1, d], [d, r1, r0], [b, r1, c], [d, r0, a]].map(faceUp);
}

function faceUp(t: Vec3[]): Vec3[] {
  const [a, b, c] = t;
  const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
  return up >= 0 ? t : [a, c, b];
}

export function town() {
  const b = new Builder(77);
  const { rnd } = b;
  const pick = <T,>(list: T[]) => list[Math.floor(rnd() * list.length)];
  const WALLS = [0xe8e3d8, 0xd9cfbd, 0xf0ede6, 0xc3b8a6, 0xb7b9b8, 0xe3d8c3, 0xa9a59c];
  const ROOFS = [0x6e4f3d, 0x7a5a45, 0x5f4a3f, 0x4f4d4e, 0x655347];

  const homes: { ring: Pt[]; x0: number; x1: number; z0: number; z1: number }[] = [];
  for (const home of map.homes) {
    const ring = points(home, 1);
    const [xs, zs] = [ring.map((p) => p[0]), ring.map((p) => p[1])];
    homes.push({ ring, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) });
    const flat = home[0] === 1;
    let area = 0;
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length];
      area += (p[0] * q[1] - q[0] * p[1]) / 2;
    });
    area = Math.abs(area);
    // The tightest box around it, turned to one of its walls.
    let best = { size: Infinity, c: 1, s: 0, u0: 0, u1: 0, v0: 0, v1: 0 };
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length];
      const a = Math.atan2(q[1] - p[1], q[0] - p[0]);
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const us = ring.map((r) => r[0] * c + r[1] * s);
      const vs = ring.map((r) => -r[0] * s + r[1] * c);
      const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
      if ((u1 - u0) * (v1 - v0) < best.size) best = { size: (u1 - u0) * (v1 - v0), c, s, u0, u1, v0, v1 };
    });
    const row = area > 55;
    const h = flat ? 4 + rnd() * 2 : row ? 4.9 : 3.3;
    b.slab(ring, -0.3, h, flat ? 0xd8d4cb : pick(WALLS), M.house, ALWAYS);
    if (flat) {
      b.slab(ring, h, h + 0.12, 0xdedcd6, M.roof, ALWAYS);
      continue;
    }
    const tiles = pick(ROOFS);
    const { c, s, u0, u1, v0, v1 } = best;
    const at = (u: number, y: number, v: number): Vec3 => [u * c - v * s, y, u * s + v * c];
    const long = u1 - u0 > v1 - v0;
    if (area / best.size > 0.72) {
      const [len, deep] = long ? [u1 - u0, v1 - v0] : [v1 - v0, u1 - u0];
      const n = row ? Math.max(1, Math.round(len / 5.2)) : 1;
      if (n === 1) b.tris(gable(at, u0, u1, v0, v1, long, h - 0.05, deep * 0.24, 0.35), tiles, M.conc, ALWAYS);
      // A row of townhomes: every other one turned, with its gable to the street.
      else for (let i = 0; i < n; i++) {
        const [from, to] = [lerp(long ? u0 : v0, long ? u1 : v1, i / n), lerp(long ? u0 : v0, long ? u1 : v1, (i + 1) / n)];
        const out = i % 2 ? 0.5 : 0;
        const rise = i % 2 ? 1.5 : 1.7;
        b.tris(long ? gable(at, from, to, v0 - out, v1 + out, i % 2 === 0, h - 0.05, rise, 0.2) : gable(at, u0 - out, u1 + out, from, to, i % 2 === 1, h - 0.05, rise, 0.2), tiles, M.conc, ALWAYS);
      }
      continue;
    }
    // Any other outline: a hipped roof that slopes in from every wall.
    const inner = ring.map((p, i): Pt => {
      const [a, e] = [ring[(i + ring.length - 1) % ring.length], ring[(i + 1) % ring.length]];
      const n = (from: Pt, to: Pt) => {
        const l = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
        return [-(to[1] - from[1]) / l, (to[0] - from[0]) / l];
      };
      const [n1, n2] = [n(a, p), n(p, e)];
      const m = [n1[0] + n2[0], n1[1] + n2[1]];
      const k = 3.4 / Math.max(0.6, m[0] ** 2 + m[1] ** 2);
      return [p[0] + m[0] * k, p[1] + m[1] * k];
    });
    const slopes: Vec3[][] = [];
    ring.forEach((p, i) => {
      const j = (i + 1) % ring.length;
      const [q, pi, qi] = [ring[j], inner[i], inner[j]];
      slopes.push(faceUp([[p[0], h, p[1]], [pi[0], h + 1.5, pi[1]], [q[0], h, q[1]]]), faceUp([[q[0], h, q[1]], [pi[0], h + 1.5, pi[1]], [qi[0], h + 1.5, qi[1]]]));
    });
    b.tris(slopes, tiles, M.conc, ALWAYS);
    b.slab(inner, h + 1.3, h + 1.5, tiles, M.conc, ALWAYS);
  }

  // Streets: a sidewalk ribbon under an asphalt one, dashes down the big ones.
  const trees: StreetTree[] = [];
  const cars: StreetCar[] = [];
  const ribbon = (p: Pt[], w: number, y: number, hex: number, mat: number) => {
    const sides = p.map((q, i): [Vec3, Vec3] => {
      const [a, e] = [p[Math.max(0, i - 1)], p[Math.min(p.length - 1, i + 1)]];
      const d = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1;
      const [nx, nz] = [(-(e[1] - a[1]) / d) * w, ((e[0] - a[0]) / d) * w];
      return [[q[0] + nx, y, q[1] + nz], [q[0] - nx, y, q[1] - nz]];
    });
    const list: Vec3[][] = [];
    for (let i = 1; i < sides.length; i++) {
      const [[l0, r0], [l1, r1]] = [sides[i - 1], sides[i]];
      list.push([l0, l1, r1], [l0, r1, r0]);
    }
    b.tris(list, hex, mat, ALWAYS);
  };
  map.roads.forEach((road, i) => {
    const [width, kind] = [road[0] / 10, road[1]];
    const p = points(road, 2);
    const w = width / 2;
    const big = width >= 5;
    // Streets that cross sit at slightly different heights, or they flicker.
    const layer = (i % 9) * 0.0012 + (big ? 0.012 : 0);
    ribbon(p, w + 1.1, -0.21 + layer * 0.5, 0xb7b3a9, M.conc);
    ribbon(p, w, -0.175 + layer, 0x55575a, M.asphalt);
    if (kind === 0) return;
    let walked = 0;
    for (let k = 1; k < p.length; k++) {
      const [a, q] = [p[k - 1], p[k]];
      const d = Math.hypot(q[0] - a[0], q[1] - a[1]);
      const [dx, dz] = [(q[0] - a[0]) / d, (q[1] - a[1]) / d];
      for (let t = 3 - (walked % 3); t < d; t += 3) {
        const [x, z] = [a[0] + dx * t, a[1] + dz * t];
        if (big && Math.hypot(x, z) < 200) {
          const y = -0.14;
          b.quad([x - dz * 0.05, y, z + dx * 0.05], [x + dx * 1.2 - dz * 0.05, y, z + dz * 1.2 + dx * 0.05], [x + dx * 1.2 + dz * 0.05, y, z + dz * 1.2 - dx * 0.05], [x + dz * 0.05, y, z - dx * 0.05], 0xdedcd2, M.plain, ALWAYS);
        }
        const side = rnd() < 0.5 ? 1 : -1;
        if (kind === 1 && rnd() < 0.42) {
          const out = (w + 1.6 + rnd()) * side;
          const [tx, tz] = [x - dz * out, z + dx * out];
          if (!onCampus(tx, tz)) trees.push({ x: tx, z: tz, size: (big ? 1.5 : 1.15) * (0.8 + rnd() * 0.6) });
        }
        if (rnd() < (big ? 0.05 : 0.1)) cars.push({ x: x - dz * w * 0.52 * side, z: z + dx * w * 0.52 * side, turn: Math.atan2(dx * side, dz * side) });
      }
      walked += d;
    }
  });
  for (const park of map.parks) b.slab(points(park, 0), -0.3, -0.2, 0x5a8a3c, M.turf, ALWAYS);

  // Devany Square, the park beside the school, and the rows of trees along its fences.
  b.cyl(68, -0.2, -34, 16, 16, 0.08, 0x5a8a3c, M.turf, ALWAYS, 40);
  b.cyl(70, -0.2, -18, 5.5, 5.5, 0.12, 0xd6cdb8, M.conc, ALWAYS, 32);
  const row = (n: number, f: (i: number) => [number, number, number]) => {
    for (let i = 0; i < n; i++) {
      const [x, z, size] = f(i);
      trees.push({ x, z, size });
    }
  };
  row(40, () => {
    const a = rnd() * TAU;
    const r = 14 + rnd() * 16;
    return [68 + Math.cos(a) * r * 0.7, -34 + Math.sin(a) * r, 1.6 + rnd() * 0.9];
  });
  row(24, (i) => [-64.8 + rnd() * 1.4, 56 - i * 8 + rnd() * 3, 1.3 + rnd() * 0.6]);
  row(22, (i) => [-56 + i * 6.3 + rnd() * 2, 66.6, 1.2 + rnd() * 0.5]);
  row(20, () => [56 + rnd() * 26, -10 - rnd() * 40, 1.4 + rnd() * 0.8]);

  // The bare lot the school was built on: graded soil, with rocks until the paving goes down.
  b.slab([[-66, 62], [84, 62], [84, -2], [52, -6], [52, -62], [84, -70], [84, -140], [-66, -140]], -0.4, -0.13, 0xaa9474, M.dirt, ALWAYS);
  for (let i = 0; i < 160; i++) {
    const [x, z, r] = [-60 + rnd() * 138, -136 + rnd() * 194, 0.08 + rnd() * 0.22];
    b.hull([[x - r, -0.2, z + r], [x + r, -0.2, z + r * 0.8], [x + r * 0.9, -0.2, z - r], [x - r * 0.8, -0.2, z - r * 0.9]], [[x - r * 0.5, -0.13 + r, z + r * 0.4], [x + r * 0.5, -0.13 + r * 0.8, z + r * 0.5], [x + r * 0.4, -0.13 + r * 0.9, z - r * 0.5], [x - r * 0.4, -0.13 + r * 0.7, z - r * 0.4]], 0x9a8462, M.conc, { ...ALWAYS, gone: 2.2 + rnd() * 2 });
  }
  return { b, trees: trees.filter((t) => !homes.some((h) => t.x > h.x0 - 1 && t.x < h.x1 + 1 && t.z > h.z0 - 1 && t.z < h.z1 + 1 && inside(h.ring, t.x, t.z, 1))), cars };
}

/** Dry grass out to the hills, and the hills: tan, with oaks in the folds, taller to the south. */
export function land(s: Surfaces) {
  const ground = new THREE.Mesh(paint(new THREE.CircleGeometry(1500, 64).rotateX(-Math.PI / 2), 0x9a9468, M.dirt), s.still);
  ground.position.y = -0.26;
  ground.receiveShadow = true;

  const [around, rows] = [200, 14];
  const hash = (i: number) => {
    const v = Math.sin(((i % 997) + 997) % 997 * 127.1) * 43758.5;
    return v - Math.floor(v);
  };
  const wave = (x: number, y: number) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const ease = (f: number) => f * f * (3 - 2 * f);
    const [u, v] = [ease(x - i), ease(y - j)];
    return lerp(lerp(hash(i + j * 57), hash(i + 1 + j * 57), u), lerp(hash(i + (j + 1) * 57), hash(i + 1 + (j + 1) * 57), u), v);
  };
  const rough = (x: number, y: number) => wave(x, y) * 0.55 + wave(x * 2.1, y * 2.1) * 0.29 + wave(x * 4.3, y * 4.3) * 0.16;
  const pos: number[] = [];
  const col: number[] = [];
  const index: number[] = [];
  const [oak, tan, mix] = [new THREE.Color().setHex(0x3c5236, THREE.LinearSRGBColorSpace), new THREE.Color().setHex(0xb08c58, THREE.LinearSRGBColorSpace), new THREE.Color()];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= around; i++) {
    const u = (i % around) / around;
    const a = u * TAU;
    const r = 860 + (j / rows) * 600;
    const south = 0.5 - 0.5 * Math.sin(a);
    const ridge = (28 + 58 * south) * (0.55 + 0.62 * rough(u * 11, 3)) + 7 * wave(u * 34, 9);
    pos.push(Math.cos(a) * r, ridge * Math.sin((Math.min(1, (j / rows) * 1.25) * Math.PI) / 2) * (0.66 + 0.62 * rough(u * 58, j * 0.9)) - 2, Math.sin(a) * r - 40);
    mix.copy(tan).lerp(oak, THREE.MathUtils.smoothstep(rough(u * 120, j * 1.6) + 0.12 * south, 0.42, 0.58));
    col.push(mix.r * 255, mix.g * 255, mix.b * 255, M.conc);
    if (i < around && j < rows) {
      const q = j * (around + 1) + i;
      index.push(q, q + 1, q + around + 1, q + 1, q + around + 2, q + around + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aCol', new THREE.Uint8BufferAttribute(col, 4));
  g.setIndex(index);
  g.computeVertexNormals();
  const hills = new THREE.Mesh(g, s.still);
  return [ground, hills];
}

/** One copy of a repeated thing: where, which way, how big, its color, and when it arrives. */
export type Copy = [x: number, y: number, z: number, turn: number, size: number, color: number, at: number];

export function copies(geometry: THREE.BufferGeometry, list: Copy[], material: THREE.Material, depth?: THREE.Material) {
  const mesh = new THREE.InstancedMesh(geometry, material, list.length);
  const at = new Float32Array(list.length);
  const o = new THREE.Object3D();
  const color = new THREE.Color();
  list.forEach(([x, y, z, turn, size, hex, when], i) => {
    o.position.set(x, y, z);
    o.rotation.y = turn;
    o.scale.setScalar(size);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    mesh.setColorAt(i, color.setHex(hex));
    at[i] = when;
  });
  mesh.geometry.setAttribute('iAt', new THREE.InstancedBufferAttribute(at, 1));
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  if (depth) {
    mesh.castShadow = true;
    mesh.customDepthMaterial = depth;
  }
  return mesh;
}

/** Flat cards with a picture of leaves (or, `grass`, a tuft), facing every way around the given middles. */
function cards(list: { at: Vec3; w: number; h: number; turn: THREE.Euler; out: THREE.Vector3 }[], grass = false) {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const v = new THREE.Vector3();
  for (const { at, w, h, turn, out } of list) for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
    v.set((x * w) / 2, (y * h) / 2, 0).applyEuler(turn);
    pos.push(at[0] + v.x, at[1] + v.y, at[2] + v.z);
    nor.push(out.x, out.y, out.z);
    uv.push((x + 1) / 4 + (grass ? 0.5 : 0), (y + 1) / 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aUv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aCol', new THREE.Uint8BufferAttribute(new Uint8Array((pos.length / 3) * 4).fill(255), 4));
  return g;
}

/** A crown of leaf cards in soft clumps, for a tree one unit across at `spread` 0.5. */
function crown(seed: number, n: number, spread: number, high: number) {
  const rand = rng(seed);
  const clumps: Vec3[] = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * TAU + rand();
    const r = spread * (0.35 + rand() * 0.5);
    return [Math.cos(a) * r, high * (0.52 + rand() * 0.42), Math.sin(a) * r];
  });
  clumps.push([0, high * 0.95, 0]);
  return cards(Array.from({ length: n }, (_, i) => {
    const c = clumps[i % clumps.length];
    const d = new THREE.Vector3(rand() - 0.5, rand() - 0.4, rand() - 0.5).normalize();
    const r = spread * 0.36 * (0.4 + rand() * 0.6);
    const size = spread * (0.62 + rand() * 0.3);
    return { at: [c[0] + d.x * r, c[1] + d.y * r * 0.8, c[2] + d.z * r], w: size, h: size, turn: new THREE.Euler(rand() * TAU, rand() * TAU, rand() * TAU), out: new THREE.Vector3(c[0] * 0.8, (c[1] - high * 0.55) * 0.8, c[2] * 0.8).add(d.multiplyScalar(0.35)).setY(0.55 + d.y * 0.5).normalize() };
  }));
}

function trunk(seed: number, spread: number, high: number) {
  const rand = rng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const limb = (a: Vec3, b: Vec3, r0: number, r1: number, sides: number) => {
    const from = new THREE.Vector3(...a);
    const way = new THREE.Vector3(...b).sub(from);
    const l = way.length();
    parts.push(new THREE.CylinderGeometry(r1, r0, l, sides, 1, true).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize())).translate(...a));
  };
  limb([0, 0, 0], [0.03, high * 0.5, 0], 0.08, 0.05, 6);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + rand();
    limb([0.02, high * (0.3 + rand() * 0.18), 0], [Math.cos(a) * spread * 0.6, high * (0.55 + rand() * 0.3), Math.sin(a) * spread * 0.6], 0.034, 0.014, 4);
  }
  return paint(mergeGeometries(parts), 0x6b5442, M.conc);
}

export interface Tree { x: number; z: number; kind: number; size: number; at: number }
export interface Bed { ring: Pt[]; thick: number; at: number }

export function planting(s: Surfaces, trees: Tree[], beds: Bed[], street: StreetTree[], lite: boolean) {
  const out: THREE.Object3D[] = [];
  const rand = rng(21);
  const add = (seed: number, leaves: number, spread: number, high: number, tones: number[], list: { x: number; y: number; z: number; size: number; at: number }[], shadow = true) => {
    if (!list.length) return;
    const wood: Copy[] = list.map((t) => [t.x, t.y, t.z, t.x * 7 + t.z, t.size, 0xffffff, t.at]);
    const leaf: Copy[] = wood.map((t) => [t[0], t[1], t[2], t[3], t[4], tones[Math.floor(rand() * tones.length)], t[6]]);
    out.push(copies(crown(seed, leaves, spread, high), leaf, s.foliage, shadow ? s.depth.foliage : undefined));
    if (shadow) out.push(copies(trunk(seed, spread, high), wood, s.each));
  };
  const planted = (kind: number, half: number) => trees.filter((t, i) => t.kind === kind && i % 2 === half).map((t) => ({ ...t, y: 0.02 }));
  const near = lite ? 70 : 110;
  const LAWN = [0x708a50, 0x657f48, 0x7f985c];
  add(3, near, 0.95, 2.5, LAWN, planted(0, 0));
  add(4, near, 1.05, 2.8, LAWN, planted(0, 1));
  add(5, near, 0.85, 2.2, [0xa2b565, 0x94aa58, 0xaebd74], [...planted(1, 0), ...planted(1, 1)]);
  add(7, 40, 0.5, 0.9, [0x8a4450, 0x7a3a46], [...planted(2, 0), ...planted(2, 1)]);
  const STREET = [0x576f45, 0x647c50, 0x4d653c, 0x6f7d4c];
  const [close, far]: { x: number; y: number; z: number; size: number; at: number }[][] = [[], []];
  for (const t of street) (Math.hypot(t.x, t.z + 20) < 130 ? close : far).push({ ...t, y: -0.2, at: -99 });
  add(9, lite ? 50 : 80, 1.35, 3.2, STREET, close);
  // Out past the mapped streets the town goes on as trees and long roofs.
  for (let i = 0; i < (lite ? 800 : 2000); i++) {
    const a = rand() * TAU;
    const r = 400 + Math.sqrt(rand()) * 520;
    far.push({ x: Math.cos(a) * r, y: -0.2, z: Math.sin(a) * r - 40, size: 1.9 + rand() * 2, at: -99 });
  }
  add(10, 10, 2.1, 3.4, STREET, far, false);

  // Ornamental grass and low shrubs in the mulch.
  const tuft = cards([0, 1, 2].map((i) => ({ at: [0, 0.19, 0] as Vec3, w: 0.42, h: 0.38, turn: new THREE.Euler(0, (i * Math.PI) / 3, 0), out: new THREE.Vector3(0, 1, 0) })), true);
  const tufts: Copy[] = [];
  const shrubs: { x: number; y: number; z: number; size: number; at: number }[] = [];
  for (const { ring, thick, at } of beds) {
    const [xs, zs] = [ring.map((p) => p[0]), ring.map((p) => p[1])];
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const n = Math.min(180, (x1 - x0) * (z1 - z0) * 4.5 * thick);
    for (let i = 0; i < n; i++) {
      const [x, z] = [lerp(x0 + 0.15, x1 - 0.15, rand()), lerp(z0 + 0.15, z1 - 0.15, rand())];
      if (!inside(ring, x, z)) continue;
      if (rand() < 0.74) tufts.push([x, 0.08, z, rand() * 6, 0.8 + rand() * 0.8, [0x93a864, 0xa8b46c, 0xc6b884, 0x7f9a55][Math.floor(rand() * 4)], at + rand()]);
      else shrubs.push({ x, y: 0.08, z, size: 0.8 + rand() * 0.8, at: at + rand() });
    }
  }
  out.push(copies(tuft, tufts, s.foliage));
  add(12, 14, 0.24, 0.34, [0x7d9f58, 0x8caa62, 0x9a7058], shrubs, false);
  return out;
}

/** Sedans and SUVs in the lots and on the streets. */
export function traffic(s: Surfaces, street: StreetCar[]) {
  const rand = rng(41);
  const shape = (suv: boolean) => {
    const side = (pts: number[][], wide: number, bevel: boolean) => {
      const path = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
      return new THREE.ExtrudeGeometry(path, { depth: wide, bevelEnabled: bevel, bevelSize: 0.05, bevelThickness: 0.07, bevelSegments: 1 }).translate(0, 0, -wide / 2);
    };
    const body = suv
      ? [[-1.12, 0.17], [-1.14, 0.45], [-1.08, 0.52], [-0.95, 0.86], [0.18, 0.88], [0.55, 0.55], [1.02, 0.49], [1.14, 0.38], [1.14, 0.17]]
      : [[-1.12, 0.16], [-1.13, 0.42], [-0.82, 0.47], [-0.48, 0.72], [0.15, 0.73], [0.55, 0.48], [1.02, 0.42], [1.14, 0.33], [1.14, 0.16]];
    const glass = suv ? [[-0.9, 0.55], [-0.84, 0.82], [0.14, 0.83], [0.44, 0.56]] : [[-0.72, 0.5], [-0.44, 0.69], [0.12, 0.7], [0.42, 0.5]];
    const parts = [
      paint(side(body, 0.72, true), 0xffffff, M.metal),
      paint(side(glass, 0.88, false), 0x0b0f12, M.metal),
      paint(new THREE.BoxGeometry(0.03, 0.2, 0.66).rotateZ(suv ? 0.8 : 0.95).translate(0.39, suv ? 0.73 : 0.62, 0), 0x0b0f12, M.metal),
    ];
    for (const x of [-0.7, 0.7]) for (const z of [-0.4, 0.4]) parts.push(paint(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 8).rotateX(Math.PI / 2).translate(x, 0.17, z), 0x0c0c0d));
    for (const z of [-0.28, 0.28]) {
      parts.push(paint(new THREE.BoxGeometry(0.03, 0.07, 0.16).translate(1.19, 0.37, z), 0xe8e8e4, M.metal));
      parts.push(paint(new THREE.BoxGeometry(0.03, 0.07, 0.16).translate(-1.19, 0.4, z), 0x8a1510));
    }
    return mergeGeometries(parts).rotateY(-Math.PI / 2);
  };
  const colors = [0xf2f3f4, 0xd8dadc, 0x9ea3a8, 0x2a2d31, 0x15171a, 0x7d1f1f, 0x20407a, 0x6f7f8a, 0xe9e7e0, 0x3c4b3a];
  const [sedans, suvs]: Copy[][] = [[], []];
  const park = (x: number, y: number, z: number, turn: number, at: number) =>
    (rand() < 0.5 ? sedans : suvs).push([x, y, z, turn, 0.98 + rand() * 0.08, colors[Math.floor(rand() * colors.length)], at]);
  const row = (x0: number, x1: number, z: number, n: number, turn: number, full: number) => {
    for (let i = 0; i < n; i++) if (rand() < full) park(lerp(x0, x1, (i + 0.5) / n), -0.01, z + (rand() - 0.5) * 0.2, turn + (rand() < 0.3 ? Math.PI : 0), 13 + rand() * 1.8);
  };
  row(-42, -14, 40, 22, 0, 0.75);
  row(-44, -9, 48.6, 26, 0, 0.8);
  row(-44, -9, 51.5, 26, Math.PI, 0.75);
  row(-44, -9, 61, 26, 0, 0.6);
  row(20, 82, 61, 46, 0, 0.55);
  row(54, 82, 53.3, 20, 0, 0.6);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 34; i++) if (rand() < 0.55) park(-59.8 + r * 5.4 + (r % 2 ? -1.4 : 0), 0, -135.2 + i * 1.55, Math.PI / 2, 106);
  for (const c of street) if (!onCampus(c.x, c.z) && Math.hypot(c.x, c.z + 30) < 170) park(c.x, -0.15, c.z, c.turn, -99);
  return [copies(shape(false), sedans, s.each, s.depth.each), copies(shape(true), suvs, s.each, s.depth.each)];
}
