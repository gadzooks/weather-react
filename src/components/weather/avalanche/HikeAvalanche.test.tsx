import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { AvalancheZone, TrailRating } from '../../../utils/avalanche';
import { HikeAvalancheReasons } from './HikeAvalanche';

const zone: AvalancheZone = {
  id: 3028,
  name: 'Snoqualmie Pass',
  dangerLevel: 3,
  travelAdvice: '',
  link: 'https://nwac.us/avalanche-forecast/#/snoqualmie-pass',
  offSeason: false,
  start: '',
  end: '',
  polygons: [],
};

const rating: TrailRating = {
  trail: {
    slug: 'snow-lake',
    name: 'Snow Lake',
    lat: 47.445,
    lon: -121.423,
    topFt: 4400,
    gainFt: 1800,
  },
  zone,
  dayWord: 'today',
  day: 'Thursday',
  nextDay: 'Friday',
  startFt: 2600,
  topFt: 4400,
  bands: [],
  belowBands: false,
  level: 3,
  problems: [],
};

const show = (r: TrailRating) =>
  render(
    <MemoryRouter>
      <HikeAvalancheReasons
        rating={{ kind: 'rated', worst: r, trails: [r], multiple: false }}
        reportId='trip_report-2026-12-24.1'
      />
    </MemoryRouter>,
  );

describe('HikeAvalancheReasons', () => {
  it('says it is for information only', () => {
    show(rating);
    expect(
      screen.getByText(/^For information only, not a safety tool/),
    ).toBeInTheDocument();
  });

  it('credits the map data when it shows slopes from it', () => {
    show({
      ...rating,
      slopes: {
        along: ['Snow Lake Trail'],
        lengthMi: 3.6,
        faces: ['S', 'SW'],
        startFt: [3564, 6232],
        crossesMi: 0,
      },
    });
    expect(screen.getByText(/^Slopes:/).parentElement).toHaveTextContent(
      'Open steep S–SW slopes rise above this route',
    );
    expect(
      screen.getByText(/© OpenStreetMap contributors and USDA Forest Service/),
    ).toBeInTheDocument();
  });

  it('no credit without slopes', () => {
    show(rating);
    expect(screen.queryByText(/OpenStreetMap/)).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'How this is worked out ›' }),
    ).toBeInTheDocument();
  });
});
