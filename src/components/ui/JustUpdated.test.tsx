// JustUpdated.test.tsx
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import JustUpdated, { JUST_UPDATED_MS, VANISH_MS } from './JustUpdated';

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

it('with vanish, shows for a few seconds and then is gone', () => {
  render(
    <JustUpdated at={Date.now() - 1000} vanish>
      Updated just now
    </JustUpdated>,
  );
  const line = screen.getByText(/Updated just now/);
  expect(line).toHaveClass('just-updated');
  expect(line.textContent).toBe('✓ Updated just now');
  act(() => vi.advanceTimersByTime(VANISH_MS - 1500));
  expect(screen.getByText(/Updated just now/)).toBeInTheDocument();
  act(() => vi.advanceTimersByTime(1000));
  expect(screen.queryByText(/Updated just now/)).toBeNull();
});

it('with vanish, shows nothing for an older update', () => {
  render(
    <JustUpdated at={Date.now() - VANISH_MS - 1} vanish>
      Updated 1 min ago
    </JustUpdated>,
  );
  expect(screen.queryByText(/Updated/)).toBeNull();
});
