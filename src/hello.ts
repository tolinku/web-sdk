import type { HttpClient } from './client.js';
import { SDK_VERSION } from './types.js';

/** One attempt, and no longer than this. */
const HELLO_TIMEOUT_MS = 10_000;

/**
 * API key and base URL pairs already checked on this page.
 *
 * In debug mode the check runs every time the SDK starts, which on the web means
 * every page load. A single-page app can construct the SDK more than once in a
 * load (React's StrictMode does it twice on purpose), and one line per page is
 * what is wanted, not one per construction.
 */
const sentThisPage = new Set<string>();

/** For tests: forget which keys were checked on this page. */
export function resetHelloForTests(): void {
  sentThisPage.clear();
}

/** What `/v1/api/sdk/hello` answered, or null when no readable answer came back. */
export type HelloReply = { status: number; data: unknown } | null;

/**
 * The one console line for a hello reply, or null when there is nothing to say.
 *
 * Exported for tests; the wording is what a developer sees on every page load
 * in debug mode, so it is held exactly.
 */
export function helloStatusLine(reply: HelloReply, baseUrl: string): string | null {
  if (!reply) {
    let host = baseUrl;
    try {
      host = new URL(baseUrl).host;
    } catch {
      // Already validated by the constructor; fall back to the string as given.
    }
    return `Tolinku: couldn't reach ${host}. Check the baseUrl in configure.`;
  }

  const data = (reply.data && typeof reply.data === 'object' ? reply.data : {}) as {
    ok?: unknown;
    appspace?: { name?: unknown } | null;
    key_type?: unknown;
    warnings?: unknown;
    error?: unknown;
  };

  if (reply.status >= 200 && reply.status < 300 && data.ok === true) {
    const name = typeof data.appspace?.name === 'string' ? data.appspace.name : '';
    const keyType = typeof data.key_type === 'string' ? ` (${data.key_type} key)` : '';
    let line = `Tolinku ready: Appspace "${name}"${keyType}`;
    const warnings = Array.isArray(data.warnings)
      ? data.warnings.filter((w): w is string => typeof w === 'string' && w.trim() !== '')
      : [];
    if (warnings.length > 0) line += ` Warning: ${warnings.join(' ')}`;
    return line;
  }

  if (typeof data.error === 'string' && data.error.trim() !== '') {
    return `Tolinku: ${data.error}`;
  }
  return null;
}

/**
 * Tell Tolinku this SDK has started and log whether the key works.
 *
 * Only called in debug mode (see `TolinkuConfig.debug`): the web SDK never sends
 * it otherwise, since web traffic is already identified by the X-Tolinku-SDK
 * header on every request. One POST, no retries, a 10 second limit, and it
 * never throws: a check that fails must not take the page with it.
 */
export async function sendHello(client: HttpClient): Promise<void> {
  try {
    const dedupeKey = `${client.key}\n${client.baseUrl}`;
    if (sentThisPage.has(dedupeKey)) return;
    sentThisPage.add(dedupeKey);

    const reply = await client.postOnce(
      client.baseUrl + '/v1/api/sdk/hello',
      { sdk: 'web', version: SDK_VERSION },
      { authenticated: true, timeoutMs: HELLO_TIMEOUT_MS, detached: true },
    );

    const line = helloStatusLine(reply, client.baseUrl);
    if (!line) return;
    if (line.startsWith('Tolinku ready:') && !line.includes(' Warning: ')) {
      console.info(line);
    } else {
      console.warn(line);
    }
  } catch {
    // Never let the check reach the caller.
  }
}
