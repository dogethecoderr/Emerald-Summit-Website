import { expect, test } from 'vitest';
import { skyTimeFor } from '../skyTime';

const at = (h: number, m = 0) => new Date(2027, 0, 23, h, m);

test('System follows the clock', () => {
  expect([0, 6, 7, 10, 11, 15, 16, 18, 19, 23].map((h) => skyTimeFor('system', at(h)))).toEqual([
    'night', 'night', 'morning', 'morning', 'day', 'day', 'evening', 'evening', 'night', 'night',
  ]);
  expect(skyTimeFor('system', at(18, 59))).toBe('evening');
});

test('Light is always morning and Dark always night', () => {
  for (const h of [3, 9, 13, 17, 22]) {
    expect(skyTimeFor('light', at(h))).toBe('morning');
    expect(skyTimeFor('dark', at(h))).toBe('night');
  }
});
