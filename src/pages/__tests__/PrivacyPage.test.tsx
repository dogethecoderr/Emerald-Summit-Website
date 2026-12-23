import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, test, vi } from 'vitest';
import PrivacyPage from '../PrivacyPage';
import { PRIVACY_DRAFT, PRIVACY_SECTIONS } from '../../models/privacy';

vi.mock('../../components/LandingNav', () => ({ default: () => null }));

test('a draft says so, stays out of search, and nothing links to it', () => {
  const { container } = render(<MemoryRouter><PrivacyPage /></MemoryRouter>);
  expect(screen.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeInTheDocument();
  expect(!!document.querySelector('meta[name="robots"][content*="noindex"]')).toBe(PRIVACY_DRAFT);
  expect(screen.queryByText(/Draft, not in effect/) != null).toBe(PRIVACY_DRAFT);
  expect(screen.queryByRole('link', { name: 'Privacy Policy' }) == null).toBe(PRIVACY_DRAFT);
  // Google Play is given /privacy#delete.
  expect(container.querySelector('#delete')).toBeInTheDocument();
  expect(new Set(PRIVACY_SECTIONS.map((s) => s.id)).size).toBe(PRIVACY_SECTIONS.length);
});
