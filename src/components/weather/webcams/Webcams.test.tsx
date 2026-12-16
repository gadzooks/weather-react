import { fireEvent, render, screen } from '@testing-library/react';
import Webcams, { freshUrl } from './Webcams';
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
