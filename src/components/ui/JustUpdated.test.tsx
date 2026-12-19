// JustUpdated.test.tsx
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import JustUpdated, { JUST_UPDATED_MS } from './JustUpdated';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

it('stands out for a minute, then reads as plain text', () => {
  render(<JustUpdated at={Date.now() - 10_000}>Updated just now</JustUpdated>);
  const line = screen.getByText(/Updated just now/);
  expect(line).toHaveClass('just-updated');
  expect(line.textContent).toBe('✓ Updated just now');
  act(() => vi.advanceTimersByTime(JUST_UPDATED_MS - 11_000));
  expect(line).toHaveClass('just-updated');
  act(() => vi.advanceTimersByTime(2000));
  expect(line).not.toHaveClass('just-updated');
  expect(line.textContent).toBe('Updated just now');
});
