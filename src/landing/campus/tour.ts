// The route of the "EAF over the years" page: one unbroken flight, always level,
// around the school as it is built and once straight through the gym. The page
// scrolls through it at one even speed: `plan` measures how much the picture
// changes along the way (moving, turning, building) and gives each bit of the
// route scroll in proportion. Progress is counted in screens of scroll.
// No three.js here, so tests and the page can read it.
import { clamp01 } from '../../components/verse/worlds/kit';

export type Vec3 = [number, number, number];

/** When each part of the school is built, on a timeline of 0..1: the first campus, the second tower and stadium, the arts center's steel. */
export const PHASE_1 = [0.02, 0.19] as const;
export const PHASE_2 = [0.38, 0.53] as const;
export const PHASE_3 = [0.7, 0.83] as const;
/** How much building has been done by `p`. */
const built = (p: number) => [PHASE_1, PHASE_2, PHASE_3].reduce((sum, [from, to]) => sum + Math.min(to, Math.max(from, p)) - from, 0);

interface Key {
  pos: Vec3;
  look: Vec3;
  /** How much of the campus is built, 0..1 (campusScene.ts). */
  p: number;
  /** How many of the guests are about, 0..1. */
  people?: number;
  /** The chapter whose card is in the middle of the screen here. */
  stop?: string;
  /** Close quarters: an upright screen does not stand back here. */
  near?: boolean;
}

/** The gym you fly through, where it stands on campus: in by the glass beside its front doors, out by the high window at the far end. */
export const GYM = { x: -13.4, z: 21.3, depth: 23, in: { x0: -13.5, x1: -11, y0: 0.05, y1: 3.65 }, out: { x0: -16.8, x1: -10, y0: 2.5, y1: 5.3 } };

const KEYS: Key[] = [
  // The plan, then the school goes up as you come down towards it.
  { pos: [-86, 84, 128], look: [-3, 0, -24], p: 0, stop: 'start' },
  { pos: [-62, 40, 96], look: [-6, 0, 6], p: 0.05 },
  { pos: [-42, 21, 80], look: [3, 1, 18], p: 0.1, stop: 'opens' },
  { pos: [-31, 14, 71], look: [4, 3, 16], p: 0.155 },
  { pos: [-26, 9, 65], look: [1, 3, 30], p: 0.2 },
  // The first Summit, at the front entrance.
  { pos: [-22, 6.2, 59], look: [-2, 2.8, 39], p: 0.31, people: 1, stop: 'arrive25' },
  { pos: [-13, 3.2, 44], look: [-10.6, 2.4, 26], p: 0.345, people: 1, near: true },
  // Straight through the gym.
  { pos: [-12.25, 1.75, 27.5], look: [-12.5, 2, 18], p: 0.35, people: 1, near: true },
  { pos: [-12.4, 1.75, 19.5], look: [-13.1, 2.1, 11], p: 0.355, people: 0.5, near: true, stop: 'gym25' },
  { pos: [-13.3, 2.3, 8], look: [-13.4, 3, -0.5], p: 0.36, people: 0, near: true },
  { pos: [-13.4, 4.1, -1.7], look: [-13, 5.9, -13], p: 0.37, near: true },
  // Out, over the lockers, and along the second tower while its steel goes up.
  { pos: [-15.6, 8.6, -10], look: [-6, 5.4, -30], p: 0.39 },
  { pos: [-25, 6.6, -23], look: [-8, 4, -31], p: 0.42, stop: 'show25' },
  { pos: [-27, 6.4, -37], look: [-9, 4, -40], p: 0.455 },
  { pos: [-33, 11, -48], look: [-2, 5, -46], p: 0.49, stop: 'tower' },
  // Round its south end, where the stadium lies beside it: the foundation's second year.
  { pos: [-39, 14, -58], look: [0, 3, -56], p: 0.53 },
  { pos: [-28, 8, -58], look: [-7, 3, -57], p: 0.56, stop: 'eaf' },
  { pos: [-15, 10, -56], look: [4, 4, -45], p: 0.57 },
  // Over both towers to the quad, for the second Summit.
  { pos: [-5, 19, -36], look: [0, 4, -4], p: 0.6 },
  { pos: [-3.8, 12, -16], look: [-0.4, 3, 12], p: 0.645, people: 0.8 },
  { pos: [-3.2, 6.8, 0], look: [0.4, 3, 18], p: 0.67, people: 1, stop: 'day26' },
  { pos: [-2.8, 6, 21], look: [-0.5, 3.8, 40], p: 0.69, people: 1 },
  { pos: [-3, 5.8, 46], look: [12, 3.6, 57], p: 0.695, people: 1 },
  // Along the front, with the arts center's steel going up ahead.
  { pos: [7, 4.4, 55.6], look: [22, 3.5, 56.4], p: 0.71, people: 0.4, near: true, stop: 'six26' },
  { pos: [27, 4.6, 56.8], look: [42, 4, 53], p: 0.76, people: 0, near: true },
  { pos: [40, 7.6, 58.6], look: [57, 4, 46], p: 0.8, stop: 'arts' },
  { pos: [56, 24, 88], look: [42, 1, 24], p: 0.86 },
  { pos: [66, 44, 110], look: [10, 0, -4], p: 1, people: 1, stop: 'summit27' },
];

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const size = (a: Vec3) => Math.hypot(...a);

