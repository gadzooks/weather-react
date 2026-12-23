// WebcamCarousel.tsx
// One pass road's cameras, west to east, one at a time: swipe the picture or
// use ‹ West / East ›. It opens at the summit. The strip is a native
// scroll-snap scroller, so page swipes (useSwipeNavigation) leave it alone.
// Only the current camera and its neighbours load, to spare mobile data.
//
// Swiping has to be found: round ‹ › on the picture's edges show there is
// more either way (a tap steps too), and "Swipe for more cameras" sits on
// the picture until the first step, in any carousel (saved, so once only).

import { useLayoutEffect, useRef, useState } from 'react';
import type { Webcam } from '../../../model/webcams';
import { loadFlag, saveFlag } from '../../../features/forecast/pointForecast';
import WebcamPicture, { type WebcamPictureProps } from './WebcamPicture';
import './WebcamCarousel.scss';

export const LS_WEBCAM_SWIPED_KEY = 'webcamCarouselSwiped';

interface WebcamCarouselProps extends Omit<WebcamPictureProps, 'cam'> {
  title: string;
  cams: Webcam[];
}

function WebcamCarousel({ title, cams, ...pictureProps }: WebcamCarouselProps) {
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      cams.findIndex((cam) => cam.start),
    ),
  );
  const [hasSwiped, setHasSwiped] = useState(() =>
    loadFlag(LS_WEBCAM_SWIPED_KEY),
  );
  const stripRef = useRef<HTMLUListElement>(null);
  // Where a button press is scrolling to: the cameras passed on the way
  // must not become the current one
  const target = useRef<number | null>(null);

  // Open at the start camera, before the first paint
  const startIndex = useRef(index);
  useLayoutEffect(() => {
    const strip = stripRef.current;
    if (strip) strip.scrollLeft = startIndex.current * strip.clientWidth;
  }, []);

  // A new camera: the user has found how to step, the hint can go
  const show = (next: number) => {
    setIndex(next);
    if (next !== index && !hasSwiped) {
      setHasSwiped(true);
      saveFlag(LS_WEBCAM_SWIPED_KEY, true);
    }
  };

  const goTo = (next: number) => {
    const strip = stripRef.current;
    if (!strip || next < 0 || next >= cams.length) return;
    const reduce = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)',
    )?.matches;
    target.current = next;
    show(next);
    strip.scrollTo?.({
      left: next * strip.clientWidth,
      behavior: reduce ? 'auto' : 'smooth',
    });
  };

  const onScroll = () => {
    const strip = stripRef.current;
    if (!strip || !strip.clientWidth) return;
    const position = strip.scrollLeft / strip.clientWidth;
    if (target.current !== null) {
      if (Math.abs(position - target.current) < 0.02) target.current = null;
      return;
    }
    show(Math.min(cams.length - 1, Math.max(0, Math.round(position))));
  };
  // The user takes over from a button's scroll
  const onGrab = () => {
    target.current = null;
  };

  const cam = cams[index];
  const prev = cams[index - 1];
  const next = cams[index + 1];

  return (
    <section className='webcam-carousel' aria-label={`${title} cameras`}>
      <h3 className='webcam-carousel__title'>{title}</h3>
      <div className='webcam-carousel__view'>
        <ul
          ref={stripRef}
          className='webcam-carousel__strip'
          onScroll={onScroll}
          onTouchStart={onGrab}
          onWheel={onGrab}
        >
          {cams.map((c, i) => (
            <li key={c.image} className='webcam-carousel__slide'>
              {Math.abs(i - index) <= 1 && (
                <WebcamPicture cam={c} {...pictureProps} />
              )}
            </li>
          ))}
        </ul>
        {/* The edges say "more this way"; West / East below are the
            labelled buttons, so these stay out of the tab order */}
        {prev && (
          <button
            type='button'
            className='webcam-carousel__edge webcam-carousel__edge--prev'
            onClick={() => goTo(index - 1)}
            tabIndex={-1}
            aria-hidden='true'
          >
            ‹
          </button>
        )}
        {next && (
          <button
            type='button'
            className='webcam-carousel__edge webcam-carousel__edge--next'
            onClick={() => goTo(index + 1)}
            tabIndex={-1}
            aria-hidden='true'
          >
            ›
          </button>
        )}
        {!hasSwiped && (
          <p className='webcam-carousel__hint'>
            <span aria-hidden='true'>‹ </span>Swipe for more cameras
            <span aria-hidden='true'> ›</span>
          </p>
        )}
      </div>
      <div className='webcam-carousel__bar'>
        <button
          type='button'
          className='webcam-carousel__step'
          onClick={() => goTo(index - 1)}
          disabled={!prev}
          aria-label={prev ? `West: ${prev.label}` : 'West'}
        >
          <span aria-hidden='true'>‹</span> West
        </button>
        <div className='webcam-carousel__caption' aria-live='polite'>
          <span className='webcam__label'>{cam.label}</span>
          <span className='webcam__source'>
            {cam.place} · {index + 1} of {cams.length}
          </span>
        </div>
        <button
          type='button'
          className='webcam-carousel__step'
          onClick={() => goTo(index + 1)}
          disabled={!next}
          aria-label={next ? `East: ${next.label}` : 'East'}
        >
          East <span aria-hidden='true'>›</span>
        </button>
      </div>
    </section>
  );
}

export default WebcamCarousel;
