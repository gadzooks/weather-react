import { act, fireEvent, render, screen } from '@testing-library/react';
import Webcams, {
  RELOAD_MAX_MS,
  RELOAD_MIN_MS,
  resetWebcamStamp,
  WEBCAM_REFRESH_MS,
} from './Webcams';
import { freshUrl } from './WebcamPicture';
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

  describe('Reload feedback', () => {
    const button = () => screen.getByRole('button', { name: /^Reload/ });
    const start = () => {
      render(<Webcams cams={[small]} />);
      fireEvent.load(screen.getByAltText('Pass summit'));
      act(() => vi.advanceTimersByTime(60_000));
      fireEvent.click(button());
      expect(button()).toHaveTextContent('Reloading…');
      expect(button()).toBeDisabled();
      expect(document.querySelector('.webcam__frame--updating')).toBeTruthy();
    };

    it.each(['load', 'error'] as const)('ends on %s, not too fast', (event) => {
      start();
      fireEvent[event](screen.getByAltText('Pass summit'));
      expect(document.querySelector('.webcam__frame--updating')).toBeNull();
      expect(button()).toHaveTextContent('Reloading…');
      act(() => vi.advanceTimersByTime(RELOAD_MIN_MS));
      expect(button()).toHaveTextContent(/^Reload$/);
      expect(screen.getByText(/^Updated 7:01 pm/)).toBeTruthy();
    });

    it('gives up waiting on a dead connection', () => {
      start();
      act(() => vi.advanceTimersByTime(RELOAD_MAX_MS));
      expect(button()).toHaveTextContent(/^Reload$/);
      expect(button()).toBeEnabled();
    });

    it('automatic reloads are quiet', () => {
      render(<Webcams cams={[small]} />);
      fireEvent.load(screen.getByAltText('Pass summit'));
      act(() => vi.advanceTimersByTime(WEBCAM_REFRESH_MS));
      expect(button()).toHaveTextContent(/^Reload$/);
      expect(document.querySelector('.webcam__frame--updating')).toBeNull();
    });
  });
});

describe('pass carousel', () => {
  const step = (name: RegExp) =>
    fireEvent.click(screen.getByRole('button', { name }));
  const images = () =>
    screen.getAllByRole('img').map((i) => i.getAttribute('alt'));

  it('opens at the summit, loads only the cameras next to it, and steps', () => {
    render(<Webcams cams={regionWebcams('snowqualmie_region')} />);
    expect(screen.getByText('I-90, milepost 52')).toBeTruthy();
    expect(images()).toEqual([
      'Franklin Falls',
      'Snoqualmie Pass summit',
      'East of the summit',
    ]);
    step(/^East: East of the summit/);
    expect(screen.getByText('I-90, milepost 53')).toBeTruthy();
    expect(screen.queryByText(/of 18/)).toBeNull();
  });

  it('stops at both ends', () => {
    render(<Webcams cams={regionWebcams('snowqualmie_region')} />);
    for (let i = 0; i < 4; i += 1) step(/^West(:|$)/);
    expect(screen.getByRole('button', { name: /^West(:|$)/ })).toBeDisabled();
    for (let i = 0; i < 17; i += 1) step(/^East(:|$)/);
    expect(screen.getByRole('button', { name: /^East(:|$)/ })).toBeDisabled();
  });

  describe('showing that it swipes', () => {
    beforeEach(() => localStorage.clear());
    const hint = () => screen.queryByText('Swipe for more cameras');

    it('says to swipe on every visit, until the first step', () => {
      const { unmount } = render(
        <Webcams cams={regionWebcams('snowqualmie_region')} />,
      );
      expect(hint()).not.toBeNull();
      step(/^East(:|$)/);
      expect(hint()).toBeNull();
      unmount();
      render(<Webcams cams={regionWebcams('snowqualmie_region')} />);
      expect(hint()).not.toBeNull();
    });

    it('has ‹ › on the picture edges that step, none past the ends', () => {
      const { container } = render(
        <Webcams cams={regionWebcams('snowqualmie_region')} />,
      );
      const edge = (side: string) =>
        container.querySelector(`.webcam-carousel__edge--${side}`);
      fireEvent.click(edge('next')!);
      expect(screen.getByText('I-90, milepost 53')).toBeTruthy();
      for (let i = 0; i < 5; i += 1) fireEvent.click(edge('prev')!);
      expect(edge('prev')).toBeNull();
      expect(edge('next')).not.toBeNull();
    });
  });

  it('each carousel has one start camera; others stay cards', () => {
    Object.values(WEBCAMS_BY_REGION).forEach((cams) => {
      const titles = new Set(cams.map((c) => c.carousel).filter(Boolean));
      titles.forEach((title) =>
        expect(
          cams.filter((c) => c.carousel === title && c.start),
        ).toHaveLength(1),
      );
    });
    render(<Webcams cams={regionWebcams('central_cascades')} />);
    expect(screen.getByText(/^US 2, milepost 65/)).toBeTruthy();
    expect(screen.getByText('Blewett Pass summit (US 97)')).toBeTruthy();
  });
});

it('asks before opening the camera on its source page', () => {
  render(<Webcams cams={regionWebcams('snowqualmie_region')} />);
  const picture = screen.getByRole('button', {
    name: 'Snoqualmie Pass summit, open on WSDOT',
  });
  expect(screen.queryByRole('link', { name: /Open on WSDOT/ })).toBeNull();
  fireEvent.click(picture);
  const open = screen.getByRole('link', { name: /Open on WSDOT/ });
  expect(open.getAttribute('target')).toBe('_blank');
  expect(open.getAttribute('href')).toMatch(/^https:/);
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.queryByRole('link', { name: /Open on WSDOT/ })).toBeNull();
  // Stepping to another camera cancels the question
  fireEvent.click(picture);
  fireEvent.click(screen.getByRole('button', { name: /^East(:|$)/ }));
  expect(screen.queryByRole('link', { name: /Open on WSDOT/ })).toBeNull();
});
