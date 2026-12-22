import { render, screen } from '@testing-library/react';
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

test('a highlight opens its photos and steps through them', async () => {
  render(<MemoryRouter><PastSummitsPage /></MemoryRouter>);
  await userEvent.click(screen.getByRole('button', { name: 'Projects: 3 photos' }));
  expect(screen.getByText('1 of 3')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Previous photo' }));
  expect(screen.getByText('3 of 3')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByText('3 of 3')).toBeNull();
});
