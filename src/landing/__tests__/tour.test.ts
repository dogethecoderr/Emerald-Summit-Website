// The route of the "EAF over the years" page: what people complained about once must not come back.
import { expect, test } from 'vitest';
import { glance, GLANCE, GYM, TOUR, TOUR_STOPS, type Shot } from '../campus/tour';

const STEP = 0.05;
const shots = Array.from({ length: Math.floor(TOUR.long / STEP) + 1 }, (_, i) => TOUR.shot(i * STEP));
const pairs = shots.slice(1).map((b, i): [Shot, Shot] => [shots[i], b]);
const way = ({ pos, look }: Shot) => {
  const d = look.map((v, i) => v - pos[i]);
  const long = Math.hypot(...d);
  return d.map((v) => v / long);
};

test('the page is a comfortable length, and its cards come one at a time', () => {
  expect(TOUR.long).toBeLessThan(20);
  const at = Object.values(TOUR_STOPS);
  const gaps = at.slice(1).map((v, i) => v - at[i]);
  expect(Math.min(...gaps)).toBeGreaterThan(0.85);
  expect(Math.max(...gaps)).toBeLessThan(2.7);
  expect(at[at.length - 1]).toBeCloseTo(TOUR.long);
});

test('it never swings round suddenly, and never looks steeply up or down', () => {
  const turns = pairs.map(([a, b]) => (Math.acos(Math.min(1, way(a).reduce((s, v, i) => s + v * way(b)[i], 0))) * 180) / Math.PI);
  expect(Math.max(...turns)).toBeLessThan(5);
  expect(Math.max(...shots.map((s) => Math.abs(way(s)[1])))).toBeLessThan(0.5);
});

test('the cursor turns the view gently around the middle and furthest at the edges, the same both ways', () => {
  expect(glance(0)).toBe(0);
  expect(glance(1)).toBeCloseTo(GLANCE);
  expect(glance(-1)).toBeCloseTo(-GLANCE);
  expect(glance(0.3)).toBeLessThan(GLANCE * 0.15);
  const steps = Array.from({ length: 21 }, (_, i) => glance(-1 + i / 10));
  expect(steps).toEqual([...steps].sort((a, b) => a - b));
});

test('building work only goes forward, and is spread over the scroll', () => {
  const steps = pairs.map(([a, b]) => b.p - a.p);
  expect(Math.min(...steps)).toBeGreaterThanOrEqual(-1e-9);
  // Screens of scroll in which each part goes up.
  const during = (from: number, to: number) => shots.filter((s) => s.p > from && s.p < to).length * STEP;
  expect([during(0.02, 0.19) > 1.8, during(0.38, 0.53) > 1.8, during(0.7, 0.83) > 1.4]).toEqual([true, true, true]);
});

test('it goes into and out of the gym through the glass, not the wall', () => {
  const crossing = (z: number) => pairs.find(([a, b]) => a.pos[2] > z && b.pos[2] <= z)![1].pos;
  for (const [z, hole] of [[GYM.z, GYM.in], [GYM.z - GYM.depth, GYM.out]] as const) {
    const [x, y] = crossing(z);
    expect(x).toBeGreaterThan(hole.x0 + 0.8);
    expect(x).toBeLessThan(hole.x1 - 0.8);
    expect(y).toBeGreaterThan(hole.y0 + 0.8);
    expect(y).toBeLessThan(hole.y1 - 0.8);
  }
});
