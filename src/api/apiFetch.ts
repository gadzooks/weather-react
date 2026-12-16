// apiFetch.ts
// Shared client for weather API calls: fetchWithRetries plus auth.
//
// - With session auth enabled (VITE_TURNSTILE_SITE_KEY), sends the session
//   token and, on a 401, gets a new session and retries once.
// - Otherwise sends the legacy VITE_WEATHER_JWT_TOKEN if set (Lambda ignores
//   it), or no Authorization header at all.

import fetchWithRetries from './retry';
import { sessionManager, type SessionManager } from './session';

const LEGACY_JWT = import.meta.env.VITE_WEATHER_JWT_TOKEN as string | undefined;

export interface ApiFetchOptions {
  timeout?: number;
  maxRetries?: number;
  headers?: Record<string, string>;
}

export function createApiFetch(
  sessions: SessionManager,
  fetcher: typeof fetchWithRetries = fetchWithRetries,
  legacyToken: string | undefined = LEGACY_JWT,
) {
  const withAuth = (options: ApiFetchOptions, token: string | undefined) => ({
    ...options,
    headers: {
      ...options.headers,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  async function sessionToken(): Promise<string | undefined> {
    try {
      return (await sessions.getSession())?.token;
    } catch (err) {
      // Let the request go out without a token; the API answers 401 and the
      // caller shows its usual error
      console.error('[apiFetch] Could not get an API session:', err);
      return undefined;
    }
  }

  return async function apiFetch(
    url: string,
    options: ApiFetchOptions = {},
  ): Promise<Response> {
    if (!sessions.enabled) {
      return fetcher(url, withAuth(options, legacyToken));
    }

    const token = await sessionToken();
    const response = await fetcher(url, withAuth(options, token));
    // No token means the challenge just failed: running it again would only
    // double the wait before the caller shows its error
    if (response.status !== 401 || !token) {
      return response;
    }

    // Expired or rotated session: start a new one and retry once
    sessions.clearSession();
    return fetcher(url, withAuth(options, await sessionToken()));
  };
}

const apiFetch = createApiFetch(sessionManager);
export default apiFetch;

/**
 * Start the API session in the background, so the first request that needs
 * the network (trip reports, a refresh) doesn't wait for the Turnstile
 * challenge, which can take 10-15 s. The forecast often comes from the
 * localStorage cache, so nothing else would start it. Failures are ignored:
 * the next request tries again.
 */
export function warmUpApiSession(sessions: SessionManager = sessionManager) {
  if (!sessions.enabled) return;
  sessions.getSession().catch(() => {});
}
