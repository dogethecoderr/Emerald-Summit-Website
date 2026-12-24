// The past Summits page's background: Emerald High built from blueprint to
// campus as the page scrolls (`setProgress`, 0..1), with each Summit between the
// two building phases it really fell between. One unit is about 2 meters.
//
// Seen from the front (the parking lot on the north side): the camera looks
// south, so +z is north and +x is west. Footprints were measured off a satellite
// photo of March 8, 2026, the day after Summit '26, straightened by the 16
// degrees the school is turned; heights and fronts are from photos of it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SkyTime } from './skyTime';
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
const ASPHALT = 0x4b4e52;
const PANE = 0x1c3a3a;

type Kind = 'solid' | 'glass' | 'dim' | 'leaf' | 'roof' | 'disc';
/** Lettering on a building: which way it faces, and when it goes up. */
interface Sign { text: string; p: [number, number, number]; h: number; face: 'north' | 'east' | 'up'; ink: string; at: number }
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
  const signs: Sign[] = [];
  const rand = rng(26);

  /** Adds boxes on one phase's clock: `t` is 0..1 inside [t0, t1]. */
  const crew = (t0: number, t1: number) => {
    const add = (kind: Kind, how: Part['how'], t: number, x: number, y: number, z: number, w: number, h: number, d: number, color: number, dur = 0.12) =>
      parts.push({ kind, how, p: [x, y, z], s: [w, h, d], color, at: t0 + t * (t1 - t0) * (1 - dur), dur: dur * (t1 - t0) });
    return add;
  };
  type Add = ReturnType<typeof crew>;
  const outline = (x: number, z: number, w: number, h: number, d: number, from: number, to: number) => outlines.push({ p: [x, h / 2, z], s: [w, h, d], from, to });

  /** A bare steel frame: columns, then beams, floor by floor. */
  const frame = (add: Add, cx: number, cz: number, w: number, d: number, floors: number, fh: number, bay: number, from: number, to: number) => {
    const nx = Math.max(1, Math.round(w / bay));
    const nz = Math.max(1, Math.round(d / bay));
    for (let f = 0; f < floors; f++) {
      const t = from + ((to - from) * f) / floors;
      const step = (to - from) / floors;
      for (let i = 0; i <= nx; i++)
        for (let j = 0; j <= nz; j++) {
          if (i > 0 && i < nx && j > 0 && j < nz) continue;
          add('solid', 'rise', t + (i / nx) * step * 0.4, cx - w / 2 + (i / nx) * w, f * fh, cz + d / 2 - (j / nz) * d, 0.26, fh, 0.26, STEEL, 0.07);
        }
      const y = (f + 1) * fh - 0.15;
      for (let i = 0; i <= nx; i++) add('solid', 'set', t + step * (0.4 + (i / nx) * 0.4), cx - w / 2 + (i / nx) * w, y, cz, 0.2, 0.22, d, STEEL, 0.07);
      for (const side of [-1, 1]) add('solid', 'set', t + step * 0.8, cx, y, cz + (side * d) / 2, w, 0.22, 0.2, STEEL, 0.07);
    }
  };

  /** Roof, parapet and a few air handlers. */
  const roof = (add: Add, cx: number, cz: number, w: number, d: number, h: number, t: number, trim = WHITE) => {
    add('solid', 'set', t, cx, h, cz, w + 0.1, 0.23, d + 0.1, 0xfafaf7);
    for (const s of [-1, 1]) {
      add('solid', 'set', t + 0.05, cx, h - 0.1, cz + (s * d) / 2, w + 0.3, 0.65, 0.3, trim);
      add('solid', 'set', t + 0.05, cx + (s * w) / 2, h - 0.1, cz, 0.3, 0.65, d + 0.3, trim);
    }
    const n = Math.round((w * d) / 90);
    for (let i = 0; i < n; i++) add('solid', 'set', t + 0.07, cx + (rand() - 0.5) * w * 0.75, h + 0.2, cz + (rand() - 0.5) * d * 0.5, 1.2 + rand() * 1.6, 0.5 + rand() * 0.6, 1.1 + rand(), GRAY);
  };

  /** A white building with a gray band and a ribbon of windows on each floor. */
  const block = (cx: number, cz: number, w: number, d: number, h: number, floors: number, t0: number, t1: number, trim = WHITE, glassy = 0.75) => {
    const add = crew(t0, t1);
    outline(cx, cz, w, h, d, t0, t1);
    add('solid', 'rise', 0, cx, 0, cz, w + 0.4, 0.24, d + 0.4, CONCRETE);
    const fh = h / floors;
    frame(add, cx, cz, w - 0.7, d - 0.7, floors, fh, 5, 0.04, 0.42);
    const wall = (along: number, n: number, put: (i: number) => [number, number, boolean, number]) => {
      const len = along / n;
      for (let f = 0; f < floors; f++)
        for (let i = 0; i < n; i++) {
          const [x, z, turned, out] = put(i);
          const t = 0.42 + f * 0.1 + (i / n) * 0.14;
          const at = (o: number, y: number, hh: number, l: number, kind: Kind, color: number, dt: number) =>
            add(kind, 'set', t + dt, x + (turned ? out * o : 0), f * fh + y, z + (turned ? 0 : out * o), turned ? 0.3 : l, hh, turned ? l : 0.3, color);
          at(0, 0, fh, len - 0.04, 'solid', WHITE, 0);
          at(0.04, 0.05, fh * 0.24, len - 0.04, 'solid', GRAY, 0.04);
          if (rand() < glassy) at(0.05, fh * 0.46, fh * 0.32, len * 0.8, rand() < 0.65 ? 'glass' : 'dim', PANE, 0.08);
        }
    };
    const nw = Math.max(2, Math.round(w / 4));
    const nd = Math.max(2, Math.round(d / 4));
    for (const s of [-1, 1]) {
      wall(w, nw, (i) => [cx - w / 2 + ((i + 0.5) * w) / nw, cz + (s * d) / 2, false, s]);
      wall(d, nd, (i) => [cx + (s * w) / 2, cz - d / 2 + ((i + 0.5) * d) / nd, true, s]);
    }
    roof(add, cx, cz, w, d, h, 0.74, trim);
    return add;
  };

  /** A grid of panes facing east (-x, `turned`) or north (+z), in a dark frame. */
  const curtain = (add: Add, t: number, x: number, z: number, w: number, y: number, h: number, turned: boolean, cols: number, rows: number) => {
    const at = (kind: Kind, along: number, yy: number, l: number, hh: number, thick: number, color: number) =>
      add(kind, 'set', t + rand() * 0.06, turned ? x : x + along, yy, turned ? z + along : z, turned ? thick : l, hh, turned ? l : thick, color);
    at('solid', 0, y - 0.1, w + 0.3, h + 0.3, 0.2, METAL);
    for (let c = 0; c < cols; c++)
      for (let r = 0; r < rows; r++) at((c + r) % 4 ? 'glass' : 'dim', -w / 2 + ((c + 0.5) * w) / cols, y + (r * h) / rows, w / cols - 0.12, h / rows - 0.12, 0.34, PANE);
  };

  /** A flat canopy on posts. */
  const canopy = (add: Add, t: number, x: number, z: number, w: number, d: number, y: number, posts: [number, number][], thick = 0.45) => {
    add('solid', 'set', t + 0.04, x, y, z, w, thick, d, METAL);
    for (const [px, pz] of posts) add('solid', 'rise', t, px, 0, pz, 0.24, y, 0.24, METAL);
  };

  /**
   * One of the two three-story academic towers: long side east to west, its glass
   * corner facing the quad. `front` is the x of that end. Laid out with the glass
   * corner toward the viewer, then turned a quarter so it faces -x.
   */
  const tower = (front: number, cz: number, letter: string, t0: number, t1: number) => {
    const site = crew(t0, t1);
    const add: Add = (kind, how, t, x, y, z, w, h, d, color, dur) => site(kind, how, t, front - z, y, cz + x, d, h, w, color, dur);
    const W = 15;
    const L = 48;
    const FH = 2.8;
    outline(front + L / 2, cz, L, FH * 3, W, t0, t1);
    outline(front + 1.2, cz + 2.4, 4.4, 9.6, 5.4, t0, t1);
    add('solid', 'rise', 0, 0, 0, -L / 2, W + 0.4, 0.24, L + 0.4, CONCRETE);
    frame(site, front + L / 2, cz, L - 0.7, W - 0.7, 3, FH, 4.8, 0.04, 0.46);
    for (let f = 1; f <= 2; f++) add('solid', 'set', 0.2 + f * 0.14, 0, f * FH, -L / 2, W - 0.8, 0.16, L - 0.8, CONCRETE);

    // Long sides: panels bay by bay, a gray band under each ribbon of windows.
    const BAYS = 12;
    const bay = L / BAYS;
    for (let f = 0; f < 3; f++)
      for (let b = 0; b < BAYS; b++)
        for (const side of [-1, 1]) {
          const z = -bay * (b + 0.5);
          const t = 0.4 + f * 0.11 + (b / BAYS) * 0.12;
          const x = side * (W / 2);
          add('solid', 'set', t, x, f * FH, z, 0.3, FH, bay - 0.05, f === 0 && b % 4 !== 3 ? GREEN : b % 5 === 3 ? GRAY : WHITE);
          if (f) add('solid', 'set', t + 0.04, x + side * 0.04, f * FH + 0.2, z, 0.3, 0.62, bay - 0.05, GRAY);
          if (b % 6 !== 5) add(rand() < 0.62 ? 'glass' : 'dim', 'set', t + 0.08, x + side * 0.05, f * FH + 1.3, z, 0.32, 0.95, bay * 0.8, PANE);
        }
    // The dark metal wrap along the north side.
    for (const z of [-7, -L + 1]) add('solid', 'rise', 0.74, W / 2 + 0.5, 0, z, 1.4, FH * 3 - 0.2, 1.2, METAL);
    add('solid', 'set', 0.8, W / 2 + 0.5, FH * 3 - 0.8, -L / 2 - 3, 1.5, 0.9, L - 6.8, METAL);

    // Short ends: white with gray bands and a pair of small windows.
    for (const [z, out] of [[0, 1], [-L, -1]] as const)
      for (let f = 0; f < 3; f++) {
        add('solid', 'set', 0.5 + f * 0.1, 0, f * FH, z, W, FH, 0.3, f === 0 && out > 0 ? GREEN : WHITE);
        if (f) add('solid', 'set', 0.56 + f * 0.1, 0, f * FH + 0.2, z + out * 0.05, W, 0.6, 0.3, GRAY);
        if (f) for (const wx of [-4.9, -3.4]) add('glass', 'set', 0.62 + f * 0.1, wx, f * FH + 1.2, z + out * 0.06, 1.1, 0.8, 0.3, PANE);
      }

    // The glass corner: tall window wall, green bands wrapping it, a dark cap.
    const tx = 2.4;
    add('solid', 'rise', 0.6, tx, 0, -1.2, 5.4, 9, 4.4, WHITE);
    add('solid', 'set', 0.8, tx, 9, -1.2, 5.7, 0.75, 4.7, METAL);
    add('solid', 'set', 0.76, tx + 1.75, 6.4, -1.2, 2.02, 1.1, 4.52, GREEN);
    add('solid', 'set', 0.74, tx + 1.75, 3.3, -1.2, 2.02, 1.3, 4.52, GREEN);
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++) add((r + c) % 3 ? 'glass' : 'dim', 'set', 0.7 + r * 0.03, tx - 1.95 + c * 0.82, 0.5 + r * 2.05, 1.02, 0.72, 1.85, 0.12, PANE);
    add('solid', 'rise', 0.78, tx + 3.9, 2.9, -1.4, 2.6, 2.7, 3.6, LIME);
    signs.push({ text: letter, p: [front - 1.12, 8.1, cz + tx + 1.75], h: 0.9, face: 'east', ink: '#6a6b6e', at: t1 });

    roof(site, front + L / 2, cz, L, W, FH * 3, 0.74);
    // The canopy over the entrance, on thin posts.
    add('solid', 'set', 0.88, 0.8, 2.75, 2, W + 2.4, 0.28, 4, METAL);
    for (let i = 0; i < 7; i++) add('solid', 'rise', 0.84, -7 + i * 2.6, 0, 3.7, 0.16, 2.75, 0.16, METAL);
  };

  const [a0, a1] = PHASE_1;
  const [b0, b1] = PHASE_2;
  const span = a1 - a0;
  const A = (k: number) => a0 + span * k;
  const B = (k: number) => b0 + (b1 - b0) * k;
  const site = crew(a0, a1);
  const link = crew(b0, b1);

  // The neighbourhood that was already there: rows of three-story townhomes, the park, the streets.
  const near = crew(0.02, 0.08);
  const STUCCO = [0xe9e2d3, 0xc4b49c, 0xf0ede6, 0x9a948b, 0xb8937a];
  /** One row: homes side by side, each its own color and depth, under its own roof. Windows and doors run through, so both long sides have them. */
  const home = (x: number, z: number, w: number, d: number) => {
    const t = rand() * 0.6;
    const n = Math.round(w / 4.4);
    const u = w / n;
    const first = Math.floor(rand() * STUCCO.length);
    for (let i = 0; i < n; i++) {
      const cx = x - w / 2 + (i + 0.5) * u;
      const out = i % 2 ? 0 : 0.9;
      const tall = i % 2 ? 5 : 5.4;
      const deep = d + out;
      near('solid', 'rise', t, cx, -0.05, z, u, tall, deep, STUCCO[(first + i) % STUCCO.length], 0.3);
      near('roof', 'rise', t + 0.1, cx, tall - 0.05, z, u + 0.3, 1.3, deep + 0.7, [0x5d5550, 0x6f5a4c][i % 2], 0.3);
      near('solid', 'rise', t + 0.1, cx, 0, z, u * 0.62, 1.25, deep + 0.12, i % 3 ? 0xf4f2ec : 0x5b4636, 0.3);
      near('solid', 'rise', t + 0.1, cx, 1.62, z, u, 0.14, deep + 0.3, 0xf4f2ec, 0.3);
      for (const y of [2.15, 3.75]) for (const k of [-0.24, 0.24]) near(rand() < 0.5 ? 'glass' : 'dim', 'rise', t + 0.12, cx + k * u, y, z, u * 0.3, 0.95, deep + 0.14, PANE, 0.3);
    }
  };
  for (let i = 0; i < 9; i++) home(-79, 55 - i * 15.5, 27, 9.5);
  for (let i = 0; i < 9; i++) home(-113, 48 - i * 15.5, 26, 9.5);
  for (let i = 0; i < 7; i++) home(-88 - (i % 2) * 24, -112 - Math.floor(i / 2) * 20, 18, 14);
  for (let i = 0; i < 6; i++) for (const c of [0, 1]) home(105 + c * 26, 50 - i * 17, 20, 11);
  for (let i = 0; i < 5; i++) for (const c of [0, 1]) home(72 + c * 27, -74 - i * 17, 19, 11);
  for (let i = 0; i < 8; i++) home(-78 + i * 26, 92, 20, 11);
  near('solid', 'rise', 0, 0, -0.08, 73, 330, 0.12, 15, ASPHALT, 0.3);
  near('solid', 'rise', 0, 0, -0.08, -157, 330, 0.12, 14, ASPHALT, 0.3);
  near('disc', 'rise', 0, 68, -0.02, -34, 31, 0.1, 44, 0x4f8a3e, 0.3);
  near('disc', 'rise', 0.1, 70, 0, -20, 11, 0.14, 11, 0xd8d0bd, 0.3);

  // Paving goes down in squares, spreading out from the quad.
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 13; j++) {
      const x = -42 + i * 8;
      const z = -48 + j * 8;
      if (x < -5 && (z > 24 || z < -24)) continue; // the parking lot and the softball field
      if (x > 50 && z < -4) continue; // the park
      const far = Math.hypot(x, z) / 90;
      parts.push({ kind: 'solid', how: 'set', p: [x, 0, z], s: [7.94, 0.1, 7.94], color: (i + j) % 2 ? 0xc3c2bb : 0xcbcac4, at: A(0.02 + Math.min(1, far) * 0.5), dur: span * 0.12 });
    }
  // Parking in front of the gym, and the drive past Administration.
  const stripes = (add: Add, t: number, x: number, z: number, w: number, rows: number, gap: number) => {
    for (let r = 0; r < rows; r++) for (let i = 0; i <= w / 1.6; i++) add('solid', 'set', t + r * 0.03, x - w / 2 + i * 1.6, 0.16, z - r * gap, 0.12, 0.03, 4.4, 0xf4f4f0, 0.08);
  };
  // Laid a little over the paving: surfaces at one height flicker where they overlap.
  site('solid', 'rise', 0.1, -26, 0, 46, 42, 0.16, 37, ASPHALT);
  site('solid', 'rise', 0.14, 40, 0, 59, 92, 0.13, 11, ASPHALT);
  stripes(site, 0.5, -27, 60, 34, 4, 7.6);
  for (const z of [48.5, 56.2]) site('solid', 'rise', 0.6, -27, 0.08, z - 2, 34, 0.14, 1.1, 0x6f7f4c);

  // F, the first academic tower; its letter and the rest are the school's own.
  tower(1.2, -12.5, 'F', A(0), A(0.86));

  // M, the gym: a low ring with the tall hall inside it, and the long canopy facing the parking lot.
  const gym = block(-24, 9.8, 37.6, 23, 4.6, 1, A(0.08), A(0.9), WHITE, 0.35);
  gym('solid', 'rise', 0.62, -26.5, 4.6, 9, 24, 3, 14.5, WHITE);
  gym('solid', 'set', 0.68, -26.5, 5.1, 9, 24.2, 0.7, 14.7, GRAY);
  for (let i = 0; i < 6; i++) gym('glass', 'set', 0.72, -35.5 + i * 3.6, 6.1, 16.3, 3.1, 0.7, 0.2, PANE);
  roof(gym, -26.5, 9, 24, 14.5, 7.6, 0.76, METAL);
  for (let i = 0; i < 8; i++) gym('solid', 'set', 0.6, -40 + i * 3.4, 0.1, 21.45, 3.3, 1.7, 0.3, GREEN);
  curtain(gym, 0.7, -10.2, 21.5, 6.4, 0.3, 3.6, false, 6, 3);
  gym('solid', 'rise', 0.72, -14.6, 0.1, 22, 2.2, 2.6, 1.2, LIME);
  canopy(gym, 0.84, -24, 23.6, 38.6, 5, 4.08, Array.from({ length: 8 }, (_, i): [number, number] => [-42 + i * 5.1, 25.4]), 0.8);
  signs.push({ text: 'GYMNASIUM', p: [-11.4, 4.5, 26.14], h: 0.66, face: 'north', ink: '#e9e9e6', at: A(0.9) });
  // L, lockers and weight room, behind it.
  block(-26, -14.8, 32, 13, 4.2, 1, A(0.2), A(0.94), WHITE, 0.5);

  // A, Administration: two stories, a dark raised roof, the main entrance and its lime wall.
  const admin = block(17.5, 35.8, 17.5, 15, 5.2, 2, A(0.1), A(0.92));
  admin('solid', 'rise', 0.66, 17, 5.2, 36.6, 14, 1.9, 9, 0x77716a);
  admin('solid', 'set', 0.78, 16.4, 7.1, 36.6, 17.4, 0.5, 11, METAL);
  for (let i = 0; i < 7; i++) admin('glass', 'set', 0.74, 11.2 + i * 1.95, 6, 41.15, 1.7, 0.7, 0.16, PANE);
  admin('solid', 'rise', 0.72, 8.55, 0.1, 40, 0.5, 4.6, 6.4, LIME);
  curtain(admin, 0.74, 8.55, 34, 5, 0.3, 2.9, true, 5, 2);
  canopy(admin, 0.84, 5.6, 34.2, 6.4, 8.4, 3.7, [[3.2, 31], [3.2, 37.4], [6.2, 31]], 0.7);
  for (const z of [31, 37.4]) admin('solid', 'rise', 0.84, 3.2, 0, z, 0.6, 3.7, 0.6, CONCRETE);
  signs.push({ text: 'EMERALD HIGH SCHOOL', p: [2.36, 4.06, 34.2], h: 0.56, face: 'east', ink: '#f1f1ee', at: A(0.92) });
  signs.push({ text: 'ADMINISTRATION', p: [8.24, 3.4, 40], h: 0.62, face: 'east', ink: '#3f5a43', at: A(0.92) });
  const wing = block(34.5, 36.6, 16.5, 11, 4.6, 1, A(0.2), A(0.94));
  canopy(wing, 0.84, 33, 43.6, 9, 3.4, 3.1, [[29, 44.9], [37, 44.9]]);

  // D, the student union: a tall glass front set back between the library and Administration.
  const union = block(36.7, 23, 29, 13.5, 6.6, 1, A(0.16), A(0.94), METAL, 0.4);
  curtain(union, 0.72, 21.95, 24, 7.6, 0.3, 5.2, true, 8, 5);
  union('solid', 'set', 0.84, 21.2, 5.7, 24, 2, 1.3, 9, METAL);
  union('glass', 'set', 0.84, 37.8, 6.75, 24.6, 15, 0.35, 2.8, PANE);
  signs.push({ text: 'STUDENT UNION', p: [20.14, 6.35, 24], h: 0.72, face: 'east', ink: '#f1f1ee', at: A(0.94) });

  // E, the library: white and green, with a gray-framed glass corner on the quad.
  const library = block(21.5, 13.8, 25, 12, 6.8, 2, A(0.12), A(0.92), WHITE, 0.6);
  library('solid', 'set', 0.7, 8.9, 0.1, 13.4, 0.36, 7, 3.6, GREEN);
  library('solid', 'set', 0.68, 8.86, 4, 9.8, 0.36, 0.7, 3.7, GREEN);
  library('solid', 'rise', 0.66, 9.6, 0, 18, 4, 6.1, 4.8, 0x77716a);
  curtain(library, 0.76, 7.6, 18, 3.9, 0.3, 4.6, true, 4, 4);
  curtain(library, 0.76, 9.6, 20.4, 3.2, 0.3, 4.6, false, 3, 4);
  signs.push({ text: 'LIBRARY', p: [7.44, 5.5, 18], h: 0.62, face: 'east', ink: '#f1f1ee', at: A(0.92) });
  signs.push({ text: 'E', p: [8.68, 6, 8.8], h: 0.8, face: 'east', ink: '#6a6b6e', at: A(0.92) });

  // C, visual and performing arts, behind the student union.
  block(64.6, 16.2, 27.6, 24.3, 5, 1, A(0.24), a1, METAL, 0.45);

  // G, the second tower, and the covered bridge across to F.
  tower(0.6, -33.3, 'G', B(0), B(0.86));
  link('solid', 'set', 0.86, 22.5, 3, -22.9, 3.2, 0.3, 6.2, METAL);
  link('solid', 'set', 0.9, 22.5, 5.2, -22.9, 3.4, 0.5, 6.2, GREEN);
  for (const x of [21, 24]) link('glass', 'set', 0.88, x, 3.3, -22.9, 0.1, 1.9, 6.2, PANE);

  // The stadium: an oval track, turf, yard lines, both stands and the lights.
  const SX = 3.4;
  const SZ = -94.2;
  outline(SX, SZ, 50, 0.4, 85, b0, b1);
  const oval = (t: number, w: number, y: number, color: number) => {
    link('solid', 'rise', t, SX, y, SZ, w, 0.14, 35, color);
    for (const s of [-1, 1]) link('disc', 'rise', t, SX, y - 0.004, SZ + s * 17.5, w, 0.14, w, color);
  };
  oval(0.04, 50, 0, 0xb5513f);
  oval(0.16, 36, 0.03, 0x2f8a3d);
  for (let i = 0; i < 10; i++) if (i % 2) link('solid', 'rise', 0.22, SX, 0.05, SZ - 24.75 + i * 5.5, 25, 0.14, 5.5, 0x37994a);
  for (let i = 0; i <= 20; i++) link('solid', 'set', 0.3 + i * 0.01, SX, 0.16, SZ - 27.5 + i * 2.75, 25, 0.06, i % 2 ? 0.1 : 0.2, 0xffffff);
  for (const s of [-1, 1]) {
    link('solid', 'set', 0.52, SX + s * 12.5, 0.16, SZ, 0.25, 0.06, 55, 0xffffff);
    link('solid', 'rise', 0.6, SX, 0, SZ + s * 28, 0.2, 2, 0.2, 0xf0c93a);
    link('solid', 'set', 0.64, SX, 2, SZ + s * 28, 3, 0.18, 0.18, 0xf0c93a);
    for (const k of [-1, 1]) link('solid', 'rise', 0.66, SX + k * 1.4, 2, SZ + s * 28, 0.16, 3.6, 0.16, 0xf0c93a);
  }
  signs.push({ text: 'EHS', p: [SX, 0.26, SZ], h: 5.4, face: 'up', ink: '#ffffff', at: B(0.6) });
  for (let r = 0; r < 9; r++) link('solid', 'rise', 0.36 + r * 0.04, -21.2 - r * 1.05, 0, SZ, 1.05, 0.6 + r * 0.6, 34, r % 2 ? 0x8d989c : 0x76828a);
  link('solid', 'set', 0.76, -29.2, 5.6, SZ, 2.2, 1.8, 8, WHITE);
  for (let r = 0; r < 5; r++) link('solid', 'rise', 0.4 + r * 0.05, 28.6 + r * 0.95, 0, SZ + 3, 0.95, 0.5 + r * 0.5, 30, r % 2 ? 0x8d989c : 0x76828a);
  for (const x of [-32, 36]) for (const z of [SZ - 20, SZ + 22]) {
    link('solid', 'rise', 0.62, x, 0, z, 0.3, 15, 0.3, METAL);
    link('glass', 'set', 0.74, x, 15, z, 0.5, 1.2, 3, 0x33403c);
  }
  // The ticket booth, its neighbour and the grounds building.
  for (const [x, z, w, d] of [[-27, -62, 8.4, 3.8], [-27.6, -69.8, 6.7, 6.2], [22, -53, 7.3, 6]] as const) {
    outline(x, z, w, 3, d, b0, b1);
    link('solid', 'rise', 0.6, x, 0, z, w, 2.3, d, 0x8d8a83);
    link('solid', 'set', 0.72, x, 2.2, z, w + 0.9, 0.9, d + 0.9, x > 0 ? WHITE : GREEN);
  }
  // Seven tennis courts in a green surround behind a dark fence.
  const court = (x: number, z: number, turned: boolean, t: number) => {
    const c = (y: number, w: number, l: number, color: number) => link('solid', 'rise', t, x, y, z, turned ? l : w, 0.1, turned ? w : l, color);
    c(0.08, 5.3, 11.6, 0xffffff);
    c(0.1, 5, 11.3, 0x3f7fc4);
    link('solid', 'rise', t + 0.05, x, 0.1, z, turned ? 0.1 : 5.6, 0.6, turned ? 5.6 : 0.1, 0xe8ecec);
  };
  for (const [x, z, w, d] of [[45.6, -106, 18, 64], [38, -64, 10, 19]] as const) {
    link('solid', 'rise', 0.3, x, 0.02, z, w, 0.1, d, 0x3f8a55);
    for (const s of [-1, 1]) {
      link('solid', 'rise', 0.7, x + (s * w) / 2, 0, z, 0.1, 1.5, d, 0x1f4a3a);
      link('solid', 'rise', 0.7, x, 0, z + (s * d) / 2, w, 1.5, 0.1, 0x1f4a3a);
    }
  }
  for (const z of [-83, -115, -130]) for (const x of [41.3, 49.9]) court(x, z, false, 0.45);
  court(45.6, -99, true, 0.5);
  court(38, -64, false, 0.5);
  // The softball field, and the parking lot by the home stands.
  link('solid', 'rise', 0.5, -26, 0, -39, 31, 0.15, 23, 0xb7a486);
  link('disc', 'rise', 0.56, -34, 0.02, -45, 9, 0.18, 9, 0xcdb58d);
  link('solid', 'rise', 0.2, -49, 0, -110, 26, 0.1, 55, ASPHALT);
  for (let r = 0; r < 4; r++) for (let i = 0; i <= 30; i++) link('solid', 'set', 0.5 + r * 0.03, -58 + r * 6, 0.1, -135 + i * 1.6, 4, 0.03, 0.12, 0xf4f4f0, 0.08);

  // The performing arts center, north of the visual arts building: only its steel is up, the rest is still a drawing.
  const AX = 61;
  const AZ = 42;
  const arts = crew(...PHASE_3);
  outline(AX, AZ, 27, 6, 18, PHASE_3[0], 2);
  outline(AX + 5, AZ, 13, 11, 13, PHASE_3[0], 2);
  arts('solid', 'rise', 0, AX, 0.05, AZ, 30, 0.24, 21, SOIL);
  arts('solid', 'rise', 0.1, AX, 0.05, AZ, 27, 0.4, 18, CONCRETE);
  frame(arts, AX, AZ, 26.4, 17.4, 2, 3, 4.4, 0.16, 0.8);
  frame(arts, AX + 5, AZ, 12.6, 12.6, 3, 3.6, 4.2, 0.5, 1);

  // Planting last in each phase: beds, trunks, then leaves.
  const tree = (x: number, z: number, at: number, big = 1) => {
    const h = (1.1 + rand() * 0.5) * big;
    const r = (1.5 + rand() * 0.9) * big;
    parts.push({ kind: 'solid', how: 'rise', p: [x, 0.02, z], s: [2.1, 0.16, 2.1], color: 0x7d6a4c, at, dur: 0.012 });
    parts.push({ kind: 'solid', how: 'rise', p: [x, 0.1, z], s: [0.18 * big, h, 0.18 * big], color: 0x6b4d36, at: at + 0.004, dur: 0.012 });
    parts.push({ kind: 'leaf', how: 'rise', p: [x, h - 0.2, z], s: [r * 1.15, r * 1.2, r * 1.15], color: [0x3f8f45, 0x55a24b, 0x2f7a40][Math.floor(rand() * 3)], at: at + 0.008, dur: 0.02 });
  };
  for (let i = 0; i < 26; i++) tree(-60 + i * 6.2, 65.4, 0.03 + rand() * 0.02, 1.5);
  for (let i = 0; i < 12; i++) tree(-63, 50 - i * 9, 0.03 + rand() * 0.02, 1.4);
  for (let i = 0; i < 9; i++) tree(54 + (i % 3) * 13, -12 - i * 5, 0.03 + rand() * 0.02, 1.7);
  for (const [x, z] of [[2, 2], [2, 12], [-1.5, 19], [4, 25], [12, 24.5], [16, 23], [2, 45], [9, 47], [15, 47], [22, 47.5], [-2, 41], [-2, -4]]) tree(x, z, a1 - 0.025 + rand() * 0.005);
  for (let i = 0; i < 9; i++) tree(8 + i * 4.8, 2.4, a1 - 0.028 + i * 0.001);
  for (let i = 0; i < 4; i++) tree(-40 + i * 8.6, 38.6, a1 - 0.025 + i * 0.001);
  for (let i = 0; i < 8; i++) tree(8 + i * 5.4, -43.6, b1 - 0.02 + i * 0.001);
  for (const [x, z] of [[-4, -22], [-4, -30], [-4, -38], [-6, -48]]) tree(x, z, b1 - 0.02);
  return { parts, outlines, signs };
}

