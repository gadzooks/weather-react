// PullToRefresh.tsx
// Wraps a page that refreshes when pulled down. A ring fills as you pull,
// says when to let go, then turns in the opened gap until the refresh is
// done. The gesture is easy to miss: there is always a button too, on the
// page or in Settings.

import { type ReactNode, useRef } from 'react';
import { PULL_THRESHOLD, usePullToRefresh } from '../../hooks/usePullToRefresh';
import Spinner from './Spinner';
import './PullToRefresh.scss';

interface PullToRefreshProps {
  onRefresh: () => Promise<unknown>;
  children: ReactNode;
}

export function PullToRefresh({ onRefresh, children }: PullToRefreshProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { distance, phase } = usePullToRefresh(ref, onRefresh);
  const isRefreshing = phase === 'refreshing';
  const progress = Math.min(distance / PULL_THRESHOLD, 1);

  let words = progress < 1 ? 'Pull to refresh' : 'Release to refresh';
  if (isRefreshing) words = 'Updating…';

  return (
    <div ref={ref} className={`pull-to-refresh is-${phase}`}>
      {/* Always there, so that screen readers announce the change */}
      <div
        className='pull-to-refresh__status'
        role='status'
        style={{ height: distance, opacity: isRefreshing ? 1 : progress }}
      >
        {phase !== 'idle' && (
          <span aria-hidden={!isRefreshing}>
            <Spinner progress={isRefreshing ? undefined : progress} />
            {words}
          </span>
        )}
      </div>
      <div
        className='pull-to-refresh__content'
        // None at rest: a transform would change how things inside it stick
        style={
          distance ? { transform: `translateY(${distance}px)` } : undefined
        }
      >
        {children}
      </div>
    </div>
  );
}
