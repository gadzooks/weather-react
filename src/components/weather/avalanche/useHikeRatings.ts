// useHikeRatings.ts
// The avalanche danger on each trip report's hikes (utils/avalanche rateHike),
// by report id. Loads only what the reports need: the NWAC map layer; then,
// if any zone is in season and holds a report's trailhead, the zones' bands
// and those zones' forecasts. Out of season nothing past the map layer is
// fetched. Failures are quiet: the cards show no line.

import { useEffect, useMemo, useState } from 'react';
import {
  fetchAvalancheDetail,
  fetchAvalancheZones,
  fetchZoneBands,
} from '../../../api/avalanche';
import type { TripReport } from '../../../interfaces/TripReportInterface';
import {
  rateHike,
  trailhead,
  zoneAt,
  type AvalancheDetail,
  type AvalancheZone,
  type HikeRating,
  type ZoneBands,
} from '../../../utils/avalanche';
import useNow from '../../../utils/useNow';

interface Loaded {
  zones: AvalancheZone[];
  bands: Map<number, ZoneBands>;
  forecasts: Map<number, AvalancheDetail>;
}

async function loadFor(trailheads: { latitude: number; longitude: number }[]) {
  const zones = await fetchAvalancheZones();
  if (zones.every((z) => z.offSeason)) return undefined;
  const ids = [
    ...new Set(
      trailheads.flatMap((point) => {
        const zone = zoneAt(zones, point);
        return zone && !zone.offSeason ? [zone.id] : [];
      }),
    ),
  ];
  if (ids.length === 0) return undefined;
  const [bands, ...details] = await Promise.all([
    fetchZoneBands(),
    // One zone failing doesn't hide the others
    ...ids.map((id) => fetchAvalancheDetail(id).catch(() => undefined)),
  ]);
  const forecasts = new Map<number, AvalancheDetail>();
  ids.forEach((id, i) => {
    const detail = details[i];
    if (detail) forecasts.set(id, detail);
  });
  return { zones, bands, forecasts };
}

export function useHikeRatings(reports: TripReport[]): Map<string, HikeRating> {
  const trailheads = useMemo(
    () => reports.flatMap((r) => (r.trails || []).map(trailhead)),
    [reports],
  );
  // Changes only when the places do, not on every new array
  const key = trailheads.map((p) => `${p.latitude},${p.longitude}`).join('|');
  const [loaded, setLoaded] = useState<Loaded>();

  useEffect(() => {
    if (trailheads.length === 0) return undefined;
    let live = true;
    loadFor(trailheads)
      .then((value) => live && setLoaded(value))
      .catch(() => live && setLoaded(undefined));
    return () => {
      live = false;
    };
    // Only when the places change (trailheads is read through key)
  }, [key]);

  // A minute is enough: forecasts run out at 6pm
  const now = useNow(60 * 1000);
  return useMemo(() => {
    const ratings = new Map<string, HikeRating>();
    if (!loaded) return ratings;
    reports.forEach((r) => {
      ratings.set(
        r.id,
        rateHike(
          r.trails,
          loaded.zones,
          loaded.bands,
          loaded.forecasts,
          new Date(now),
        ),
      );
    });
    return ratings;
  }, [loaded, reports, now]);
}

export default useHikeRatings;
