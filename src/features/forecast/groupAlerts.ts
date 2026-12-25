// groupAlerts.ts
// NWS issues one alert per group of forecast zones, each with its own id and
// text ("High Wind Watch" for the Pierce foothills, strongest near Enumclaw,
// and another for central King County, strongest near North Bend), and the
// API gets them per location; "My location" adds its own copies
// (pointForecast.ts). Shown as is, the grid lists the same watch two or three
// times with different letters.
//
// This makes one alert of every event with the same end: the first in
// allAlertIds (so the main forecast's id, and its letter, win over "My
// location"'s), with one entry per area in `areas` when the texts differ, so
// no area's details are lost. Every location that had any of them points at
// it. Copies with the same text (whitespace and case aside) are one area.
// The same event with another end stays separate: the end is what people
// plan around. WSDOT pass alerts are never grouped.
//
// Advisories and statements are listed after watches and warnings.
//
// The slice runs this again whenever "My location" or the passes change, on
// a forecast it has already grouped: ungroupAlerts undoes it first.

import type {
  AlertAreaPart,
  AlertInterface,
} from '../../interfaces/AlertInterface';
import type { ForecastResponse } from '../../interfaces/ForecastResponseInterface';
import { isPassAlertId } from './passAlerts';

const sameText = (text: string | undefined) =>
  (text || '').replace(/\s+/g, ' ').trim().toLowerCase();

/** 1 for advisories, statements and outlooks (listed last), else 0 */
export function alertRank(event: string): number {
  return /\b(advisory|statement|outlook)\b/i.test(event) ? 1 : 0;
}

const KIND_RE = /\s+(Emergency|Warning|Watch|Advisory|Statement|Outlook)$/i;
const KIND_RANK: Record<string, number> = {
  emergency: 0,
  warning: 1,
  watch: 2,
  advisory: 3,
  statement: 4,
  outlook: 5,
};

/**
 * What the alert is about, without its kind: "Coastal Flood" for a Coastal
 * Flood Warning, Watch or Advisory. The home grid lists one line per
 * hazard. A pass report is its own.
 */
export function alertHazard(alert: Pick<AlertInterface, 'id' | 'event'>) {
  if (isPassAlertId(alert.id)) return alert.id;
  return alert.event.replace(KIND_RE, '');
}

/** How serious its kind is: 0 for an emergency, 1 a warning, 2 a watch… */
export function kindRank(event: string): number {
  const kind = event.match(KIND_RE)?.[1].toLowerCase();
  return kind ? KIND_RANK[kind] : 1;
}

type LocationEntry = { name: string; alertIds?: string[] };

/** The forecast with every location entry's alertIds passed through `map` */
function mapLocationAlerts(
  forecast: ForecastResponse,
  map: (loc: LocationEntry, alertIds: string[]) => string[],
): ForecastResponse {
  const remap = <T extends LocationEntry>(loc: T): T =>
    loc.alertIds ? { ...loc, alertIds: map(loc, loc.alertIds) } : loc;
  return {
    ...forecast,
    regions: {
      ...forecast.regions,
      byId: Object.fromEntries(
        Object.entries(forecast.regions.byId).map(([key, region]) => [
          key,
          region.locations
            ? { ...region, locations: region.locations.map(remap) }
            : region,
        ]),
      ),
    },
    locations: {
      ...forecast.locations,
      byId: Object.fromEntries(
        Object.entries(forecast.locations.byId).map(([key, loc]) => [
          key,
          remap(loc),
        ]),
      ),
    },
  };
}

/** Every location entry (the regions' and locations.byId's) */
function eachLocation(
  forecast: ForecastResponse,
  fn: (loc: LocationEntry) => void,
) {
  Object.values(forecast.regions.byId).forEach((region) =>
    region.locations?.forEach(fn),
  );
  Object.values(forecast.locations.byId).forEach(fn);
}

interface Part {
  alert: AlertInterface;
  text: string;
  locations: Set<string>;
}

