// ForecastDetail.tsx
// The next hours at one point, for "Near me" and for today at each place:
// how fresh it is, one sentence (is it about to rain, when does it stop),
// one line for alerts, then the 24-hour strip, now, tonight, 48 hours by the
// hour and the full alerts. The strip and the hour rows mark the hours an
// alert covers (ForecastAlerts). The words come from utils/nowcast.

import { memo } from 'react';
import type { AlertInterface } from '../../../interfaces/AlertInterface';
import { alertSpans } from '../../../utils/alertDays';
import type { NearbyForecast } from '../../../features/nearby/nearbyForecast';
import classify from '../../../utils/dayCondition';
import {
  type TimelineStep,
  headline,
  isStale,
  stepCondition,
  timeline,
  tonight,
  wetSpells,
} from '../../../utils/nowcast';
import { useOfflineStatus } from '../../../utils/useOfflineStatus';
import { ageText } from '../my_location/MyLocation';
import JustUpdated from '../../ui/JustUpdated';
import RefreshButton from '../../ui/RefreshButton';
import { AlertsList, AlertsSummary } from './ForecastAlerts';
import HourTable from './HourTable';
import PrecipStrip from './PrecipStrip';
import './NearbyPage.scss';

const HOUR = 60 * 60 * 1000;
/** Feels-like only when it differs enough to dress for */
const FEELS_LIKE_SHOWN = 4;

function Now({
  forecast,
  step,
  now,
}: {
  forecast: NearbyForecast;
  step: TimelineStep;
  now: number;
}) {
  const hour = forecast.hours.find(
    (h) => h.start <= now && h.start + HOUR > now,
  );
  const detail = forecast.steps.find((s) => s.start === step.start);
  if (!hour || !detail) return null;
  const { iconClass, shortLabel } = classify(
    stepCondition(forecast, step, hour),
  );
  const temp = Math.round(detail.temp);
  const feels = Math.round(detail.feelsLike);
  return (
    <section className='nearby-now' aria-label='Now'>
      <i className={iconClass} aria-hidden='true' />
      <strong>{temp}°</strong>
      <div>
        <p>
          {shortLabel}
          {Math.abs(feels - temp) >= FEELS_LIKE_SHOWN &&
            `, feels like ${feels}°`}
        </p>
        <p>
          Wind {Math.round(detail.wind)} mph, gusts {Math.round(detail.gust)}
        </p>
      </div>
    </section>
  );
}

function Tonight({ forecast, now }: { forecast: NearbyForecast; now: number }) {
  const night = tonight(forecast, now);
  if (!night) return null;
  return (
    <section className='nearby-tonight'>
      <h2>Tonight</h2>
      <dl>
        {night.facts.map(({ label, value }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

interface ForecastDetailProps {
  forecast: NearbyForecast;
  now: number;
  /** "Near you, 3,028 ft", or "2 mi NE of North Bend, 450 ft" */
  where: string;
  /** The headline is the page's title (h1), or a heading under one (h2) */
  titleAs?: 'h1' | 'h2';
  /** Why the last update failed, if it did */
  error: string | null;
  isUpdating: boolean;
  onRefresh: () => void;
  /** Alerts here: a line under the headline, the hours they cover marked,
   * the full text at the bottom */
  alerts?: AlertInterface[];
  /** Every alert id in the forecast, for the letters (defaults to alerts) */
  letterIds?: string[];
  /** After the credit */
  note?: string;
}

function ForecastDetail({
  forecast,
  now: clock,
  where,
  titleAs: Title = 'h1',
  error,
  isUpdating,
  onRefresh,
  alerts = [],
  letterIds,
  note,
}: ForecastDetailProps) {
  const isOnline = useOfflineStatus();
  // The page's clock ticks every 30 s; a forecast can be newer than that
  const now = Math.max(clock, forecast.fetchedAt);
  const steps = timeline(forecast, now);
  const spells = wetSpells(steps);
  const words = headline(forecast, now);
  const old = isStale(forecast, now);
  const problem = isOnline ? error : 'No connection';
  const age = ageText(now - forecast.fetchedAt);
  const spans = alertSpans(alerts, now);
  const letters = letterIds ?? alerts.map((a) => a.id);

  return (
    <>
      {problem && !isUpdating && (
        <p className='nearby-problem' role='status'>
          {problem}. Showing the last forecast.
        </p>
      )}
      <header className='nearby-top'>
        <div>
          <p className='nearby-top__where'>{where}</p>
          {/* How fresh it is matters only when it's old or didn't update;
          a new update says so for a moment, then the line goes */}
          {old || problem ? (
            <p className={`nearby-top__age${old ? ' is-old' : ''}`}>
              {`${old ? 'Forecast from' : 'Updated'} ${age}`}
            </p>
          ) : (
            <p className='nearby-top__age'>
              <JustUpdated at={forecast.fetchedAt} vanish>
                Updated {age}
              </JustUpdated>
            </p>
          )}
        </div>
        {/* Pull to refresh updates it; a button only to retry a failure */}
        {problem && isOnline && (
          <RefreshButton
            className='nearby-refresh'
            label='Try again'
            isBusy={isUpdating}
            onClick={onRefresh}
          />
        )}
      </header>
      <div className='nearby-headline'>
        <Title className='nearby-title'>
          {words ? words.title : 'This forecast is too old to use'}
        </Title>
        {words?.detail && <p>{words.detail}</p>}
        {!words && <p>Refresh when you have a signal.</p>}
      </div>
      <AlertsSummary spans={spans} letterIds={letters} />
      {spells.length > 0 && (
        <PrecipStrip
          forecast={forecast}
          steps={steps}
          spells={spells}
          now={now}
          alertSpans={spans}
          letterIds={letters}
        />
      )}
      {!old && steps.length > 0 && (
        <Now forecast={forecast} step={steps[0]} now={now} />
      )}
      {words && <Tonight forecast={forecast} now={now} />}
      {words && (
        <HourTable
          forecast={forecast}
          steps={steps}
          now={now}
          alertSpans={spans}
          letterIds={letters}
        />
      )}
      <AlertsList alerts={alerts} letterIds={letters} now={now} />
      <p className='nearby-credit'>
        Weather data by{' '}
        <a href='https://open-meteo.com/' target='_blank' rel='noreferrer'>
          Open-Meteo.com
        </a>
        . Alerts by the National Weather Service.{note && ` ${note}`}
      </p>
    </>
  );
}

// A swipe re-renders the page around it with every move
export default memo(ForecastDetail);
