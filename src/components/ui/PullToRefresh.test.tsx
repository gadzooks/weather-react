// PullToRefresh.test.tsx
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { REFRESH_MAX_MS, REFRESH_MIN_MS } from '../../hooks/usePullToRefresh';
import { PullToRefresh } from './PullToRefresh';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const at = (clientX: number, clientY: number) => ({
  touches: [{ clientX, clientY }],
});

function setup(onRefresh: () => Promise<unknown>) {
  render(
    <PullToRefresh onRefresh={onRefresh}>
      <p>Content</p>
    </PullToRefresh>,
  );
  return screen.getByText('Content');
}

function pull(el: HTMLElement, dx: number, dy: number) {
  fireEvent.touchStart(el, at(100, 100));
  fireEvent.touchMove(el, at(100 + dx, 100 + dy));
}

const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

it('refreshes on letting go past the threshold, seen for a moment', async () => {
  const onRefresh = vi.fn(async () => {});
  const el = setup(onRefresh);
  pull(el, 0, 60);
  expect(screen.getByText('Pull to refresh')).toBeTruthy();
  fireEvent.touchMove(el, at(100, 260));
  expect(screen.getByText('Release to refresh')).toBeTruthy();
  expect(onRefresh).not.toHaveBeenCalled();

  fireEvent.touchEnd(el);
  expect(onRefresh).toHaveBeenCalledTimes(1);
  await pass(REFRESH_MIN_MS - 50);
  expect(screen.getByText('Updating…')).toBeTruthy();
  await pass(100);
  expect(screen.queryByText('Updating…')).toBeNull();
});

it('does nothing after a short pull or a sideways swipe', () => {
  const onRefresh = vi.fn(async () => {});
  const el = setup(onRefresh);
  pull(el, 0, 60);
  fireEvent.touchEnd(el);
  pull(el, 200, 50);
  fireEvent.touchMove(el, at(300, 400));
  expect(screen.getByRole('status').textContent).toBe('');
  fireEvent.touchEnd(el);
  expect(onRefresh).not.toHaveBeenCalled();
});

it('closes after a while when the refresh does not answer', async () => {
  const el = setup(() => new Promise(() => {}));
  pull(el, 0, 200);
  fireEvent.touchEnd(el);
  await pass(REFRESH_MAX_MS - 100);
  expect(screen.getByText('Updating…')).toBeTruthy();
  await pass(200);
  expect(screen.queryByText('Updating…')).toBeNull();
});

it('leaves a box inside the page alone until it is scrolled to its top', () => {
  const onRefresh = vi.fn(async () => {});
  const el = setup(onRefresh);
  el.scrollTop = 50;
  pull(el, 0, 200);
  fireEvent.touchEnd(el);
  expect(onRefresh).not.toHaveBeenCalled();
  el.scrollTop = 0;
  pull(el, 0, 200);
  fireEvent.touchEnd(el);
  expect(onRefresh).toHaveBeenCalledTimes(1);
});
