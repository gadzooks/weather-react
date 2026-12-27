// GoogleSignInButton.tsx
// Google's own "Sign in with Google" button (api/googleSignIn.ts), and what
// happens after a tap: "Signing in…", or why it didn't work.

import { useEffect, useRef, useState } from 'react';
import { sessionManager } from '../../../api/session';
import { renderGoogleButton } from '../../../api/googleSignIn';
import { THEME_LIGHT } from '../Constants';

type Status = 'loading' | 'ready' | 'busy' | 'failed' | 'unreachable';

const MESSAGES: Partial<Record<Status, string>> = {
  busy: 'Signing in…',
  failed: 'Sign-in didn’t work. Try again.',
  unreachable: 'Can’t reach Google. Try again when you’re online.',
};

export default function GoogleSignInButton() {
  const ref = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>('loading');

  useEffect(() => {
    let live = true;
    const parent = ref.current;
    if (!parent) return undefined;
    const dark =
      document.documentElement.getAttribute('data-theme') !== THEME_LIGHT;
    renderGoogleButton(parent, {
      dark,
      onCredential: async (credential) => {
        if (live) setStatus('busy');
        try {
          // Signed in, the prompt or setting this sits in redraws itself
          await sessionManager.signInWithGoogle(credential);
        } catch (err) {
          console.error('[sign-in]', err);
          if (live) setStatus('failed');
        }
      },
    })
      .then(() => live && setStatus('ready'))
      .catch(() => live && setStatus('unreachable'));
    return () => {
      live = false;
    };
  }, []);

  const message = MESSAGES[status];
  return (
    <div className='google-sign-in'>
      <div ref={ref} className='google-sign-in__button' />
      {message && (
        <p
          className={`google-sign-in__status${status === 'busy' ? '' : ' google-sign-in__status--error'}`}
          role='status'
        >
          {message}
        </p>
      )}
    </div>
  );
}
