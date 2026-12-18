// hourNow.ts
// This hour's forecast temperature, for a value "now" where no measurement
// exists (a pass line when WSDOT reports no temperature).

interface DayHours {
  hours?: { datetimeEpoch: number; temp: number }[] | null;
}

/** The rounded temperature of the forecast hour that holds `now`, or null */
export function forecastTempNow(
  days: DayHours[] | null | undefined,
  now: Date = new Date(),
): number | null {
  const nowS = now.getTime() / 1000;
  const hour = (days ?? [])
    .flatMap((day) => day.hours ?? [])
    .find((h) => h.datetimeEpoch <= nowS && nowS < h.datetimeEpoch + 3600);
  return hour && Number.isFinite(hour.temp) ? Math.round(hour.temp) : null;
}
