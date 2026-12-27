import { existsSync } from 'node:fs';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import PastSummitsPage from '../PastSummitsPage';
import { CHAPTERS, NEXT_STORY, STORIES, YEARS_TITLE } from '../../models/pastSummits';
import { SUMMIT_DATE_LABEL } from '../../models/summitFacts';
import { places, TOUR_STOPS } from '../../landing/campus/tour';
import { reducedMotion } from '../../components/verse/useCircleReveal';

vi.mock('../../components/LandingNav', () => ({ default: () => null }));
vi.mock('../../components/verse/useCircleReveal', async (load) => ({ ...(await load<object>()), reducedMotion: vi.fn(() => false) }));

const open = () => render(<MemoryRouter><PastSummitsPage /></MemoryRouter>);
// jsdom has no layout, so it leaves this out; the page asks it which photo is under a cursor that is still.
document.elementFromPoint = () => null;
afterEach(() => vi.mocked(reducedMotion).mockReturnValue(false));

test('goes through the years in order, with a place on the route for every card, and stays out of search', () => {
  const { container, unmount } = open();
  expect(screen.getByRole('heading', { level: 1, name: YEARS_TITLE })).toBeInTheDocument();
  expect(screen.getByText(/Experience the Summit over the years/)).toBeInTheDocument();
  for (const c of CHAPTERS) expect(screen.getByRole('heading', { name: c.title })).toBeInTheDocument();
  const marks = [...container.querySelectorAll<HTMLElement>('[data-campus-stop]')].map((m) => m.dataset.campusStop);
  expect(marks).toEqual(Object.keys(TOUR_STOPS));
  expect(document.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
  unmount();
  expect(document.querySelector('meta[name="robots"]')).toBeNull();
});

test('every stop with photos or boards has places for them on the route, on wide and upright screens', () => {
  const shown = CHAPTERS.filter((c) => c.photos || c.boards);
  for (const narrow of [false, true]) {
    const spots = places(narrow);
    expect(Object.keys(spots)).toEqual(shown.map((c) => c.stop));
    for (const c of shown) expect(spots[c.stop].length).toBeLessThanOrEqual((c.photos ?? c.boards!).length);
  }
});

test('the photos of a stop open large, play on into the next stop, and give focus back', async () => {
  open();
  const button = screen.getByRole('button', { name: 'Emerald Summit ’25: open 3 photos' });
  await userEvent.click(button);
  expect(screen.getByText('1 of 3')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
  await userEvent.keyboard('{ArrowRight}{ArrowRight}');
  expect(screen.getByRole('dialog', { name: 'Organizers and guests' })).toBeInTheDocument();
  // The bar running out is the timer.
  fireEvent.animationEnd(document.querySelector('.st__bars .is-on')!);
  expect(screen.getByRole('dialog', { name: 'Sabeer Bhatia takes the floor' })).toBeInTheDocument();
  await userEvent.keyboard('{ArrowLeft}');
  expect(screen.getByText('3 of 3')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  await waitFor(() => expect(button).toHaveFocus());
});

test('with reduced motion every photo is on the page itself, and opens at that photo', async () => {
  vi.mocked(reducedMotion).mockReturnValue(true);
  const { container } = open();
  expect(container.querySelectorAll('.ps-photos button')).toHaveLength(STORIES.flatMap((s) => s.slides).length);
  expect(container.querySelector('.ps-track')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: /What a gene does/ }));
  const popup = screen.getByRole('dialog', { name: 'What a gene does' });
  expect(within(popup).getByText('BioSphere')).toBeInTheDocument();
  expect(within(popup).getByText('2 of 12')).toBeInTheDocument();
});

test('a year in the side list goes to that year’s card', async () => {
  open();
  const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  await userEvent.click(within(screen.getByRole('navigation', { name: 'Jump to a year' })).getByRole('button', { name: '’26' }));
  expect(scrollTo).toHaveBeenCalled();
  expect(document.activeElement).toHaveAttribute('data-campus-stop', 'day26');
  scrollTo.mockRestore();
});

test('the story of what to expect waits on its last photo, where they can sign up', async () => {
  open();
  await userEvent.click(screen.getByRole('button', { name: /What to expect/ }));
  await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
  const last = screen.getByRole('dialog', { name: SUMMIT_DATE_LABEL });
  fireEvent.animationEnd(document.querySelector('.st__bars .is-on')!);
  expect(within(last).getByRole('link', { name: /Save your spot/ })).toHaveAttribute('href', '/home');
});

test('every photo is in public/, described, and used once', () => {
  const photos = [...STORIES, NEXT_STORY].flatMap((s) => s.slides.map((x) => x.photo));
  expect(photos.filter((p) => !existsSync(`public${p.src}`) || !p.alt)).toEqual([]);
  expect(new Set(photos.map((p) => p.src)).size).toBe(photos.length);
});
