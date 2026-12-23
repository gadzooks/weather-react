// LoadingSkeleton.tsx
// What App shows while the first forecast loads: the home grid's shape in
// soft placeholder blocks (a row of days, region headings, location rows),
// under one quiet "Loading forecast…" line. Phones get five day columns, as
// the grid shows; wider screens seven.

import './LoadingSkeleton.scss';

const DAYS = 7;
// Placeholder rows per region, and how long each name bar is (% of its column)
const REGIONS = [
  [78, 62, 86, 70, 58],
  [66, 82, 54, 74],
];

function DayCells({ head = false }: { head?: boolean }) {
  return (
    <>
      {Array.from({ length: DAYS }, (_, i) => (
        <div
          key={i}
          className={`loading-skeleton__cell${i >= 5 ? ' loading-skeleton__cell--wide' : ''}`}
        >
          {head ? (
            <>
              <span className='loading-skeleton__bar loading-skeleton__bar--day' />
              <span className='loading-skeleton__bar loading-skeleton__bar--date' />
            </>
          ) : (
            <>
              <span className='loading-skeleton__icon' />
              <span className='loading-skeleton__bar loading-skeleton__bar--temp' />
            </>
          )}
        </div>
      ))}
    </>
  );
}

function LoadingSkeleton() {
  return (
    <div className='loading loading-skeleton'>
      <p className='loading-skeleton__status' role='status'>
        Loading forecast…
      </p>
      <div className='loading-skeleton__grid' aria-hidden='true'>
        <div className='loading-skeleton__row loading-skeleton__row--head'>
          <div className='loading-skeleton__name' />
          <DayCells head />
        </div>
        {REGIONS.map((names, r) => (
          <div key={r} className='loading-skeleton__region'>
            <div className='loading-skeleton__heading'>
              <span className='loading-skeleton__bar' />
            </div>
            {names.map((width, i) => (
              <div key={i} className='loading-skeleton__row'>
                <div className='loading-skeleton__name'>
                  <span
                    className='loading-skeleton__bar'
                    style={{ width: `${width}%` }}
                  />
                </div>
                <DayCells />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export default LoadingSkeleton;
