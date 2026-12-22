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

it('shows where the page sits: Places, then the trail', () => {
  open();
  const nav = screen.getByRole('navigation', { name: 'Breadcrumb' });
  const links = [...nav.querySelectorAll('a')].map((a) => [
    a.textContent,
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
