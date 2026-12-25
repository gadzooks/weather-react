import type { ReactElement } from 'react';
import {
  render as renderInDom,
  screen,
  fireEvent,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import TripReports, { clearTripReportsCache } from './TripReports';
import apiFetch from '../../../api/apiFetch';
import {
  fetchAvalancheDetail,
  fetchAvalancheZones,
  fetchZoneBands,
} from '../../../api/avalanche';
import type { AvalancheZone } from '../../../utils/avalanche';
import { clearTrailsCache } from '../../../api/wtaTrails';
import { CONSENT_KEY, agreeToAvalanche } from '../../../utils/avalancheConsent';

// The avalanche reasons link to /avalanche-danger
const render = (ui: ReactElement) =>
  renderInDom(<MemoryRouter>{ui}</MemoryRouter>);

vi.mock('../../../api/apiFetch', () => ({ default: vi.fn() }));
vi.mock('../../../api/avalanche', () => ({
  fetchAvalancheZones: vi.fn(),
  fetchAvalancheDetail: vi.fn(),
  fetchZoneBands: vi.fn(),
}));

const mockFetch = vi.mocked(apiFetch);

const report = {
  id: 'r1',
  trailName: 'Rattlesnake Ledge',
  date: 'Dec. 14, 2026',
  author: { name: 'hiker' },
  conditions: [],
  photoCount: 0,
  helpfulCount: 0,
  reportUrl: 'https://www.wta.org/r1',
  body: 'Icy at the top',
};

const okResponse = () =>
  new Response(JSON.stringify({ data: { reports: [report], totalCount: 1 } }), {
    status: 200,
  });

describe('TripReports', () => {
  beforeEach(() => {
    mockFetch.mockReset();
    clearTripReportsCache();
    // No avalanche zones: no avalanche lines here
    vi.mocked(fetchAvalancheZones).mockReset().mockResolvedValue([]);
  });

  it('shows placeholder cards while loading', () => {
    mockFetch.mockReturnValueOnce(new Promise(() => {}));
    const { container } = render(<TripReports wtaRegion='r' isActive />);
    expect(screen.getByRole('status').textContent).toBe(
      'Loading trip reports…',
    );
    expect(container.querySelectorAll('.trip-report-skeleton')).toHaveLength(4);
  });

  it('shows reports it already has at once, without a request', async () => {
    mockFetch.mockResolvedValueOnce(okResponse());
    const first = render(<TripReports wtaRegion='r' isActive />);
    await screen.findByText('Rattlesnake Ledge');
    first.unmount();

    // Back on the tab: no skeleton, no second request
    render(<TripReports wtaRegion='r' isActive />);
    expect(screen.getByText('Rattlesnake Ledge')).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
    expect(mockFetch).toHaveBeenCalledTimes(1);

    // Another region still loads its own
    mockFetch.mockReturnValueOnce(new Promise(() => {}));
    render(<TripReports wtaRegion='other' isActive />);
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('loads the reports on the first open', async () => {
    mockFetch.mockResolvedValueOnce(okResponse());
    render(<TripReports wtaRegion='r' isActive />);
    await screen.findByText('Rattlesnake Ledge');
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('Retry fetches again after an error', async () => {
    mockFetch
      .mockResolvedValueOnce(new Response('{}', { status: 401 }))
      .mockResolvedValueOnce(okResponse());
    render(<TripReports wtaRegion='r' isActive />);

    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    await screen.findByText('Rattlesnake Ledge');
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });
});

describe('TripReports: avalanche danger on each hike', () => {
  // A zone around Mount Si; bands 2,500–4,500 / –5,500 / –7,500 ft
  const zone: AvalancheZone = {
    id: 1,
    name: 'West Slopes Central',
    dangerLevel: 4,
    travelAdvice: '',
    link: 'https://nwac.us/wsc',
    offSeason: false,
    start: '2026-12-24T02:00:00',
    end: '2099-12-25T02:00:00',
    polygons: [
      [
        [
          [-122, 47.3],
          [-121.3, 47.3],
          [-121.3, 47.7],
          [-122, 47.7],
          [-122, 47.3],
        ],
      ],
    ],
  };
  const trail = (slug: string, topFt: number, gainFt: number) => ({
    slug,
    name: slug,
    lat: 47.488,
    lon: -121.723,
    topFt,
    gainFt,
  });
  const reports = [
    {
      ...report,
      id: 'si',
      trailName: 'Mount Si',
      trails: [trail('mount-si', 3900, 3150)],
    },
    {
      ...report,
      id: 'low',
      trailName: 'Twin Falls',
      trails: [trail('twin-falls', 1000, 500)],
    },
    { ...report, id: 'new', trailName: 'Not looked up yet' },
  ];
  const listing = () =>
    new Response(
      JSON.stringify({ data: { reports, totalCount: reports.length } }),
      { status: 200 },
    );

  beforeEach(() => {
    agreeToAvalanche();
    mockFetch.mockReset();
    clearTripReportsCache();
    clearTrailsCache();
    vi.mocked(fetchAvalancheZones).mockReset().mockResolvedValue([zone]);
    vi.mocked(fetchZoneBands)
      .mockReset()
      .mockResolvedValue(
        new Map([
          [
            1,
            {
              lower: { lowFt: 2500, highFt: 4500 },
              middle: { lowFt: 4500, highFt: 5500 },
              upper: { lowFt: 5500, highFt: 7500 },
            },
          ],
        ]),
      );
    vi.mocked(fetchAvalancheDetail)
      .mockReset()
      .mockResolvedValue({
        bottomLine: '',
        today: { lower: 3, middle: 3, upper: 4 },
        tomorrow: { lower: 2, middle: 3, upper: 3 },
        problems: [
          {
            name: 'Wind Slab',
            likelihood: 'very likely',
            size: ['1.5', '2.5'],
            locations: [{ direction: 'N', band: 'lower' }],
          },
        ],
        expires: '2099-12-25T02:00:00Z',
      });
  });

  afterEach(() => localStorage.removeItem(CONSENT_KEY));

  it('rates no hike until the user agrees it is for information only', async () => {
    localStorage.removeItem(CONSENT_KEY);
    mockFetch.mockResolvedValueOnce(listing());
    render(<TripReports wtaRegion='r' isActive />);
    await screen.findByText('Mount Si');
    expect(screen.queryByText('Checking avalanche danger…')).toBeNull();
    expect(screen.queryByRole('button', { name: /Avalanche/ })).toBeNull();
    expect(fetchAvalancheZones).not.toHaveBeenCalled();
    agreeToAvalanche();
    expect(
      await screen.findByRole('button', { name: /Avalanche 3 Considerable/ }),
    ).toBeInTheDocument();
  });

  it('shows the line only on a hike that reaches a band', async () => {
    mockFetch.mockResolvedValueOnce(listing());
    render(<TripReports wtaRegion='r' isActive />);
    const line = await screen.findByRole('button', { name: /Avalanche/ });
    expect(line.textContent).toMatch(
      /Avalanche 3 Considerable on steep open slopes up to 3,900 ft/,
    );
    expect(screen.getAllByRole('button', { name: /Avalanche/ })).toHaveLength(
      1,
    );
    expect(fetchAvalancheDetail).toHaveBeenCalledWith(1);
  });

  it('▾ opens the reasons, one card at a time, without opening the report', async () => {
    const two = [reports[0], { ...reports[0], id: 'si2' }];
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ data: { reports: two, totalCount: 2 } })),
    );
    render(<TripReports wtaRegion='r' isActive />);
    const [first, second] = await screen.findAllByRole('button', {
      name: /Avalanche/,
    });
    expect(first).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(first);
    expect(first).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/so only the lower band/)).toBeInTheDocument();
    expect(
      screen.getByText(/wind slab, very likely, size 1.5–2.5, on N slopes/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Full forecast on NWAC ›' }),
    ).toHaveAttribute('href', 'https://nwac.us/wsc');
    // The report itself stays shut
    expect(screen.queryByText('Icy at the top')).toBeNull();

    fireEvent.click(second);
    expect(first).toHaveAttribute('aria-expanded', 'false');
    expect(second).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByText(/so only the lower band/)).toHaveLength(1);

    fireEvent.click(second);
    expect(screen.queryByText(/so only the lower band/)).toBeNull();
  });

  it('out of season: no line, and nothing past the map layer', async () => {
    vi.mocked(fetchAvalancheZones).mockResolvedValue([
      { ...zone, offSeason: true },
    ]);
    mockFetch.mockResolvedValueOnce(listing());
    render(<TripReports wtaRegion='r' isActive />);
    await screen.findByText('Mount Si');
    await waitFor(() => expect(fetchAvalancheZones).toHaveBeenCalled());
    await Promise.resolve();
    expect(fetchZoneBands).not.toHaveBeenCalled();
    expect(fetchAvalancheDetail).not.toHaveBeenCalled();
    expect(mockFetch).toHaveBeenCalledTimes(1); // the listing; no trails
    expect(screen.queryByRole('button', { name: /Avalanche/ })).toBeNull();
  });

  it('reports first, then a spinner while trails load, then the line', async () => {
    const id = 'trip_report-2026-12-22.1';
    const later = { ...reports[0], id, trailName: 'Looked up later' };
    delete (later as { trails?: unknown }).trails;
    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ data: { reports: [later], totalCount: 1 } }),
      ),
    );
    let answer: (r: Response) => void = () => {};
    mockFetch.mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        answer = resolve;
      }),
    );
    render(<TripReports wtaRegion='r' isActive />);
    await screen.findByText('Looked up later');
    await screen.findByText('Checking avalanche danger…');
    expect(String(mockFetch.mock.calls[1][0])).toContain(
      `/api/wta/trails?ids=${id}`,
    );

    answer(
      new Response(
        JSON.stringify({
          data: { trails: { [id]: [trail('mount-si', 3900, 3150)] } },
        }),
      ),
    );
    await screen.findByRole('button', { name: /Avalanche 3 Considerable/ });
    expect(screen.queryByText('Checking avalanche danger…')).toBeNull();
  });

  it('a report the Worker could not read shows no line', async () => {
    const id = 'trip_report-2026-12-22.2';
    const later = { ...reports[0], id, trailName: 'Unreadable' };
    delete (later as { trails?: unknown }).trails;
    mockFetch
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ data: { reports: [later], totalCount: 1 } }),
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: { trails: {} } })),
      );
    render(<TripReports wtaRegion='r' isActive />);
    await screen.findByText('Unreadable');
    await waitFor(() => expect(mockFetch).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(screen.queryByText('Checking avalanche danger…')).toBeNull(),
    );
    expect(screen.queryByRole('button', { name: /Avalanche/ })).toBeNull();
  });

  it('a forecast that failed to load shows no line', async () => {
    vi.mocked(fetchAvalancheDetail).mockRejectedValue(new Error('down'));
    mockFetch.mockResolvedValueOnce(listing());
    render(<TripReports wtaRegion='r' isActive />);
    await screen.findByText('Mount Si');
    await waitFor(() => expect(fetchAvalancheDetail).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: /Avalanche/ })).toBeNull();
  });
});
