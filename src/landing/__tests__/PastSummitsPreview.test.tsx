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
  expect(screen.getByRole('link', { name: /full story/ })).toHaveAttribute('href', '/past-summits');
});
