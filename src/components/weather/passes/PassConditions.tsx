// PassConditions.tsx
// WSDOT pass reports, in two forms:
//   summary  one line per pass above the cameras, in columns: name
//            without "Pass", status in a word or two (passShortLabel: "Open",
//            "Traction advised", "Chains except AWD/4WD") and "Details ↓"
//            (just ↓ when the word would wrap a row: useMoreWord); a tap jumps
//            to its report further down, so the cameras stay near the top
//   full     the report: name, temperature, status, then the road condition
//            and report time, or for a pass closed for winter when it opens
//            again (passReopening); a tap opens WSDOT's page ("WSDOT ›")
// Any restriction is red (traction tires, chains, closed, anything else;
// only chains and closed are alerts too: features/forecast/passAlerts), with
// "except AWD/4WD" after it in plain text when WSDOT says so; no
// restrictions green, closed for winter muted. Shows
// nothing until reports have loaded (or when the API has none).
//
// Temperature: WSDOT's reading; when it has none (often), this hour's
// forecast at the pass (model/passes PASS_FORECAST_LOCATION), marked
// "forecast" so the two aren't confused.

import { Fragment, useLayoutEffect, useRef } from 'react';
import { useAppSelector } from '../../../app/hooks';
import { selectForecast } from '../../../features/forecast/selectors';
import type { PassCondition } from '../../../interfaces/PassConditionInterface';
import type { DailyForecastInterface } from '../../../interfaces/DailyForecastInterface';
import { PASS_FORECAST_LOCATION, passPage } from '../../../model/passes';
import {
  passReopening,
  passShortLabel,
  passShortName,
  passStatus,
} from '../../../utils/passStatus';
import { shortTime } from '../../../utils/alertDays';
import { jumpTo } from '../../../utils/alertLink';
import { forecastTempNow } from '../../../utils/hourNow';
import './PassConditions.scss';

type ForecastsById = Record<string, DailyForecastInterface[]> | undefined;

interface PassTemp {
  value: number;
  /** From our forecast, not measured by WSDOT */
  isForecast: boolean;
}

/** WSDOT's temperature, else this hour's forecast at the pass, else null */
export function passTemp(
  pass: PassCondition,
  forecasts: ForecastsById,
  now: Date = new Date(),
): PassTemp | null {
  if (pass.temperatureF !== null) {
    return { value: Math.round(pass.temperatureF), isForecast: false };
  }
  const location = PASS_FORECAST_LOCATION[pass.id];
  const value = location ? forecastTempNow(forecasts?.[location], now) : null;
  return value === null ? null : { value, isForecast: true };
}

type Status = ReturnType<typeof passStatus>;

/** "Chains required" in red, then "except AWD/4WD" in plain text */
function PassStatusText({
  status,
  short = false,
}: {
  status: Status;
  /** The summary's word or two: "Chains" rather than "Chains required" */
  short?: boolean;
}) {
  return (
    <span className='pass__status'>
      <span className='pass__label'>
        {short ? passShortLabel(status) : status.label}
      </span>
      {status.note && (
        <>
          {/* The space outside: the line may break here */}{' '}
          <span className='pass__note'>{status.note}</span>
        </>
      )}
    </span>
  );
}

/** The id of a pass's full report, for the summary line to jump to */
export const passReportId = (id: number) => `pass-${id}`;

/** "Chinook Pass" → "Chinook", for a list of names */
const bareName = (name: string) => passShortName(name).replace(/\s+Pass$/i, '');

/** One row above the cameras, in the list's columns: "Stevens · Traction
 * advised · ↓"; a tap jumps to the full report below. Two or more passes
 * closed for winter share one row: "Chinook, Cayuse". */
function PassSummary({ passes }: { passes: PassCondition[] }) {
  const [pass] = passes;
  const status = passStatus(pass);
  const target = passReportId(pass.id);
  const name = passes.map((p) => bareName(p.name)).join(', ');
  return (
    <li>
      <a
        className={`pass pass--summary pass--${status.level}`}
        href={`#${target}`}
        onClick={(e) => {
          e.preventDefault();
          jumpTo(target);
        }}
      >
        <span className='pass__name'>{name}</span>
        <PassStatusText status={status} short />
        <span className='pass__more'>
          {/* "Details" only when every row has room for it (useMoreWord) */}
          <span className='pass__more-word' aria-hidden='true'>
            Details{' '}
          </span>
          <span aria-hidden='true'>↓</span>
          <span className='visually-hidden'>Report</span>
        </span>
      </a>
    </li>
  );
}

