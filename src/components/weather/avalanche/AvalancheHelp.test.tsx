import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AvalancheHelp, { AVALANCHE_HELP_PATH } from './AvalancheHelp';

describe('AvalancheHelp', () => {
  it('explains the rating, slope directions included, and names itself', () => {
    render(
      <MemoryRouter initialEntries={[AVALANCHE_HELP_PATH]}>
        <AvalancheHelp />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'How we rate avalanche danger on a hike',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Which way the slopes face' }),
    ).toBeInTheDocument();
    // The danger scale, 1 to 5
    expect(screen.getByText('5 Extreme')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Places' })).toBeInTheDocument();
    // Credit for the slope data
    expect(
      screen.getByRole('link', { name: 'OpenStreetMap contributors' }),
    ).toHaveAttribute('href', 'https://www.openstreetmap.org/copyright');
    expect(screen.getByText(/USDA Forest Service/)).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Use at your own risk' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/we accept no liability/)).toBeInTheDocument();
    expect(document.title).toBe('Avalanche danger on a hike · Weather');
  });
});
