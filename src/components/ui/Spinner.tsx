// Spinner.tsx
// A ring that turns while something loads. With `progress` (0 to 1) it stands
// still and fills instead: how far a pull has come. Always next to words, so
// it is hidden from screen readers, and it stays still with reduced motion.

import './Spinner.scss';

const LENGTH = 2 * Math.PI * 9;

export default function Spinner({ progress }: { progress?: number }) {
  const isTurning = progress === undefined;
  return (
    <svg
      className={`spinner${isTurning ? ' spinner--turning' : ''}`}
      viewBox='0 0 24 24'
      aria-hidden='true'
    >
      <circle className='spinner__track' cx='12' cy='12' r='9' />
      <circle
        className='spinner__arc'
        cx='12'
        cy='12'
        r='9'
        strokeDasharray={`${LENGTH * (isTurning ? 0.3 : progress)} ${LENGTH}`}
      />
    </svg>
  );
}
