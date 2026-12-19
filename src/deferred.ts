import type { HttpClient } from './client.js';
import type { DeferredLink, ClaimBySignalsOptions } from './types.js';

/**
 * Where a completed claim attempt is remembered.
 *
 * Same name the React Native and Flutter SDKs use, so an app sharing code
 * across them reads one key rather than three.
 */
const CLAIMED_KEY = 'tolinku_deferred_claimed';

export class Deferred {
  constructor(private client: HttpClient) {}

  /**
   * Claim a deferred deep link by referrer token (from Play Store referrer or clipboard).
   *
   * Sent with the API key, which tells the server which Appspace the token
   * belongs to.
   */
  async claimByToken(token: string): Promise<DeferredLink | null> {
    try {
      return await this.client.get<DeferredLink>('/v1/api/deferred/claim', { token });
    } catch (err) {
      console.warn('[Tolinku] Failed to claim deferred link by token:', err);
      return null;
    }
  }

  /**
   * Recover the link that led here, once.
   *
   * There is no Play Install Referrer on the web, so this is signal matching
   * with the bookkeeping that makes calling it safe. That bookkeeping is the
   * point: a claim is consumed the first time it succeeds, so an app calling
   * claimBySignals on every page load asks again after the answer is already
   * spent, and every one of those asks is recorded as a miss. The match rate on
   * the dashboard then falls towards zero while the integration is working
   * correctly, which is a hard thing to diagnose from the outside.
   *
   * Call it once on first run. Calling it again is free after the first.
   *
   * Named to match the Android, React Native and Flutter SDKs, where the same
   * call also tries the install referrer before falling back to here.
   *
   * The Appspace ID is optional: the API key the SDK was set up with already
   * says which Appspace this is, so `claimDeferredLink()` with no arguments is
   * enough. Passing `appspaceId` still works; it must then be the key's own
   * Appspace. A blank one is treated as not given.
   */
  async claimDeferredLink(options: {
    /** Optional. Defaults to the API key's Appspace. */
    appspaceId?: string;
    /** Claim again even if an attempt was already recorded. For tests. */
    force?: boolean;
  } = {}): Promise<DeferredLink | null> {
    if (!options.force && this.alreadyAttempted()) return null;

    const { link, settled } = await this.attemptSignals({ appspaceId: options.appspaceId });
    // Only a real answer is remembered. A dropped request leaves this unwritten
    // so the next run tries again: losing an install's attribution to one bad
    // connection is worse than one extra request.
    if (settled) this.rememberAttempt();
    return link;
  }

  private alreadyAttempted(): boolean {
    try {
      return window.localStorage.getItem(CLAIMED_KEY) !== null;
    } catch {
      // Storage blocked, as in a private window or with cookies disabled.
      // Attempt the claim rather than skip it: an extra request costs less than
      // an install nobody can attribute.
      return false;
    }
  }

  private rememberAttempt(): void {
    try {
      window.localStorage.setItem(CLAIMED_KEY, new Date().toISOString());
    } catch {
      // Not worth failing a claim that already succeeded.
    }
  }

  /**
   * Claim a deferred deep link by device signal matching.
   *
   * Every option is optional: the API key identifies the Appspace, and the
   * signals are read from the browser unless overridden.
   */
  async claimBySignals(options: ClaimBySignalsOptions = {}): Promise<DeferredLink | null> {
    return (await this.attemptSignals(options)).link;
  }

  /**
   * The signal claim, with whether the server actually answered.
   *
   * `settled` separates "nothing is waiting for this device", which no amount
   * of asking will change, from "the request never got there". Both surface as
   * null to callers of claimBySignals, but claimDeferredLink has to tell them
   * apart: recording an attempt that never reached the server would spend an
   * install's one chance at attribution on a dropped connection.
   */
  private async attemptSignals(
    options: ClaimBySignalsOptions,
  ): Promise<{ link: DeferredLink | null; settled: boolean }> {
    try {
      const appspaceId = override(options.appspaceId);
      // Sent with the API key, so the server takes the key's Appspace when no
      // appspace_id is given. An empty appspace_id would be read as a wrong one.
      const link = await this.client.post<DeferredLink>('/v1/api/deferred/claim-by-signals', {
        ...(appspaceId ? { appspace_id: appspaceId } : {}),
        timezone: override(options.timezone) || Intl.DateTimeFormat().resolvedOptions().timeZone,
        language: override(options.language) || navigator.language,
        screen_width: override(options.screenWidth) || window.screen.width,
        screen_height: override(options.screenHeight) || window.screen.height,
        // Separates devices reporting identical logical dimensions.
        device_pixel_ratio: override(options.devicePixelRatio) || window.devicePixelRatio || 1,
      });
      return { link, settled: true };
    } catch (err) {
      // A 404 is the ordinary "nothing waiting for this device" outcome. Any other
      // status is a configuration problem worth naming: a 403 in particular means
      // appspaceId does not match the key, and a generic warning sends people
      // looking elsewhere.
      const status = (err as { statusCode?: number; status?: number })?.statusCode
        ?? (err as { status?: number })?.status;
      if (status === 404) {
        // Nothing is waiting for this device. The ordinary outcome, not a fault,
        // and a real answer: worth remembering so it is not asked again.
        return { link: null, settled: true };
      }
      if (status === 403) {
        console.warn(
          '[Tolinku] Failed to claim deferred link by signals: HTTP 403.',
          'The Appspace ID, the API key or the baseUrl domain don\'t belong to the same',
          'Appspace (the server\'s reason follows). Usually: leave appspaceId out (the key',
          'already says which Appspace this is), and use your own link domain as baseUrl.',
          err,
        );
        // Not settled: the caller can fix the id and the next run should try
        // again rather than find the attempt already spent.
        return { link: null, settled: false };
      }
      console.warn('[Tolinku] Failed to claim deferred link by signals:', err);
      return { link: null, settled: false };
    }
  }
}

/**
 * An override the caller actually supplied.
 *
 * A blank string and a non-positive number are what an unset configuration value
 * and a failed lookup look like. Taking one literally would replace a good value
 * the device reported with one the matcher cannot use, and a signal that is
 * present and disagrees counts against the match where an absent one is simply
 * skipped. So a blank override is worse than no override, which is the opposite
 * of what the caller intends by passing it.
 */
function override(value: string | undefined): string | undefined;
function override(value: number | undefined): number | undefined;
function override(value: string | number | undefined): string | number | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : undefined;
  }
  return undefined;
}
