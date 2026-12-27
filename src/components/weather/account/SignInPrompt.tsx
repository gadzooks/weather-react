// SignInPrompt.tsx
// Stands in for something only members see (the Trip Reports tab: WTA's
// reports and avalanche danger). Signed out: a line and Google's button.
// Signed in but not on the members list: says so, and how to get on it.

import { useAccount } from '../../../utils/useAccount';
import { GOOGLE_CLIENT_ID } from '../../../api/googleSignIn';
import GoogleSignInButton from './GoogleSignInButton';
import './Account.scss';

export default function SignInPrompt({ what }: { what: string }) {
  const { user } = useAccount();
  return (
    <section className='members-prompt' aria-labelledby='members-prompt-title'>
      <h2 id='members-prompt-title' className='members-prompt__title'>
        {what} <span className='members-prompt__muted'>· for members</span>
      </h2>
      {user ? (
        <p className='members-prompt__text'>
          You’re signed in as <strong>{user.email}</strong>, which isn’t on the
          members list. Ask the admin to add it. Once added, it shows within an
          hour, or at once if you sign out and in again (Settings).
        </p>
      ) : (
        <>
          <p className='members-prompt__text'>
            Sign in with the Google account the admin added to see them.
          </p>
          {GOOGLE_CLIENT_ID ? (
            <GoogleSignInButton />
          ) : (
            <p className='members-prompt__muted'>
              Sign-in isn’t set up on this site.
            </p>
          )}
        </>
      )}
    </section>
  );
}
