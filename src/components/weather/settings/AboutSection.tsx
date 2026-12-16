// AboutSection.tsx
// Settings → About: which version of the app and of the forecast service is
// running, with their latest changes, and how fresh the forecast data is.
// The app's version comes from the build (scripts/buildInfo.ts); the
// service's from GET /health, asked when Settings first opens; the data's
// age from the forecast itself (`fetchedAt`, when the service got it from
// its weather provider).

import { useEffect, useState, type ReactNode } from 'react';
import { format } from 'fecha';
import type { BuildInfo } from '../../../interfaces/BuildInfo';
import { fetchServiceHealth } from '../../../api/health';
import { useAppSelector } from '../../../app/hooks';
import { getCacheAge } from '../../../utils/forecastCache';

const shortDate = (iso: string | null | undefined) => {
  const date = iso ? new Date(iso) : null;
  return date && !Number.isNaN(date.getTime())
    ? format(date, 'MMM D, h:mm a')
    : null;
};

function BuildDetails({
  name,
  build,
  children,
}: {
  name: string;
  build: BuildInfo;
  /** Lines under the name, before the build */
  children?: ReactNode;
}) {
  const built = shortDate(build.builtAt);
  return (
    <div className='about-build'>
      <div className='about-build__head'>
        <span className='about-build__name'>{name}</span>
        <span className='about-build__commit'>{build.commit || 'unknown'}</span>
      </div>
      {children}
      {built && <div className='about-build__when'>Built {built}</div>}
      {build.changes.length > 0 && (
        <ul
          className='about-build__changes'
          aria-label={`${name}: latest changes`}
        >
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
  const fetchedAt = useAppSelector((s) => s.forecast.forecast?.fetchedAt);
  if (!fetchedAt) return null;
  return (
    <div className='about-build__data-age'>
      Weather data fetched {format(new Date(fetchedAt), 'MMM D, h:mm a')} ·{' '}
      {getCacheAge(fetchedAt)}
    </div>
  );
}

type ServiceState =
  | { status: 'loading' }
  | { status: 'ok'; build: BuildInfo | undefined }
  | { status: 'error' };

export function AboutSection({ isOpen }: { isOpen: boolean }) {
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
      <BuildDetails name='App' build={__BUILD_INFO__} />
      {service.status === 'ok' && service.build ? (
        <BuildDetails name='Forecast service' build={service.build}>
          <DataAge />
        </BuildDetails>
      ) : (
        <div className='about-build'>
          <div className='about-build__head'>
            <span className='about-build__name'>Forecast service</span>
          </div>
          <DataAge />
          <div className='about-build__when'>
            {service.status === 'loading' && 'Checking…'}
            {service.status === 'error' && 'Not reachable'}
            {/* Deployed before it reported its build */}
            {service.status === 'ok' && 'Running; no version reported'}
          </div>
        </div>
      )}
    </div>
  );
}

export default AboutSection;
