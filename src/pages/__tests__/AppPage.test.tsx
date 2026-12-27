import { describe, expect, test, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { existsSync } from 'node:fs';
import { ThemeProvider } from '../../context/ThemeContext';
import { APP_FILM, APP_WORLDS, clipPoster, clipSrc, clipStill, filmPoster, filmSrc } from '../../models/app';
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

  test('the TechVerse video is there before anyone taps, and each one hands over to the next until someone does', async () => {
    open();
    const first = screen.getByLabelText(/^The TechVerse video/);
    expect(first).toHaveAttribute('src', '/app-media/techverse-film.mp4');
    fireEvent.ended(first);
    const second = screen.getByLabelText(/^The VentureVerse video/);
    expect(screen.getByRole('button', { name: 'VentureVerse' })).toHaveAttribute('aria-pressed', 'true');

    // Pausing it is enough to stay on this one.
    await userEvent.click(screen.getByRole('button', { name: /^(Play|Pause) the VentureVerse video/ }));
    fireEvent.ended(second);
    expect(screen.getByLabelText(/^The VentureVerse video/)).toBe(second);

    // Tapping the one already open plays it from the start.
    await userEvent.click(screen.getByRole('button', { name: 'VentureVerse' }));
    expect(screen.getByLabelText(/^The VentureVerse video/)).not.toBe(second);
  });

  test('picking a discipline plays its video, quiet until asked', async () => {
    open();

    await userEvent.click(screen.getByRole('button', { name: 'NovaSphere' }));
    const film = screen.getByLabelText<HTMLVideoElement>(/^The NovaSphere video/);
    expect(film).toHaveAttribute('src', '/app-media/novasphere-film.mp4');
    expect(film.muted).toBe(true);
    expect(document.querySelectorAll('.ap-worlds__film')).toHaveLength(1);

    // Turning the sound on carries over to the next pick.
    await userEvent.click(screen.getByRole('button', { name: 'Turn the sound on' }));
    expect(film.muted).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'ImagineX' }));
    expect(screen.getByLabelText<HTMLVideoElement>(/^The ImagineX video/).muted).toBe(false);
  });

  test('the phone makes way for photos of the picked discipline', async () => {
    open();
    await userEvent.click(screen.getByRole('button', { name: 'BioSphere' }));
    const stage = document.querySelector('.ap-stage')!;
    const photos = APP_WORLDS[2].photos.flat();
    expect(stage.querySelectorAll('.ap-stage__photos img')).toHaveLength(photos.length);
    // Beside the phone, not on its screen.
    expect(stage.querySelector('.ap-phone img')).toBeNull();
    expect(stage).not.toHaveAttribute('data-photos');

    fireEvent.ended(screen.getByLabelText('BioSphere opening in the app'));
    expect(stage).toHaveAttribute('data-photos');
    expect(screen.getByAltText(photos[0].alt).closest('.ap-stage__page')).toHaveAttribute('data-on');
    await userEvent.click(screen.getByRole('button', { name: 'Pause the photos' }));
    expect(screen.getByRole('button', { name: 'Play the photos' })).toBeInTheDocument();
  });

  test('every video opens full screen, even where the browser never answers', async () => {
    // As in a preview window inside another app.
    const ask = vi.fn(() => new Promise<void>(() => {}));
    HTMLElement.prototype.requestFullscreen = ask;
    open();
    await userEvent.click(screen.getByRole('button', { name: 'NovaSphere' }));
    const videos = [...document.querySelectorAll('video')];
    const buttons = screen.getAllByRole('button', { name: /full screen$/i });
    expect(buttons).toHaveLength(videos.length);
    for (const [i, button] of buttons.entries()) {
      await userEvent.click(button);
      const viewer = screen.getByRole('dialog');
      expect(viewer.querySelector('video')).toHaveAttribute('src', videos[i].getAttribute('src'));
      await userEvent.click(screen.getByRole('button', { name: 'Close the video' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      await waitFor(() => expect(button).toHaveFocus());
    }
    expect(ask).toHaveBeenCalledTimes(videos.length);
    // @ts-expect-error jsdom has none of its own
    delete HTMLElement.prototype.requestFullscreen;
  });

  test('every recording, photo and the video it names is in public/', () => {
    const files = [
      ...['hero', 'pass', 'lock', 'day', ...APP_WORLDS.map((w) => w.id)].flatMap((n) => [clipSrc(n), clipPoster(n)]),
      ...APP_WORLDS.flatMap((w) => [clipStill(w.id), filmSrc(w.id), filmPoster(w.id), ...w.photos.flat().map((p) => p.src)]),
      APP_FILM.src, APP_FILM.poster, '/app-media/share.jpg', '/app-media/crowd.jpg', '/app-media/letters.jpg',
    ];
    expect(files.filter((f) => !existsSync(`public${f}`))).toEqual([]);
  });
});
