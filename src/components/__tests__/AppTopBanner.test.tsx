import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const device = vi.hoisted(() => ({ platform: 'other' as 'ios' | 'android' | 'other' }));
vi.mock('../../lib/device', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../lib/device')>(),
  currentPlatform: () => device.platform,
}));

// Each test loads the bar and every icon again, which passes the usual 5 seconds on a busy computer.
vi.setConfig({ testTimeout: 20_000 });

const open = async (path = '/') => {
  // A fresh copy each time, so nothing closed in one test leaks into the next.
  vi.resetModules();
  const { default: AppTopBanner } = await import('../AppTopBanner');
  return render(<MemoryRouter initialEntries={[path]}><AppTopBanner /></MemoryRouter>);
};

beforeEach(() => {
  sessionStorage.clear();
  device.platform = 'other';
});

describe('AppTopBanner', () => {
  test('an iPhone goes straight to the App Store', async () => {
    device.platform = 'ios';
    await open();
    expect(screen.getByRole('link', { name: 'Download' })).toHaveAttribute('href', expect.stringContaining('apps.apple.com'));
  });

  test('a computer goes to the app page', async () => {
    await open();
    expect(screen.getByText(/Download it free on iPhone and iPad/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Get the app' })).toHaveAttribute('href', '/app');
  });

  test('an Android phone hears that Android is on its way', async () => {
    device.platform = 'android';
    await open();
    expect(screen.getByText(/Android soon/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'See it' })).toHaveAttribute('href', '/app');
  });

  test('the X closes it for the visit, and it is back on the next one', async () => {
    const first = await open();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByText(/app is here/)).not.toBeInTheDocument();
    first.unmount();

    const samePage = await open('/lineup');
    expect(samePage.container).toBeEmptyDOMElement();
    samePage.unmount();

    sessionStorage.clear();
    await open();
    expect(screen.getByText(/app is here/)).toBeInTheDocument();
  });

  test('the app page has no bar of its own', async () => {
    const { container } = await open('/app');
    expect(container).toBeEmptyDOMElement();
  });
});
