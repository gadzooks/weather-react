// WelcomePage.test.tsx: the landing page for first visits.

import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import WelcomePage from './WelcomePage';

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/welcome']}>
      <WelcomePage />
    </MemoryRouter>,
  );

describe('WelcomePage', () => {
  it('leads with the question the app answers, and names itself', () => {
    renderPage();
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Where and when to go outside this week',
      }),
    );
    expect(document.title).toMatch(/^Welcome/);
  });

  it('shows the main features, each with a described screenshot', () => {
    renderPage();
    for (const name of [
      'The whole week at a glance',
      'The next 24 hours, in detail',
      'Live webcams and pass reports',
      'Weather alerts you won’t miss',
    ]) {
      expect(screen.getByRole('heading', { level: 2, name }));
    }
    const shots = screen.getAllByRole('img');
    expect(shots).toHaveLength(4);
    for (const shot of shots) {
      expect(shot.getAttribute('alt')?.length).toBeGreaterThan(30);
    }
  });

  it('starts on the grid or Near me', () => {
    renderPage();
    const forecast = screen.getAllByRole('link', { name: 'See the forecast' });
    expect(forecast[0]).toHaveAttribute('href', '/');
    const nearMe = screen.getAllByRole('link', { name: 'Forecast where I am' });
    expect(nearMe[0]).toHaveAttribute('href', '/near-me');
  });

  it('says nothing about members-only features', () => {
    const { container } = renderPage();
    expect(container.textContent).not.toMatch(/trip report|avalanche/i);
  });
});
