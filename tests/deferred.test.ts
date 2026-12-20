import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Deferred } from '../src/deferred.js';
import type { HttpClient } from '../src/client.js';
import type { DeferredLink } from '../src/types.js';
import { Tolinku } from '../src/index.js';

function createMockClient(): HttpClient {
  return {
    baseUrl: 'https://api.example.com',
    post: vi.fn().mockResolvedValue({}),
    get: vi.fn().mockResolvedValue({}),
    getPublic: vi.fn().mockResolvedValue({}),
    postPublic: vi.fn().mockResolvedValue({}),
    abort: vi.fn(),
  } as unknown as HttpClient;
}

describe('Deferred', () => {
  let client: ReturnType<typeof createMockClient>;
  let deferred: Deferred;

  beforeEach(() => {
    client = createMockClient();
    deferred = new Deferred(client);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // -- Claim by token --

  it('should claim a deferred link by token', async () => {
    const link: DeferredLink = {
      deep_link_path: '/product/123',
      appspace_id: 'app-1',
      referrer_id: 'user-abc',
    };
    (client.get as ReturnType<typeof vi.fn>).mockResolvedValue(link);

    const result = await deferred.claimByToken('token-xyz');

    expect(client.get).toHaveBeenCalledWith('/v1/api/deferred/claim', { token: 'token-xyz' });
    expect(result).toEqual(link);
  });

  it('should return null and warn on claimByToken error', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    (client.get as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network error'));

    const result = await deferred.claimByToken('bad-token');

    expect(result).toBeNull();
    expect(warnSpy).toHaveBeenCalledOnce();
    expect(warnSpy.mock.calls[0][0]).toContain('Failed to claim deferred link by token');
  });

  // -- Claim by signals --

  it('should claim a deferred link by signals', async () => {
    const link: DeferredLink = {
      deep_link_path: '/onboarding',
      appspace_id: 'app-1',
    };
    (client.post as ReturnType<typeof vi.fn>).mockResolvedValue(link);

    const result = await deferred.claimBySignals({
      appspaceId: 'app-1',
      timezone: 'America/New_York',
      language: 'en-US',
      screenWidth: 1920,
      screenHeight: 1080,
    });

    expect(client.post).toHaveBeenCalledWith('/v1/api/deferred/claim-by-signals', {
      appspace_id: 'app-1',
      timezone: 'America/New_York',
      language: 'en-US',
      screen_width: 1920,
      screen_height: 1080,
      // Sent automatically: it separates devices reporting the same logical size.
      device_pixel_ratio: 1,
    });
    expect(result).toEqual(link);
  });

  it('should use default timezone and language when not provided', async () => {
    const link: DeferredLink = {
      deep_link_path: '/home',
      appspace_id: 'app-2',
    };
    (client.post as ReturnType<typeof vi.fn>).mockResolvedValue(link);

    await deferred.claimBySignals({ appspaceId: 'app-2' });

    const [, body] = (client.post as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(body.appspace_id).toBe('app-2');
    // Should use Intl defaults
    expect(typeof body.timezone).toBe('string');
    expect(typeof body.language).toBe('string');
    expect(typeof body.screen_width).toBe('number');
    expect(typeof body.screen_height).toBe('number');
  });

  it('should return null and warn on claimBySignals error', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    (client.post as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Server error'));

    const result = await deferred.claimBySignals({ appspaceId: 'app-1' });

    expect(result).toBeNull();
    expect(warnSpy).toHaveBeenCalledOnce();
    expect(warnSpy.mock.calls[0][0]).toContain('Failed to claim deferred link by signals');
  });

  // -- Distinguishing "nothing waiting" from "misconfigured" --

  it('should stay silent on 404, which only means nothing was waiting', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    (client.post as ReturnType<typeof vi.fn>).mockRejectedValue(
      Object.assign(new Error('Not found'), { statusCode: 404 }),
    );

    const result = await deferred.claimBySignals({ appspaceId: 'app-1' });

    expect(result).toBeNull();
    // Most calls legitimately find nothing. Warning every time would train
    // integrators to ignore the console, where the 403 below actually matters.
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('should name appspaceId and baseUrl as the likely causes on 403', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    (client.post as ReturnType<typeof vi.fn>).mockRejectedValue(
      Object.assign(new Error('Unknown appspace_id'), { statusCode: 403 }),
    );

    const result = await deferred.claimBySignals({ appspaceId: 'my-subdomain' });

    expect(result).toBeNull();
    expect(warnSpy).toHaveBeenCalledOnce();
    const message = warnSpy.mock.calls[0].join(' ');
    // A wrong appspaceId used to be indistinguishable from no match, which is
    // what made it cost days to diagnose. The warning has to say so.
    expect(message).toContain('403');
    expect(message).toContain('appspaceId');
    expect(message).toContain('baseUrl');
  });

  // -- Device pixel ratio --

  it('should send devicePixelRatio automatically', async () => {
    (client.post as ReturnType<typeof vi.fn>).mockResolvedValue({
      deep_link_path: '/x',
      appspace_id: 'app-1',
    });

    await deferred.claimBySignals({ appspaceId: 'app-1' });

    const body = (client.post as ReturnType<typeof vi.fn>).mock.calls[0][1];
    expect(body.device_pixel_ratio).toBe(window.devicePixelRatio || 1);
  });

  it('should let the caller override devicePixelRatio', async () => {
    (client.post as ReturnType<typeof vi.fn>).mockResolvedValue({
      deep_link_path: '/x',
      appspace_id: 'app-1',
    });

    await deferred.claimBySignals({ appspaceId: 'app-1', devicePixelRatio: 3 });

    const body = (client.post as ReturnType<typeof vi.fn>).mock.calls[0][1];
    expect(body.device_pixel_ratio).toBe(3);
  });
});

/**
 * The deferred calls carry the publishable key, so the server can take the
 * Appspace from it and appspaceId can be left out. A missing or wrong Appspace ID
 * was the most common reason a deferred claim failed silently.
 */
describe('Deferred calls with the API key', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ deep_link_path: '/x', appspace_id: 'app-1' }),
    } as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const realDeferred = () =>
    new Tolinku({ apiKey: 'tolk_pub_key_1', baseUrl: 'https://api.example.com' }).deferred;

  it('claimBySignals sends X-API-Key and omits appspace_id when not given', async () => {
    await realDeferred().claimBySignals();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.example.com/v1/api/deferred/claim-by-signals');
    expect(init.headers['X-API-Key']).toBe('tolk_pub_key_1');
    expect(JSON.parse(init.body)).not.toHaveProperty('appspace_id');
  });

  it('claimBySignals still sends appspace_id when given, with the key', async () => {
    await realDeferred().claimBySignals({ appspaceId: 'app-1' });

    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers['X-API-Key']).toBe('tolk_pub_key_1');
    expect(JSON.parse(init.body).appspace_id).toBe('app-1');
  });

  it('claimByToken sends X-API-Key', async () => {
    await realDeferred().claimByToken('tok');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.example.com/v1/api/deferred/claim?token=tok');
    expect(init.headers['X-API-Key']).toBe('tolk_pub_key_1');
  });

  it('claimDeferredLink sends X-API-Key and no appspace_id', async () => {
    const mem = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => { mem.set(k, v); },
    });
    await realDeferred().claimDeferredLink({ force: true });

    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers['X-API-Key']).toBe('tolk_pub_key_1');
    expect(JSON.parse(init.body)).not.toHaveProperty('appspace_id');
  });
});
