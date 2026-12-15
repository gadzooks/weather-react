// DayStrip.tsx
// A row of day chips under the one-day page header: shows which day you are
// on among the forecast days (so a swipe visibly moves along it) and jumps to
// any day. Alert days blink, like everywhere else.

import { useLayoutEffect, useRef } from 'react';
import { format, parse } from 'fecha';
import './DayStrip.scss';

interface DayStripProps {
  dates: string[];
  current: string;
  alertDays: boolean[];
  onSelect: (date: string) => void;
}

function DayStrip({ dates, current, alertDays, onSelect }: DayStripProps) {
  const stripRef = useRef<HTMLDivElement>(null);

  // Keep the current day centered, without scrolling the page
  useLayoutEffect(() => {
    const strip = stripRef.current;
    const chip = strip?.querySelector<HTMLElement>('[aria-current="date"]');
    if (!strip || !chip) return;
    const left = chip.offsetLeft - (strip.clientWidth - chip.offsetWidth) / 2;
    strip.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
  }, [current]);

  return (
    <div className='day-strip' ref={stripRef} role='tablist'>
      {dates.map((date, i) => {
        const d = parse(date, 'YYYY-MM-DD');
        if (!d) return null;
        const isCurrent = date === current;
        const weekend = d.getDay() === 0 || d.getDay() === 6;
        const classes = [
          'day-chip',
          isCurrent ? 'day-chip--current' : '',
          weekend ? 'day-chip--weekend' : '',
          alertDays[i] ? 'alert-for-this-day' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return (
          <button
            key={date}
            type='button'
            role='tab'
            aria-selected={isCurrent}
            aria-current={isCurrent ? 'date' : undefined}
            aria-label={format(d, 'dddd, MMMM D')}
            className={classes}
            onClick={() => !isCurrent && onSelect(date)}
          >
            <span className='day-chip__dow'>{format(d, 'ddd')}</span>
            <span className='day-chip__date'>{format(d, 'D')}</span>
          </button>
        );
      })}
    </div>
  );
}

export default DayStrip;