/** The lit EHS letters that stood at the entrance, as strokes on a 5-wide grid each. */
const LETTERS: [number, number, number, number][] = [
  [0, 0, 1, 7], [1, 6, 3, 1], [1, 3, 2.4, 1], [1, 0, 3, 1],
  [5.4, 0, 1, 7], [8.4, 0, 1, 7], [6.4, 3, 2, 1],
  [10.8, 0, 4, 1], [10.8, 3, 4, 1], [10.8, 6, 4, 1], [10.8, 4, 1, 2], [13.8, 1, 1, 2],
];

interface Look { top: number; low: number; sun: number; elev: number; turn: number; power: number; fill: number; lit: number; green: number }
/** The opening: the plan on a drawing board, whatever the time outside. */
const BLUEPRINT: Look = { top: 0x03100c, low: 0x0f3d2f, sun: 0x9fe8c8, elev: 38, turn: 40, power: 0.7, fill: 0.75, lit: 0, green: 1 };
/** The light the campus is built in. The sun crosses from the east (positive `turn`) to the west; `lit` is the windows, `green` how far dry grass fades into night. */
const SKIES: Record<SkyTime, Look> = {
  morning: { top: 0x4f86bd, low: 0xf6dcbc, sun: 0xffdcae, elev: 25, turn: 62, power: 3, fill: 1.55, lit: 0.12, green: 0 },
  day: { top: 0x2a72b4, low: 0xb9d8e6, sun: 0xfff3df, elev: 52, turn: 34, power: 3, fill: 1.6, lit: 0, green: 0 },
  evening: { top: 0x3c4a86, low: 0xf0a585, sun: 0xffb07c, elev: 17, turn: -48, power: 2.9, fill: 1.35, lit: 0.9, green: 0.1 },
  night: { top: 0x040d1a, low: 0x1d4650, sun: 0x9cc9dc, elev: 32, turn: 50, power: 0.95, fill: 0.95, lit: 1.2, green: 0.75 },
};
const mixColor = (a: number, b: number, k: number) => new THREE.Color(a).lerp(new THREE.Color(b), k).getHex();
const mixLook = (a: Look, b: Look, k: number): Look => {
  const n = (key: keyof Look) => a[key] + (b[key] - a[key]) * k;
  return { top: mixColor(a.top, b.top, k), low: mixColor(a.low, b.low, k), sun: mixColor(a.sun, b.sun, k), elev: n('elev'), turn: n('turn'), power: n('power'), fill: n('fill'), lit: n('lit'), green: n('green') };
};

