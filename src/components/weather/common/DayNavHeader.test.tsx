import { fireEvent, render, screen } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import DayNavHeader from './DayNavHeader';

function open(state?: { from: string }) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <p>The grid</p> },
      {
        path: '/location/:slug',
        element: (
          <DayNavHeader
            title='Stevens Pass'
            prevLabel={null}
            nextLabel={null}
            onPrev={() => {}}
            onNext={() => {}}
            trail={[{ label: 'Central Cascades', to: '/?region=central' }]}
          />
        ),
      },
    ],
    {
      initialEntries: ['/', { pathname: '/location/stevens-pass', state }],
      initialIndex: 1,
    },
  );
  render(<RouterProvider router={router} />);
  return router;
}

it('shows where the page sits: Places (a home icon), then the trail', () => {
  open();
  const nav = screen.getByRole('navigation', { name: 'Breadcrumb' });
  const links = [...nav.querySelectorAll('a')].map((a) => [
    a.getAttribute('aria-label') ?? a.textContent,
    a.getAttribute('href'),
  ]);
  expect(links).toEqual([
    ['Places', '/'],
    ['Central Cascades', '/?region=central'],
  ]);
});

it('goes back to the grid from Places when you came from it', () => {
  const router = open({ from: 'home' });
  fireEvent.click(screen.getByRole('link', { name: 'Places' }));
  expect(router.state.historyAction).toBe('POP');
  expect(screen.getByText('The grid')).toBeInTheDocument();
});

it('with trailAsTitle, the trail is the title, Places a home icon', () => {
  const router = createMemoryRouter(
    [
      {
        path: '/location/:slug/:date',
        element: (
          <DayNavHeader
            trailAsTitle
            subtitle='Thu, Dec 24'
            prevLabel={null}
            nextLabel={null}
            onPrev={() => {}}
            onNext={() => {}}
            trail={[
              { label: 'Cities', to: '/?region=cities' },
              { label: 'Bonney Lake', to: '/location/bonney-lake' },
            ]}
          />
        ),
      },
    ],
    { initialEntries: ['/location/bonney-lake/2026-12-24'] },
  );
  render(<RouterProvider router={router} />);
  const navs = screen.getAllByRole('navigation', { name: 'Breadcrumb' });
  expect(navs).toHaveLength(1);
  const links = [...navs[0].querySelectorAll('a')].map((a) => [
    a.getAttribute('aria-label') ?? a.textContent,
    a.getAttribute('href'),
  ]);
  expect(links).toEqual([
    ['Places', '/'],
    ['Cities', '/?region=cities'],
    ['Bonney Lake', '/location/bonney-lake'],
  ]);
  expect(screen.getByRole('link', { name: 'Places' }).textContent).toBe('');
  expect(screen.getByText('Thu, Dec 24')).toBeInTheDocument();
});
