// The past Summits page's background: Emerald High built from blueprint to
// campus as the page scrolls (`setProgress`, 0..1), with each Summit between the
// two building phases it really fell between. One unit is about 3 meters.
//
// shortcut: laid out by eye from one aerial photo, so distances are approximate
// and the gym, student union and arts center are placed by guess; correct them in
// `campusParts` once someone checks it against a site plan.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TAU, clamp01, easeInOutCubic, easeOutCubic, phase, rng } from '../components/verse/worlds/kit';

/** Where each stop of the story sits on the 0..1 timeline; the page's stops use the same names. */
export const CAMPUS_STOPS = { start: 0, opens: 0.2, summit25: 0.36, tower: 0.54, summit26: 0.68, arts: 0.84, summit27: 1 } as const;
export type CampusStop = keyof typeof CAMPUS_STOPS;

const PHASE_1 = [0.02, 0.19] as const;
const PHASE_2 = [0.38, 0.53] as const;
const PHASE_3 = [0.7, 0.83] as const;

const WHITE = 0xf2f4f1;
const GRAY = 0xa9a8a4;
const METAL = 0x66676a;
const GREEN = 0x0b7a45;
const LIME = 0x9be28d;
const STEEL = 0xb4552d;
const CONCRETE = 0xc9c8c2;
const SOIL = 0x6d4f3a;

type Kind = 'solid' | 'glass' | 'dim' | 'leaf';
interface Part {
  kind: Kind;
  p: [number, number, number];
  s: [number, number, number];
  color: number;
  /** When it goes in, and how long that takes, on the timeline. */
  at: number;
  dur: number;
  /** rise: grows up from its base. set: lowered into place from above. */
  how: 'rise' | 'set';
}
interface Outline { p: [number, number, number]; s: [number, number, number]; from: number; to: number }