export interface Shot { pos: Vec3; look: Vec3; p: number; people: number; near: number }

/** How far the picture changes from one shot to the next: as an angle, with going forward counted for less and building work as part of it. */
function change(a: Shot, b: Shot) {
  const [va, vb] = [sub(a.look, a.pos), sub(b.look, b.pos)];
  const [la, lb] = [size(va), size(vb)];
  const step = sub(b.pos, a.pos);
  const ahead = (step[0] * va[0] + step[1] * va[1] + step[2] * va[2]) / la;
  const aside = Math.sqrt(Math.max(0, size(step) ** 2 - ahead ** 2));
  const turn = Math.acos(Math.min(1, (va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2]) / (la * lb)));
  return Math.hypot((ahead * 0.62) / la, aside / la, turn, (built(b.p) - built(a.p)) * 22);
}

/** Screens of scroll for one unit of `change`. */
const PACE = 0.72;

function plan(keys: Key[]) {
  const shot = (k: Key): Shot => ({ pos: k.pos, look: k.look, p: k.p, people: k.people ?? 0, near: k.near ? 1 : 0 });
  const shots = keys.map(shot);
  const knots = [0];
  for (let i = 1; i < shots.length; i++) knots.push(knots[i - 1] + change(shots[i - 1], shots[i]));

  /** A smooth curve through one number of every key; `keep` never passes a key's value on the way (nothing is unbuilt). */
  const curve = (of: (s: Shot) => number, keep = false) => {
    const v = shots.map(of);
    const slope = v.map((_, i) => {
      if (!i || i === v.length - 1) return keep ? 0 : i ? (v[i] - v[i - 1]) / (knots[i] - knots[i - 1]) : (v[1] - v[0]) / knots[1];
      const [h0, h1] = [knots[i] - knots[i - 1], knots[i + 1] - knots[i]];
      const [d0, d1] = [(v[i] - v[i - 1]) / h0, (v[i + 1] - v[i]) / h1];
      if (!keep) return (d0 * h1 + d1 * h0) / (h0 + h1);
      return d0 * d1 <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1);
    });
    return (i: number, t: number) => {
      const h = knots[i + 1] - knots[i];
      const [a, b] = [t * t * (3 - 2 * t), t * (1 - t)];
      return v[i] * (1 - a) + v[i + 1] * a + h * b * (slope[i] * (1 - t) - slope[i + 1] * t);
    };
  };
  const xyz = (of: (s: Shot) => Vec3) => [0, 1, 2].map((n) => curve((s) => of(s)[n]));
  const [pos, look] = [xyz((s) => s.pos), xyz((s) => s.look)];
  const [p, people, near] = [curve((s) => s.p, true), curve((s) => s.people, true), curve((s) => s.near, true)];
  const along = (knot: number): Shot => {
    let i = 0;
    while (i < knots.length - 2 && knot > knots[i + 1]) i++;
    const t = clamp01((knot - knots[i]) / (knots[i + 1] - knots[i]));
    return { pos: pos.map((f) => f(i, t)) as Vec3, look: look.map((f) => f(i, t)) as Vec3, p: p(i, t), people: people(i, t), near: near(i, t) };
  };

  // Walk the curve in small steps and note how much the picture had changed by each.
  const N = 1600;
  const end = knots[knots.length - 1];
  const seen = [0];
  for (let n = 1, last = along(0); n <= N; n++) {
    const now = along((end * n) / N);
    seen.push(seen[n - 1] + change(last, now) * PACE);
    last = now;
  }
  const at = (knot: number) => {
    const n = Math.min(N - 1, Math.floor((knot / end) * N));
    return seen[n] + (seen[n + 1] - seen[n]) * ((knot / end) * N - n);
  };
  return {
    /** The whole route, in screens of scroll. */
    long: seen[N],
    stops: Object.fromEntries(keys.flatMap((k, i) => (k.stop ? [[k.stop, at(knots[i])]] : []))) as Record<string, number>,
    shot(screens: number) {
      const want = Math.max(0, Math.min(seen[N], screens));
      let [lo, hi] = [0, N];
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (seen[mid] <= want) lo = mid;
        else hi = mid;
      }
      return along((end * (lo + clamp01((want - seen[lo]) / (seen[hi] - seen[lo] || 1)))) / N);
    },
  };
}

