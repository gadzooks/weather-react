// DangerChip.tsx
// An avalanche danger rating in the danger scale's colours: "3 Considerable",
// or just "3" (short) with the word for screen readers.

import { dangerName } from '../../../utils/avalanche';
import './DangerChip.scss';

function DangerChip({ level, short }: { level: number; short?: boolean }) {
  const rated = level >= 1 && level <= 5;
  if (!rated) {
    return <span className='danger-chip danger-chip--none'>No rating</span>;
  }
  return (
    <span className={`danger-chip danger-chip--${level}`}>
      {level}
      {short ? (
        <span className='visually-hidden'> {dangerName(level)}</span>
      ) : (
        ` ${dangerName(level)}`
      )}
    </span>
  );
}

export default DangerChip;
