/**
 * SDK version, sent on every request so the version in the field is knowable.
 *
 * A browser cannot set User-Agent, which is how the other Tolinku SDKs identify
 * themselves, so this rides in a custom header instead.
 *
 * Keep in step with package.json. `tests/version.test.ts` fails if it drifts.
 */
export const SDK_VERSION = '0.9.0';

/** Configuration options for the Tolinku SDK */
export interface TolinkuConfig {
  /** Your Tolinku publishable API key (starts with tolk_pub_) */
  apiKey: string;
  /** Base URL of your Tolinku domain. Defaults to https://api.tolinku.com */
  baseUrl?: string;
  /**
   * Debug mode, for development. Off by default.
   *
   * When on, the SDK checks the API key with Tolinku once as it starts and logs
   * one line to the console saying whether the key works and which Appspace it
   * belongs to. Leave it off in production: the web SDK never makes this check
   * otherwise.
   */
  debug?: boolean;
  /**
   * Whether debug mode makes the start-up key check at all. Defaults to true.
   * Set to false to turn it off (and with it the console line). Has no effect
   * unless `debug` is on.
   */
  sendHello?: boolean;
}

/** Properties for custom event tracking */
export interface TrackProperties {
  campaign?: string;
  source?: string;
  medium?: string;
  platform?: string;
  [key: string]: string | undefined;
}

/** Options for creating a referral */
export interface CreateReferralOptions {
  userId: string;
  metadata?: Record<string, string>;
  userName?: string;
}

/** Response from creating a referral */
export interface CreateReferralResult {
  referral_code: string;
  referral_url: string | null;
  referral_id: string;
}

/** Options for completing a referral */
export interface CompleteReferralOptions {
  code: string;
  referredUserId: string;
  milestone?: string;
  referredUserName?: string;
}

/** Response from completing a referral */
export interface CompleteReferralResult {
  referral: {
    id: string;
    referrer_id: string;
    referred_user_id: string;
    status: string;
    milestone: string;
    completed_at: string;
    reward_type: string | null;
    reward_value: string | null;
  };
}

/** Options for updating a referral milestone */
export interface MilestoneOptions {
  code: string;
  milestone: string;
}

/** Response from updating a milestone */
export interface MilestoneResult {
  referral: {
    id: string;
    referral_code: string;
    milestone: string;
    status: string;
    reward_type: string | null;
    reward_value: string | null;
  };
}

/** Referral info returned by GET /api/referral/:code */
export interface ReferralInfo {
  referrer_id: string;
  status: string;
  milestone: string;
  milestone_history: Array<{ milestone: string; timestamp: string }>;
  reward_type: string | null;
  reward_value: string | null;
  reward_claimed: boolean;
  created_at: string;
}

/** Leaderboard entry */
export interface LeaderboardEntry {
  referrer_id: string;
  referrer_name: string | null;
  total: number;
  completed: number;
  pending: number;
  total_reward_value: string | null;
}

/** Deferred deep link result */
export interface DeferredLink {
  deep_link_path: string;
  appspace_id: string;
  /**
   * The absolute URL for this link, built from your Appspace's own host.
   *
   * The same field the mobile SDKs carry, so a claim reads the same whichever
   * one an app moves between. There it is what `trackLinkOpen` has to be given,
   * since reporting an open needs the host and a device cannot know it. On the
   * web there is nothing to report: a page load already reached us and was
   * counted when it was served. It is here because the server sends it and a
   * caller should not have to cast to see it.
   *
   * Absent from servers older than this field, so treat it as optional.
   */
  url?: string;
  referrer_id?: string;
  referral_code?: string;
}

/** Options for claiming deferred link by signals */
export interface ClaimBySignalsOptions {
  /**
   * Optional. The API key already says which Appspace this is, so leave it out.
   * When given it must be the Appspace ID of the key's own Appspace (the server
   * answers 403 when they differ). A blank value counts as not given.
   */
  appspaceId?: string;
  timezone?: string;
  language?: string;
  screenWidth?: number;
  screenHeight?: number;
  /** Defaults to `window.devicePixelRatio`. Override only if you report a custom screen size. */
  devicePixelRatio?: number;
}

/** Banner config returned by the API */
export interface BannerConfig {
  enabled: boolean;
  app_name?: string;
  app_icon?: string;
  install_url?: string;
  banners: BannerItem[];
}

/** Individual banner item */
export interface BannerItem {
  id: string;
  label: string;
  title: string;
  body: string | null;
  action_url: string | null;
  background_color: string;
  text_color: string;
  cta_text: string | null;
  position: string | null;
  style: string | null;
  shadow: string | null;
  radius: number | null;
  margin: number | null;
  dismiss_days: number | null;
  priority: number;
}

/** Options for showing a banner. All fields are optional.
 *  Resolution chain per value: option → server config → theme → built-in default. */