const VIEWS: { at: number; pos: [number, number, number]; look: [number, number, number] }[] = [
  { at: 0, pos: [-86, 92, 128], look: [4, 0, -26] },
  { at: 0.1, pos: [-68, 52, 104], look: [10, 0, 2] },
  { at: 0.2, pos: [-60, 38, 96], look: [8, 0, 6] },
  { at: 0.36, pos: [-32, 9, 74], look: [5, 4, 33] },
  { at: 0.46, pos: [-66, 46, 44], look: [4, 0, -20] },
  { at: 0.54, pos: [-92, 62, -36], look: [2, 0, -62] },
  { at: 0.68, pos: [-34, 17, 58], look: [3, 2, 14] },
  { at: 0.76, pos: [0, 34, 104], look: [40, 0, 30] },
  { at: 0.84, pos: [18, 30, 100], look: [51, 2, 34] },
  { at: 1, pos: [-74, 62, 122], look: [4, 0, -14] },
];

/** The two entries of a timeline around p, and how far between them it is. */
function between<T extends { at: number }>(list: T[], p: number): [T, T, number] {
  let i = 0;
  while (i < list.length - 2 && p > list[i + 1].at) i++;
  return [list[i], list[i + 1], phase(p, list[i].at, list[i + 1].at)];
}

