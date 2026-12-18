import { afterEach, expect, it, vi } from 'vitest';
import { hashIs, jumpToAlert, onAlertLink } from './alertLink';

afterEach(() => {
  window.history.replaceState(null, '', '/');
  document.body.innerHTML = '';
});

it('puts the alert in the address without a popstate or hashchange', () => {
  window.history.replaceState({ key: 'abc' }, '', '/?region=x');
  const popstate = vi.fn();
  const hashchange = vi.fn();
  window.addEventListener('popstate', popstate);
  window.addEventListener('hashchange', hashchange);

  jumpToAlert('a1');

  expect(window.location.pathname + window.location.search).toBe('/?region=x');
  expect(hashIs('a1')).toBe(true);
  // React Router's state is kept
  expect(window.history.state).toEqual({ key: 'abc' });
  expect(popstate).not.toHaveBeenCalled();
  expect(hashchange).not.toHaveBeenCalled();
  window.removeEventListener('popstate', popstate);
  window.removeEventListener('hashchange', hashchange);
});

it('tells listeners and scrolls to the alert', () => {
  const el = document.createElement('div');
  el.id = 'a2';
  el.scrollIntoView = vi.fn();
  document.body.appendChild(el);
  const onLink = vi.fn();
  const off = onAlertLink(onLink);

  jumpToAlert('a2');
  expect(onLink).toHaveBeenCalledWith('a2');
  expect(el.scrollIntoView).toHaveBeenCalled();

  off();
  jumpToAlert('a2');
  expect(onLink).toHaveBeenCalledTimes(1);
});