export interface ShowBannerOptions {
  // Behavior
  position?: 'top' | 'bottom';
  style?: 'pinned' | 'floating' | 'stacked';
  animation?: 'slide' | 'fade' | 'pop' | 'none';
  theme?: 'light' | 'dark';
  label?: string;
  delay?: number;
  /** Show the banner on desktop browsers too. By default banners show only in phone browsers
   *  (iPhone, iPad, Android), as banner.js does. */
  allowDesktop?: boolean;
  /** Stacked-mode only: CSS selector for the element to inject before (top) or after (bottom).
   *  Falls back to auto-detect when omitted. */
  anchor?: string;

  // Banner shape
  bg?: string;
  border?: string;
  radius?: number;
  margin?: number;
  shadow?: 'none' | 'sm' | 'md' | 'lg';

  // Title
  titleColor?: string;
  titleSize?: number;
  titleWeight?: 400 | 500 | 600 | 700;

  // Body
  bodyColor?: string;
  bodySize?: number;
  bodyWeight?: 400 | 500 | 600 | 700;

  // CTA
  ctaBg?: string;
  ctaColor?: string;
  ctaSize?: number;
  ctaWeight?: 400 | 500 | 600 | 700;
  ctaRadius?: number;

  // Icon
  iconSize?: number;
  iconRadius?: number;

  // Toggles
  hideIcon?: boolean;
  hideClose?: boolean;
  hideBody?: boolean;

  // Custom CSS hook
  customClass?: string;
}

/** In-app message from the API */
export interface Message {
  id: string;
  name: string;
  title: string;
  body: string | null;
  trigger: string;
  trigger_value: string | null;
  content: MessageContent | null;
  background_color: string;
  priority: number;
  dismiss_days: number | null;
  max_impressions: number | null;
  min_interval_hours: number | null;
}

/** Puck component content tree */
export interface MessageContent {
  root?: { props?: Record<string, unknown> };
  content: MessageComponent[];
  /**
   * Where a Section's children actually live.
   *
   * Puck stores the contents of a drop zone here, keyed `<component id>:content`,
   * and never writes `props.children`. A renderer that reads `props.children`
   * draws every Section as an empty box and loses everything inside it.
   */
  zones?: Record<string, MessageComponent[]>;
}

/** A single Puck component */
export interface MessageComponent {
  type: string;
  props: Record<string, unknown>;
}

/**
 * The app a message belongs to, sent alongside the messages.
 *
 * AppIcon, StoreButtons and DeepLinkButton describe the app rather than the
 * message, so the content itself carries nothing to draw them from.
 */
export interface MessageAppContext {
  name: string;
  icon_url: string | null;
  ios_store_url: string | null;
  android_store_url: string | null;
  deep_link_url: string | null;
  /** The store badge artwork, absolute and PNG, served by the API host. */
  ios_badge_url?: string | null;
  android_badge_url?: string | null;
}

/** Options for showing an in-app message */
export interface ShowMessageOptions {
  trigger?: string;
  triggerValue?: string;
  onDismiss?: (messageId: string) => void;
  onButtonPress?: (action: string, messageId: string) => void;
}

// ─── Ecommerce Types ─────────────────────────────────────

export interface EcommerceItem {
  item_id: string;
  item_name?: string;
  item_category?: string;
  item_brand?: string;
  item_variant?: string;
  item_list_name?: string;
  item_list_id?: string;
  item_image_url?: string;
  price?: number;
  quantity?: number;
  currency?: string;
  coupon_code?: string;
  discount?: number;
}

export interface PurchaseParams {
  transaction_id: string;
  revenue: number;
  currency: string;
  items?: EcommerceItem[];
  cart_id?: string;
  coupon_code?: string;
  discount?: number;
  shipping?: number;
  tax?: number;
}

export interface AddToCartParams {
  items: EcommerceItem[];
  cart_id?: string;
}

export interface RemoveFromCartParams {
  items: EcommerceItem[];
  cart_id?: string;
}

export interface AddToWishlistParams {
  items: EcommerceItem[];
}

export interface BeginCheckoutParams {
  revenue?: number;
  currency?: string;
  cart_id?: string;
  items?: EcommerceItem[];
}

export interface RefundParams {
  transaction_id: string;
  revenue: number;
  currency?: string;
  items?: EcommerceItem[];
}

export interface ViewItemParams {
  items: EcommerceItem[];
}

export interface SearchParams {
  search_term: string;
}

export interface AddPaymentInfoParams {
  cart_id?: string;
}

export interface ShareParams {
  item_id?: string;
  url?: string;
  method?: string;
}

export interface RateParams {
  item_id: string;
  rating: number;
  max_rating?: number;
}

export interface SpendCreditsParams {
  revenue: number;
  currency: string;
}

/**
 * What a Tolinku link turned out to mean.
 *
 * The same shape in every SDK, so an app moving between them reads one thing.
 * The Appspace the link belongs to is deliberately not here: the caller already
 * knows which Appspace it is, and nothing about routing a link needs it.
 */
export interface ResolvedLink {
  /** The route that answers this link. */
  route: {
    prefix: string;
    name: string;
    template: string;
    link_type?: string;
  };
  /** The token the link carried, or '' where it carried none. */
  token: string;
  /** The canonical path, with the token wherever the route's prefix puts it. */
  deep_link_path: string;
}
