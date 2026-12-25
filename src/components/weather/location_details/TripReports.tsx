// TripReports.tsx - Displays WTA trip reports with lazy loading

import { useState, useEffect } from 'react';
import type {
  TripReport,
  TripReportResponse,
} from '../../../interfaces/TripReportInterface';
import './TripReports.scss';
import apiFetch from '../../../api/apiFetch';
import { useOpenHikeRow } from '../common/HikeScore';
import {
  HikeAvalancheLine,
  HikeAvalancheReasons,
} from '../avalanche/HikeAvalanche';
import useHikeRatings, {
  type HikeAvalancheState,
} from '../avalanche/useHikeRatings';
import { useAvalancheConsent } from '../../../utils/avalancheConsent';

const WEATHER_API = import.meta.env.VITE_WEATHER_API;

// Loaded reports, per region, for the life of the page: going back to the
// tab (or to a location in the same region) shows them at once. Same 30
// minutes as the API's own cache.
const CACHE_MS = 30 * 60 * 1000;
interface CachedReports {
  reports: TripReport[];
  totalCount: number;
  fetchedAt: number;
}
const reportsCache = new Map<string, CachedReports>();
// Until the user agrees avalanche danger is for information only, no hike is
// rated (nothing fetched, no "Checking…"); the forecast above asks
const NO_REPORTS: TripReport[] = [];

const cacheKey = (region: string, subRegion?: string) =>
  `${region}|${subRegion && subRegion !== 'all' ? subRegion : ''}`;

function freshReports(key: string): CachedReports | undefined {
  const hit = reportsCache.get(key);
  return hit && Date.now() - hit.fetchedAt < CACHE_MS ? hit : undefined;
}

/** For tests */
export function clearTripReportsCache() {
  reportsCache.clear();
}

