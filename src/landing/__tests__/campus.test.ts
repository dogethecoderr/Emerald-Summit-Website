// The 3D campus without a browser: what a renderer would be handed.
import { expect, test } from 'vitest';
import { school } from '../campus/school';
import { town } from '../campus/town';
import { Builder } from '../campus/builder';
import * as THREE from 'three';
import townMap from '../campus/townMap.json';
import letters from '../campus/letters.json';

test('the school has its signs, and only letters the sign font has', () => {
  const { signs, trees, beds, lamps } = school();
  const names = signs.map((s) => s.text);
  for (const name of ['EMERALD HIGH SCHOOL', 'GYMNASIUM', 'ADMINISTRATION', 'LIBRARY']) expect(names).toContain(name);
  const missing = [...names.join('').replace(/ /g, '')].filter((c) => !(c in letters.glyphs));
  expect(missing).toEqual([]);
  expect(Math.min(trees.length, beds.length, lamps.length)).toBeGreaterThan(5);
});

test('the streets and homes around it load, and everything on them has a place', () => {
  expect(townMap.homes.length).toBeGreaterThan(1000);
  const { trees, cars } = town();
  expect([...trees, ...cars].filter((t) => !Number.isFinite(t.x + t.z))).toEqual([]);
});

test('two walls in the same plane are set apart, so they cannot flicker', () => {
  const b = new Builder(1);
  b.box(0, 0, 0, 2, 2, 1, 0xffffff);
  b.box(1, 0, 0.5, 3, 1, 1, 0x222222);
  const { big } = b.meshes(new THREE.Material(), new THREE.Material());
  const at = big.geometry.getAttribute('position');
  const front = (from: number) => Math.max(...Array.from({ length: 24 }, (_, i) => at.getZ(from + i)));
  expect(front(0)).toBe(1);
  expect(front(24)).toBeGreaterThan(1.003);
  expect(front(24)).toBeLessThan(1.02);
});
