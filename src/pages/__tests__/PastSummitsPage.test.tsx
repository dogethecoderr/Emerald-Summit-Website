import { existsSync } from 'node:fs';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { expect, test, vi } from 'vitest';
import PastSummitsPage from '../PastSummitsPage';
import { CAMPUS_STORY } from '../../models/pastSummits';
import { CAMPUS_STOPS } from '../../landing/campusScene';

vi.mock('../../components/LandingNav', () => ({ default: () => null }));

test('tells the story in order, with a scene stop for every card, and stays out of search', () => {
  const { container, unmount } = render(<MemoryRouter><PastSummitsPage /></MemoryRouter>);
  for (const s of CAMPUS_STORY) expect(screen.getByRole('heading', { name: s.title })).toBeInTheDocument();
  const marks = [...container.querySelectorAll<HTMLElement>('[data-campus-stop]')].map((m) => m.dataset.campusStop);
  expect(marks).toEqual(Object.keys(CAMPUS_STOPS));
  expect(document.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
  unmount();
  expect(document.querySelector('meta[name="robots"]')).toBeNull();
});

test('a story plays through its photos, on into the next story, and gives focus back', async () => {
  render(<MemoryRouter><PastSummitsPage /></MemoryRouter>);
  const cover = screen.getByRole('button', { name: 'Doors open: story with 3 photos' });
  await userEvent.click(cover);
  expect(screen.getByText('1 of 3')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
  await userEvent.keyboard('{ArrowRight}{ArrowRight}');
  expect(screen.getByRole('dialog', { name: 'The whole crew' })).toBeInTheDocument();
  // The bar running out is the timer.
  fireEvent.animationEnd(document.querySelector('.st__bars .is-on')!);
  expect(screen.getByRole('dialog', { name: 'The gym fills up' })).toBeInTheDocument();
  await userEvent.keyboard('{ArrowLeft}');
  expect(screen.getByText('3 of 3')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  await waitFor(() => expect(cover).toHaveFocus());
});

test('the visitor’s story waits on its last photo, where they can sign up', async () => {
  render(<MemoryRouter><PastSummitsPage /></MemoryRouter>);
  await userEvent.click(screen.getByRole('button', { name: /See your Summit story/ }));
  await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
  const last = screen.getByRole('dialog', { name: 'This seat is open' });
  fireEvent.animationEnd(document.querySelector('.st__bars .is-on')!);
  expect(within(last).getByRole('link', { name: /Save your spot/ })).toHaveAttribute('href', '/home');
});

test('every photo in a story is in public/, and described', () => {
  const photos = CAMPUS_STORY.flatMap((c) => c.summit?.stories ?? []).flatMap((s) => s.slides.map((x) => x.photo));
  expect(photos.filter((p) => !existsSync(`public${p.src}`) || !p.alt)).toEqual([]);
});
