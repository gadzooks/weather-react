// googleSignIn.ts
// "Sign in with Google" through Google Identity Services: the script loads
// only when a button is first shown (Settings, the Trip Reports tab, the
// members page). Google hands the page an ID token, which
// sessionManager.signInWithGoogle exchanges with our Worker for a session.
// The button is Google's own: its look is part of Google's terms.

export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as
  string | undefined;

const GSI_SCRIPT = 'https://accounts.google.com/gsi/client';

interface GoogleIdApi {
  initialize(options: {
    client_id: string;
    callback: (response: { credential: string }) => void;
    ux_mode?: 'popup' | 'redirect';
    use_fedcm_for_button?: boolean;
    auto_select?: boolean;
  }): void;
  renderButton(
    parent: HTMLElement,
    options: {
      type?: 'standard' | 'icon';
      theme?: 'outline' | 'filled_blue' | 'filled_black';
      size?: 'large' | 'medium' | 'small';
      text?: 'signin_with' | 'continue_with';
      shape?: 'pill' | 'rectangular';
      width?: number;
    },
  ): void;
  disableAutoSelect(): void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdApi } };
  }
}

let scriptPromise: Promise<GoogleIdApi> | null = null;

function loadGoogleIdentity(): Promise<GoogleIdApi> {
  if (window.google?.accounts?.id) {
    return Promise.resolve(window.google.accounts.id);
  }
  if (!scriptPromise) {
    scriptPromise = new Promise<GoogleIdApi>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = GSI_SCRIPT;
      script.async = true;
      script.onload = () =>
        window.google?.accounts?.id
          ? resolve(window.google.accounts.id)
          : reject(new Error('Google sign-in failed to initialize'));
      script.onerror = () => {
        scriptPromise = null; // allow a retry later
        reject(new Error('Failed to load Google sign-in'));
      };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

// Google allows one initialize per page; the button shown last decides what
// happens with the token
let onCredential: ((credential: string) => void) | null = null;
let initialized = false;

/** Draws Google's button in `parent`; resolves once it is there */
export async function renderGoogleButton(
  parent: HTMLElement,
  options: {
    dark: boolean;
    onCredential: (credential: string) => void;
  },
): Promise<void> {
  if (!GOOGLE_CLIENT_ID) throw new Error('Google sign-in is not configured');
  const google = await loadGoogleIdentity();
  onCredential = options.onCredential;
  if (!initialized) {
    google.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: ({ credential }) => onCredential?.(credential),
      ux_mode: 'popup',
      use_fedcm_for_button: true,
    });
    initialized = true;
  }
  // Google's button is 200 to 400px wide
  const width = Math.max(200, Math.min(400, parent.offsetWidth || 280));
  google.renderButton(parent, {
    type: 'standard',
    theme: options.dark ? 'filled_black' : 'outline',
    size: 'large',
    text: 'signin_with',
    shape: 'pill',
    width,
  });
}

/** After sign out, so Google doesn't pick the account by itself next time */
export function forgetGoogleAccount(): void {
  window.google?.accounts?.id?.disableAutoSelect();
}
