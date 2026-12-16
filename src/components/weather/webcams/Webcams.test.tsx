import { act, fireEvent, render, screen } from '@testing-library/react';
import Webcams, {
  freshUrl,
  resetWebcamStamp,
  WEBCAM_REFRESH_MS,
} from './Webcams';
import { WEBCAMS_BY_REGION, regionWebcams } from '../../../model/webcams';
import type { Webcam } from '../../../model/webcams';

const small: Webcam = {
  label: 'Pass summit',
  image: 'https://example.test/summit.jpg',
  link: 'https://example.test/pass',
  source: 'WSDOT',
};
const big: Webcam = {
  label: 'Park view',
  image: 'https://example.test/park.jpg',
  link: 'https://example.test/park',
  source: 'NPS',
  tapToLoad: '2 MB',
};

it('stamps image URLs so a reload skips the cache', () => {
  expect(freshUrl('https://x.test/a.jpg', 5)).toBe('https://x.test/a.jpg?t=5');
  expect(freshUrl('https://x.test/a.jpg?w=1', 5)).toBe(
    'https://x.test/a.jpg?w=1&t=5',
  );
});

it('has cameras for each mountain region, none for others', () => {
  [
    'snowqualmie_region',
    'central_cascades',
    'mt_rainier',
    'olympic_np',
    'north_cascades',
  ].forEach((region) =>
    expect(regionWebcams(region).length).toBeGreaterThan(0),
  );
  expect(regionWebcams('cities')).toEqual([]);
  expect(regionWebcams(undefined)).toEqual([]);
  Object.values(WEBCAMS_BY_REGION)
    .flat()
    .forEach((cam) => expect(cam.image).toMatch(/^https:\/\/.+\.jpg$/));
});

it('loads small images, waits for a tap on big ones', () => {
  render(<Webcams cams={[small, big]} />);
  expect(screen.getByAltText('Pass summit')).toBeInTheDocument();
  expect(screen.queryByAltText('Park view')).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Show image · 2 MB' }));
  expect(screen.getByAltText('Park view')).toBeInTheDocument();
});

it('links to the camera page when an image fails, and Reload retries', () => {
  render(<Webcams cams={[small]} />);
  fireEvent.error(screen.getByAltText('Pass summit'));
  const fallback = screen.getByRole('link', { name: /didn.t load/ });
  expect(fallback).toHaveAttribute('href', small.link);

  fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
  expect(screen.getByAltText('Pass summit')).toBeInTheDocument();
});

describe('freshness', () => {
  const src = () => screen.getByAltText('Pass summit').getAttribute('src');
  const setVisibility = (state: 'visible' | 'hidden') => {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => state,
    });
    document.dispatchEvent(new Event('visibilitychange'));
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 15, 19, 0));
    resetWebcamStamp();
  });
  afterEach(() => {
    setVisibility('visible');
    vi.useRealTimers();
  });

  it('reloads every few minutes while on screen', () => {
    render(<Webcams cams={[small]} />);
    const first = src();
    act(() => vi.advanceTimersByTime(WEBCAM_REFRESH_MS - 1000));
    expect(src()).toBe(first);
    act(() => vi.advanceTimersByTime(1000));
    expect(src()).not.toBe(first);
    expect(screen.getByText(/^Updated 7:05 pm · every 5 min$/)).toBeTruthy();
  });

  it('a quick revisit reuses the images; a later one reloads', () => {
    const { unmount } = render(<Webcams cams={[small]} />);
    const first = src();
    unmount();

    vi.setSystemTime(new Date(2026, 11, 15, 19, 2));
    const again = render(<Webcams cams={[small]} />);
    expect(src()).toBe(first);
    again.unmount();

    vi.setSystemTime(new Date(2026, 11, 15, 19, 6));
    render(<Webcams cams={[small]} />);
    expect(src()).not.toBe(first);
  });

  it('pauses in the background and catches up on return', () => {
    render(<Webcams cams={[small]} />);
    const first = src();
    act(() => setVisibility('hidden'));
    act(() => vi.advanceTimersByTime(WEBCAM_REFRESH_MS * 3));
    expect(src()).toBe(first);

    act(() => setVisibility('visible'));
    expect(src()).not.toBe(first);
  });

  it('waits offline and reloads when back online', () => {
    const onLine = vi.spyOn(navigator, 'onLine', 'get');
    render(<Webcams cams={[small]} />);
    const first = src();
    onLine.mockReturnValue(false);
    act(() => vi.advanceTimersByTime(WEBCAM_REFRESH_MS * 3));
    expect(src()).toBe(first);

    onLine.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(src()).not.toBe(first);
    onLine.mockRestore();
  });

  it('Reload reloads now and restarts the wait', () => {
    render(<Webcams cams={[small]} />);
    act(() => vi.advanceTimersByTime(60_000));
    const before = src();
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
    const reloaded = src();
    expect(reloaded).not.toBe(before);
    // The old schedule (4 min left) doesn't reload again
    act(() => vi.advanceTimersByTime(WEBCAM_REFRESH_MS - 1000));
    expect(src()).toBe(reloaded);
  });
});
