// RefreshButton.tsx
// A button that fetches something: while that runs it is disabled, with a
// spinner and "Updating…". Shown for at least BUSY_MIN_MS, so a fast answer
// is still seen to have happened.

import { useEffect, useRef, useState } from 'react';
import Spinner from './Spinner';
import './RefreshButton.scss';

const BUSY_MIN_MS = 600;

/** `busy`, but true for at least BUSY_MIN_MS */
function useBusy(busy: boolean): boolean {
  const [isHeld, setHeld] = useState(busy);
  const since = useRef(0);
  useEffect(() => {
    if (busy) {
      since.current = Date.now();
      setHeld(true);
      return undefined;
    }
    const left = since.current + BUSY_MIN_MS - Date.now();
    const timer = setTimeout(() => setHeld(false), Math.max(0, left));
    return () => clearTimeout(timer);
  }, [busy]);
  return busy || isHeld;
}

interface RefreshButtonProps {
  label: string;
  isBusy: boolean;
  onClick: () => void;
  className?: string;
}

export default function RefreshButton({
  label,
  isBusy,
  onClick,
  className = '',
}: RefreshButtonProps) {
  const busy = useBusy(isBusy);
  return (
    <button
      type='button'
      className={`refresh-btn ${className}`}
      onClick={onClick}
      disabled={busy}
      aria-busy={busy}
    >
      {busy && <Spinner />}
      {busy ? 'Updating…' : label}
    </button>
  );
}