/** Placeholder cards in the shape of the real ones, while they load */
function TripReportsSkeleton() {
  return (
    <div className='trip-reports-container' aria-busy='true'>
      <div className='trip-reports-header'>
        <span className='total-count' role='status'>
          Loading trip reports…
        </span>
      </div>
      <div className='trip-reports-list' aria-hidden='true'>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className='trip-report-card trip-report-skeleton'>
            <div className='trip-report-header'>
              <div className='skel skel-thumb' />
              <div className='trip-report-info'>
                <div className='skel skel-title' />
                <div className='skel skel-meta' />
                <div className='skel-chips'>
                  <span className='skel skel-chip' />
                  <span className='skel skel-chip' />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface TripReportsProps {
  wtaRegion?: string;
  wtaSubRegion?: string;
  isActive: boolean; // Only fetch when tab is active
}

type LoadingState = 'idle' | 'loading' | 'success' | 'error';

interface TripReportCardProps {
  report: TripReport;
  /** The avalanche danger on the report's hike (none while loading) */
  avalanche?: HikeAvalancheState;
  avalancheOpen: boolean;
  onAvalancheToggle: () => void;
}

function TripReportCard({
  report,
  avalanche,
  avalancheOpen,
  onAvalancheToggle,
}: TripReportCardProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className='trip-report-card'>
      <div
        className='trip-report-header'
        onClick={() => setExpanded(!expanded)}
      >
        {report.thumbnailUrl && (
          <img
            src={report.thumbnailUrl}
            alt={report.trailName}
            className='trip-report-thumbnail'
            loading='lazy'
          />
        )}
        <div className='trip-report-info'>
          <h3 className='trip-report-title'>{report.trailName}</h3>
          <div className='trip-report-meta'>
            <span className='trip-report-date'>{report.date}</span>
            <span className='trip-report-author'>by {report.author.name}</span>
          </div>
          {report.conditions.length > 0 && (
            <div className='trip-report-conditions'>
              {report.conditions.map((condition) => (
                <span key={condition} className='condition-badge'>
                  {condition}
                </span>
              ))}
            </div>
          )}
          <div className='trip-report-stats'>
            {report.photoCount > 0 && (
              <span className='photo-count'>{report.photoCount} photos</span>
            )}
            {report.helpfulCount > 0 && (
              <span className='helpful-count'>
                {report.helpfulCount} found helpful
              </span>
            )}
            <a
              href={report.reportUrl}
              target='_blank'
              rel='noreferrer'
              className='view-on-wta-link'
              onClick={(e) => e.stopPropagation()}
            >
              View on WTA
            </a>
          </div>
        </div>
        <span className={`expand-icon ${expanded ? 'expanded' : ''}`}>
          {expanded ? '−' : '+'}
        </span>
      </div>
      {avalanche && (
        <>
          <HikeAvalancheLine
            rating={avalanche}
            reportId={report.id}
            isOpen={avalancheOpen}
            onToggle={onAvalancheToggle}
          />
          {avalancheOpen && (
            <HikeAvalancheReasons rating={avalanche} reportId={report.id} />
          )}
        </>
      )}
      {expanded && (
        <div className='trip-report-body'>
          <p>{report.body}</p>
          <a
            href={report.reportUrl}
            target='_blank'
            rel='noreferrer'
            className='view-on-wta'
          >
            View on WTA
          </a>
        </div>
      )}
    </div>
  );
}

function TripReports({ wtaRegion, wtaSubRegion, isActive }: TripReportsProps) {
  const key = wtaRegion ? cacheKey(wtaRegion, wtaSubRegion) : '';
  const cached = key ? freshReports(key) : undefined;
  const [reports, setReports] = useState<TripReport[]>(cached?.reports ?? []);
  const [totalCount, setTotalCount] = useState(cached?.totalCount ?? 0);
  const [loadingState, setLoadingState] = useState<LoadingState>(
    cached ? 'success' : 'idle',
  );
  const [error, setError] = useState<string | null>(null);
  const avalancheShown = useAvalancheConsent().shown;
  const avalanche = useHikeRatings(avalancheShown ? reports : NO_REPORTS);
  // One card's avalanche reasons open at a time
  const openAvalanche = useOpenHikeRow();
  // Retry bumps this, which runs the fetch again
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!isActive || !wtaRegion) return undefined;

    // Seen recently: show it, no request
    const hit = freshReports(key);
    if (hit) {
      setReports(hit.reports);
      setTotalCount(hit.totalCount);
      setLoadingState('success');
      return undefined;
    }

    // A response for a region we've left (or a later attempt) is ignored
    let stale = false;

    const fetchReports = async () => {
      setLoadingState('loading');
      setError(null);

      try {
        const params = new URLSearchParams({ region: wtaRegion, page: '1' });
        if (wtaSubRegion && wtaSubRegion !== 'all') {
          params.append('subregion', wtaSubRegion);
        }

        const response = await apiFetch(
          `${WEATHER_API}/api/wta/reports?${params.toString()}`,
          { maxRetries: 0 },
        );

        if (!response.ok) {
          throw new Error(`Failed to fetch trip reports: ${response.status}`);
        }

        const json = await response.json();
        const data: TripReportResponse = json.data;
        reportsCache.set(key, {
          reports: data.reports,
          totalCount: data.totalCount,
          fetchedAt: Date.now(),
        });
        if (stale) return;

        setReports(data.reports);
        setTotalCount(data.totalCount);
        setLoadingState('success');
      } catch (err) {
        if (stale) return;
        setError(err instanceof Error ? err.message : 'Unknown error');
        setLoadingState('error');
      }
    };

    fetchReports();
    return () => {
      stale = true;
    };
  }, [isActive, key, wtaRegion, wtaSubRegion, attempt]);

  if (!wtaRegion) {
    return (
      <div className='trip-reports-container'>
        <p className='no-region'>No region data available for trip reports.</p>
      </div>
    );
  }

  if (loadingState === 'idle' || loadingState === 'loading') {
    return <TripReportsSkeleton />;
  }

  if (loadingState === 'error') {
    return (
      <div className='trip-reports-container'>
        <div className='error-message'>
          <p>Failed to load trip reports</p>
          <p className='error-detail'>{error}</p>
          <button type='button' onClick={() => setAttempt((n) => n + 1)}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className='trip-reports-container'>
      <div className='trip-reports-header'>
        <span className='total-count'>
          {totalCount.toLocaleString()} trip reports
        </span>
      </div>
      <div className='trip-reports-list'>
        {reports.map((report) => (
          <TripReportCard
            key={report.id}
            report={report}
            avalanche={avalanche.get(report.id)}
            avalancheOpen={openAvalanche.isOpen(report.id)}
            onAvalancheToggle={() => openAvalanche.toggle(report.id)}
          />
        ))}
      </div>
      {reports.length === 0 && (
        <p className='no-reports'>No trip reports found for this area.</p>
      )}
    </div>
  );
}

export default TripReports;