export function groupAlerts(forecast: ForecastResponse): ForecastResponse {
  const ids = forecast.allAlertIds || [];
  const byId = forecast.alertsById || {};
  const groups = new Map<string, Part[]>(); // kept id → its areas
  const firstOfKey = new Map<string, string>();
  // Every id → the id kept, and → its area within that alert
  const keptAs = new Map<string, string>();
  const partOf = new Map<string, Part>();
  ids.forEach((id) => {
    const alert = byId[id];
    if (!alert) return;
    const key = isPassAlertId(id)
      ? id
      : [alert.event, alert.endsEpoch].join('\u0000');
    const first = firstOfKey.get(key) ?? id;
    firstOfKey.set(key, first);
    keptAs.set(id, first);
    const parts = groups.get(first) ?? [];
    groups.set(first, parts);
    const text = sameText(alert.description);
    let part = parts.find((p) => p.text === text);
    if (!part) {
      part = { alert, text, locations: new Set() };
      parts.push(part);
    }
    partOf.set(id, part);
  });

  const kept = [...groups.keys()];
  const sorted = kept
    .map((id, i) => ({ id, i, rank: alertRank(byId[id].event) }))
    .sort((a, b) => a.rank - b.rank || a.i - b.i)
    .map((x) => x.id);
  if (kept.length === ids.length && sorted.every((id, i) => id === ids[i])) {
    return forecast;
  }

  eachLocation(forecast, (loc) =>
    loc.alertIds?.forEach((id) => partOf.get(id)?.locations.add(loc.name)),
  );
  const alertsById = Object.fromEntries(
    Object.entries(byId).filter(([id]) => !keptAs.has(id) || groups.has(id)),
  );
  groups.forEach((parts, id) => {
    if (parts.length < 2) return;
    const onsets = parts
      .map((p) => p.alert)
      .filter((a) => a.onsetEpoch !== undefined)
      .sort((a, b) => (a.onsetEpoch ?? 0) - (b.onsetEpoch ?? 0));
    alertsById[id] = {
      ...byId[id],
      // In effect from the first area's onset
      onset: onsets[0]?.onset ?? byId[id].onset,
      onsetEpoch: onsets[0]?.onsetEpoch ?? byId[id].onsetEpoch,
      areas: parts.map(({ alert, locations }): AlertAreaPart => ({
        id: alert.id,
        description: alert.description,
        link: alert.link,
        headline: alert.headline,
        onset: alert.onset,
        onsetEpoch: alert.onsetEpoch,
        locations: [...locations],
      })),
    };
  });
  // A place's alerts in the list's order too (its page lists them so)
  const order = new Map(sorted.map((id, i) => [id, i]));
  return {
    ...mapLocationAlerts(forecast, (_, alertIds) =>
      [...new Set(alertIds.map((id) => keptAs.get(id) ?? id))].sort(
        (a, b) => (order.get(a) ?? Infinity) - (order.get(b) ?? Infinity),
      ),
    ),
    alertsById,
    allAlertIds: sorted,
  };
}

/**
 * Undo groupAlerts: every area its own alert again, and each location
 * pointing at its own area's copy. Exact copies merged before stay merged.
 */
export function ungroupAlerts(forecast: ForecastResponse): ForecastResponse {
  const byId = forecast.alertsById || {};
  const grouped = (forecast.allAlertIds || []).filter((id) => byId[id]?.areas);
  if (grouped.length === 0) return forecast;

  const alertsById = { ...byId };
  const partIds = new Map<string, string[]>();
  // Group id → location name → its area's id
  const areaOf = new Map<string, Map<string, string>>();
  grouped.forEach((id) => {
    const { areas = [], ...group } = byId[id];
    delete alertsById[id];
    const byLocation = new Map<string, string>();
    areas.forEach(({ locations, ...part }) => {
      alertsById[part.id] = {
        ...group,
        ...part,
        headline: part.headline ?? group.headline,
      };
      locations.forEach((name) => {
        if (!byLocation.has(name)) byLocation.set(name, part.id);
      });
    });
    partIds.set(
      id,
      areas.map((a) => a.id),
    );
    areaOf.set(id, byLocation);
  });
  return {
    ...mapLocationAlerts(forecast, (loc, alertIds) => [
      ...new Set(alertIds.map((id) => areaOf.get(id)?.get(loc.name) ?? id)),
    ]),
    alertsById,
    allAlertIds: (forecast.allAlertIds || []).flatMap(
      (id) => partIds.get(id) ?? [id],
    ),
  };
}

/**
 * The alert's areas, the place's own first (on a place's page), or null for
 * an alert with one area.
 */
export function alertAreas(
  alert: AlertInterface,
  place?: string,
): AlertAreaPart[] | null {
  const { areas } = alert;
  if (!areas || areas.length < 2) return null;
  if (!place) return areas;
  const own = areas.filter((a) => a.locations.includes(place));
  return [...own, ...areas.filter((a) => !own.includes(a))];
}

export default groupAlerts;
