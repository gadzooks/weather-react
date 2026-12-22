// mergeAlerts.ts
// A place's alerts come from our API, which may be hours old. This updates
// them with the National Weather Service's current ones: the same alert shows
// once, with its latest text and end, under the id (and so the letter) it has
// on the other pages; new ones are added after.

import type { AlertInterface } from '../interfaces/AlertInterface';

const HOUR_S = 60 * 60;

export function mergeAlerts(
  ours: AlertInterface[],
  live: AlertInterface[] | null | undefined,
): AlertInterface[] {
  if (!live?.length) return ours;
  const left = [...live];
  const updates = new Map<string, AlertInterface>();
  const pair = (isSame: (a: AlertInterface, b: AlertInterface) => boolean) =>
    ours.forEach((a) => {
      if (updates.has(a.id)) return;
      const i = left.findIndex((b) => a.event === b.event && isSame(a, b));
      if (i >= 0) updates.set(a.id, { ...left.splice(i, 1)[0], id: a.id });
    });
  // The ids differ between the two sources. Same end first, then the same
  // kind of alert, since extended
  pair((a, b) => Math.abs(a.endsEpoch - b.endsEpoch) < HOUR_S);
  pair(() => true);
  return [...ours.map((a) => updates.get(a.id) ?? a), ...left];
}

export default mergeAlerts;
