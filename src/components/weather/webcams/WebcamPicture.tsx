// WebcamPicture.tsx
// One camera's live image: loading, loaded, failed (a link instead), or
// waiting for a tap when the image is big. A tap on the image asks first
// ("Open on WSDOT ›" / "Cancel", on the picture), so a stray tap while
// swiping doesn't leave the app.

import { useEffect, useRef, useState } from 'react';
import type { Webcam } from '../../../model/webcams';

/** The image URL with a stamp, so Reload (and a new visit) skips the cache */
export function freshUrl(image: string, stamp: number): string {
  return `${image}${image.includes('?') ? '&' : '?'}t=${stamp}`;
}

export interface WebcamPictureProps {
  cam: Webcam;
  /** When to load the image as of; a new stamp loads a new image */
  stamp: number;
  /** The user asked for this load: show that the new image is on its way */
  isReload: boolean;
  /** The image for this stamp loaded or failed */
  onSettled: (stamp: number) => void;
  /** In a carousel: the camera on screen. Stepping away cancels the
   * question */
  isCurrent?: boolean;
}

function WebcamPicture({
  cam,
  stamp,
  isReload,
  onSettled,
  isCurrent = true,
}: WebcamPictureProps) {
  const [wanted, setWanted] = useState(!cam.tapToLoad);
  const [isAsking, setIsAsking] = useState(false);
  const [wasCurrent, setWasCurrent] = useState(isCurrent);
  if (wasCurrent !== isCurrent) {
    setWasCurrent(isCurrent);
    if (!isCurrent) setIsAsking(false);
  }
  const openRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (isAsking) openRef.current?.focus();
  }, [isAsking]);
  // Which load (stamp) finished or failed: a Reload starts over by itself
  const [loadedAt, setLoadedAt] = useState<number | null>(null);
  const [failedAt, setFailedAt] = useState<number | null>(null);

  if (!wanted) {
    return (
      <button
        type='button'
        className='webcam__frame webcam__load'
        onClick={() => setWanted(true)}
      >
        Show image · {cam.tapToLoad}
      </button>
    );
  }
  if (failedAt === stamp) {
    return (
      <a
        className='webcam__frame webcam__error'
        href={cam.link}
        target='_blank'
        rel='noreferrer'
      >
        Image didn&apos;t load. Open on {cam.source} ›
      </a>
    );
  }

  const isUpdating = isReload && loadedAt !== null && loadedAt !== stamp;
  const classes = [
    'webcam__frame',
    loadedAt === null ? 'webcam__frame--loading' : '',
    isUpdating ? 'webcam__frame--updating' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div className='webcam__picture'>
      <button
        type='button'
        className={`${classes} webcam__open`}
        onClick={() => setIsAsking(true)}
        aria-label={`${cam.label}, open on ${cam.source}`}
        aria-expanded={isAsking}
      >
        <img
          src={freshUrl(cam.image, stamp)}
          alt={cam.label}
          loading='lazy'
          decoding='async'
          onLoad={() => {
            setLoadedAt(stamp);
            onSettled(stamp);
          }}
          onError={() => {
            setFailedAt(stamp);
            onSettled(stamp);
          }}
        />
        {isUpdating && <span className='webcam-spinner' aria-hidden='true' />}
      </button>
      {isAsking && (
        <div
          className='webcam__ask'
          role='group'
          aria-label={`Open ${cam.label} on ${cam.source}?`}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setIsAsking(false);
          }}
        >
          <p className='webcam__ask-text'>See this camera on {cam.source}?</p>
          <div className='webcam__ask-actions'>
            <button
              type='button'
              className='webcam__ask-cancel'
              onClick={() => setIsAsking(false)}
            >
              Cancel
            </button>
            <a
              ref={openRef}
              className='webcam__ask-open'
              href={cam.link}
              target='_blank'
              rel='noreferrer'
              onClick={() => setIsAsking(false)}
            >
              Open on {cam.source} <span aria-hidden='true'>›</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

export default WebcamPicture;
