import { createSessionManager, type ApiSession } from './session';

const API = 'https://api.test';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    data,
  };
}

function setup(now = 1_000_000) {
  const storage = memoryStorage();
  const clock = { now };
  const getTurnstileToken = vi.fn(async () => 'turnstile-token');
  let issued = 0;
  const fetchFn = vi.fn(async () => {
    issued++;
    return Response.json({
      token: `session-${issued}`,
      expiresAt: clock.now + 3600_000,
    });
  });
  const manager = createSessionManager({
    siteKey: 'site-key',
    apiBase: API,
    getTurnstileToken,
    fetchFn: fetchFn as unknown as typeof fetch,
    storage,
    now: () => clock.now,
  });
  return { manager, storage, clock, getTurnstileToken, fetchFn };
}

describe('createSessionManager', () => {
  it('is disabled and returns null without a site key', async () => {
    const fetchFn = vi.fn();
    const manager = createSessionManager({ apiBase: API, fetchFn });
    expect(manager.enabled).toBe(false);
    expect(await manager.getSession()).toBeNull();
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('exchanges a Turnstile token for a session', async () => {
    const { manager, fetchFn, getTurnstileToken, storage } = setup();
    const session = await manager.getSession();

    expect(session?.token).toBe('session-1');
    expect(getTurnstileToken).toHaveBeenCalledWith('site-key');
    expect(fetchFn).toHaveBeenCalledWith(`${API}/auth/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ turnstileToken: 'turnstile-token' }),
    });
    expect(storage.data.size).toBe(1);
  });

  it('reuses the session until shortly before it expires', async () => {
    const { manager, clock, fetchFn } = setup();
    await manager.getSession();
    clock.now += 58 * 60_000;
    expect((await manager.getSession())?.token).toBe('session-1');
    clock.now += 90_000; // within the 1-minute refresh margin
    expect((await manager.getSession())?.token).toBe('session-2');
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('shares one request between concurrent callers', async () => {
    const { manager, fetchFn } = setup();
    const [a, b, c] = await Promise.all([
      manager.getSession(),
      manager.getSession(),
      manager.getSession(),
    ]);
    expect(new Set([a?.token, b?.token, c?.token])).toEqual(
      new Set(['session-1']),
    );
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('restores a stored session (e.g. after a page reload)', async () => {
    const storage = memoryStorage();
    const stored: ApiSession = { token: 'stored', expiresAt: 5_000_000 };
    storage.setItem('weather-api-session', JSON.stringify(stored));
    const fetchFn = vi.fn();
    const manager = createSessionManager({
      siteKey: 'site-key',
      apiBase: API,
      fetchFn,
      storage,
      now: () => 1_000_000,
    });
    expect(await manager.getSession()).toEqual(stored);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('clearSession forces a new session', async () => {
    const { manager, storage } = setup();
    await manager.getSession();
    manager.clearSession();
    expect(storage.data.size).toBe(0);
    expect((await manager.getSession())?.token).toBe('session-2');
  });

  it('rejects when the API refuses the challenge, and retries next time', async () => {
    const { manager, fetchFn } = setup();
    fetchFn.mockResolvedValueOnce(new Response('{}', { status: 403 }));
    await expect(manager.getSession()).rejects.toThrow('HTTP 403');
    expect((await manager.getSession())?.token).toBe('session-1');
  });

  describe('Google sign-in', () => {
    const user = { email: 'a@example.com', name: 'A', role: 'user' as const };

    // A manager whose API answers /auth/google, /auth/refresh and
    // /auth/signout; `refresh` decides the refresh answer
    function signInSetup(
      refresh: () => Response = () =>
        Response.json({
          token: 'refreshed',
          expiresAt: clock.now + 3600_000,
          user: { email: 'a@example.com', role: 'admin' },
        }),
      siteKey: string | undefined = 'site-key',
    ) {
      const storage = memoryStorage();
      const getTurnstileToken = vi.fn(async () => 'turnstile-token');
      const fetchFn = vi.fn(async (url: string) => {
        if (url.endsWith('/auth/google')) {
          return Response.json({
            token: 'google-session',
            expiresAt: clock.now + 3600_000,
            refreshToken: 'r'.repeat(43),
            user,
          });
        }
        if (url.endsWith('/auth/refresh')) return refresh();
        if (url.endsWith('/auth/signout'))
          return new Response(null, { status: 204 });
        return Response.json({
          token: 'anonymous',
          expiresAt: clock.now + 3600_000,
        });
      });
      const manager = createSessionManager({
        siteKey,
        apiBase: API,
        getTurnstileToken,
        fetchFn: fetchFn as unknown as typeof fetch,
        storage,
        now: () => clock.now,
      });
      return { manager, storage, fetchFn, getTurnstileToken };
    }
    const clock = { now: 1_000_000 };

    it('signs in, tells subscribers, and uses the session', async () => {
      const { manager, storage } = signInSetup();
      const listener = vi.fn();
      manager.subscribe(listener);
      expect(manager.getUser()).toBeNull();

      expect(await manager.signInWithGoogle('google-id-token')).toEqual(user);
      expect(listener).toHaveBeenCalledTimes(1);
      expect(manager.getUser()).toEqual(user);
      expect(manager.getUser()).toBe(manager.getUser());
      expect((await manager.getSession())?.token).toBe('google-session');
      expect(
        JSON.parse(storage.data.get('weather-api-session')!),
      ).toMatchObject({ refreshToken: 'r'.repeat(43), user });
    });

    it('renews an expired session with the refresh token, not Turnstile', async () => {
      const { manager, fetchFn, getTurnstileToken } = signInSetup();
      await manager.signInWithGoogle('google-id-token');
      clock.now += 2 * 3600_000;

      const session = await manager.getSession();
      expect(session?.token).toBe('refreshed');
      expect(getTurnstileToken).not.toHaveBeenCalled();
      expect(fetchFn).toHaveBeenCalledWith(`${API}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: 'r'.repeat(43) }),
      });
      // The new role, keeping the name Google gave
      expect(manager.getUser()).toEqual({ ...user, role: 'admin' });
    });

    it('a 401 keeps the sign-in and refreshes on the next request', async () => {
      const { manager } = signInSetup();
      await manager.signInWithGoogle('google-id-token');
      manager.clearSession();
      expect(manager.getUser()).toEqual(user);
      expect((await manager.getSession())?.token).toBe('refreshed');
    });

    it('signs out when the refresh token is refused', async () => {
      const { manager } = signInSetup(
        () => new Response('{}', { status: 401 }),
      );
      await manager.signInWithGoogle('google-id-token');
      clock.now += 2 * 3600_000;
      await expect(manager.getSession()).rejects.toThrow('expired');
      expect(manager.getUser()).toBeNull();
      // Back to an anonymous session
      expect((await manager.getSession())?.token).toBe('anonymous');
    });

    it('stays signed in when a refresh fails for another reason', async () => {
      const { manager } = signInSetup(
        () => new Response('{}', { status: 503 }),
      );
      await manager.signInWithGoogle('google-id-token');
      clock.now += 2 * 3600_000;
      await expect(manager.getSession()).rejects.toThrow('HTTP 503');
      expect(manager.getUser()).toEqual(user);
    });

    it('signs out here and on the server', async () => {
      const { manager, fetchFn, storage } = signInSetup();
      await manager.signInWithGoogle('google-id-token');
      await manager.signOut();
      expect(manager.getUser()).toBeNull();
      expect(storage.data.size).toBe(0);
      expect(fetchFn).toHaveBeenLastCalledWith(
        `${API}/auth/signout`,
        expect.objectContaining({
          body: JSON.stringify({ refreshToken: 'r'.repeat(43) }),
        }),
      );
    });

    it('has a session for a signed-in user even without Turnstile', async () => {
      const { manager } = signInSetup(undefined, '');
      expect(await manager.getSession()).toBeNull();
      await manager.signInWithGoogle('google-id-token');
      clock.now += 2 * 3600_000;
      expect((await manager.getSession())?.token).toBe('refreshed');
    });

    it('rejects a failed sign-in and stays signed out', async () => {
      const { manager, fetchFn } = signInSetup();
      fetchFn.mockResolvedValueOnce(new Response('{}', { status: 401 }));
      await expect(manager.signInWithGoogle('bad')).rejects.toThrow('HTTP 401');
      expect(manager.getUser()).toBeNull();
    });

    it('remembers the user across page loads', async () => {
      const storage = memoryStorage();
      storage.setItem(
        'weather-api-session',
        JSON.stringify({
          token: 't',
          expiresAt: 5_000_000,
          refreshToken: 'r'.repeat(43),
          user,
        }),
      );
      const manager = createSessionManager({
        siteKey: 'site-key',
        apiBase: API,
        storage,
        now: () => 1_000_000,
      });
      expect(manager.getUser()).toEqual(user);
    });
  });
});