export const TOUR = plan(KEYS);
/** Where each card of the page sits on the route, in screens of scroll. */
export const TOUR_STOPS = TOUR.stops;

/** The most the cursor turns the view, at either edge of the screen. */
export const GLANCE = (22 * Math.PI) / 180;

/** How far the cursor turns the view, for `x` from -1 (left edge) to 1: hardly at all around the middle. Only ever sideways, so it stays level. */
export const glance = (x: number) => x * (0.4 + 0.6 * x * x) * GLANCE;

/** Where a photo stands: its middle, the way it faces in degrees (0 is north, 90 west), and its size. */
export interface Place { x: number; y: number; z: number; turn: number; size: number }

const place = (x: number, y: number, z: number, turn: number, size = 1): Place => ({ x, y, z, turn, size });
/** On upright screens the photos stand right beside the way, one on each side in turn, at the height you fly;
 *  `aside` is how far off, one for each where the way bends toward them. */
const close = (stop: string, list: Place[], size: number, aside: number[]) => {
  const way = Array.from({ length: 120 }, (_, i) => TOUR.shot(TOUR_STOPS[stop] + i / 45));
  return list.map((q, i) => {
    const { pos, look } = way.reduce((a, b) => (Math.hypot(b.pos[0] - q.x, b.pos[2] - q.z) < Math.hypot(a.pos[0] - q.x, a.pos[2] - q.z) ? b : a));
    const back = Math.atan2(pos[0] - look[0], pos[2] - look[2]);
    const side = (i % 2 ? -1 : 1) * (aside[i] ?? aside[0]);
    return place(pos[0] + Math.cos(back) * side, pos[1] + 0.3, pos[2] - Math.sin(back) * side, (back * 180) / Math.PI - Math.sign(side) * 10, size);
  });
};

const GYM_ROW = [11, 8.4, 5.8, 3.2, 0.6].map((z, i) => place(GYM.x + (i % 2 ? -3.5 : 3.3), 2.5, z, i % 2 ? 24 : -24, 1.1));
const FRONT_ROW = [17, 22, 27, 32, 37, 42].map((x, i) => place(x, 3, i % 2 ? 51.8 : 60.8, i % 2 ? -66 : -114, 1.45));

/** The photos (or painted boards) of a stop, in the order of its list in models/pastSummits.ts; any more are only in its popup. */
export function places(narrow: boolean): Record<string, Place[]> {
  return {
    arrive25: [place(-9.2, 3, 45.6, -42, 1.3), place(-4.6, 3, 49.2, -56, 1.3), place(-10.2, 2.9, 38.6, -26, 1.25)],
    gym25: narrow ? close('gym25', GYM_ROW, 0.72, [1.32]) : GYM_ROW,
    show25: [-25.5, -30, -34.5, -39, -43.5].map((z) => place(-13.4, 3, z, -90, 1.4)),
    eaf: [-47.6, -52, -56.4, -60.8, -65.2].map((z, i) => place(-8 - Math.abs(i - 2) * 0.6, 2.9, z, -90 + (i - 2) * 5, 1.4)),
    day26: [place(-2.8, 3, 11, 168, 1.15), place(2.6, 3, 14, 188, 1.15), place(-2.4, 3, 17.6, 170, 1.15), place(3.2, 3, 20.6, 188, 1.15)],
    six26: narrow ? close('six26', FRONT_ROW, 0.95, [1.7, 1.7, 1.8, 3, 1.7, 2]) : FRONT_ROW,
  };
}
