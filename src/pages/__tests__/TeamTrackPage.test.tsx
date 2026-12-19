import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom';

const catalog = vi.hoisted(() => ({
  sessions: [] as { id: string; title: string; track: string; trackName?: string; time?: string; capacity?: number; enrolled?: number }[],
  source: 'bundle',
  configured: true,
  load: vi.fn(),
}));
vi.mock('../../models/sessions', () => ({ MOCK_SESSIONS: catalog.sessions }));
vi.mock('../../services/summitContent', async (orig) => ({
  // The real time parsing, for ordering a track's slots.
  toMinutes: (await orig<typeof import('../../services/summitContent')>()).toMinutes,
  contentSource: () => catalog.source,
  usesSharedBackend: () => catalog.configured,
  loadSummitContent: catalog.load,
  useSummitContent: () => 0,
}));

import TeamTrackPage from '../TeamTrackPage';

function Destination() {
  return <p>Opened track {useParams().id}</p>;
}
function open(key = 'cadathon') {
  return render(<MemoryRouter initialEntries={['/team/tracks/' + key]}><Routes>
    <Route path="/team/tracks/:key" element={<TeamTrackPage />} />
    <Route path="/sessions/:id" element={<Destination />} />
  </Routes></MemoryRouter>);
}

beforeEach(() => {
  catalog.sessions.splice(0);
  catalog.source = 'bundle';
  catalog.configured = true;
  catalog.load.mockReset().mockImplementation(async () => { catalog.source = 'database'; });
});

test('waits for live catalog data and forwards to its real track page', async () => {
  let finish!: () => void;
  catalog.load.mockImplementation(() => new Promise<void>((resolve) => { finish = resolve; }));
  open();
  expect(screen.getByRole('status')).toHaveTextContent('Opening track details');
  await act(async () => {
    catalog.source = 'database';
    catalog.sessions.push({ id: 'live-cad-id', title: 'CADathon', track: 'techverse' });
    finish();
  });
  expect(await screen.findByText('Opened track live-cad-id')).toBeInTheDocument();
});

test('a missing track has a retry action instead of a fabricated destination', async () => {
  open();
  expect(await screen.findByText(/Track details are not available/)).toBeInTheDocument();
  catalog.load.mockImplementation(async () => {
    catalog.source = 'database';
    catalog.sessions.push({ id: 'new-cad-id', title: 'CADathon', track: 'techverse' });
  });
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Opened track new-cad-id')).toBeInTheDocument();
});

test('two slots never ask which: Part 1 opens while it has seats', async () => {
  catalog.source = 'database';
  catalog.sessions.push(
    { id: 'part-2', title: 'Product Design (Part 2)', track: 'techverse', time: '11:00 AM', capacity: 20, enrolled: 3 },
    { id: 'part-1', title: 'Product Design (Part 1)', track: 'techverse', time: '9:30 AM', capacity: 20, enrolled: 19 },
  );
  open('product-design');
  expect(await screen.findByText('Opened track part-1')).toBeInTheDocument();
  expect(screen.queryByText(/Choose the track/)).not.toBeInTheDocument();
});

test('a full Part 1 opens Part 2', async () => {
  catalog.source = 'database';
  catalog.sessions.push(
    { id: 'part-1', title: 'Product Design (Part 1)', track: 'techverse', time: '9:30 AM', capacity: 20, enrolled: 20 },
    { id: 'part-2', title: 'Product Design (Part 2)', track: 'techverse', time: '11:00 AM', capacity: 20, enrolled: 3 },
  );
  open('product-design');
  expect(await screen.findByText('Opened track part-2')).toBeInTheDocument();
});

test('a link to the exact Parts someone leads picks among those only', async () => {
  catalog.source = 'database';
  catalog.sessions.push(
    { id: 'cad-1', title: 'CADathon (Part 1)', track: 'techverse', time: '9:30 AM', capacity: 20, enrolled: 0 },
    { id: 'cad-2', title: 'CADathon (Part 2)', track: 'techverse', time: '11:00 AM', capacity: 20, enrolled: 0 },
  );
  open(encodeURIComponent('session:cad-2'));
  expect(await screen.findByText('Opened track cad-2')).toBeInTheDocument();
});

test('bundled sample IDs never masquerade as live track destinations', async () => {
  catalog.configured = false;
  catalog.sessions.push({ id: 'sample-only', title: 'CADathon', track: 'techverse' });
  catalog.load.mockResolvedValue(undefined);
  open();
  expect(await screen.findByText(/Track details are not available/)).toBeInTheDocument();
  expect(screen.queryByText('Opened track sample-only')).not.toBeInTheDocument();
});
