// useAccount.ts
// The signed-in user and what they may see. Every view that shows or hides
// something for some people asks `can(feature)`; none decides on its own.
// The Worker enforces the same rule (TRIP_REPORTS_ROLE); this only decides
// what to draw.
//
// Who is who: admins (the Worker's ADMIN_EMAILS); people an admin added on
// /members, who get the features; anyone else signed in with Google; and
// visitors. Today a feature goes by role. When features are given one by
// one, `can` reads the user's own list instead, and no view changes.

import { useSyncExternalStore } from 'react';
import { sessionManager, type AccountUser, type Role } from '../api/session';

/** Features only some people see. Trip reports include avalanche danger. */
export type Feature = 'tripReports';

/** The least role each feature needs (admin passes anything user passes) */
const FEATURE_ROLE: Record<Feature, Exclude<Role, 'none'>> = {
  tripReports: 'user',
};

export interface Account {
  user: AccountUser | null;
  role: Role | null;
  isAdmin: boolean;
  can: (feature: Feature) => boolean;
}

type Source = Pick<typeof sessionManager, 'subscribe' | 'getUser'>;

export function accountOf(user: AccountUser | null): Account {
  const role = user?.role ?? null;
  const isAdmin = role === 'admin';
  return {
    user,
    role,
    isAdmin,
    can: (feature) =>
      isAdmin || (FEATURE_ROLE[feature] === 'user' && role === 'user'),
  };
}

export function useAccount(source: Source = sessionManager): Account {
  const user = useSyncExternalStore(source.subscribe, source.getUser);
  return accountOf(user);
}
