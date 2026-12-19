import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Tolinku } from '../src/index.js';
import { helloStatusLine, resetHelloForTests } from '../src/hello.js';
import { SDK_VERSION } from '../src/types.js';

/**
 * The start-up key check. On the web it is sent only in debug mode, never
 * otherwise: web traffic is already identified by the X-Tolinku-SDK header, and
 * a page load is far more frequent than an app launch.
 */

function reply(status: number, data: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json', 'X-Tolinku': '1' }),
    json: async () => data,
  } as unknown as Response;
}

const READY = {
  ok: true,
  appspace: { id: 'as1', name: 'Pantry' },
  key_type: 'publishable',
  warnings: [],
};

/** Let the fire-and-forget request and its logging finish. */
const settle = () => new Promise((r) => setTimeout(r, 0));

const helloCalls = (fetchMock: ReturnType<typeof vi.fn>) =>
  fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/v1/api/sdk/hello'));

describe('SDK hello', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  let info: ReturnType<typeof vi.spyOn>;
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    resetHelloForTests();
    fetchMock = vi.fn().mockResolvedValue(reply(200, READY));
    vi.stubGlobal('fetch', fetchMock);
    info = vi.spyOn(console, 'info').mockImplementation(() => {});
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const make = (extra: Record<string, unknown> = {}) =>
    new Tolinku({ apiKey: 'tolk_pub_abc', baseUrl: 'https://api.example.com', ...extra });

  it('is never sent outside debug mode', async () => {
    make();
    make({ debug: false });
    await settle();
    expect(helloCalls(fetchMock)).toHaveLength(0);
    expect(info).not.toHaveBeenCalled();
  });

  it('is sent in debug mode with the key, SDK header and body', async () => {
    make({ debug: true });
    await settle();

    const calls = helloCalls(fetchMock);
    expect(calls).toHaveLength(1);
    const [url, init] = calls[0];
    expect(url).toBe('https://api.example.com/v1/api/sdk/hello');
    expect(init.method).toBe('POST');
    expect(init.headers['X-API-Key']).toBe('tolk_pub_abc');
    expect(init.headers['X-Tolinku-SDK']).toBe(`web/${SDK_VERSION}`);
    expect(JSON.parse(init.body)).toEqual({ sdk: 'web', version: SDK_VERSION });
    expect(info).toHaveBeenCalledWith('Tolinku ready: Appspace "Pantry" (publishable key)');
  });

  it('is sent on every start in debug mode (each page load)', async () => {
    make({ debug: true });
    await settle();
    resetHelloForTests(); // a new page load
    make({ debug: true });
    await settle();
    expect(helloCalls(fetchMock)).toHaveLength(2);
  });

  it('is sent once per page for the same key, even if the SDK is built twice', async () => {
    // React's StrictMode constructs, destroys and constructs again.
    const first = make({ debug: true });
    first.destroy();
    make({ debug: true });
    await settle();
    expect(helloCalls(fetchMock)).toHaveLength(1);
    // destroy() does not cancel it, so the line still appears.
    expect(info).toHaveBeenCalledTimes(1);
  });

  it('can be turned off with sendHello: false', async () => {
    make({ debug: true, sendHello: false });
    await settle();
    expect(helloCalls(fetchMock)).toHaveLength(0);
    expect(info).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });

  it('never throws when the network fails, and says the host could not be reached', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    expect(() => make({ debug: true })).not.toThrow();
    await settle();
    expect(warn).toHaveBeenCalledWith(
      "Tolinku: couldn't reach api.example.com. Check the baseUrl in configure.",
    );
  });

  it('never throws when fetch itself throws synchronously', async () => {
    fetchMock.mockImplementation(() => { throw new Error('boom'); });
    expect(() => make({ debug: true })).not.toThrow();
    await settle();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('never throws when console itself throws', async () => {
    info.mockImplementation(() => { throw new Error('console gone'); });
    expect(() => make({ debug: true })).not.toThrow();
    await settle();
  });

  it('makes one attempt only, without retrying a 503', async () => {
    vi.useFakeTimers();
    try {
      fetchMock.mockResolvedValue(reply(503, { ok: false, error: 'Tolinku could not check the key right now.' }));
      make({ debug: true });
      // Long past any retry delay the retrying client would use.
      await vi.advanceTimersByTimeAsync(30_000);
    } finally {
      vi.useRealTimers();
    }
    expect(helloCalls(fetchMock)).toHaveLength(1);
    expect(warn).toHaveBeenCalledWith('Tolinku: Tolinku could not check the key right now.');
  });

  it('logs the server error on a 401', async () => {
    fetchMock.mockResolvedValue(reply(401, { ok: false, error: 'This API key was revoked.' }));
    make({ debug: true });
    await settle();
    expect(warn).toHaveBeenCalledWith('Tolinku: This API key was revoked.');
    expect(info).not.toHaveBeenCalled();
  });
});

describe('helloStatusLine', () => {
  const base = 'https://api.tolinku.com';

  it('formats success', () => {
    expect(helloStatusLine({ status: 200, data: READY }, base))
      .toBe('Tolinku ready: Appspace "Pantry" (publishable key)');
  });

  it('formats success with a secret key', () => {
    expect(helloStatusLine({ status: 200, data: { ...READY, key_type: 'secret' } }, base))
      .toBe('Tolinku ready: Appspace "Pantry" (secret key)');
  });

  it('appends warnings joined by a space', () => {
    const data = { ...READY, warnings: ['No app is set up yet.', 'Add your bundle ID.'] };
    expect(helloStatusLine({ status: 200, data }, base)).toBe(
      'Tolinku ready: Appspace "Pantry" (publishable key) Warning: No app is set up yet. Add your bundle ID.',
    );
  });

  it('formats an error reply', () => {
    expect(helloStatusLine({ status: 401, data: { ok: false, error: 'Unknown API key.' } }, base))
      .toBe('Tolinku: Unknown API key.');
  });

  it('formats a network failure with the host of the base URL', () => {
    expect(helloStatusLine(null, 'https://links.example.com:8443/path'))
      .toBe("Tolinku: couldn't reach links.example.com:8443. Check the baseUrl in configure.");
  });

  it('says nothing for a reply it does not understand', () => {
    expect(helloStatusLine({ status: 404, data: {} }, base)).toBeNull();
    expect(helloStatusLine({ status: 200, data: 'nope' }, base)).toBeNull();
  });
});