function campusParts() {
  const parts: Part[] = [];
  const outlines: Outline[] = [];
  const rand = rng(26);

  /** Adds boxes on one phase's clock: `t` is 0..1 inside [t0, t1]. */
  const crew = (t0: number, t1: number) => {
    const add = (kind: Kind, how: Part['how'], t: number, x: number, y: number, z: number, w: number, h: number, d: number, color: number, dur = 0.12) =>
      parts.push({ kind, how, p: [x, y, z], s: [w, h, d], color, at: t0 + t * (t1 - t0) * (1 - dur), dur: dur * (t1 - t0) });
    return add;
  };
  const outline = (x: number, z: number, w: number, h: number, d: number, from: number, to: number) => outlines.push({ p: [x, h / 2, z], s: [w, h, d], from, to });

  /** A bare steel frame: columns, then beams, floor by floor. */
  const frame = (add: ReturnType<typeof crew>, cx: number, cz: number, w: number, d: number, floors: number, fh: number, bay: number, from: number, to: number) => {
    const nx = Math.max(1, Math.round(w / bay));
    const nz = Math.max(1, Math.round(d / bay));
    for (let f = 0; f < floors; f++) {
      const t = from + ((to - from) * f) / floors;
      const step = (to - from) / floors;
      for (let i = 0; i <= nx; i++)
        for (let j = 0; j <= nz; j++) {
          if (i > 0 && i < nx && j > 0 && j < nz) continue;
          add('solid', 'rise', t + (j / nz) * step * 0.4, cx - w / 2 + (i / nx) * w, f * fh, cz + d / 2 - (j / nz) * d, 0.26, fh, 0.26, STEEL, 0.07);
        }
      const y = (f + 1) * fh - 0.15;
      for (let j = 0; j <= nz; j++) add('solid', 'set', t + step * (0.4 + (j / nz) * 0.4), cx, y, cz + d / 2 - (j / nz) * d, w, 0.22, 0.2, STEEL, 0.07);
      for (const side of [-1, 1]) add('solid', 'set', t + step * 0.8, cx + (side * w) / 2, y, cz, 0.2, 0.22, d, STEEL, 0.07);
    }
  };

  /** One of the two three-story academic towers, its glass corner facing the plaza (+z). */
  const tower = (cx: number, t0: number, t1: number) => {
    const add = crew(t0, t1);
    const W = 13;
    const L = 40;
    const FH = 2.8;
    const cz = -L / 2;
    outline(cx, cz, W, FH * 3, L, t0, t1);
    outline(cx + 2.2, -1.2, 5.4, 9.6, 4.4, t0, t1);
    add('solid', 'rise', 0, cx, 0, cz, W + 0.4, 0.24, L + 0.4, CONCRETE);
    frame(add, cx, cz, W - 0.7, L - 0.7, 3, FH, 4.4, 0.04, 0.46);
    for (let f = 1; f <= 2; f++) add('solid', 'set', 0.2 + f * 0.14, cx, f * FH, cz, W - 0.8, 0.16, L - 0.8, CONCRETE);

    // Long sides: panels bay by bay, a gray band under each ribbon of windows.
    const BAYS = 10;
    const bay = L / BAYS;
    for (let f = 0; f < 3; f++)
      for (let b = 0; b < BAYS; b++)
        for (const side of [-1, 1]) {
          const z = -bay * (b + 0.5);
          const t = 0.4 + f * 0.11 + (b / BAYS) * 0.12;
          const x = cx + side * (W / 2);
          add('solid', 'set', t, x, f * FH, z, 0.3, FH, bay - 0.05, f === 0 ? (b % 3 === 1 ? GREEN : WHITE) : b % 5 === 3 ? GRAY : WHITE);
          add('solid', 'set', t + 0.04, x + side * 0.04, f * FH + 0.3, z, 0.3, 0.62, bay - 0.05, GRAY);
          if (b % 5 !== 4) add(rand() < 0.62 ? 'glass' : 'dim', 'set', t + 0.08, x + side * 0.05, f * FH + 1.3, z, 0.32, 0.95, bay * 0.8, 0x1c3a3a);
        }
    // The dark metal wrap along the inner run of the building.
    for (const z of [-5.4, -L + 1]) add('solid', 'rise', 0.74, cx + W / 2 + 0.5, 0, z, 1.4, FH * 3 - 0.2, 1.2, METAL);
    add('solid', 'set', 0.8, cx + W / 2 + 0.5, FH * 3 - 0.8, -L / 2 - 2.2, 1.5, 0.9, L - 5.2, METAL);

    // Short ends: white with two gray bands and a pair of small windows.
    for (const [z, out] of [[0, 1], [-L, -1]] as const)
      for (let f = 0; f < 3; f++) {
        add('solid', 'set', 0.5 + f * 0.1, cx, f * FH, z, W, FH, 0.3, f === 0 && out > 0 ? GREEN : WHITE);
        add('solid', 'set', 0.56 + f * 0.1, cx, f * FH + 0.2, z + out * 0.05, W, 0.6, 0.3, GRAY);
        if (f) for (const wx of [-4.6, -3.2]) add('glass', 'set', 0.62 + f * 0.1, cx + wx, f * FH + 1.2, z + out * 0.06, 1.1, 0.8, 0.3, 0x1c3a3a);
      }

    // The glass corner: tall window wall, green bands wrapping it, a dark cap.
    const tx = cx + 2.2;
    add('solid', 'rise', 0.6, tx, 0, -1.2, 5.4, 9, 4.4, WHITE);
    add('solid', 'set', 0.8, tx, 9, -1.2, 5.7, 0.75, 4.7, METAL);
    add('solid', 'set', 0.76, tx + 1.75, 6.9, -1.2, 2.02, 1.1, 4.52, GREEN);
    add('solid', 'set', 0.74, tx + 1.75, 3.6, -1.2, 2.02, 1.3, 4.52, GREEN);
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++)
        add((r + c) % 3 ? 'glass' : 'dim', 'set', 0.7 + r * 0.03, tx - 1.95 + c * 0.82, 0.5 + r * 2.05, 1.02, 0.72, 1.85, 0.12, 0x1c3a3a);
    add('solid', 'rise', 0.78, tx + 3.9, 2.4, -1.6, 2.6, 3.2, 3.6, LIME);

    // Roof, parapet and plant.
    add('solid', 'set', 0.74, cx, FH * 3, cz, W + 0.1, 0.2, L + 0.1, 0xfafaf7);
    for (const side of [-1, 1]) add('solid', 'set', 0.8, cx + side * (W / 2), FH * 3, cz, 0.3, 0.55, L + 0.3, WHITE);
    for (let i = 0; i < 9; i++) add('solid', 'set', 0.82 + i * 0.012, cx - 2 + rand() * 4, FH * 3 + 0.2, -7 - i * 3.4, 1.2 + rand() * 1.4, 0.6 + rand() * 0.7, 1.4 + rand(), GRAY);

    // The canopy over the entrance, on thin posts.
    add('solid', 'set', 0.88, cx + 0.8, 2.75, 2, W + 3.4, 0.28, 4, METAL);
    for (let i = 0; i < 7; i++) add('solid', 'rise', 0.84, cx - 6.4 + i * 2.4, 0, 3.7, 0.16, 2.75, 0.16, METAL);
  };

  /** A low, wide building with a green parapet: the gym, the student union. */
  const hall = (cx: number, cz: number, w: number, h: number, d: number, t0: number, t1: number) => {
    const add = crew(t0, t1);
    outline(cx, cz, w, h, d, t0, t1);
    add('solid', 'rise', 0, cx, 0, cz, w + 0.4, 0.24, d + 0.4, CONCRETE);
    frame(add, cx, cz, w - 0.7, d - 0.7, 1, h, 4, 0.05, 0.35);
    const n = Math.round(w / 3);
    for (let i = 0; i < n; i++)
      for (const side of [-1, 1]) {
        const x = cx - w / 2 + ((i + 0.5) * w) / n;
        const z = cz + (side * d) / 2;
        add('solid', 'set', 0.4 + (i / n) * 0.2, x, 0, z, w / n - 0.04, h, 0.3, WHITE);
        add('solid', 'set', 0.5 + (i / n) * 0.2, x, 0, z + side * 0.04, w / n - 0.04, h * 0.32, 0.3, GRAY);
        add('glass', 'set', 0.6 + (i / n) * 0.2, x, h * 0.55, z + side * 0.05, (w / n) * 0.78, h * 0.24, 0.3, 0x1c3a3a);
      }
    for (const side of [-1, 1]) add('solid', 'set', 0.55, cx + (side * w) / 2, 0, cz, 0.3, h, d, WHITE);
    add('solid', 'set', 0.72, cx, h, cz, w + 0.1, 0.2, d + 0.1, 0xfafaf7);
    for (const side of [-1, 1]) {
      add('solid', 'set', 0.8, cx, h - 0.5, cz + side * (d / 2 + 0.1), w + 0.7, 1.1, 0.35, GREEN);
      add('solid', 'set', 0.8, cx + side * (w / 2 + 0.1), h - 0.5, cz, 0.35, 1.1, d + 0.5, GREEN);
    }
    for (let i = 0; i < 5; i++) add('solid', 'set', 0.86, cx - w * 0.3 + i * w * 0.15, h + 0.2, cz + (i % 2 ? 1.6 : -1.6), 1.4, 0.6, 1.4, GRAY);
    add('solid', 'set', 0.88, cx, 2.5, cz + d / 2 + 1.4, w * 0.5, 0.24, 2.8, METAL);
    for (const s of [-1, 1]) add('solid', 'rise', 0.85, cx + s * w * 0.23, 0, cz + d / 2 + 2.6, 0.18, 2.5, 0.18, METAL);
    for (let i = 0; i < 4; i++) add('glass', 'set', 0.86, cx - 2.1 + i * 1.4, 0.2, cz + d / 2 + 0.12, 1.2, 2.1, 0.3, 0x1c3a3a);
  };

  const [a0, a1] = PHASE_1;
  const [b0, b1] = PHASE_2;
  const span = a1 - a0;

  // Paving goes down in squares, spreading out from the middle of the plaza.
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 12; j++) {
      const x = -30 + i * 8;
      const z = -46 + j * 8;
      const far = Math.hypot(x, z - 10) / 75;
      parts.push({ kind: 'solid', how: 'set', p: [x, 0, z], s: [7.94, 0.1, 7.94], color: (i + j) % 2 ? 0xc3c2bb : 0xcbcac4, at: a0 + span * (0.02 + far * 0.5), dur: span * 0.12 });
    }

  tower(11, a0, a0 + span * 0.86);
  hall(-13, 25, 22, 6.2, 15, a0 + span * 0.12, a0 + span * 0.9);
  hall(15, 27, 16, 4, 11, a0 + span * 0.24, a0 + span * 0.96);
  hall(37, -28, 12, 5.6, 22, a0 + span * 0.2, a0 + span);

  tower(-12, b0, b0 + (b1 - b0) * 0.86);
  // The bridge between the towers.
  const link = crew(b0, b1);
  link('solid', 'set', 0.86, -0.4, 3, -15, 10.4, 0.3, 2.6, METAL);
  link('solid', 'set', 0.9, -0.4, 5.2, -15, 10.4, 0.5, 2.8, GREEN);
  for (const z of [-13.8, -16.2]) link('glass', 'set', 0.88, -0.4, 3.3, z, 10.2, 1.9, 0.1, 0x1c3a3a);

  // The stadium: track, turf, lines, stands, lights and the ticket booth.
  const SX = -50;
  const SZ = -14;
  outline(SX, SZ, 27, 0.4, 54, b0, b1);
  link('solid', 'rise', 0.04, SX, 0, SZ, 27, 0.12, 54, 0xa5432f);
  link('solid', 'rise', 0.16, SX, 0.02, SZ, 19, 0.16, 44, 0x2f8a3d);
  for (let i = 0; i <= 10; i++) link('solid', 'set', 0.3 + i * 0.02, SX, 0.1, SZ - 18 + i * 3.6, 17.4, 0.1, 0.16, 0xffffff);
  for (const s of [-1, 1]) {
    link('solid', 'set', 0.54, SX + s * 8.7, 0.1, SZ, 0.16, 0.1, 36, 0xffffff);
    link('solid', 'rise', 0.6, SX, 0, SZ + s * 20, 0.16, 3.4, 0.16, 0xf0c93a);
    link('solid', 'set', 0.66, SX, 1.5, SZ + s * 20, 2.6, 0.14, 0.14, 0xf0c93a);
    for (const z of [-34, 6]) {
      link('solid', 'rise', 0.62, SX + s * 15.6, 0, z, 0.24, 11, 0.24, METAL);
      link('glass', 'set', 0.74, SX + s * 15.6, 11, z, 0.5, 1, 2.4, 0x33403c);
    }
  }
  for (let r = 0; r < 6; r++) link('solid', 'rise', 0.4 + r * 0.05, SX - 15 - r * 0.9, 0, SZ, 0.9, 0.6 + r * 0.55, 26, r % 2 ? 0x8f9693 : 0x7b8380);
  outline(-31, 14, 5, 2.8, 4, b0, b1);
  link('solid', 'rise', 0.6, -31, 0, 14, 5, 2.3, 4, 0x8d8a83);
  link('solid', 'set', 0.72, -31, 2.2, 14.2, 5.8, 0.9, 5, GREEN);

  // The performing arts center: only its steel is up, the rest is still a drawing.
  const AX = 38;
  const AZ = 13;
  const arts = crew(...PHASE_3);
  outline(AX, AZ, 16, 6, 18, PHASE_3[0], 2);
  outline(AX, AZ - 5, 11, 10, 7, PHASE_3[0], 2);
  arts('solid', 'rise', 0, AX, 0.05, AZ, 17, 0.24, 19, SOIL);
  arts('solid', 'rise', 0.1, AX, 0.05, AZ, 16, 0.4, 18, CONCRETE);
  frame(arts, AX, AZ, 15.4, 17.4, 2, 3, 4, 0.16, 0.8);
  frame(arts, AX, AZ - 5, 10.6, 6.6, 3, 3.3, 3.5, 0.5, 1);

  // Planting last in each phase: beds, trunks, then leaves.
  const tree = (x: number, z: number, at: number) => {
    const h = 1.1 + rand() * 0.5;
    const r = 1.5 + rand() * 0.9;
    parts.push({ kind: 'solid', how: 'rise', p: [x, 0.02, z], s: [2.1, 0.16, 2.1], color: 0x7d6a4c, at, dur: 0.012 });
    parts.push({ kind: 'solid', how: 'rise', p: [x, 0.1, z], s: [0.18, h, 0.18], color: 0x6b4d36, at: at + 0.004, dur: 0.012 });
    parts.push({ kind: 'leaf', how: 'rise', p: [x, h - 0.2, z], s: [r * 1.15, r * 1.2, r * 1.15], color: [0x3f8f45, 0x55a24b, 0x2f7a40][Math.floor(rand() * 3)], at: at + 0.008, dur: 0.02 });
  };
  for (let i = 0; i < 8; i++) {
    tree(22.4, 4 - i * 5.4, a1 - 0.03 + i * 0.001);
    tree(27.6, 4 - i * 5.4, a1 - 0.028 + i * 0.001);
  }
  for (const [x, z] of [[3, 9], [9, 10.5], [16, 9.5], [1.5, 22], [2, 31], [26, 20], [26, 33], [25, 41], [-27, 22], [-27, 30], [-27, 38]]) tree(x, z, a1 - 0.025 + rand() * 0.005);
  for (const [x, z] of [[-18, 8], [-12, 9.5], [-6, 9], [-25, 9], [-28, -4], [-28, -14], [-28, -24], [-28, -34], [-0.5, -5], [-0.5, -24], [-0.5, -33]]) tree(x, z, b1 - 0.02 + rand() * 0.005);
  return { parts, outlines };
}

