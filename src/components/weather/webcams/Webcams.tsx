// Webcams.tsx
// A region's live camera images (model/webcams.ts): a pass road's cameras
// as a carousel, others one card each, the image (tap for the operator's
// page) and what it shows. The images load
// only when this mounts (the Cams tab or /cams/:region) and lazily as they
// scroll in; big ones wait for a tap.
//
// Freshness (useWebcamStamp): while on screen they reload every
// WEBCAM_REFRESH_MS; on a revisit, or back to the app, they reload only if
// the last load is that old (a quick return reuses the cached images).
// Paused in the background and offline. "Reload" reloads now, and shows that
// it is working; the automatic reloads are quiet.

import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { format } from 'fecha';
import type { Webcam } from '../../../model/webcams';
import { useOfflineStatus } from '../../../utils/useOfflineStatus';
import JustUpdated from '../../ui/JustUpdated';
import WebcamCarousel from './WebcamCarousel';
import WebcamPicture from './WebcamPicture';
import './Webcams.scss';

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
    return sharedStamp;
  }, []);

  return { stamp, reload };
}

/** Reload's feedback shows at least this long, so a fast one is noticed */
export const RELOAD_MIN_MS = 600;
/** ...and at most this long, on a connection that doesn't answer */
export const RELOAD_MAX_MS = 10_000;

/**
 * Feedback for the Reload button: `isReloading` from the tap until the first
 * new image is in (or failed). `reloadStamp` is the stamp that tap asked for,
 * so each picture can show that its own new image is still on the way.
 */
function useReloadFeedback(reload: () => number) {
  const [reloadStamp, setReloadStamp] = useState<number | null>(null);
  const [isReloading, setIsReloading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const startedAt = useRef(0);

  const finishIn = (ms: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setIsReloading(false), ms);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  const onReload = () => {
    startedAt.current = Date.now();
    setReloadStamp(reload());
    setIsReloading(true);
    finishIn(RELOAD_MAX_MS);
  };
  const onSettled = (stamp: number) => {
    if (!isReloading || stamp !== reloadStamp) return;
    finishIn(Math.max(0, startedAt.current + RELOAD_MIN_MS - Date.now()));
  };

  return { isReloading, reloadStamp, onReload, onSettled };
}

const RELOAD_EVENT = 'webcams-reload';

/** Reload the pictures of the cameras on screen (pull to refresh) */
export const reloadWebcams = () =>
  window.dispatchEvent(new Event(RELOAD_EVENT));

interface WebcamsProps {
  cams: Webcam[];
}

function Webcams({ cams }: WebcamsProps) {
  const { stamp, reload } = useWebcamStamp();
  const { isReloading, reloadStamp, onReload, onSettled } =
    useReloadFeedback(reload);
  const isOnline = useOfflineStatus();

  const latestReload = useRef(onReload);
  latestReload.current = onReload;
  useEffect(() => {
    const onEvent = () => latestReload.current();
    window.addEventListener(RELOAD_EVENT, onEvent);
    return () => window.removeEventListener(RELOAD_EVENT, onEvent);
  }, []);

  if (cams.length === 0) {
    return <p className='webcams__note'>No webcams for this area yet.</p>;
  }

  const carousels = [
    ...new Set(cams.flatMap((cam) => (cam.carousel ? [cam.carousel] : []))),
  ];
  const cards = cams.filter((cam) => !cam.carousel);
  const pictureProps = {
    stamp,
    isReload: stamp === reloadStamp,
    onSettled,
  };

  let status: ReactNode = 'Cameras need a connection';
  if (isOnline) {
    status = isReloading ? (
      'Getting new pictures…'
    ) : (
      <JustUpdated at={stamp}>
        {`Updated ${format(new Date(stamp), 'h:mm A').toLowerCase()} · every ${WEBCAM_REFRESH_MS / 60000} min`}
      </JustUpdated>
    );
  }

  return (
    <section className='webcams' aria-label='Webcams'>
      <div className='webcams__bar'>
        <span className='webcams__time' role='status'>
          {status}
        </span>
        <button
          type='button'
          className='webcams__reload'
          onClick={onReload}
          disabled={isReloading}
        >
          {isReloading && (
            <span className='webcam-spinner' aria-hidden='true' />
          )}
          {isReloading ? 'Reloading…' : 'Reload'}
        </button>
      </div>
      {carousels.map((title) => (
        <WebcamCarousel
          key={title}
          title={title}
          cams={cams.filter((cam) => cam.carousel === title)}
          {...pictureProps}
        />
      ))}
      {cards.length > 0 && (
        <ul className='webcams__list'>
          {cards.map((cam) => (
            <li key={cam.image} className='webcam'>
              <WebcamPicture cam={cam} {...pictureProps} />
              <div className='webcam__caption'>
                <span className='webcam__label'>{cam.label}</span>
                <span className='webcam__source'>{cam.source}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default Webcams;
