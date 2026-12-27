import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, test } from 'vitest';
import PastSummitsPreview from '../PastSummitsPreview';

test('picking a year swaps in that Summit, and the button opens the full page', () => {
  render(<MemoryRouter><PastSummitsPreview /></MemoryRouter>);
  expect(screen.getByText('April 19, 2025')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Summit ’26' }));
  expect(screen.getByRole('button', { name: 'Summit ’26' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText('March 7, 2026')).toBeInTheDocument();
  expect(screen.queryByText('April 19, 2025')).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Walk through the years/ })).toHaveAttribute('href', '/past-summits');
});

test('the campus names OpenStreetMap, as its license asks', () => {
  render(<MemoryRouter><PastSummitsPreview /></MemoryRouter>);
  expect(screen.getByRole('link', { name: 'OpenStreetMap contributors' })).toHaveAttribute('href', 'https://www.openstreetmap.org/copyright');
});
