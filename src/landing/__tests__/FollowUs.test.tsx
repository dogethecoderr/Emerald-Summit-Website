import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { FollowUsCard } from '../FollowUs';

const scrollTo = (y: number) => act(() => {
  Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
  window.dispatchEvent(new Event('scroll'));
});
const card = () => screen.queryByRole('complementary', { name: 'Follow the Summit' });

test('the card comes in after a little scrolling, leaves at the top, and stays closed once closed', () => {
  render(<FollowUsCard />);
  expect(card()).toBeNull();
  scrollTo(300);
  expect(card()).toBeInTheDocument();
  scrollTo(0);
  expect(card()).toBeNull();
  scrollTo(300);
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  scrollTo(600);
  expect(card()).toBeNull();
  scrollTo(0);
});
