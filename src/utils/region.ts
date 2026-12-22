// region.ts
// Which region lists a location, and a region's link on the home grid.

import type { RegionsById } from '../interfaces/ForecastResponseInterface';
import type { RegionInterface } from '../interfaces/RegionInterface';

/** The ?region= value of a region's one-region grid ("North Cascades" → "north-cascades") */
export const regionSlug = (regionName: string): string =>
  regionName.toLowerCase().replace(/\s+/g, '-');

/** Path of a region's one-region grid */
export const regionPath = (regionName: string): string =>
  `/?region=${regionSlug(regionName)}`;

/**
 * The region that lists `locationName` in `regions.byId`, as the grid shows
 * it: [its key, the region]. The location's own `region` field can differ.
 */
export function regionOfLocation(
  regions: RegionsById | undefined,
  locationName: string | undefined,
): [string, RegionInterface] | undefined {
  if (!regions || !locationName) return undefined;
  return Object.entries(regions.byId).find(([, region]) =>
    region.locations?.some((loc) => loc.name === locationName),
  );
}
