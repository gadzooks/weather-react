import { act, render } from '@testing-library/react';
import { expect, it } from 'vitest';
import {
  createMemoryRouter,
  RouterProvider,
  useParams,
} from 'react-router-dom';
import { FROM_HOME, useDayNavigation } from './useDayNavigation';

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
