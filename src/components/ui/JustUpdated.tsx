// JustUpdated.tsx
// "Updated just now": green with a tick for a minute after the update, so it
// is easy to notice, then plain text like before. With `vanish` it is a
// passing message instead: green for a few seconds, then it fades and is
// gone (Near me, today at a place).

import { type ReactNode, useEffect, useState } from 'react';
import './JustUpdated.scss';

export const JUST_UPDATED_MS = 60 * 1000;
/** How long a `vanish` message stays, its fade included */
export const VANISH_MS = 4000;

interface JustUpdatedProps {
  /** When the update came in (ms) */
  at: number;
  /** Fade away after VANISH_MS instead of turning into plain text */
  vanish?: boolean;
  children: ReactNode;
}

export default function JustUpdated({
  at,
  vanish = false,
  children,
}: JustUpdatedProps) {
  const shownFor = vanish ? VANISH_MS : JUST_UPDATED_MS;
  const elapsed = Date.now() - at;
  const left = shownFor - elapsed;
  const isNew = left > 0;
  const [, rerender] = useState(0);
  useEffect(() => {
    if (!isNew) return undefined;
    const timer = setTimeout(() => rerender((n) => n + 1), left);
    return () => clearTimeout(timer);
    // `left` shrinks with every render; the end it counts to doesn't move
  }, [at, isNew, shownFor]);

  if (vanish) {
    if (!isNew) return null;
    return (
      <span
        className='just-updated just-updated--vanish'
        // Opened part-way through: the fade picks up where it would be
        style={{ animationDelay: `-${Math.max(0, elapsed)}ms` }}
      >
        <span aria-hidden='true'>✓ </span>
        {children}
      </span>
    );
  }

  return (
    <span className={isNew ? 'just-updated' : undefined}>
      {isNew && <span aria-hidden='true'>✓ </span>}
      {children}
    </span>
  );
}
