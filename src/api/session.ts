// session.ts
// Short-lived API session for the weather API (Cloudflare Worker).
//
// Flow: run an invisible Cloudflare Turnstile challenge, POST its token to
// `${VITE_WEATHER_API}/auth/session`, and use the returned session token as
// `Authorization: Bearer <token>` until it expires (the Worker's
// SESSION_TTL_MINUTES: 24 h on staging).
//
// The session is kept in localStorage, not sessionStorage: a home-screen app
// gets a fresh sessionStorage on every launch, so it ran the 10-15 s
// challenge each time it opened. Any script on the page could read either.
//
// Enabled only when VITE_TURNSTILE_SITE_KEY is set. Without it getSession()
// resolves to null and requests behave as before (e.g. against Lambda).

export interface ApiSession {
  token: string;
  /** Milliseconds since the epoch */
  expiresAt: number;
}

interface TurnstileApi {
  render(
    container: HTMLElement,
    options: {
      sitekey: string;
      callback: (token: string) => void;
      'error-callback'?: (code: string) => void;
      'timeout-callback'?: () => void;
    },
  ): string | undefined;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const TURNSTILE_SCRIPT =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const STORAGE_KEY = 'weather-api-session';
/** Renew this long before expiry so in-flight requests don't race it */
const REFRESH_MARGIN_MS = 60_000;
// The invisible challenge has been measured at 10-15 s; at 15 s it timed out
// often enough that the first request after opening the app failed
const CHALLENGE_TIMEOUT_MS = 30_000;

export interface SessionManagerOptions {
  siteKey?: string;
  apiBase?: string;
  /** Returns a fresh Turnstile token (default: invisible widget) */
  getTurnstileToken?: (siteKey: string) => Promise<string>;
  fetchFn?: typeof fetch;
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  now?: () => number;
}

let scriptPromise: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!scriptPromise) {
    scriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = TURNSTILE_SCRIPT;
      script.async = true;
      script.onload = () =>
        window.turnstile
          ? resolve(window.turnstile)
          : reject(new Error('Turnstile failed to initialize'));
      script.onerror = () => {
        scriptPromise = null; // allow a retry later
        reject(new Error('Failed to load Turnstile'));
      };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

/** Runs the invisible Turnstile challenge once and returns its token. */
async function invisibleTurnstileToken(siteKey: string): Promise<string> {
  const turnstile = await loadTurnstile();
  const container = document.createElement('div');
  container.setAttribute('aria-hidden', 'true');
  document.body.appendChild(container);

  let widgetId: string | undefined;
  const cleanup = () => {
    if (widgetId) turnstile.remove(widgetId);
    container.remove();
  };

  try {
    return await new Promise<string>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error('Turnstile challenge timed out')),
        CHALLENGE_TIMEOUT_MS,
      );
      const done = (fn: () => void) => {
        clearTimeout(timer);
        fn();
      };
      widgetId = turnstile.render(container, {
        sitekey: siteKey,
        callback: (token) => done(() => resolve(token)),
        'error-callback': (code) =>
          done(() => reject(new Error(`Turnstile error: ${code}`))),
        'timeout-callback': () =>
          done(() => reject(new Error('Turnstile challenge expired'))),
      });
    });
  } finally {
    cleanup();
  }
}

export function createSessionManager(options: SessionManagerOptions = {}) {
  const {
    siteKey,
    apiBase,
    getTurnstileToken = invisibleTurnstileToken,
    fetchFn = (...args: Parameters<typeof fetch>) => fetch(...args),
    storage = typeof localStorage === 'undefined' ? undefined : localStorage,
    now = Date.now,
  } = options;

  let current: ApiSession | null = null;
  let inFlight: Promise<ApiSession> | null = null;

  const isUsable = (s: ApiSession | null): s is ApiSession =>
    !!s && s.expiresAt - REFRESH_MARGIN_MS > now();

  function readStored(): ApiSession | null {
    try {
      const raw = storage?.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as ApiSession) : null;
    } catch {
      return null;
    }
  }

  async function createSession(key: string): Promise<ApiSession> {
    const turnstileToken = await getTurnstileToken(key);
    const res = await fetchFn(`${apiBase}/auth/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ turnstileToken }),
    });
    if (!res.ok) {
      throw new Error(`Session request failed: HTTP ${res.status}`);
    }
    const session = (await res.json()) as ApiSession;
    if (typeof session.token !== 'string' || !session.expiresAt) {
      throw new Error('Session response is malformed');
    }
    current = session;
    storage?.setItem(STORAGE_KEY, JSON.stringify(session));
    return session;
  }

  return {
    enabled: Boolean(siteKey),

    /**
     * A valid session, creating one if needed (concurrent callers share one
     * request). Resolves to null when session auth is not configured.
     */
    async getSession(): Promise<ApiSession | null> {
      if (!siteKey) return null;
      if (isUsable(current)) return current;
      const stored = readStored();
      if (isUsable(stored)) {
        current = stored;
        return current;
      }
      if (!inFlight) {
        inFlight = createSession(siteKey).finally(() => {
          inFlight = null;
        });
      }
      return inFlight;
    },

    /** Forget the session (e.g. after the API rejected it with 401). */
    clearSession(): void {
      current = null;
      storage?.removeItem(STORAGE_KEY);
    },
  };
}

export type SessionManager = ReturnType<typeof createSessionManager>;

export const sessionManager = createSessionManager({
  siteKey: import.meta.env.VITE_TURNSTILE_SITE_KEY,
  apiBase: import.meta.env.VITE_WEATHER_API,
});