export interface CampusScene {
  setProgress(p: number): void;
  setTime(t: SkyTime): void;
  dispose(): void;
}

export function createCampusScene(canvas: HTMLCanvasElement, reduced: boolean, skyTime: SkyTime, pace = 4): CampusScene | null {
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
  const fog = new THREE.Fog(0xffffff, 190, 520);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(34, 1, 2, 1200);

  const skyUniforms = { uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() } };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(900, 24, 16),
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
  sun.shadow.mapSize.setScalar(small ? 2048 : 3072);
  Object.assign(sun.shadow.camera, { left: -125, right: 125, top: 105, bottom: -105, near: 10, far: 480 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.12;
  scene.add(hemi, sun, sun.target);

  // The lot, then dry Tri-Valley grass running out to the hills.
  const flat = (geo: THREE.BufferGeometry, x: number, y: number, z: number, color: number) => {
    const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color }));
    m.position.set(x, y, z);
    m.receiveShadow = true;
    scene.add(m);
    return m.material;
  };
  const grass = flat(new THREE.CircleGeometry(860, 64), 0, -0.12, -40, 0x7f9360);
  const lot = flat(new THREE.PlaneGeometry(145, 212), 13, -0.04, -44, 0x9b9377);
  const [grassColor, lotColor, night] = [grass.color.clone(), lot.color.clone(), new THREE.Color(0x1c6a50)];
  const hillGeo = new THREE.CylinderGeometry(520, 600, 1, 160, 6, true);
  const hp = hillGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < hp.count; i++) {
    const a = Math.atan2(hp.getZ(i), hp.getX(i));
    const ridge = 26 + 11 * Math.sin(a * 5 + 1) + 8 * Math.sin(a * 11 + 2.4) + 4 * Math.sin(a * 23);
    hp.setY(i, (hp.getY(i) + 0.5) * ridge - 1);
  }
  hillGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(hillGeo, new THREE.MeshLambertMaterial({ color: 0x5f7f5c, side: THREE.DoubleSide })));

  // Every part of the campus, instanced by material.
  const { parts, outlines, signs } = campusParts();
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const clump = (radius: number, x: number, y: number, z: number) => new THREE.IcosahedronGeometry(radius, 1).translate(x, y, z);
  const leafGeo = mergeGeometries([clump(0.42, 0, 0.45, 0), clump(0.32, 0.26, 0.36, 0.12), clump(0.3, -0.24, 0.4, -0.14), clump(0.3, 0.02, 0.76, 0.08)]);
  // A gable roof: a box whose top edge is pinched to a ridge along its length.
  const roofGeo = box.clone();
  const rp = roofGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rp.count; i++) if (rp.getY(i) > 0.5) rp.setXYZ(i, rp.getX(i) * 0.8, 1, 0);
  roofGeo.computeVertexNormals();
  const shapes: Record<Kind, THREE.BufferGeometry> = { solid: box, glass: box, dim: box, leaf: leafGeo, roof: roofGeo, disc: new THREE.CylinderGeometry(0.5, 0.5, 1, 56).translate(0, 0.5, 0) };
  const glass = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.2, emissive: 0xffc56b, emissiveIntensity: 0 });
  const dim = glass.clone();
  const materials: Record<Kind, THREE.Material> = {
    // Matte surfaces use the cheap material: they cover most of the screen.
    solid: new THREE.MeshLambertMaterial(),
    glass,
    dim,
    leaf: new THREE.MeshLambertMaterial({ flatShading: true }),
    roof: new THREE.MeshLambertMaterial(),
    disc: new THREE.MeshLambertMaterial(),
  };
  const o = new THREE.Object3D();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const color = new THREE.Color();
  const groups = (Object.keys(materials) as Kind[]).map((kind) => {
    const list = parts.filter((x) => x.kind === kind);
    const mesh = new THREE.InstancedMesh(shapes[kind], materials[kind], list.length);
    list.forEach((x, i) => {
      mesh.setMatrixAt(i, hidden);
      mesh.setColorAt(i, color.setHex(x.color));
    });
    mesh.castShadow = kind === 'solid' || kind === 'leaf' || kind === 'roof';
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { mesh, list, shown: new Float32Array(list.length) };
  });

  // The lettering on the buildings, in the school's own condensed capitals.
  const letterings = signs.map((x) => {
    const c = document.createElement('canvas');
    const g = c.getContext('2d')!;
    const font = '120px Impact, "Haettenschweiler", "Arial Narrow Bold", sans-serif';
    g.font = font;
    c.width = Math.ceil(g.measureText(x.text).width) + 24;
    c.height = 136;
    g.font = font;
    g.fillStyle = x.ink;
    g.textBaseline = 'middle';
    g.fillText(x.text, 12, 72);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry((x.h * c.width) / c.height, x.h), new THREE.MeshLambertMaterial({ map, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.position.set(...x.p);
    if (x.face === 'east') m.rotation.y = -Math.PI / 2;
    if (x.face === 'up') m.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    scene.add(m);
    return { m, map, at: x.at };
  });

  const build = (p: number) => {
    for (const l of letterings) l.m.visible = p >= l.at - 0.004;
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
  for (let i = -58; i <= 84; i += 7.1) gridPts.push(i, 0.04, -150, i, 0.04, 62);
  for (let i = -150; i <= 62.1; i += 7.066) gridPts.push(-58, 0.04, i, 84, 0.04, i);
  const grid = drawing(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(gridPts, 3)));

  // Tower cranes, up only while their phase is being built.
  const craneMat = new THREE.MeshLambertMaterial({ color: 0xf2b632 });
  const cranes = ([[-3.5, -10, 24, PHASE_1, 0.2], [-46, 14, 18, PHASE_1, 0.6], [46, 36, 21, PHASE_1, 2.4], [-3.5, -36, 23, PHASE_2, 0.3], [43, 48, 21, [PHASE_3[0], 2], 0.4]] as const).map(([x, z, h, [from, to], turn]) => {
    const g = new THREE.Group();
    const arm = new THREE.Group();
    // Each half is merged into one mesh: drawn bar by bar, five cranes cost more than the whole campus.
    const bars = new Map<THREE.Object3D, THREE.BufferGeometry[]>([[g, []], [arm, []]]);
    const bar = (parent: THREE.Object3D, px: number, py: number, w: number, hh: number, d: number, rz = 0, pz = 0) => {
      o.position.set(px, py, pz);
      o.scale.set(w, hh, d);
      o.rotation.set(0, 0, rz);
      o.updateMatrix();
      bars.get(parent)!.push(box.clone().applyMatrix4(o.matrix));
    };
    // Lattice mast: four legs and zigzag braces.
    for (const sx of [-0.45, 0.45]) for (const sz of [-0.45, 0.45]) bar(g, sx, 0, 0.13, h, 0.13, 0, sz);
    for (let y = 0; y < h - 1; y += 1.1) for (const sz of [-0.45, 0.45]) bar(g, (y / 1.1) % 2 < 1 ? -0.45 : 0.45, y, 0.08, 1.42, 0.08, (y / 1.1) % 2 < 1 ? -0.69 : 0.69, sz);
    arm.position.y = h;
    bar(arm, 7, 0, 21, 0.28, 0.5);
    bar(arm, 7, 1, 19, 0.12, 0.12);
    for (let i = 0; i < 17; i++) bar(arm, -2 + i * 1.12, 0.1, 0.08, 1.3, 0.08, i % 2 ? 0.6 : -0.6);
    bar(arm, 0, 0, 0.3, 3.2, 0.3);
    bar(arm, -4.6, -1.2, 1.8, 1.5, 1.2);
    bar(arm, 12, -7, 0.05, 7, 0.05);
    bar(arm, 12, -7.5, 1.6, 0.4, 0.5);
    o.rotation.set(0, 0, 0);
    for (const [parent, list] of bars) {
      const m = new THREE.Mesh(mergeGeometries(list), craneMat);
      m.castShadow = true;
      parent.add(m);
    }
    g.add(arm);
    g.position.set(x, 0, z);
    scene.add(g);
    return { g, arm, from, to, turn };
  });

  // Summit day: the EHS letters, balloons and people walking in to the gym.
  const party = new THREE.Group();
  // By the main doors, where they stood, turned to face the parking lot.
  party.position.set(-1.6, 0.1, 47);
  party.rotation.y = -0.62;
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

  // People, about 1.7 meters tall, facing +z. Arms and legs are their own meshes, hung from the shoulder and hip, so they can swing.
  const CROWD = small ? 110 : 220;
  const limb = (r: number, len: number, y: number, z = 0) => new THREE.CapsuleGeometry(r, len, 2, 6).translate(0, y, z);
  const orb = (r: number, y: number, z: number) => new THREE.SphereGeometry(r, 10, 8).translate(0, y, z);
  const shirtGeo = mergeGeometries([
    new THREE.CapsuleGeometry(0.095, 0.17, 3, 10).scale(1.15, 1, 0.72).translate(0, 0.57, 0),
    limb(0.042, 0.07, 0.63).translate(-0.125, 0, 0),
    limb(0.042, 0.07, 0.63).translate(0.125, 0, 0),
  ]);
  const headGeo = mergeGeometries([orb(0.066, 0.83, 0).scale(0.92, 1, 1), new THREE.CylinderGeometry(0.03, 0.034, 0.08, 7).translate(0, 0.755, 0)]);
  const hairGeo = orb(0.071, 0.85, -0.014).scale(0.95, 1, 1);
  const longHairGeo = mergeGeometries([hairGeo.clone(), new THREE.CapsuleGeometry(0.05, 0.09, 2, 8).scale(1.1, 1, 0.6).translate(0, 0.77, -0.045)]);
  const armGeo = limb(0.026, 0.2, -0.12);
  const legGeo = mergeGeometries([limb(0.046, 0.32, -0.21), new THREE.BoxGeometry(0.075, 0.05, 0.16).translate(0, -0.42, 0.03)]);
  const cloth = new THREE.MeshLambertMaterial();
  const people = (geo: THREE.BufferGeometry, tones: number[], pick: Float32Array) => {
    const m = new THREE.InstancedMesh(geo, cloth, CROWD);
    pick.forEach((k, i) => m.setColorAt(i, color.setHex(tones[Math.floor(k * tones.length)])));
    m.frustumCulled = false;
    scene.add(m);
    return m;
  };
  const picks = () => Float32Array.from({ length: CROWD }, () => rand() * 0.999);
  const skin = [0x8d5a3c, 0xc68a5e, 0xe3b48c, 0x6b4430, 0xd9a279];
  const skinPick = picks();
  const pantsPick = picks();
  const pants = [0x232a38, 0x2f3f5c, 0x1c1d20, 0x8a7a62, 0x4a4f57];
  const hairTones = [0x15110f, 0x1f1713, 0x2c1d15, 0x15110f, 0x5a3d28, 0x8c8a86];
  const hairPick = picks();
  // The Summit's own mix: dark suits and hoodies, white shirts, some green.
  const torsos = people(shirtGeo, [0x1f2a37, 0x1b1c20, 0xeeeae2, 0x0b7a45, 0x4f6f9f, 0x7a7f86, 0x8c3f38, 0xb9c7d6], picks());
  const heads = people(headGeo, skin, skinPick);
  const hair = people(hairGeo, hairTones, hairPick);
  const longHair = people(longHairGeo, hairTones, hairPick);
  const arms = [-1, 1].map((side) => ({ side, mesh: people(armGeo, skin, skinPick) }));
  const legs = [-1, 1].map((side) => ({ side, mesh: people(legGeo, pants, pantsPick) }));
  // They keep moving while the real shadows are only redrawn on a scroll, so each has a soft patch under the feet.
  const patches = new THREE.InstancedMesh(new THREE.CircleGeometry(0.21, 12).rotateX(-Math.PI / 2).translate(0, 0.02, 0), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.32, depthWrite: false }), CROWD);
  patches.frustumCulled = false;
  scene.add(patches);
  const crowd = [patches, torsos, heads, hair, longHair, ...arms.map((x) => x.mesh), ...legs.map((x) => x.mesh)];
  const joint = new THREE.Object3D();
  const jointAt = new THREE.Matrix4();
  const DOOR = new THREE.Vector2(-10, 22.6);
  // Half of them stand talking in twos, threes and fours, clear of the EHS letters.
  const clusters = Array.from({ length: Math.ceil(CROWD / 6) }, () => {
    const spot = new THREE.Vector2();
    do {
      if (rand() < 0.55) spot.set(-5 + rand() * 7, 26 + rand() * 25);
      else spot.set(-4 + rand() * 9, 4 + rand() * 20);
    } while (spot.distanceTo(new THREE.Vector2(party.position.x, party.position.z)) < 5.5);
    return { spot, size: 2 + Math.floor(rand() * 3), turn: rand() * TAU, taken: 0 };
  });
  const walkers = Array.from({ length: CROWD }, (_, i) => {
    // Out of the cars or across the quad, through the gate beside the gym, to its doors.
    const from = rand() < 0.6 ? new THREE.Vector2(-40 + rand() * 36, 40 + rand() * 18) : new THREE.Vector2(-4 + rand() * 4, -34 + rand() * 40);
    const mid = new THREE.Vector2(-5 + rand() * 6, 27 + rand() * 5);
    const g = clusters.find((x) => x.taken < x.size);
    const stays = i % 2 === 0 && g !== undefined;
    const a = stays ? g.turn + (g.taken++ / g.size) * TAU : 0;
    const spot = stays ? new THREE.Vector2(g.spot.x + Math.sin(a) * 0.42, g.spot.y + Math.cos(a) * 0.42) : from;
    return { from, mid, stays, at: rand(), speed: 0.012 + rand() * 0.008, spot, turn: a + Math.PI, tall: 0.94 + rand() * 0.16, long: rand() < 0.42 };
  });

  const pos = new THREE.CatmullRomCurve3(VIEWS.map((v) => new THREE.Vector3(...v.pos)), false, 'centripetal');
  const look = new THREE.CatmullRomCurve3(VIEWS.map((v) => new THREE.Vector3(...v.look)), false, 'centripetal');
  const target = new THREE.Vector3();
  const tint = new THREE.Color();
  const stops = Object.values(CAMPUS_STOPS);

  let want = 0;
  let at = 0;
  let drawnAt = -1;
  let shadowsDue = false;
  let shadowTurn = false;
  // The sky outside, and the change to another one in progress.
  let sky = SKIES[skyTime];
  let skyFrom = sky;
  let skyTo = sky;
  let fade = 1;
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
      const now = mixLook(BLUEPRINT, sky, easeInOutCubic(phase(p, 0.02, 0.1)));
      skyUniforms.uTop.value.setHex(now.top);
      skyUniforms.uLow.value.setHex(now.low);
      fog.color.copy(skyUniforms.uLow.value);
      hemi.color.copy(skyUniforms.uLow.value).lerp(tint.setHex(0xffffff), 0.55);
      hemi.intensity = now.fill;
      sun.color.setHex(now.sun);
      sun.intensity = now.power;
      const el = THREE.MathUtils.degToRad(now.elev);
      const az = THREE.MathUtils.degToRad(now.turn);
      sun.target.position.set(8, 0, -38);
      sun.position.set(8 - Math.sin(az) * Math.cos(el) * 240, Math.sin(el) * 240, -38 + Math.cos(az) * Math.cos(el) * 240);
      glass.emissiveIntensity = now.lit * 1.15;
      dim.emissiveIntensity = now.lit * 0.28;

      const open = 1 - phase(p, 0.03, 0.09);
      grass.color.copy(grassColor).lerp(night, now.green);
      lot.color.copy(lotColor).lerp(night, now.green);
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
      for (const m of crowd) m.visible = summit > 0;
      shadowsDue = true;
    }
    for (const c of cranes) if (c.g.visible) c.arm.rotation.y = c.turn + Math.sin(time * 0.12 + c.turn) * 0.7;
    if (summit > 0) {
      walkers.forEach((w, i) => {
        let stride = 0;
        if (w.stays) {
          o.position.set(w.spot.x, 0.1, w.spot.y);
          o.rotation.y = w.turn + Math.sin(time * 0.5 + i) * 0.12;
        } else {
          const k = (w.at + time * w.speed) % 1;
          const j = 1 - k;
          const step = time * 6.5 + i;
          stride = Math.sin(step) * 0.5;
          o.position.set(j * j * w.from.x + 2 * j * k * w.mid.x + k * k * DOOR.x, 0.1 + Math.abs(Math.cos(step)) * 0.015, j * j * w.from.y + 2 * j * k * w.mid.y + k * k * DOOR.y);
          o.rotation.y = Math.atan2(j * (w.mid.x - w.from.x) + k * (DOOR.x - w.mid.x), j * (w.mid.y - w.from.y) + k * (DOOR.y - w.mid.y));
        }
        o.scale.setScalar(clamp01(summit * 1.6 - (i / CROWD) * 0.6) * w.tall * 1.1 || 0.0001);
        o.updateMatrix();
        patches.setMatrixAt(i, o.matrix);
        torsos.setMatrixAt(i, o.matrix);
        heads.setMatrixAt(i, o.matrix);
        hair.setMatrixAt(i, w.long ? hidden : o.matrix);
        longHair.setMatrixAt(i, w.long ? o.matrix : hidden);
        const swing = (list: typeof arms, x: number, y: number, angle: number, spread: number) => {
          for (const { side, mesh } of list) {
            joint.position.set(side * x, y, 0);
            joint.rotation.set(side * angle, 0, side * spread);
            joint.updateMatrix();
            mesh.setMatrixAt(i, jointAt.multiplyMatrices(o.matrix, joint.matrix));
          }
        };
        swing(arms, 0.128, 0.65, w.stays ? 0.12 : -stride * 0.8, 0.09);
        swing(legs, 0.05, 0.445, stride, 0);
      });
      o.rotation.set(0, 0, 0);
      for (const m of crowd) m.instanceMatrix.needsUpdate = true;
    }
    // Shadows follow at half the frame rate while things move, and always catch up once they stop.
    if (shadowsDue && (reduced || (shadowTurn = !shadowTurn))) {
      renderer.shadowMap.needsUpdate = true;
      shadowsDue = false;
    }
    renderer.render(scene, camera);
  };

  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25) * quality);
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
    if (fade < 1) {
      fade = Math.min(1, fade + dt / 1.2);
      sky = mixLook(skyFrom, skyTo, easeInOutCubic(fade));
      drawnAt = -1;
    }
    const ease = 1 - Math.exp(-dt * pace);
    at = Math.abs(want - at) < 1e-4 ? want : at + (want - at) * ease;
    pointer.cx += (pointer.x - pointer.cx) * ease;
    pointer.cy += (pointer.y - pointer.cy) * ease;
    if (raw < 0.25) {
      // Capped, so one long frame (loading, another tab) can't lower the resolution by itself.
      avg += (Math.min(raw, 0.05) - avg) * 0.05;
      judged += raw;
      if (judged > 2.5 && avg > 1 / 36 && quality > 0.625) {
        judged = 0;
        quality -= 0.1875;
        resize();
      }
    }
    draw();
  };
  const onMove = (e: PointerEvent) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  let onScreen = true;
  const onVisible = () => {
    cancelAnimationFrame(frame);
    last = 0;
    if (!document.hidden && onScreen) frame = requestAnimationFrame(tick);
  };

  // Every shader up front, so none is built in the middle of a scroll.
  renderer.compile(scene, camera);
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  // Scrolled out of view, it stops drawing.
  const io = new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    if (!reduced) onVisible();
  });
  io.observe(canvas);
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
    setTime(t) {
      if (SKIES[t] === skyTo) return;
      skyFrom = sky;
      skyTo = SKIES[t];
      fade = 0;
      if (!reduced) return;
      sky = skyTo;
      fade = 1;
      drawnAt = -1;
      draw();
    },
    dispose() {
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', onVisible);
      scene.traverse((x) => {
        const m = x as Partial<THREE.InstancedMesh>;
        m.geometry?.dispose();
        (m.material as THREE.Material | undefined)?.dispose();
        if (m.isInstancedMesh) m.dispose?.();
      });
      for (const l of letterings) l.map.dispose();
      renderer.dispose();
    },
  };
}
