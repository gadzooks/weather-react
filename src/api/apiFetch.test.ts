import { createApiFetch, warmUpApiSession, type ApiSessions } from './apiFetch';

const ok = () => new Response('{}', { status: 200 });
const unauthorized = () => new Response('{}', { status: 401 });

function sessions(tokens: string[], enabled = true) {
  let i = 0;
  return {
    enabled,
    getSession: vi.fn(async () =>
      enabled
        ? { token: tokens[Math.min(i, tokens.length - 1)], expiresAt: 0 }
        : null,
    ),
    clearSession: vi.fn(() => {
      i++;
    }),
  } satisfies ApiSessions;
}

const authOf = (call: unknown[]) =>
  (call[1] as { headers: Record<string, string> }).headers.Authorization;

describe('createApiFetch', () => {
  it('sends the session token and keeps other options', async () => {
    const fetcher = vi.fn(async () => ok());
    const apiFetch = createApiFetch(sessions(['s1']), fetcher);

    await apiFetch('/forecasts/real', {
      timeout: 10_000,
      headers: { 'Content-Type': 'application/json' },
    });
    expect(fetcher).toHaveBeenCalledWith('/forecasts/real', {
      timeout: 10_000,
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer s1',
      },
    });
  });

  it('gets a new session and retries once on 401', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(ok());
    const manager = sessions(['old', 'new']);
    const res = await createApiFetch(manager, fetcher)('/geo');

    expect(res.status).toBe(200);
    expect(manager.clearSession).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls.map(authOf)).toEqual([
      'Bearer old',
      'Bearer new',
    ]);
  });

  it('returns the second 401 instead of looping', async () => {
    const fetcher = vi.fn(async () => unauthorized());
    const res = await createApiFetch(sessions(['a', 'b']), fetcher)('/geo');
    expect(res.status).toBe(401);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('sends the request without a token if no session can be created', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const manager = sessions(['x']);
    manager.getSession.mockRejectedValue(new Error('Turnstile blocked'));
    const fetcher = vi.fn(async () => ok());

    await createApiFetch(manager, fetcher)('/geo');
    expect(authOf(fetcher.mock.calls[0])).toBeUndefined();
  });

  it('does not run a second challenge when the first one failed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const manager = sessions(['x']);
    manager.getSession.mockRejectedValue(new Error('Turnstile timed out'));
    const fetcher = vi.fn(async () => unauthorized());

    const res = await createApiFetch(manager, fetcher)('/geo');
    expect(res.status).toBe(401);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(manager.getSession).toHaveBeenCalledTimes(1);
  });

  it('warms up the session in the background and ignores failures', async () => {
    const manager = sessions(['x']);
    manager.getSession.mockRejectedValue(new Error('offline'));
    warmUpApiSession(manager);
    expect(manager.getSession).toHaveBeenCalledTimes(1);

    const disabled = sessions([], false);
    warmUpApiSession(disabled);
    expect(disabled.getSession).not.toHaveBeenCalled();
  });

  it('uses the legacy token when session auth is disabled', async () => {
    const fetcher = vi.fn(async () => unauthorized());
    const manager = sessions([], false);
    await createApiFetch(manager, fetcher, 'legacy-jwt')('/geo');

    expect(authOf(fetcher.mock.calls[0])).toBe('Bearer legacy-jwt');
    expect(fetcher).toHaveBeenCalledTimes(1); // no session retry
    expect(manager.getSession).not.toHaveBeenCalled();
  });

  it("sends a signed-in user's session even when Turnstile is off", async () => {
    const fetcher = vi.fn(async () => ok());
    const manager = {
      enabled: false,
      getSession: vi.fn(async () => ({ token: 'signed-in', expiresAt: 0 })),
      clearSession: vi.fn(),
      getUser: () => ({ email: 'a@example.com', role: 'user' as const }),
    };
    await createApiFetch(manager, fetcher, 'legacy-jwt')('/api/wta/reports');
    expect(authOf(fetcher.mock.calls[0])).toBe('Bearer signed-in');
  });

  it('sends no Authorization header when there is no token at all', async () => {
    const fetcher = vi.fn(async () => ok());
    await createApiFetch(sessions([], false), fetcher, '')('/geo');
    expect(authOf(fetcher.mock.calls[0])).toBeUndefined();
  });
});
