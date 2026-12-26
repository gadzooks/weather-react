// useHikeRatings.ts
// The avalanche danger on each trip report's hikes (utils/avalanche rateHike),
// by report id, worked out in the background after the reports show:
//
// 1. The NWAC map layer. Every zone off season: stop; nothing shows.
// 2. Reports without `trails` (the Worker hasn't looked them up yet): asked
//    for in batches (api/wtaTrails), two at a time.
// 3. For the zones the trailheads fall in: the zones' bands and forecasts.
//
// A report shows `{ kind: 'checking' }` (a spinner) from step 2 until its own
// data is in, then its rating. Failures are quiet: that card shows no line.

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchAvalancheDetail,
  fetchAvalancheZones,
  fetchZoneBands,
} from '../../../api/avalanche';
import {
  fetchTrails,
  isReportId,
  knownTrails,
  TRAILS_BATCH,
} from '../../../api/wtaTrails';
import type {
  Trail,
  TripReport,
} from '../../../interfaces/TripReportInterface';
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

/** A rating, or still working it out */
export type HikeAvalancheState = HikeRating | { kind: 'checking' };

/** Trail batches asked for at once */
const BATCHES_AT_ONCE = 2;

/** The in-season zones a report's trailheads fall in */
const zonesOf = (trails: Trail[], zones: AvalancheZone[]) =>
  trails.flatMap((t) => {
    const zone = zoneAt(zones, trailhead(t));
    return zone && !zone.offSeason ? [zone.id] : [];
  });

export function useHikeRatings(
  reports: TripReport[],
): Map<string, HikeAvalancheState> {
  // undefined: loading; null: off season or failed (nothing shows)
  const [zones, setZones] = useState<AvalancheZone[] | null>();
  // Trails fetched here; null: the Worker couldn't read that report
  const [fetched, setFetched] = useState(new Map<string, Trail[] | null>());
  const [bands, setBands] = useState<Map<number, ZoneBands>>();
  // null: that zone's forecast failed
  const [forecasts, setForecasts] = useState(
    new Map<number, AvalancheDetail | null>(),
  );
  const asked = useRef({
    reports: new Set<string>(),
    zones: new Set<number>(),
    bands: false,
  });
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const hasReports = reports.length > 0;
  useEffect(() => {
    if (!hasReports || zones !== undefined) return;
    fetchAvalancheZones()
      .then((all) => {
        if (live.current) setZones(all.every((z) => z.offSeason) ? null : all);
      })
      .catch(() => live.current && setZones(null));
  }, [hasReports, zones]);

  const trailsOf = (r: TripReport) =>
    r.trails ?? knownTrails(r.id) ?? fetched.get(r.id);

  // 2. Trails the listing didn't have
  const missing = zones
    ? reports
        .filter((r) => trailsOf(r) === undefined && isReportId(r.id))
        .map((r) => r.id)
        .filter((id) => !asked.current.reports.has(id))
    : [];
  const missingKey = missing.join(',');
  useEffect(() => {
    // Not asked yet (an effect can run twice for one render)
    const ask = missing.filter((id) => !asked.current.reports.has(id));
    if (ask.length === 0) return;
    ask.forEach((id) => asked.current.reports.add(id));
    const batches: string[][] = [];
    for (let i = 0; i < ask.length; i += TRAILS_BATCH) {
      batches.push(ask.slice(i, i + TRAILS_BATCH));
    }
    const next = async (): Promise<void> => {
      const batch = batches.shift();
      if (!batch) return;
      const got = await fetchTrails(batch).catch(() => new Map());
      if (live.current) {
        setFetched((prev) => {
          const map = new Map(prev);
          batch.forEach((id) => map.set(id, got.get(id) ?? null));
          return map;
        });
      }
      await next();
    };
    for (let i = 0; i < BATCHES_AT_ONCE; i += 1) next();
    // Only when the missing reports change (missing is read through its key)
  }, [missingKey]);

  // 3. Bands and forecasts for the zones the trailheads are in
  const needed = zones
    ? [
        ...new Set(reports.flatMap((r) => zonesOf(trailsOf(r) ?? [], zones))),
      ].sort((a, b) => a - b)
    : [];
  const neededKey = needed.join(',');
  useEffect(() => {
    if (needed.length === 0) return;
    if (!asked.current.bands) {
      asked.current.bands = true;
      fetchZoneBands()
        .catch(() => new Map<number, ZoneBands>())
        .then((b) => live.current && setBands(b));
    }
    needed
      .filter((id) => !asked.current.zones.has(id))
      .forEach((id) => {
        asked.current.zones.add(id);
        fetchAvalancheDetail(id)
          .catch(() => null)
          .then((detail) => {
            if (!live.current) return;
            setForecasts((prev) => new Map(prev).set(id, detail));
          });
      });
    // Only when the zones change (needed is read through its key)
  }, [neededKey]);

  // A minute is enough: forecasts run out at 6pm
  const now = useNow(60 * 1000);
  return useMemo(() => {
    const states = new Map<string, HikeAvalancheState>();
    if (!zones) return states;
    const loaded = new Map<number, AvalancheDetail>();
    forecasts.forEach((detail, id) => {
      if (detail) loaded.set(id, detail);
    });
    reports.forEach((r) => {
      const trails = trailsOf(r);
      if (trails === null) return;
      if (trails === undefined) {
        if (isReportId(r.id)) states.set(r.id, { kind: 'checking' });
        return;
      }
      const ids = zonesOf(trails, zones);
      const ready =
        ids.every((id) => forecasts.has(id)) &&
        (ids.length === 0 || bands !== undefined);
      if (!ready) {
        states.set(r.id, { kind: 'checking' });
        return;
      }
      states.set(
        r.id,
        rateHike(trails, zones, bands ?? new Map(), loaded, new Date(now)),
      );
    });
    return states;
    // trailsOf reads the state listed here
  }, [zones, fetched, bands, forecasts, reports, now]);
}

export default useHikeRatings;
