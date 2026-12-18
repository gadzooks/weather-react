// WebcamPicture.tsx
// One camera's live image, linking to the operator's page: loading, loaded,
// failed (a link instead), or waiting for a tap when the image is big.

import { useState } from 'react';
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
}

function WebcamPicture({
  cam,
  stamp,
  isReload,
  onSettled,
}: WebcamPictureProps) {
  const [wanted, setWanted] = useState(!cam.tapToLoad);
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
    <a
      className={classes}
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
    </a>
  );
}

export default WebcamPicture;
