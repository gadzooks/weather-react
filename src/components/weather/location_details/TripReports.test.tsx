import { render, screen, fireEvent } from '@testing-library/react';
import TripReports, { clearTripReportsCache } from './TripReports';
import apiFetch from '../../../api/apiFetch';

vi.mock('../../../api/apiFetch', () => ({ default: vi.fn() }));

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