function PassLine({
  pass,
  forecasts,
}: {
  pass: PassCondition;
  forecasts: ForecastsById;
}) {
  const status = passStatus(pass);
  const seasonal = status.level === 'seasonal';
  const updated = pass.updatedAt ? new Date(pass.updatedAt) : null;
  // Closed for winter: the long closure text and report time add nothing
  const details = seasonal
    ? []
    : [pass.roadCondition.replace(/\.$/, ''), updated && shortTime(updated)];
  const detailText = details.filter(Boolean).join(' · ');
  const temp = seasonal ? null : passTemp(pass, forecasts);
  const reopening = passReopening(pass);

  return (
    <li id={passReportId(pass.id)} className='pass-report'>
      <a
        className={`pass pass--${status.level}`}
        href={passPage(pass.id)}
        target='_blank'
        rel='noreferrer'
      >
        <span className='pass__body'>
          <span className='pass__main'>
            <span className='pass__name'>{passShortName(pass.name)}</span>
            {temp && (
              <span className='pass__temp'>
                {temp.value}°
                {temp.isForecast && (
                  <>
                    {' '}
                    <span className='pass__temp-source'>forecast</span>
                  </>
                )}
              </span>
            )}
            <PassStatusText status={status} />
          </span>
          {detailText && <span className='pass__details'>{detailText}</span>}
          {reopening && (
            <span
              className={`pass__details pass__details--reopening${reopening.isKnown ? ' pass__details--known' : ''}`}
            >
              {/* Breaks only between the date and the countdown */}
              {reopening.parts.map((part, i) => (
                <Fragment key={part}>
                  {/* The space outside: the line may break here */}
                  {i > 0 && ' '}
                  <span className='pass__nowrap'>{part}</span>
                </Fragment>
              ))}
            </span>
          )}
        </span>
        <span className='pass__more'>
          WSDOT <span aria-hidden='true'>›</span>
        </span>
      </a>
    </li>
  );
}

/** One group per pass, except the passes closed for winter: one group, at
 * the end, as they matter least */
function summaryGroups(passes: PassCondition[]): PassCondition[][] {
  const seasonal = passes.filter((p) => passStatus(p).level === 'seasonal');
  const open = passes.filter((p) => passStatus(p).level !== 'seasonal');
  if (seasonal.length < 2) return passes.map((p) => [p]);
  return [...open.map((p) => [p]), seasonal];
}

/**
 * "Details ↓" on the summary rows when it fits, else just ↓. The rows share
 * their columns, so it's every row or none: lay the rows out without the word
 * and with it, and keep it only if no row gets taller (a status that would
 * wrap) or wider than the list. Sets data-more on the list ('word' or 'arrow'); measured again when
 * the list changes width and once fonts have loaded.
 */
function useMoreWord(enabled: boolean) {
  const ref = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    const list = ref.current;
    if (!enabled || !list) return undefined;
    const fit = () => {
      const rows = [...list.querySelectorAll<HTMLElement>('.pass--summary')];
      const heights = () => rows.map((r) => r.getBoundingClientRect().height);
      list.dataset.more = 'arrow';
      const without = heights();
      list.dataset.more = 'word';
      const taller = heights().some((h, i) => h > without[i] + 1);
      // A status label never breaks inside ("Traction advised"): without
      // room, a row overflows sideways instead of growing taller
      // (the shared columns then grow wider than the list)
      const overflows = list.scrollWidth > list.clientWidth + 1;
      list.dataset.more = taller || overflows ? 'arrow' : 'word';
    };
    fit();
    let width = list.clientWidth;
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            if (list.clientWidth === width) return;
            width = list.clientWidth;
            fit();
          });
    observer?.observe(list);
    let live = true;
    document.fonts?.ready.then(() => live && fit());
    return () => {
      live = false;
      observer?.disconnect();
    };
  });
  return ref;
}

interface PassConditionsProps {
  /** WSDOT pass ids, in the order to show them */
  passIds: number[];
  /** summary: one line each, jumping to the full reports further down */
  variant?: 'summary' | 'full';
  /** A heading over the list, e.g. "Pass reports" below the cameras */
  title?: string;
}

function PassConditions({
  passIds,
  variant = 'full',
  title,
}: PassConditionsProps) {
  const passes = useAppSelector((state) => state.forecast.passes);
  const forecasts = useAppSelector(selectForecast)?.forecasts.byId;
  const shown = passIds
    .map((id) => passes?.find((p) => p.id === id))
    .filter((p): p is PassCondition => !!p);
  const listRef = useMoreWord(variant === 'summary' && shown.length > 0);
  if (shown.length === 0) return null;

  return (
    <section
      className={`passes passes--${variant}`}
      aria-label={title ? undefined : 'Pass conditions from WSDOT'}
    >
      {title && <h3 className='passes__title'>{title}</h3>}
      <ul className='passes__list' ref={listRef}>
        {variant === 'summary'
          ? summaryGroups(shown).map((group) => (
              <PassSummary key={group[0].id} passes={group} />
            ))
          : shown.map((pass) => (
              <PassLine key={pass.id} pass={pass} forecasts={forecasts} />
            ))}
      </ul>
    </section>
  );
}

export default PassConditions;
