import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { checkForUpdatesOnReturn, UPDATE_CHECK_MS } from './appUpdates';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

it('checks for a new version on return, at most once an hour', () => {
  const update = vi.fn().mockResolvedValue(undefined);
  const comeBack = () => document.dispatchEvent(new Event('visibilitychange'));
  checkForUpdatesOnReturn({ update });

  comeBack();
  expect(update).not.toHaveBeenCalled();
  vi.advanceTimersByTime(UPDATE_CHECK_MS);
  comeBack();
  comeBack();
  expect(update).toHaveBeenCalledTimes(1);
});
