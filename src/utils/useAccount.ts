// useAccount.ts
// The signed-in user and what their role lets them see. Every view that
// shows or hides something by role goes by this; none decides on its own.
// The Worker enforces the same roles; this only decides what to draw.

import { useSyncExternalStore } from 'react';
import { sessionManager, type AccountUser, type Role } from '../api/session';

export interface Account {
  user: AccountUser | null;
  role: Role | null;
  /** On the allow-list, or an admin: trip reports and avalanche danger */
  isMember: boolean;
  isAdmin: boolean;
}

type Source = Pick<typeof sessionManager, 'subscribe' | 'getUser'>;

export function accountOf(user: AccountUser | null): Account {
  const role = user?.role ?? null;
  return {
    user,
    role,
    isMember: role === 'user' || role === 'admin',
    isAdmin: role === 'admin',
  };
}

export function useAccount(source: Source = sessionManager): Account {
  const user = useSyncExternalStore(source.subscribe, source.getUser);
  return accountOf(user);
}
