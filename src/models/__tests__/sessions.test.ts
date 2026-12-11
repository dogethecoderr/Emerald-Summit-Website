import { expect, test } from 'vitest';
import { SESSION_ROOMS_ENABLED, sessionPlace } from '../sessions';

test('lists show the room, or "Room TBD" for a track without one', () => {
  expect(SESSION_ROOMS_ENABLED).toBe(true);
  expect(sessionPlace({ location: 'F-130' })).toBe('F-130');
  expect(sessionPlace({ location: '' })).toBe('Room TBD');
  expect(sessionPlace({ location: '   ' })).toBe('Room TBD');
});
