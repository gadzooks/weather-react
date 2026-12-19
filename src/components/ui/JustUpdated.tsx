// JustUpdated.tsx
// "Updated just now": green with a tick for a minute after the update, so it
// is easy to notice, then plain text like before.

import { type ReactNode, useEffect, useState } from 'react';
import './JustUpdated.scss';

export const JUST_UPDATED_MS = 60 * 1000;

interface JustUpdatedProps {
  /** When the update came in (ms) */
  at: number;
  children: ReactNode;
}

export default function JustUpdated({ at, children }: JustUpdatedProps) {
  const left = at + JUST_UPDATED_MS - Date.now();
  const isNew = left > 0;
  const [, rerender] = useState(0);
  useEffect(() => {
    if (!isNew) return undefined;
    const timer = setTimeout(() => rerender((n) => n + 1), left);
    return () => clearTimeout(timer);
    // `left` shrinks with every render; the end it counts to doesn't move
  }, [at, isNew]);

  return (
    <span className={isNew ? 'just-updated' : undefined}>
      {isNew && <span aria-hidden='true'>✓ </span>}
      {children}
    </span>
  );
}