/** The lit EHS letters that stood at the entrance, as strokes on a 5-wide grid each. */
const LETTERS: [number, number, number, number][] = [
  [0, 0, 1, 7], [1, 6, 3, 1], [1, 3, 2.4, 1], [1, 0, 3, 1],
  [5.4, 0, 1, 7], [8.4, 0, 1, 7], [6.4, 3, 2, 1],
  [10.8, 0, 4, 1], [10.8, 3, 4, 1], [10.8, 6, 4, 1], [10.8, 4, 1, 2], [13.8, 1, 1, 2],
];

interface Look { at: number; top: number; low: number; sun: number; elev: number; turn: number; power: number; fill: number; lit: number }
// The light at each stop: work happens by day, each Summit at golden hour, and the next one waits at dusk.
const LOOKS: Look[] = [
  { at: 0, top: 0x03100c, low: 0x0f3d2f, sun: 0x9fe8c8, elev: 38, turn: 40, power: 0.7, fill: 0.75, lit: 0 },
  { at: 0.09, top: 0x2b6ea6, low: 0xb4d3e2, sun: 0xfff0d8, elev: 48, turn: 30, power: 2.7, fill: 1.5, lit: 0 },
  { at: 0.23, top: 0x2a72b4, low: 0xb9d8e6, sun: 0xfff3df, elev: 52, turn: 48, power: 3, fill: 1.6, lit: 0 },
  { at: 0.36, top: 0x3a4f86, low: 0xf3bd8c, sun: 0xffc48a, elev: 20, turn: 64, power: 3, fill: 1.35, lit: 0.9 },
  { at: 0.46, top: 0x2a72b4, low: 0xb9d8e6, sun: 0xfff3df, elev: 50, turn: 20, power: 3, fill: 1.6, lit: 0 },
  { at: 0.57, top: 0x2a72b4, low: 0xb9d8e6, sun: 0xfff3df, elev: 46, turn: 10, power: 3, fill: 1.6, lit: 0 },
  { at: 0.68, top: 0x3c4a86, low: 0xf0ad98, sun: 0xffb892, elev: 19, turn: 58, power: 3, fill: 1.35, lit: 0.9 },
  { at: 0.8, top: 0x2a72b4, low: 0xb9d8e6, sun: 0xfff3df, elev: 44, turn: 66, power: 2.9, fill: 1.6, lit: 0 },
  { at: 0.88, top: 0x2f6ba4, low: 0xcfdbdc, sun: 0xffe8c8, elev: 34, turn: 66, power: 2.8, fill: 1.5, lit: 0 },
  { at: 1, top: 0x05141f, low: 0x24584f, sun: 0x9cc9dc, elev: 32, turn: 50, power: 0.95, fill: 0.95, lit: 1.2 },
];

