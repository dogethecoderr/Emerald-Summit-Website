import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import ReturnAfterSignUp from '../ReturnAfterSignUp';
import { pendingPage, pendingReturn, rememberPage, rememberReturn } from '../../lib/returnAfterSignUp';

const gate = vi.hoisted(() => ({ ready: true }));
vi.mock('../../hooks/useRequireProfile', () => ({
  useRequireProfile: () => ({ ready: gate.ready, redirect: null, roleName: 'participant' }),
}));

function Where() {
  const { pathname, search, state } = useLocation();
  return <p data-testid="where">{pathname + search} {JSON.stringify(state)}</p>;
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="*" element={<Where />} />
      </Routes>
      <ReturnAfterSignUp />
    </MemoryRouter>,
  );
}

describe('back to the track after sign-up', () => {
  beforeEach(() => {
    localStorage.clear();
    gate.ready = true;
  });

  test('Home sends a set-up account back to the remembered track with Add to my day open', () => {
    rememberReturn('/?verse=techverse&session=s1', 's1', 'AI Playground');
    renderAt('/home');
    expect(screen.getByTestId('where').textContent).toBe('/?verse=techverse&session=s1 {"add":true}');
    // Only once.
    expect(pendingReturn()).toBeNull();
  });

  test('waits until sign-up is finished', () => {
    rememberReturn('/sessions/s1', 's1', 'AI Playground');
    gate.ready = false;
    renderAt('/home');
    expect(screen.getByTestId('where').textContent).toBe('/home null');
    expect(pendingReturn()?.sessionId).toBe('s1');
  });

  test('only from Home', () => {
    rememberReturn('/sessions/s1', 's1', 'AI Playground');
    renderAt('/profile');
    expect(screen.getByTestId('where').textContent).toBe('/profile null');
  });

  test('Home sends them back to a page they opened signed out, once', () => {
    rememberPage('/pick-tracks');
    renderAt('/home');
    expect(screen.getByTestId('where').textContent).toBe('/pick-tracks null');
    expect(pendingPage()).toBeNull();
  });

  test('a track they wanted to add comes before the page', () => {
    rememberPage('/pick-tracks');
    rememberReturn('/sessions/s1', 's1', 'AI Playground');
    renderAt('/home');
    expect(screen.getByTestId('where').textContent).toBe('/sessions/s1 {"add":true}');
  });

  test('the page is never another site, and a stale one is forgotten', () => {
    rememberPage('//evil.example/x');
    expect(pendingPage()).toBeNull();
    localStorage.setItem('es-return-page', JSON.stringify({ path: '/pick-tracks', at: Date.now() - 7 * 60 * 60 * 1000 }));
    expect(pendingPage()).toBeNull();
  });

  test('never another site, and forgets a stale one', () => {
    rememberReturn('//evil.example/x', 's1', 'x');
    expect(pendingReturn()).toBeNull();
    rememberReturn('/sessions/s1', 's1', 'AI Playground');
    const saved = JSON.parse(localStorage.getItem('es-return-after-sign-up')!);
    localStorage.setItem('es-return-after-sign-up', JSON.stringify({ ...saved, at: Date.now() - 7 * 60 * 60 * 1000 }));
    expect(pendingReturn()).toBeNull();
  });
});
