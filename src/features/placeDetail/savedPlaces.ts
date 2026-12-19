// savedPlaces.ts
// Today's detailed forecast of the places opened last, kept in localStorage
// for offline use (~20 KB each). They are the first thing to go when storage
// is full: the main forecast and Near me matter more.

import type { NearbyForecast } from '../nearby/nearbyForecast';

export const LS_PLACES_KEY = 'placeForecasts';
export const MAX_SAVED = 8;

interface SavedPlace {
  name: string;
  forecast: NearbyForecast;
}

/** Newest first */
export function loadSavedPlaces(): SavedPlace[] {
  try {
    const saved = JSON.parse(localStorage.getItem(LS_PLACES_KEY) || '[]');
    if (!Array.isArray(saved)) return [];
    return saved.filter(
      (p) =>
        typeof p?.name === 'string' &&
        Array.isArray(p.forecast?.steps) &&
        Array.isArray(p.forecast?.hours),
    );
  } catch {
    return [];
  }
}

export function savePlace(name: string, forecast: NearbyForecast) {
  const places = [
    { name, forecast },
    ...loadSavedPlaces().filter((p) => p.name !== name),
  ].slice(0, MAX_SAVED);
  while (places.length) {
    try {
      localStorage.setItem(LS_PLACES_KEY, JSON.stringify(places));
      return;
    } catch {
      places.pop();
    }
  }
}

/** localStorage.setItem for what matters more than the saved places: when
 * storage is full they make room. Throws if it still doesn't fit. */
export function setItemBeforePlaces(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch (err) {
    if (!localStorage.getItem(LS_PLACES_KEY)) throw err;
    localStorage.removeItem(LS_PLACES_KEY);
    localStorage.setItem(key, value);
  }
}
