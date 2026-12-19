import mergeAlerts from './mergeAlerts';
import type { AlertInterface } from '../interfaces/AlertInterface';

const alert = (
  id: string,
  event: string,
  endsEpoch: number,
): AlertInterface => ({
  id,
  event,
  endsEpoch,
  ends: '',
  headline: id,
  description: '',
  link: '',
});

it('shows the same alert once, under our id, with the latest end', () => {
  const ours = [
    alert('a', 'Winter Storm Warning', 100_000),
    alert('wsdot:11', 'Chains required', 90_000),
  ];
  const live = [alert('urn:1', 'Winter Storm Warning', 140_000)];
  const merged = mergeAlerts(ours, live);
  expect(merged.map((a) => a.id)).toEqual(['a', 'wsdot:11']);
  expect(merged[0].endsEpoch).toBe(140_000);
});

it('pairs alerts of one kind by their end, and adds new ones last', () => {
  const ours = [
    alert('a', 'Flood Watch', 100_000),
    alert('b', 'Flood Watch', 200_000),
  ];
  const live = [
    alert('urn:1', 'Severe Thunderstorm Warning', 50_000),
    alert('urn:2', 'Flood Watch', 200_060),
  ];
  const merged = mergeAlerts(ours, live);
  expect(merged.map((a) => a.id)).toEqual(['a', 'b', 'urn:1']);
  expect(merged[1].headline).toBe('urn:2');
  expect(merged[0].headline).toBe('a');
});

it('keeps ours when the live ones did not load', () => {
  const ours = [alert('a', 'Flood Watch', 1)];
  expect(mergeAlerts(ours, null)).toBe(ours);
});