const VIEWS: { at: number; pos: [number, number, number]; look: [number, number, number] }[] = [
  { at: 0, pos: [58, 50, 92], look: [-10, 0, -6] },
  { at: 0.1, pos: [56, 34, 74], look: [2, 1, -4] },
  { at: 0.2, pos: [56, 30, 70], look: [6, 1, -4] },
  { at: 0.36, pos: [13, 10, 75], look: [-6, 4, 22] },
  { at: 0.46, pos: [-30, 30, 66], look: [-14, 2, -8] },
  { at: 0.54, pos: [-52, 34, 58], look: [-21, 0, -10] },
  { at: 0.68, pos: [22, 15, 72], look: [-9, 4, 12] },
  { at: 0.76, pos: [58, 24, 56], look: [24, 3, 6] },
  { at: 0.84, pos: [76, 23, 50], look: [33, 3, 8] },
  { at: 1, pos: [60, 42, 94], look: [-6, 0, -2] },
];

/** The two entries of a timeline around p, and how far between them it is. */
function between<T extends { at: number }>(list: T[], p: number): [T, T, number] {
  let i = 0;
  while (i < list.length - 2 && p > list[i + 1].at) i++;
  return [list[i], list[i + 1], phase(p, list[i].at, list[i + 1].at)];
}

