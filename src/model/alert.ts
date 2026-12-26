// alert.ts

/**
 * An alert's letter (A, B, …): its place in `letterIds`, the forecast's full
 * alert list, so an alert has the same letter on every page. Null past Z or
 * when it isn't in the list.
 */
export function alertLetter(
  letterIds: string[],
  alertId: string,
): string | null {
  const index = letterIds.indexOf(alertId);
  if (index < 0 || index > 25) return null;
  return String.fromCharCode(65 + index);
}

export default alertLetter;
