// AboutSection.tsx
// Settings → About: how long ago the app and the forecast service were
// deployed, the app's version and latest changes, how fresh the forecast
// data is, and that it is all for information only (DISCLAIMER).
// The app's version comes from the build (scripts/buildInfo.ts); the
// service's from GET /health, asked when Settings first opens; the data's
// age from the forecast itself (`fetchedAt`, when the service got it from
// its weather provider).

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'fecha';
import type { BuildInfo } from '../../../interfaces/BuildInfo';
import { fetchServiceHealth } from '../../../api/health';
import { useAppSelector } from '../../../app/hooks';
import { getCacheAge } from '../../../utils/forecastCache';
import { WELCOME_PATH } from '../welcome/welcomePath';

const shortDate = (iso: string | null | undefined) => {
  const date = iso ? new Date(iso) : null;
  return date && !Number.isNaN(date.getTime())
    ? format(date, 'MMM D, h:mm a')
    : null;
};

const DAY = 24 * 60 * 60 * 1000;

/** "3 hours ago", "12 days ago", "2 months ago"; null when unknown */
export function deployedAgo(iso: string | null | undefined): string | null {
  const time = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(time)) return null;
  const months = Math.floor((Date.now() - time) / (30.4 * DAY));
  if (months < 1) return getCacheAge(time);
  return `${months} month${months > 1 ? 's' : ''} ago`;
}

function Deployed({ build }: { build: BuildInfo | undefined }) {
  const ago = deployedAgo(build?.builtAt);
  return (
    <div className='about-build__deployed'>
      {ago ? `Last deployed ${ago}` : 'Last deployed: unknown'}
    </div>
  );
}

function AppBuild() {
  const build = __BUILD_INFO__;
  return (
    <div className='about-build'>
      <div className='about-build__head'>
        <span className='about-build__name'>App</span>
        <span className='about-build__commit'>{build.commit || 'unknown'}</span>
      </div>
      <Deployed build={build} />
      {build.changes.length > 0 && (
        <ul className='about-build__changes' aria-label='App: latest changes'>
          {build.changes.map((change) => (
            <li key={change.hash}>
              <span className='about-build__subject'>{change.subject}</span>
              <span className='about-build__meta'>
                {change.hash} · {shortDate(change.date)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * "Weather data fetched Dec 16, 1:05 pm · 2 hours ago": when the service got
 * it from its weather provider (Settings' "Last updated" is this phone's
 * download)
 */
function DataAge() {
  const fetchedAt = useAppSelector((s) => s.forecast.apiForecast?.fetchedAt);
  if (!fetchedAt) return null;
  return (
    <div className='about-build__data-age'>
      Weather data fetched {format(new Date(fetchedAt), 'MMM D, h:mm a')} ·{' '}
      {getCacheAge(fetchedAt)}
    </div>
  );
}

/**
 * The app-wide "use at your own risk" words. The avalanche forecast and the
 * avalanche help page say it again where it matters most.
 */
export const DISCLAIMER =
  'For information and fun only. Forecasts can be wrong and conditions change fast, so check official sources and use your own judgement. We accept no liability for any loss, damage or injury from using this app.';

type ServiceState =
  | { status: 'loading' }
  | { status: 'ok'; build: BuildInfo | undefined }
  | { status: 'error' };

export function AboutSection({
  isOpen,
  onNavigate,
}: {
  isOpen: boolean;
  /** Closes Settings when a link leaves it */
  onNavigate?: () => void;
}) {
  const [service, setService] = useState<ServiceState>({ status: 'loading' });

  useEffect(() => {
    if (!isOpen || service.status === 'ok') return undefined;
    let cancelled = false;
    setService({ status: 'loading' });
    fetchServiceHealth()
      .then((health) => {
        if (!cancelled) setService({ status: 'ok', build: health.build });
      })
      .catch(() => {
        if (!cancelled) setService({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
    // Ask again only after a failure, when Settings opens again
  }, [isOpen]);

  return (
    <div className='setting-group about'>
      <span className='setting-label'>About</span>
      <AppBuild />
      <div className='about-build'>
        <div className='about-build__head'>
          <span className='about-build__name'>Forecast service</span>
        </div>
        {service.status === 'ok' ? (
          <Deployed build={service.build} />
        ) : (
          <div className='about-build__deployed'>
            {service.status === 'loading' ? 'Checking…' : 'Not reachable'}
          </div>
        )}
        <DataAge />
      </div>
      {/* The landing page, which opens by itself only once */}
      <Link to={WELCOME_PATH} className='about__link' onClick={onNavigate}>
        What this app does ›
      </Link>
      <p className='about__disclaimer'>{DISCLAIMER}</p>
    </div>
  );
}

export default AboutSection;
