// HikeScore.tsx
// The hiking score in a table row (date and location pages), and why: tap the
// score for a row underneath with the reasons. The tap stays on the score, so
// the rest of the row still opens the day. Wording comes from utils/hikeScore.

import { useState } from 'react';
import { RATING_LABEL, type HikeScoreResult } from '../../../utils/hikeScore';

/** Which row's reasons are open (one at a time), by row key */
export function useOpenHikeRow() {
  const [open, setOpen] = useState<string | null>(null);
  return {
    isOpen: (key: string) => open === key,
    toggle: (key: string) => setOpen((cur) => (cur === key ? null : key)),
  };
}

const reasonsId = (rowKey: string) =>
  `hike-why-${rowKey.replace(/[^a-zA-Z0-9-]/g, '-')}`;

interface HikeScoreButtonProps {
  score: HikeScoreResult;
  rowKey: string;
  isOpen: boolean;
  onToggle: () => void;
}

export function HikeScoreButton({
  score,
  rowKey,
  isOpen,
  onToggle,
}: HikeScoreButtonProps) {
  return (
    <button
      type='button'
      className='hike-btn'
      aria-expanded={isOpen}
      aria-controls={isOpen ? reasonsId(rowKey) : undefined}
      aria-label={`Hike score ${score.score}, ${RATING_LABEL[score.rating]}: ${isOpen ? 'hide' : 'show'} why`}
      onClick={(e) => {
        // Not the row's click: that opens the day
        e.stopPropagation();
        onToggle();
      }}
    >
      <span className={`score-dot score-${score.rating}`}>{score.score}</span>
      <span className='hike-btn__caret' aria-hidden='true'>
        {isOpen ? '▴' : '▾'}
      </span>
    </button>
  );
}

interface HikeReasonsRowProps {
  score: HikeScoreResult;
  rowKey: string;
  colSpan: number;
}

/** A full-width row under the scored row: the rating and what took points off */
export function HikeReasonsRow({
  score,
  rowKey,
  colSpan,
}: HikeReasonsRowProps) {
  const { reasons } = score;
  return (
    <tr className='hike-reasons-row' id={reasonsId(rowKey)}>
      <td colSpan={colSpan}>
        <p className='hike-reasons__title'>
          <span className={`hike-reasons__rating score-${score.rating}`}>
            {RATING_LABEL[score.rating]} for hiking
          </span>{' '}
          · {score.score}/100
        </p>
        {reasons.length > 0 ? (
          <ul className='hike-reasons__list'>
            {reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        ) : (
          <p className='hike-reasons__none'>No concerns</p>
        )}
      </td>
    </tr>
  );
}