export interface CampusScene {
  setProgress(p: number): void;
  dispose(): void;
}

export function createCampusScene(canvas: HTMLCanvasElement, reduced: boolean): CampusScene | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'default' });
  } catch {
    return null; // No WebGL: the page's still picture stays.
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // Nothing that casts a shadow moves unless the page scrolls, so they are redrawn only then.
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  const fog = new THREE.Fog(0xffffff, 115, 330);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(34, 1, 1, 900);

  const skyUniforms = { uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() } };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(600, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: skyUniforms,
      vertexShader: 'varying float vY; void main() { vY = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        varying float vY; uniform vec3 uTop; uniform vec3 uLow;
        void main() {
          gl_FragColor = vec4(mix(uLow, uTop, smoothstep(-0.02, 0.42, vY)), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  scene.add(dome);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a7a64, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  const small = canvas.clientWidth < 700;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -78, right: 62, top: 62, bottom: -62, near: 10, far: 330 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.12;
  scene.add(hemi, sun, sun.target);

  // The lot, then dry Tri-Valley grass running out to the hills.
  const flat = (r: number, y: number, color: number) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color, roughness: 1 }));
    m.position.set(-6, y, -6);
    m.receiveShadow = true;
    scene.add(m);
    return m.material;
  };
  const grass = flat(560, -0.12, 0x7f9360);
  const lot = flat(76, -0.04, 0x9b9377);
  const [grassColor, lotColor, night] = [grass.color.clone(), lot.color.clone(), new THREE.Color(0x1c6a50)];
  const hillGeo = new THREE.CylinderGeometry(330, 380, 1, 160, 6, true);
  const hp = hillGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < hp.count; i++) {
    const a = Math.atan2(hp.getZ(i), hp.getX(i));
    const ridge = 17 + 7 * Math.sin(a * 5 + 1) + 5 * Math.sin(a * 11 + 2.4) + 2.5 * Math.sin(a * 23);
    hp.setY(i, (hp.getY(i) + 0.5) * ridge - 1);
  }
  hillGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(hillGeo, new THREE.MeshStandardMaterial({ color: 0x5f7f5c, roughness: 1, side: THREE.DoubleSide })));

  // Every part of the campus, instanced by material.
  const { parts, outlines } = campusParts();
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const clump = (radius: number, x: number, y: number, z: number) => new THREE.IcosahedronGeometry(radius, 1).translate(x, y, z);
  const leafGeo = mergeGeometries([clump(0.42, 0, 0.45, 0), clump(0.32, 0.26, 0.36, 0.12), clump(0.3, -0.24, 0.4, -0.14), clump(0.3, 0.02, 0.76, 0.08)]);
  const glass = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.2, emissive: 0xffc56b, emissiveIntensity: 0 });
  const dim = glass.clone();
  const materials: Record<Kind, THREE.MeshStandardMaterial> = {
    solid: new THREE.MeshStandardMaterial({ roughness: 0.82 }),
    glass,
    dim,
    leaf: new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }),
  };
  const o = new THREE.Object3D();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const color = new THREE.Color();
  const groups = (Object.keys(materials) as Kind[]).map((kind) => {
    const list = parts.filter((x) => x.kind === kind);
    const mesh = new THREE.InstancedMesh(kind === 'leaf' ? leafGeo : box, materials[kind], list.length);
    list.forEach((x, i) => {
      mesh.setMatrixAt(i, hidden);
      mesh.setColorAt(i, color.setHex(x.color));
    });
    mesh.castShadow = kind === 'solid' || kind === 'leaf';
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { mesh, list, shown: new Float32Array(list.length) };
  });

  const build = (p: number) => {
    let changed = false;
    for (const { mesh, list, shown } of groups) {
      let touched = false;
      for (let i = 0; i < list.length; i++) {
        const x = list[i];
        const k = clamp01((p - x.at) / x.dur);
        if (k === shown[i]) continue;
        shown[i] = k;
        touched = true;
        if (k === 0) {
          mesh.setMatrixAt(i, hidden);
          continue;
        }
        const e = easeOutCubic(k);
        if (x.how === 'rise') {
          o.position.set(...x.p);
          o.scale.set(x.s[0], Math.max(0.001, x.s[1] * e), x.s[2]);
        } else {
          // Lowered in from above, full size by the time it is halfway down.
          const grow = Math.min(1, k * 2.5);
          o.position.set(x.p[0], x.p[1] + (1 - e) * 7, x.p[2]);
          o.scale.set(x.s[0] * grow, x.s[1] * grow, x.s[2] * grow);
        }
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      }
      if (touched) {
        mesh.instanceMatrix.needsUpdate = true;
        changed = true;
      }
    }
    return changed;
  };

  // The drawing: each building's edges and the survey grid, glowing until the real thing stands there.
  const edgesOf = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
  const drawing = (geo: THREE.BufferGeometry) => {
    const m = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x7dffc4, transparent: true, depthWrite: false, fog: false }));
    scene.add(m);
    return m;
  };
  const plans = outlines.map((x) => {
    const m = drawing(edgesOf);
    m.position.set(...x.p);
    m.scale.set(x.s[0] + 0.5, x.s[1] + 0.5, x.s[2] + 0.5);
    return { m, x };
  });
  const gridPts: number[] = [];
  for (let i = -72; i <= 60; i += 6) {
    gridPts.push(i, 0.04, -60, i, 0.04, 48);
    if (i >= -60 && i <= 48) gridPts.push(-72, 0.04, i, 60, 0.04, i);
  }
  const grid = drawing(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(gridPts, 3)));

  // Tower cranes, up only while their phase is being built.
  const craneMat = new THREE.MeshStandardMaterial({ color: 0xf2b632, roughness: 0.6 });
  const cranes = ([[1, -20, 24, PHASE_1, 0.4], [-25, 8, 17, PHASE_1, 2.4], [-1.4, -26, 23, PHASE_2, 3.6], [50, 2, 20, [PHASE_3[0], 2], 2.2]] as const).map(([x, z, h, [from, to], turn]) => {
    const g = new THREE.Group();
    const arm = new THREE.Group();
    const bar = (parent: THREE.Object3D, px: number, py: number, w: number, hh: number, d: number, rz = 0) => {
      const m = new THREE.Mesh(box, craneMat);
      m.position.set(px, py, 0);
      m.scale.set(w, hh, d);
      m.rotation.z = rz;
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    // Lattice mast: four legs and zigzag braces.
    for (const sx of [-0.45, 0.45]) for (const sz of [-0.45, 0.45]) bar(g, sx, 0, 0.13, h, 0.13).position.z = sz;
    for (let y = 0; y < h - 1; y += 1.1) for (const sz of [-0.45, 0.45]) bar(g, (y / 1.1) % 2 < 1 ? -0.45 : 0.45, y, 0.08, 1.42, 0.08, (y / 1.1) % 2 < 1 ? -0.69 : 0.69).position.z = sz;
    arm.position.y = h;
    bar(arm, 7, 0, 21, 0.28, 0.5);
    bar(arm, 7, 1, 19, 0.12, 0.12);
    for (let i = 0; i < 17; i++) bar(arm, -2 + i * 1.12, 0.1, 0.08, 1.3, 0.08, i % 2 ? 0.6 : -0.6);
    bar(arm, 0, 0, 0.3, 3.2, 0.3);
    bar(arm, -4.6, -1.2, 1.8, 1.5, 1.2);
    bar(arm, 12, -7, 0.05, 7, 0.05);
    bar(arm, 12, -7.5, 1.6, 0.4, 0.5);
    g.add(arm);
    g.position.set(x, 0, z);
    scene.add(g);
    return { g, arm, from, to, turn };
  });

  // Summit day: the EHS letters, balloons and people walking in to the gym.
  const party = new THREE.Group();
  party.position.set(1.5, 0.1, 36);
  const bulb = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe2a8, emissiveIntensity: 0.9 });
  for (const [x, y, w, h] of LETTERS) {
    const m = new THREE.Mesh(box, bulb);
    m.position.set((x + w / 2 - 7.4) * 0.52, y * 0.52, 0);
    m.scale.set(w * 0.52, h * 0.52, 0.6);
    m.castShadow = true;
    party.add(m);
  }
  const rand = rng(7);
  const ball = new THREE.IcosahedronGeometry(1, 2);
  const balloonMats = [GREEN, 0xffffff, 0x3cb878].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35 }));
  for (let i = 0; i < 44; i++) {
    const m = new THREE.Mesh(ball, balloonMats[i % 3]);
    const side = i % 2 ? 1 : -1;
    const y = rand() * 4.4;
    m.position.set(side * (5 + rand() * 1.1 - y * 0.12), 0.3 + y, (rand() - 0.5) * 1.2);
    m.scale.setScalar(0.3 + rand() * 0.24);
    party.add(m);
  }
  scene.add(party);

  const CROWD = small ? 110 : 220;
  const crowd = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.15, 0.36, 3, 8).scale(1, 1, 0.75).translate(0, 0.33, 0), new THREE.MeshStandardMaterial({ roughness: 0.8 }), CROWD);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.115, 8, 6).translate(0, 0.78, 0), crowd.material, CROWD);
  const skin = [0x8d5a3c, 0xc68a5e, 0xe3b48c, 0x6b4430, 0xd9a279];
  const shirts = [0x0b7a45, 0x1f2a37, 0xf3efe6, 0x3c5fa8, 0xb34a3c, 0xe0b040, 0x6a6f76, 0x7dc49a];
  const DOOR = new THREE.Vector2(-13, 33.4);
  const walkers = Array.from({ length: CROWD }, (_, i) => {
    crowd.setColorAt(i, color.setHex(shirts[Math.floor(rand() * shirts.length)]));
    heads.setColorAt(i, color.setHex(skin[Math.floor(rand() * skin.length)]));
    const from = rand() < 0.5 ? new THREE.Vector2(-34 + rand() * 76, 45 + rand() * 3) : new THREE.Vector2(-2 + rand() * 26, 4 + rand() * 12);
    // A bend on the way, so nobody cuts through the student union or the letters.
    const mid = new THREE.Vector2(-8 + rand() * 9, 38.4 + rand() * 4);
    const stays = rand() < 0.45;
    return { from, mid, stays, at: rand(), speed: 0.018 + rand() * 0.014, spot: new THREE.Vector2(-24 + rand() * 48, rand() < 0.6 ? 39.5 + rand() * 6 : 6 + rand() * 9), turn: rand() * TAU };
  });
  crowd.frustumCulled = heads.frustumCulled = false;
  scene.add(crowd, heads);

  const pos = new THREE.CatmullRomCurve3(VIEWS.map((v) => new THREE.Vector3(...v.pos)), false, 'centripetal');
  const look = new THREE.CatmullRomCurve3(VIEWS.map((v) => new THREE.Vector3(...v.look)), false, 'centripetal');
  const target = new THREE.Vector3();
  const tint = new THREE.Color();
  const stops = Object.values(CAMPUS_STOPS);

  let want = 0;
  let at = 0;
  let drawnAt = -1;
  let time = 0;
  let quality = 1;
  let avg = 1 / 60;
  let judged = 0;
  let frame = 0;
  let last = 0;
  const pointer = { x: 0, y: 0, cx: 0, cy: 0 };

  const draw = () => {
    const p = at;
    const [v0, , vk] = between(VIEWS, p);
    const u = (VIEWS.indexOf(v0) + vk) / (VIEWS.length - 1);
    pos.getPoint(u, camera.position);
    look.getPoint(u, target);
    camera.position.x += pointer.cx * 1.6;
    camera.position.y += Math.sin(time * 0.3) * 0.25 - pointer.cy;
    camera.lookAt(target);

    const summit = Math.max(phase(p, 0.28, 0.33) - phase(p, 0.39, 0.42), phase(p, 0.6, 0.65) - phase(p, 0.71, 0.74), phase(p, 0.93, 0.99));
    if (Math.abs(p - drawnAt) > 1e-5) {
      drawnAt = p;
      build(p);
      const [a, b, raw] = between(LOOKS, p);
      const k = easeInOutCubic(raw);
      const mix = (key: 'elev' | 'turn' | 'power' | 'fill' | 'lit') => a[key] + (b[key] - a[key]) * k;
      skyUniforms.uTop.value.setHex(a.top).lerp(tint.setHex(b.top), k);
      skyUniforms.uLow.value.setHex(a.low).lerp(tint.setHex(b.low), k);
      fog.color.copy(skyUniforms.uLow.value);
      hemi.color.copy(skyUniforms.uLow.value).lerp(tint.setHex(0xffffff), 0.55);
      hemi.intensity = mix('fill');
      sun.color.setHex(a.sun).lerp(tint.setHex(b.sun), k);
      sun.intensity = mix('power');
      const el = THREE.MathUtils.degToRad(mix('elev'));
      const az = THREE.MathUtils.degToRad(mix('turn'));
      sun.target.position.set(-8, 0, -6);
      sun.position.set(-8 + Math.sin(az) * Math.cos(el) * 160, Math.sin(el) * 160, -6 + Math.cos(az) * Math.cos(el) * 160);
      const lit = mix('lit');
      glass.emissiveIntensity = lit * 1.15;
      dim.emissiveIntensity = lit * 0.28;

      const open = 1 - phase(p, 0.03, 0.09);
      // Drawing-board green at the start, and green again at dusk: bare dirt only by day.
      const green = Math.max(open, 0.75 * phase(p, 0.88, 1));
      grass.color.copy(grassColor).lerp(night, green);
      lot.color.copy(lotColor).lerp(night, green);
      const grids = grid.material as THREE.LineBasicMaterial;
      grids.opacity = 0.2 * open;
      grid.visible = open > 0;
      for (const { m, x } of plans) {
        // Phase one is on the drawing board from the start; later phases are drawn in just before their work begins.
        const seen = x.from < 0.1 ? 1 : phase(p, x.from - 0.035, x.from);
        const done = x.to > 1 ? 0 : phase(p, x.from + (x.to - x.from) * 0.55, x.to);
        // The whole plan shows faintly at the start, as the drawing the school was built from.
        const o2 = Math.max(seen * (1 - done), x.from < 0.1 ? 0 : 0.4 * open);
        (m.material as THREE.LineBasicMaterial).opacity = o2 * 0.95;
        m.visible = o2 > 0;
      }
      for (const c of cranes) {
        const up = easeInOutCubic(phase(p, c.from - 0.02, c.from + 0.015) * (1 - phase(p, c.to - 0.02, c.to + 0.01)));
        c.g.visible = up > 0;
        c.g.scale.set(1, Math.max(0.001, up), 1);
      }
      party.visible = summit > 0;
      party.scale.setScalar(Math.max(0.001, easeOutCubic(summit)));
      crowd.visible = heads.visible = summit > 0;
      renderer.shadowMap.needsUpdate = true;
    }
    for (const c of cranes) if (c.g.visible) c.arm.rotation.y = c.turn + Math.sin(time * 0.12 + c.turn) * 0.7;
    if (crowd.visible) {
      walkers.forEach((w, i) => {
        if (w.stays) {
          o.position.set(w.spot.x, 0.1, w.spot.y);
          o.rotation.y = w.turn;
        } else {
          const k = (w.at + time * w.speed) % 1;
          const j = 1 - k;
          o.position.set(j * j * w.from.x + 2 * j * k * w.mid.x + k * k * DOOR.x, 0.1 + Math.abs(Math.sin(time * 5 + i)) * 0.05, j * j * w.from.y + 2 * j * k * w.mid.y + k * k * DOOR.y);
        }
        o.scale.setScalar(clamp01(summit * 1.6 - (i / CROWD) * 0.6) * 1.15 || 0.0001);
        o.updateMatrix();
        crowd.setMatrixAt(i, o.matrix);
        heads.setMatrixAt(i, o.matrix);
      });
      o.rotation.set(0, 0, 0);
      crowd.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
    }
    renderer.render(scene, camera);
  };

  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 700 ? 1.25 : 1.5) * quality);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < h ? 50 : 34;
    // The words sit on the left (on a phone, at the bottom), so the campus moves over to make room.
    if (w >= 900) camera.setViewOffset(w, h, -w * 0.17, 0, w, h);
    else camera.setViewOffset(w, h, 0, h * 0.24, w, h);
    draw();
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const raw = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    const dt = Math.min(raw, 0.05);
    time += dt;
    const ease = 1 - Math.exp(-dt * 4);
    at = Math.abs(want - at) < 1e-4 ? want : at + (want - at) * ease;
    pointer.cx += (pointer.x - pointer.cx) * ease;
    pointer.cy += (pointer.y - pointer.cy) * ease;
    if (raw < 0.25) {
      avg += (raw - avg) * 0.1;
      judged += raw;
      if (judged > 1 && avg > 1 / 42 && quality > 0.5) {
        judged = 0;
        quality -= 0.125;
        resize();
      }
    }
    draw();
  };
  const onMove = (e: PointerEvent) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  const onVisible = () => {
    cancelAnimationFrame(frame);
    last = 0;
    if (!document.hidden) frame = requestAnimationFrame(tick);
  };

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();
  if (!reduced) {
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('visibilitychange', onVisible);
    onVisible();
  }

  return {
    setProgress(p) {
      if (!reduced) {
        want = clamp01(p);
        return;
      }
      // Reduced motion: one still picture per stop, no flying or building.
      const still = stops.reduce((x, y) => (Math.abs(y - p) < Math.abs(x - p) ? y : x));
      if (still === at && drawnAt >= 0) return;
      at = still;
      draw();
    },
    dispose() {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', onVisible);
      scene.traverse((x) => {
        const m = x as Partial<THREE.InstancedMesh>;
        m.geometry?.dispose();
        (m.material as THREE.Material | undefined)?.dispose();
        if (m.isInstancedMesh) m.dispose?.();
      });
      renderer.dispose();
    },
  };
}
