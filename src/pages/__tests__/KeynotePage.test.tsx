import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, test, vi } from 'vitest';
import KeynotePage from '../KeynotePage';
import { KEYNOTE, KEYNOTE_STORY, KEYNOTE_WORK } from '../../models/keynote';

vi.mock('../../components/LandingNav', () => ({ default: () => null }));

test('the keynote page has the speaker, the whole story, the flyer and a way to sign up', () => {
  render(<MemoryRouter><KeynotePage /></MemoryRouter>);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(KEYNOTE.name);
  for (const s of [...KEYNOTE_STORY, ...KEYNOTE_WORK]) expect(screen.getByText(s.text)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Open the keynote flyer/ })).toHaveAttribute('href', KEYNOTE.flyer);
  expect(screen.getAllByRole('link', { name: /Save your spot/ })[0]).toHaveAttribute('href', '/home');
});
