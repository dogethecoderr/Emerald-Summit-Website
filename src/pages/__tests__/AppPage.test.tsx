import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { existsSync } from 'node:fs';
import { ThemeProvider } from '../../context/ThemeContext';
import { APP_FILM, APP_WORLDS, clipPoster, clipSrc, clipStill } from '../../models/app';
import AppPage from '../AppPage';

vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});

const open = () => render(<MemoryRouter><ThemeProvider><AppPage /></ThemeProvider></MemoryRouter>);

describe('AppPage', () => {
  test('links to the App Store at the top and the bottom, and says Google Play is on its way', () => {
    open();
    const badges = screen.getAllByRole('link', { name: 'Download on the App Store' });
    expect(badges).toHaveLength(2);
    badges.forEach((b) => expect(b).toHaveAttribute('href', 'https://apps.apple.com/us/app/emerald-summit/id6851386344'));
    expect(screen.queryByRole('link', { name: /Google Play/ })).not.toBeInTheDocument();
    expect(screen.getAllByText(/Coming soon to/)).toHaveLength(2);
  });

  test('tapping a discipline opens that one in the phone', async () => {
    open();
    expect(screen.getByLabelText('TechVerse opening in the app')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'CivicVerse' }));
    expect(screen.getByLabelText('CivicVerse opening in the app')).toHaveAttribute('src', '/app-media/civicverse.mp4');
    expect(screen.getByRole('button', { name: 'CivicVerse' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('every recording, photo and the video it names is in public/', () => {
    const files = [
      ...['hero', 'pass', 'lock', 'day', ...APP_WORLDS.map((w) => w.id)].flatMap((n) => [clipSrc(n), clipPoster(n)]),
      ...APP_WORLDS.flatMap((w) => [w.photo, clipStill(w.id)]),
      APP_FILM.src, APP_FILM.poster, '/app-media/share.jpg', '/app-media/crowd.jpg', '/app-media/letters.jpg',
    ];
    expect(files.filter((f) => !existsSync(`public${f}`))).toEqual([]);
  });
});
