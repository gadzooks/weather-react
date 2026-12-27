// AccountSetting.tsx
// Settings → Account: sign in with Google, or who is signed in, what that
// gives them, and Sign out. Admins get a link to the members page.

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { sessionManager } from '../../../api/session';
import {
  forgetGoogleAccount,
  GOOGLE_CLIENT_ID,
} from '../../../api/googleSignIn';
import { useAccount } from '../../../utils/useAccount';
import GoogleSignInButton from './GoogleSignInButton';
import { MEMBERS_PATH } from './membersPath';
import './Account.scss';

const ROLE_WORDS = {
  admin: 'Admin: you see trip reports and can add members.',
  user: 'Member: you see trip reports and avalanche danger.',
  none: 'Not a member yet: ask the admin to add this address.',
};

export default function AccountSetting({
  onNavigate,
}: {
  /** Called when a link leaves Settings (it closes the drawer) */
  onNavigate?: () => void;
}) {
  const { user, isAdmin } = useAccount();
  const [signingOut, setSigningOut] = useState(false);

  if (!GOOGLE_CLIENT_ID && !user) return null;

  const signOut = async () => {
    setSigningOut(true);
    forgetGoogleAccount();
    await sessionManager.signOut();
    setSigningOut(false);
  };

  return (
    <div className='account-setting'>
      <span className='setting-label'>Account</span>
      {user ? (
        <>
          <p className='account-setting__text'>
            Signed in as <strong>{user.email}</strong>
          </p>
          <p className='account-setting__muted'>{ROLE_WORDS[user.role]}</p>
          <div className='account-setting__actions'>
            {isAdmin && (
              <Link
                to={MEMBERS_PATH}
                className='account-setting__link'
                onClick={onNavigate}
              >
                Members ›
              </Link>
            )}
            <button
              type='button'
              className='account-setting__sign-out'
              onClick={signOut}
              disabled={signingOut}
            >
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className='account-setting__muted'>
            Members see trip reports and avalanche danger. Sign in with the
            Google account the admin added.
          </p>
          <GoogleSignInButton />
        </>
      )}
    </div>
  );
}
