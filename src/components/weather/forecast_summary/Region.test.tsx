import { fireEvent, render, screen } from '@testing-library/react';
import {
  RouterProvider,
  createMemoryRouter,
  useLocation,
} from 'react-router-dom';
import { expect, it } from 'vitest';
import type { AlertProps } from '../../../interfaces/AlertProps';
import Region from './Region';

function CamsPage() {
  return <p>{JSON.stringify(useLocation().state)}</p>;
}

function open(path: string) {
  const grid = (
    <table>
      <Region
        isWeekend={[false]}
        region={{
          name: 'central_cascades',
          description: 'Central Cascades',
          locations: [],
        }}
        locations={[]}
        forecastsByLocation={{}}
        alertProps={{ foundAlerts: false } as AlertProps}
        showAqi={false}
      />
    </table>
  );
  const router = createMemoryRouter(
    [
      { path: '/', element: grid },
      { path: '/cams/:regionSlug', element: <CamsPage /> },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
}

it('opens the cameras as from the grid, so Places goes back to it', () => {
  open('/');
  fireEvent.click(screen.getByRole('link', { name: /Webcams for/ }));
  expect(screen.getByText('{"from":"home"}')).toBeInTheDocument();
});

it('from a one-region grid, opens the cameras without it', () => {
  open('/?region=central_cascades');
  fireEvent.click(screen.getByRole('link', { name: /Webcams for/ }));
  expect(screen.getByText('null')).toBeInTheDocument();
});
