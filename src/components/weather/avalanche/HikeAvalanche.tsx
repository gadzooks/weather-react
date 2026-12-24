// HikeAvalanche.tsx
// On a trip report card: the avalanche danger where the report's hike goes,
// on the forecast day, and why. The line ("Avalanche [3 Considerable] on
// steep open slopes up to 3,900 ft today ▾") is a button; its reasons open
// under it, one block per trail. All of it comes from utils/avalanche
// (rateHike and its words); nothing is worked out here.

import {
  expiredWords,
  hikeLineWords,
  hikeReasons,
  unratedWords,
  type TrailRating,
} from '../../../utils/avalanche';
import { Link } from 'react-router-dom';
import Spinner from '../../ui/Spinner';
import { AVALANCHE_HELP_PATH } from './AvalancheHelp';
import DangerChip from './DangerChip';
import type { HikeAvalancheState } from './useHikeRatings';
import './HikeAvalanche.scss';

export const avalancheReasonsId = (reportId: string) =>
  `avy-why-${reportId.replace(/[^a-zA-Z0-9-]/g, '-')}`;

interface LineProps {
  rating: HikeAvalancheState;
  reportId: string;
  isOpen: boolean;
  onToggle: () => void;
}

/** The one line; nothing for a hike with no rating to show */
export function HikeAvalancheLine({
  rating,
  reportId,
  isOpen,
  onToggle,
}: LineProps) {
  if (rating.kind === 'none') return null;
  if (rating.kind === 'checking') {
    // While the hike and its zone's forecast load, after the reports show
    return (
      <p className='hike-avy hike-avy--checking'>
        <Spinner /> Checking avalanche danger…
      </p>
    );
  }
  if (rating.kind === 'unrated' || rating.kind === 'expired') {
    return (
      <p className='hike-avy hike-avy--quiet'>
        {rating.kind === 'unrated'
          ? unratedWords(rating.zone, rating.dayWord)
          : expiredWords(rating.expired)}
      </p>
    );
  }
  const { worst, multiple } = rating;
  return (
    <button
      type='button'
      className='hike-avy hike-avy__toggle'
      aria-expanded={isOpen}
      aria-controls={isOpen ? avalancheReasonsId(reportId) : undefined}
      onClick={(e) => {
        // Not the card's own tap, which opens the report
        e.stopPropagation();
        onToggle();
      }}
    >
      <span className='hike-avy__label'>Avalanche</span>{' '}
      <DangerChip level={worst.level} />{' '}
      <span className='hike-avy__where'>{hikeLineWords(worst, multiple)}</span>
      <span className='hike-avy__caret' aria-hidden='true'>
        {isOpen ? '▴' : '▾'}
      </span>
    </button>
  );
}

function TrailReasons({ r, named }: { r: TrailRating; named: boolean }) {
  return (
    <div className='hike-avy-why__trail'>
      {named && <h4 className='hike-avy-why__name'>{r.trail.name}</h4>}
      <ul className='hike-avy-why__list'>
        {hikeReasons(r).map(({ label, text }) => (
          <li key={`${label}:${text}`}>
            <span className='hike-avy-why__label'>{label}:</span> {text}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Why: zone, elevations, danger there, slopes, problems, terrain, the next day */
export function HikeAvalancheReasons({
  rating,
  reportId,
}: {
  rating: HikeAvalancheState;
  reportId: string;
}) {
  if (rating.kind !== 'rated') return null;
  const { trails, multiple } = rating;
  // Trails in different zones: a link to each zone's forecast
  const zones = trails
    .map((r) => r.zone)
    .filter((z, i, all) => all.findIndex((y) => y.id === z.id) === i);
  return (
    <div
      className='hike-avy-why'
      id={avalancheReasonsId(reportId)}
      role='region'
      aria-label='Avalanche danger: why'
    >
      {trails.map((r) => (
        <TrailReasons key={r.trail.slug} r={r} named={multiple} />
      ))}
      <p className='hike-avy-why__foot'>
        <em>Trailhead elevation estimated from WTA&apos;s gain.</em>
        {trails.some((r) => r.slopes) && (
          // Credit the data the Slopes reason comes from (ODbL, CC BY 4.0);
          // the links are on the help page
          <span className='hike-avy-why__credit'>
            Slopes from map data © OpenStreetMap contributors and USDA Forest
            Service tree cover.
          </span>
        )}
        <span className='hike-avy-why__disclaimer'>
          For information only, not a safety tool; we accept no liability for
          any harm.
        </span>
        {zones.map((zone) => (
          <a key={zone.id} href={zone.link} target='_blank' rel='noreferrer'>
            {zones.length > 1
              ? `${zone.name} on NWAC ›`
              : 'Full forecast on NWAC ›'}
          </a>
        ))}
        <Link to={AVALANCHE_HELP_PATH}>How this is worked out ›</Link>
      </p>
    </div>
  );
}
