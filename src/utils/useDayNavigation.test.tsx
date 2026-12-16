import { act, fireEvent, render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import {
  createMemoryRouter,
  RouterProvider,
  useParams,
} from 'react-router-dom';
import {
  FROM_HOME,
  useFromHomeState,
  useDayNavigation,
  usePageNavigation,
  usePageSwipe,
} from './useDayNavigation';

const DATES = ['2026-12-15', '2026-12-16', '2026-12-17'];
let nav: ReturnType<typeof useDayNavigation>;

function DayPage() {
  const { date } = useParams();
  nav = useDayNavigation(DATES, date, (d) => `/${d}`);
  return <p>{date}</p>;
}

function setup(initialState?: unknown) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <p>home</p> },
      { path: '/:date', element: <DayPage /> },
    ],
    {
      initialEntries: ['/', { pathname: '/2026-12-15', state: initialState }],
      initialIndex: 1,
    },
  );
  render(<RouterProvider router={router} />);
  return router;
}

it('knows the neighbouring days', () => {
  setup();
  expect(nav.prevDate).toBeNull();
  expect(nav.nextDate).toBe('2026-12-16');
});

it('changes day without adding history, and keeps where you came from', async () => {
  const router = setup(FROM_HOME.state);
  await act(async () => nav.goToDay(nav.nextDate));
  expect(router.state.location.pathname).toBe('/2026-12-16');
  expect(router.state.location.state).toEqual({ from: 'home', dir: 'next' });
  expect(nav.dir).toBe('next');

  // Home goes back to the grid, the entry before the day page
  await act(async () => nav.goHome());
  expect(router.state.location.pathname).toBe('/');
  expect(router.state.historyAction).toBe('POP');
});

it('goes to the home page when not opened from it', async () => {
  const router = setup();
  await act(async () => nav.goHome());
  expect(router.state.location.pathname).toBe('/');
  expect(router.state.historyAction).toBe('PUSH');
});

it('on a one-region grid, links do not count as from home', async () => {
  let fromState: unknown = 'unset';
  function Grid() {
    fromState = useFromHomeState();
    return <p>grid</p>;
  }
  const router = createMemoryRouter([{ path: '/', element: <Grid /> }], {
    initialEntries: ['/?region=cascades'],
  });
  render(<RouterProvider router={router} />);
  expect(fromState).toBeUndefined();
  await act(async () => router.navigate('/'));
  expect(fromState).toEqual(FROM_HOME);
});

it('Home from a page opened on a one-region grid opens the full grid', async () => {
  const router = createMemoryRouter(
    [
      { path: '/', element: <p>home</p> },
      { path: '/:date', element: <DayPage /> },
    ],
    {
      initialEntries: ['/', '/?region=cascades', '/2026-12-15'],
      initialIndex: 2,
    },
  );
  render(<RouterProvider router={router} />);
  await act(async () => nav.goHome());
  expect(router.state.location.pathname).toBe('/');
  expect(router.state.location.search).toBe('');
  expect(router.state.historyAction).toBe('PUSH');
});

it('steps through any ordered list, e.g. locations, by position', async () => {
  const SLUGS = ['seattle', 'leavenworth', 'mazama'];
  let loc: ReturnType<typeof usePageNavigation>;
  function LocationPage() {
    const { slug } = useParams();
    loc = usePageNavigation(SLUGS, slug, (s) => `/location/${s}`);
    return <p>{slug}</p>;
  }
  const router = createMemoryRouter(
    [{ path: '/location/:slug', element: <LocationPage /> }],
    { initialEntries: ['/location/leavenworth'] },
  );
  render(<RouterProvider router={router} />);
  expect(loc!.prev).toBe('seattle');
  expect(loc!.next).toBe('mazama');

  // 'mazama' < 'leavenworth' alphabetically, but it comes next in the list
  await act(async () => loc.goTo(loc.next));
  expect(router.state.location.pathname).toBe('/location/mazama');
  expect(loc!.dir).toBe('next');
  expect(router.state.historyAction).toBe('REPLACE');
});

function SwipeArea({ onNext }: { onNext: () => void }) {
  const { swipe } = usePageSwipe({
    hasPrev: false,
    hasNext: true,
    onPrev: () => {},
    onNext,
  });
  return (
    <div
      onTouchStart={swipe.onTouchStart}
      onTouchMove={swipe.onTouchMove}
      onTouchEnd={swipe.onTouchEnd}
    >
      <button type='button'>row</button>
      <input aria-label='slider' />
    </div>
  );
}

function swipeLeft(el: Element) {
  fireEvent.touchStart(el, { touches: [{ clientX: 300, clientY: 100 }] });
  fireEvent.touchMove(el, { touches: [{ clientX: 150, clientY: 105 }] });
  fireEvent.touchEnd(el, { touches: [] });
}

it('swipes even when the finger starts on a row or button', () => {
  const onNext = vi.fn();
  const { getByRole } = render(<SwipeArea onNext={onNext} />);
  swipeLeft(getByRole('button'));
  expect(onNext).toHaveBeenCalledTimes(1);
});

it('leaves form controls their own gestures', () => {
  const onNext = vi.fn();
  const { getByLabelText } = render(<SwipeArea onNext={onNext} />);
  swipeLeft(getByLabelText('slider'));
  expect(onNext).not.toHaveBeenCalled();
});

it('does not re-render the page for a tap, only for a sideways drag', () => {
  const onNext = vi.fn();
  let areaRenders = 0;
  function CountingArea() {
    areaRenders += 1;
    const { swipe } = usePageSwipe({
      hasPrev: false,
      hasNext: true,
      onPrev: () => {},
      onNext,
    });
    return (
      <div
        onTouchStart={swipe.onTouchStart}
        onTouchMove={swipe.onTouchMove}
        onTouchEnd={swipe.onTouchEnd}
      >
        <button type='button'>row</button>
      </div>
    );
  }
  const { getByRole } = render(<CountingArea />);
  const row = getByRole('button');
  const before = areaRenders;

  // A tap, with the small jitter a finger makes
  fireEvent.touchStart(row, { touches: [{ clientX: 100, clientY: 100 }] });
  fireEvent.touchMove(row, { touches: [{ clientX: 102, clientY: 101 }] });
  fireEvent.touchEnd(row, { touches: [] });
  expect(areaRenders).toBe(before);
  expect(onNext).not.toHaveBeenCalled();

  // A swipe re-renders (the content follows the finger) and steps
  swipeLeft(row);
  expect(areaRenders).toBeGreaterThan(before);
  expect(onNext).toHaveBeenCalledTimes(1);
});
