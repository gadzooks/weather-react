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
});
