// Webcams.tsx
// A region's live camera images (model/webcams.ts), one card each: the
// image (tap for the operator's page) and what it shows. The images load
// only when this mounts (the Cams tab or /cams/:region) and lazily as they
// scroll in; big ones wait for a tap.
//
// Freshness (useWebcamStamp): while on screen they reload every
// WEBCAM_REFRESH_MS; on a revisit, or back to the app, they reload only if
// the last load is that old (a quick return reuses the cached images).
// Paused in the background and offline. "Reload" reloads now.

import { useCallback, useEffect, useState } from 'react';
import { format } from 'fecha';
import type { Webcam } from '../../../model/webcams';
import { useOfflineStatus } from '../../../utils/useOfflineStatus';
import './Webcams.scss';

/** The image URL with a stamp, so Reload (and a new visit) skips the cache */
export function freshUrl(image: string, stamp: number): string {
  return `${image}${image.includes('?') ? '&' : '?'}t=${stamp}`;
}

/** How often camera images reload (WSDOT and NPS update every few minutes) */
export const WEBCAM_REFRESH_MS = 5 * 60 * 1000;

// The last load, shared by every Webcams on any page, for this app session
let sharedStamp = 0;

/** The current stamp, or a new one when it is due (and we're online) */
function dueStamp(now: number): number {
  if (now - sharedStamp >= WEBCAM_REFRESH_MS && navigator.onLine) {
    sharedStamp = now;
  }
  return sharedStamp || now;
}

/** For tests: forget the last load */
export function resetWebcamStamp() {
  sharedStamp = 0;
}

/** The stamp for image URLs; it changes when the images should reload */
export function useWebcamStamp() {
  const [stamp, setStamp] = useState(() => dueStamp(Date.now()));

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const hidden = () => document.visibilityState === 'hidden';
    // One timer to the next due time; none while hidden or offline (phones
    // also stall timers in the background): the events below catch up
    const schedule = () => {
      clearTimeout(timer);
      if (hidden() || !navigator.onLine) return;
      const wait = Math.max(0, sharedStamp + WEBCAM_REFRESH_MS - Date.now());
      timer = setTimeout(() => {
        setStamp(dueStamp(Date.now()));
        schedule();
      }, wait);
    };
    const catchUp = () => {
      if (!hidden()) setStamp(dueStamp(Date.now()));
      schedule();
    };
    schedule();
    document.addEventListener('visibilitychange', catchUp);
    window.addEventListener('online', catchUp);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', catchUp);
      window.removeEventListener('online', catchUp);
    };
  }, []);

  const reload = useCallback(() => {
    sharedStamp = Date.now();
    setStamp(sharedStamp);
  }, []);

  return { stamp, reload };
}

function WebcamCard({ cam, stamp }: { cam: Webcam; stamp: number }) {
  const [wanted, setWanted] = useState(!cam.tapToLoad);
  // Which load (stamp) finished or failed: a Reload starts over by itself
  const [loadedAt, setLoadedAt] = useState<number | null>(null);
  const [failedAt, setFailedAt] = useState<number | null>(null);
  let state: 'loading' | 'loaded' | 'error' = 'loading';
  if (failedAt === stamp) state = 'error';
  else if (loadedAt !== null) state = 'loaded';

  let picture;
  if (!wanted) {
    picture = (
      <button
        type='button'
        className='webcam__frame webcam__load'
        onClick={() => setWanted(true)}
      >
        Show image · {cam.tapToLoad}
      </button>
    );
  } else if (state === 'error') {
    picture = (
      <a
        className='webcam__frame webcam__error'
        href={cam.link}
        target='_blank'
        rel='noreferrer'
      >
        Image didn&apos;t load. Open on {cam.source} ›
      </a>
    );
  } else {
    picture = (
      <a
        className={`webcam__frame${state === 'loading' ? ' webcam__frame--loading' : ''}`}
        href={cam.link}
        target='_blank'
        rel='noreferrer'
        aria-label={`${cam.label}, open on ${cam.source}`}
      >
        <img
          src={freshUrl(cam.image, stamp)}
          alt={cam.label}
          loading='lazy'
          decoding='async'
          onLoad={() => setLoadedAt(stamp)}
          onError={() => setFailedAt(stamp)}
        />
      </a>
    );
  }

  return (
    <li className='webcam'>
      {picture}
      <div className='webcam__caption'>
        <span className='webcam__label'>{cam.label}</span>
        <span className='webcam__source'>{cam.source}</span>
      </div>
    </li>
  );
}

interface WebcamsProps {
  cams: Webcam[];
}

function Webcams({ cams }: WebcamsProps) {
  const { stamp, reload } = useWebcamStamp();
  const isOnline = useOfflineStatus();

  if (cams.length === 0) {
    return <p className='webcams__note'>No webcams for this area yet.</p>;
  }

  return (
    <section className='webcams' aria-label='Webcams'>
      <div className='webcams__bar'>
        <span className='webcams__time'>
          {isOnline
            ? `Updated ${format(new Date(stamp), 'h:mm A').toLowerCase()} · every ${WEBCAM_REFRESH_MS / 60000} min`
            : 'Cameras need a connection'}
        </span>
        <button type='button' className='webcams__reload' onClick={reload}>
          Reload
        </button>
      </div>
      <ul className='webcams__list'>
        {cams.map((cam) => (
          <WebcamCard key={cam.image} cam={cam} stamp={stamp} />
        ))}
      </ul>
    </section>
  );
}

export default Webcams;
