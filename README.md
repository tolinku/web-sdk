<p align="center">
  <a href="https://tolinku.com">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://tolinku.com/wp-content/themes/tolinku/assets/images/logo/tolinku-white.svg">
      <img src="https://tolinku.com/wp-content/themes/tolinku/assets/images/logo/tolinku-black.svg" alt="Tolinku" height="44">
    </picture>
  </a>
</p>

# @tolinku/web-sdk

[![npm version](https://img.shields.io/npm/v/@tolinku/web-sdk.svg)](https://www.npmjs.com/package/@tolinku/web-sdk)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

The official [Tolinku](https://tolinku.com) SDK for the web. Add deep linking, analytics, referral tracking, deferred deep links, smart banners, and in-app messages to any website or web app.

## What is Tolinku?

[Tolinku](https://tolinku.com) is a deep linking platform for mobile and web apps. It handles Universal Links (iOS), App Links (Android), deferred deep linking, referral programs, analytics, and smart banners. Tolinku provides a complete toolkit for user acquisition, attribution, and engagement across platforms.

Get your API key at [tolinku.com](https://tolinku.com) and check out the [documentation](https://tolinku.com/docs) to get started.

## Installation

```bash
npm install @tolinku/web-sdk
```

Or with yarn:

```bash
yarn add @tolinku/web-sdk
```

## Quick Start

```typescript
import { Tolinku } from '@tolinku/web-sdk';

const tolinku = new Tolinku({ apiKey: 'tolk_pub_your_api_key' });

// Identify a user
tolinku.setUserId('user_123');

// Track a custom event
await tolinku.track('purchase', { plan: 'growth' });
```

## Set it up with your AI tool

Tolinku has an MCP server, so Claude, ChatGPT, Cursor or VS Code can add this SDK to your site for you, with your Appspace's values filled in, and then check the setup end to end.

1. Add `https://app.tolinku.com/mcp` to your AI tool and sign in to Tolinku. In Claude Code:

   ```bash
   claude mcp add --transport http tolinku https://app.tolinku.com/mcp
   ```

2. Ask it to "add the Tolinku SDK to this project", or use the `add_sdk` prompt (`/mcp__tolinku__add_sdk` in Claude Code) with `platform: web`.

It can also debug a link that opens the browser instead of the app, create routes, and read your analytics. Changes are previewed before anything is saved. See [Connect your AI tool](https://tolinku.com/docs/ai-tools/connect/) for every client.

## Features

### Analytics

Track custom events with automatic batching (events are queued and sent in batches of 10, or every 5 seconds). On page unload, remaining events are delivered via `navigator.sendBeacon` for reliable delivery.

```typescript
await tolinku.track('signup_completed', { source: 'landing_page' });

// Flush queued events immediately
await tolinku.flush();
```

### Referrals

Create and manage referral programs with built-in leaderboards and reward tracking.

```typescript
// Create a referral
const { referral_code, referral_url } = await tolinku.referrals.create({
  userId: 'user_123',
  userName: 'Alice',
});

// Look up a referral
const info = await tolinku.referrals.get(referral_code);

// Complete a referral (when a referred user converts)
await tolinku.referrals.complete({
  code: referral_code,
  referredUserId: 'user_456',
  referredUserName: 'Bob',
});

// Update milestone
await tolinku.referrals.milestone({
  code: referral_code,
  milestone: 'first_purchase',
});

// Claim reward
await tolinku.referrals.claimReward(referral_code);

// Fetch leaderboard
const { leaderboard } = await tolinku.referrals.leaderboard(10);
```

### Ecommerce

Track purchases, cart activity, and product events with built-in revenue analytics. Available on paid plans.

```typescript
tolinku.setUserId('user_123');

// Track a product view
await tolinku.ecommerce.viewItem({
  items: [{ item_id: 'sku_1', item_name: 'T-Shirt', price: 24.99 }]
});

// Track a purchase
await tolinku.ecommerce.purchase({
  transaction_id: 'order_456',
  revenue: 49.99,
  currency: 'USD',
  items: [{ item_id: 'sku_1', item_name: 'T-Shirt', price: 24.99, quantity: 2 }]
});

// Flush ecommerce events
await tolinku.ecommerce.flush();
```

The SDK supports 13 event types: `viewItem`, `addToCart`, `removeFromCart`, `addToWishlist`, `viewCart`, `addPaymentInfo`, `beginCheckout`, `purchase`, `refund`, `search`, `share`, `rate`, and `spendCredits`. Cart IDs are managed automatically via `sessionStorage` and cleared after purchase.

### Deferred Deep Links

Recover deep link context for users who installed your app after clicking a link. Deferred deep linking lets you route users to specific content even when the app was not installed at the time of the click.

```typescript
// Claim by referrer token (from Play Store referrer or clipboard)
const link = await tolinku.deferred.claimByToken('abc123');
if (link) {
  console.log(link.deep_link_path); // e.g. "/merchant/xyz"
}

// Claim by device signal matching. Timezone, language, screen size and pixel ratio
// are detected for you.
const link = await tolinku.deferred.claimBySignals();

// Or claim once per browser: later calls return null without asking again.
const first = await tolinku.deferred.claimDeferredLink();
```

You don't need your Appspace ID: the SDK sends your API key with these calls, and the key
already says which Appspace it belongs to. Code that passes `appspaceId` keeps working;
if you pass it, it must be the Appspace ID of the key's own Appspace (copy it from the
dashboard under **Settings**), not your subdomain or slug.


### In-App Messages

Display visually rich, server-configured messages as modal overlays. Create and manage messages from the Tolinku dashboard without shipping app updates.

```typescript
// Show the highest-priority message matching a trigger
await tolinku.showMessage({ trigger: 'milestone' });

// Dismiss the current message
tolinku.dismissMessage();
```

Messages support components including headings, text blocks, images, buttons, sections, spacers, and dividers. Impression tracking and suppression rules (max impressions, minimum interval, dismiss duration) are handled automatically.

### Smart Banners

Display app install banners that link users to the App Store, Google Play, or a custom URL. Smart banners help convert web visitors into app users with a non-intrusive prompt.

```typescript
// Show a smart banner
await tolinku.showBanner({ position: 'top' });

// Dismiss the banner
tolinku.dismissBanner();
```

Banners include an app icon, title, body text, and a call-to-action button. Dismissal state is tracked so banners do not reappear until the configured duration has passed.

Banners show only in phone browsers (iPhone, iPad and Android), like the banner.js script tag. To show them on desktop browsers too, pass `allowDesktop: true`:

```javascript
await tolinku.showBanner({ position: 'top', allowDesktop: true });
```

### Resolving a Link

Short links arrive as an opaque code, `/s7k2p9q/4821`. On the open web you will
rarely see one, since the browser follows it to Tolinku first. Inside a
Capacitor or Cordova app you will see it every time: the operating system hands
the web layer the URL that was tapped, and code parsing the path itself has no
idea what the code stands for, so the link opens the app and nothing happens.

`resolve` asks Tolinku, which answers with the route, the token and the
canonical path. A readable URL comes back unchanged, so you can resolve
everything rather than guessing which kind you have. It never throws: a link it
cannot resolve is one to fall back to your own handling for.

```js
const link = await tolinku.links.resolve(url);
if (link) {
  // link.deep_link_path -> "/order/4821/receipt"
  // link.token          -> "4821"
  // link.route.prefix   -> "order/{token}/receipt"
  route(link.deep_link_path);
}
```

## Configuration Options

```typescript
const tolinku = new Tolinku({
  apiKey: 'tolk_pub_your_api_key',     // Required. Your Tolinku publishable API key.
  baseUrl: 'https://api.tolinku.com', // Optional. API base URL.
  debug: false,                        // Optional. Turn on while developing (see below).
  sendHello: true,                     // Optional. Set to false to skip the debug key check.
});

// Set user identity at any time
tolinku.setUserId('user_123');
```

### Checking your setup

In debug builds the SDK logs one line saying whether the key works. On the web that means
`debug: true`: when the SDK starts, it checks your key with Tolinku once per page load and
logs either `Tolinku ready: Appspace "Pantry" (publishable key)` or what's wrong, for
example a revoked key or a `baseUrl` it couldn't reach. Without `debug` the check is never
sent, so leave it off in production. To keep debug on without the check, pass
`sendHello: false`.

```typescript
const tolinku = new Tolinku({
  apiKey: 'tolk_pub_your_api_key',
  // With a bundler: debug: process.env.NODE_ENV !== 'production'
  debug: location.hostname === 'localhost',
});
```

## API Reference

### `Tolinku`

| Method | Description |
|--------|-------------|
| `new Tolinku(config)` | Create a new SDK instance |
| `setUserId(userId)` | Set or clear the current user ID |
| `track(eventType, properties?)` | Track a custom event |
| `flush()` | Flush queued analytics events |
| `showBanner(options?)` | Display a smart banner |
| `dismissBanner()` | Dismiss the smart banner |
| `showMessage(options?)` | Show an in-app message |
| `dismissMessage()` | Dismiss the in-app message |
| `destroy()` | Clean up all resources |

### `tolinku.analytics`

| Method | Description |
|--------|-------------|
| `track(eventType, properties?)` | Queue a custom event |
| `flush()` | Send all queued events |

### `tolinku.referrals`

| Method | Description |
|--------|-------------|
| `create(options)` | Create a new referral |
| `get(code)` | Get referral details by code |
| `complete(options)` | Mark a referral as converted |
| `milestone(options)` | Update a referral milestone |
| `claimReward(code)` | Claim a referral reward |
| `leaderboard(limit?)` | Fetch the referral leaderboard |

### `tolinku.ecommerce`

| Method | Description |
|--------|-------------|
| `viewItem(params)` | Track a product view |
| `addToCart(params)` | Track item added to cart |
| `removeFromCart(params)` | Track item removed from cart |
| `addToWishlist(params)` | Track item added to wishlist |
| `viewCart()` | Track cart view |
| `addPaymentInfo()` | Track payment info entered |
| `beginCheckout(params?)` | Track checkout started |
| `purchase(params)` | Track a purchase |
| `refund(params)` | Track a refund |
| `search(params)` | Track a product search |
| `share(params)` | Track a product share |
| `rate(params)` | Track a product rating |
| `spendCredits(params)` | Track loyalty credits spent |
| `flush()` | Send all queued ecommerce events |

### `tolinku.deferred`

| Method | Description |
|--------|-------------|
| `claimByToken(token)` | Claim a deferred link by token |
| `claimBySignals(options?)` | Claim a deferred link by device signals |
| `claimDeferredLink(options?)` | Claim by device signals once per browser |

## Documentation

Full documentation is available at [tolinku.com/docs](https://tolinku.com/docs).

## Community

- [GitHub](https://github.com/tolinku)
- [X (Twitter)](https://x.com/trytolinku)
- [Facebook](https://facebook.com/trytolinku)
- [Instagram](https://www.instagram.com/trytolinku/)

## License

MIT
