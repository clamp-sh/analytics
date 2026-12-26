# @clamp-sh/analytics

## 0.13.2

### Patch Changes

- [`cbe8af2`](https://github.com/clamp-sh/clamp/commit/cbe8af2367969197490833ea0b8b07fb773ce34d) Thanks [@sbj-o](https://github.com/sbj-o)! - Section views now count once per page instead of once per page load, so a section shared across pages (a FAQ, a gifting band) still reports on the second page of a client-side navigation.

## 0.13.1

### Patch Changes

- [`c63ae30`](https://github.com/clamp-sh/clamp/commit/c63ae30eb6b8e1567f37605c6bf6c4820bea644d) Thanks [@sbj-o](https://github.com/sbj-o)! - Section views now fire for sections taller than the viewport. `threshold` is treated as a ceiling: an element that cannot physically reach it qualifies on the largest fraction it could ever show, so long sections are no longer silently unmeasurable.

## 0.13.0

### Minor Changes

- [`b9debda`](https://github.com/clamp-sh/clamp/commit/b9debda546ee7104f4b2cd09ef8983b5bed21b23) Thanks [@sbj-o](https://github.com/sbj-o)! - SDK adds `clamp.identify(userId, traits?)` to bind an anonymous visitor to a known user, `clamp.reset()` to clear identity on logout (rotates anonymous + session ids), and `clamp.revenue()` for canonical revenue events with derived `mrr_delta`.

  `clamp.revenue()` is event-aware: pass the canonical event name (`subscription_started`, `subscription_renewed`, `subscription_upgraded`, `subscription_downgraded`, `subscription_canceled`, `subscription_paused`, `subscription_resumed`, `purchase`, `refund_issued`) and the SDK derives `mrr_delta` from event + billing + amount (and `previousAmount` for upgrades / downgrades / cancellations). The TypeScript type `CanonicalRevenueEvent` only accepts these names; the runtime guard rejects non-canonical names from JS callers with a typo suggestion (`subscription_created` → `subscription_started`, `checkout_completed` → `purchase`, etc.). New exported types: `Money`, `BillingPeriod`, `CanonicalRevenueEvent`, `RevenueArgs`.

  MCP `revenue.summary` output schema now matches the API: returns `customers`, `orders`, `aov`, `ltv`, `comparison`, `is_subscription`, `has_one_time`, and a `products` rollup alongside the existing `plans`. The old `arpu` and `paying_customers` top-level fields are gone (callers should read `customers` and divide).

  MCP `revenue.retention` reshaped for MRR-on-MRR cohort retention: each window returns `mature_size`, `retained`, `retention_rate`, `mrr_at_d`, `baseline_mrr_mature`, and `nrr` (net revenue retention, where >1.0 means net expansion). The old `baseline_revenue` and `dollar_retention_rate` fields are gone.

- [`b9debda`](https://github.com/clamp-sh/clamp/commit/b9debda546ee7104f4b2cd09ef8983b5bed21b23) Thanks [@sbj-o](https://github.com/sbj-o)! - Canonical revenue events and system events now emit with a `$` prefix on the wire (`$subscription_started`, `$pageview`, etc.). User `track()` calls cannot emit `$`-prefixed names — enforced at the type level and at runtime. This prevents name collisions between user custom events and the canonical revenue dataset.

## 0.12.1

### Patch Changes

- [`52bcc02`](https://github.com/clamp-sh/clamp/commit/52bcc02e3ff1b540f44aed6043d064c57c0a5a60) Thanks [@sbj-o](https://github.com/sbj-o)! - Extension chunk-load failures now surface via `console.warn` instead of being swallowed when `debug` is off, so a broken `outboundLinks` / `downloads` / `notFound` / `dataAttributes` / `webVitals` / `sectionViews` install is visible in production. The errors-module load (`captureErrors: true`) gets the same treatment.

  `init()` is now idempotent: a duplicate call (React Strict Mode double-mount, fast refresh, accidental re-mount) is logged and ignored instead of stacking a second `setInterval`, a second IntersectionObserver, duplicate `visibilitychange` / `pagehide` listeners, and another `history.pushState` wrapper.

## 0.12.0

### Minor Changes

- [`39d2c41`](https://github.com/clamp-sh/clamp/commit/39d2c418a45ce363ed387439bd6b47a1767a5626) Thanks [@sbj-o](https://github.com/sbj-o)! - Auto-init from `<script data-clamp-project="...">` attribute on the CDN/IIFE build. Lets users on hosted platforms (Webflow, Shopify, WordPress, Squarespace, etc.) paste a single script tag instead of two. Supports `data-clamp-extensions="outbound-links,downloads,..."` for extension opt-in.

## 0.11.0

### Minor Changes

- [`938e0fd`](https://github.com/clamp-sh/clamp/commit/938e0fd5b4cd041c4713732298af5fa4cd34c09f) Thanks [@sbj-o](https://github.com/sbj-o)! - Each SDK extension is now its own subpath import and lazy-loads independently.

  Previously all six extensions (`outboundLinks`, `downloads`, `notFound`, `dataAttributes`, `webVitals`, `sectionViews`) lived in one `./extensions.js` chunk. Enabling one extension downloaded all six. Now each is at its own subpath:

  - `@clamp-sh/analytics/extensions/outbound-links`
  - `@clamp-sh/analytics/extensions/downloads`
  - `@clamp-sh/analytics/extensions/not-found`
  - `@clamp-sh/analytics/extensions/data-attributes`
  - `@clamp-sh/analytics/extensions/web-vitals`
  - `@clamp-sh/analytics/extensions/section-views`

  The user-facing API is unchanged — `init("proj_xxx", { extensions: { outboundLinks: true } })` works the same way. The bundle benefit: enabling only `outboundLinks` now downloads ~700 bytes instead of the whole extensions chunk.

  Each extension is also importable directly for advanced use, matching the existing `@clamp-sh/analytics/errors` pattern.

  Backwards compatible — no breaking changes.

## 0.10.0

### Minor Changes

- [`f2c1909`](https://github.com/clamp-sh/clamp/commit/f2c1909b94127fb92cf440f84cd5f93bdb92a975) Thanks [@sbj-o](https://github.com/sbj-o)! - Add error capture across the JS SDK.

  **Browser (subpath: `@clamp-sh/analytics/errors`):**

  - New top-level `captureError(error, context?)` exported from the main bundle that lazy-loads the errors chunk on first call. Users who never call it pay zero bytes for it.
  - New init option `{ captureErrors: true }` lazy-loads the errors chunk and installs `window.onerror` + `unhandledrejection` listeners. Default off so existing installs are unaffected.
  - Per-session client-side rate limit caps duplicate-message captures at 5 to prevent runaway loops from blowing through the event quota.

  **Server (`@clamp-sh/analytics/server`):**

  - New `captureError(error, opts?)` for sending exceptions from server runtimes (Node, Cloudflare Workers, Vercel Edge, Deno, Bun) as `$error` events. Extracts message, name, and stack from a JS Error and forwards to track().

  Both sides emit a `$error` event with `error.message`, `error.type`, `error.stack`, `error.handled`. The server adds a stable `error.fingerprint` at ingest so the same bug groups across occurrences. Optional `context` (browser) / `opts.context` (server) carries extra primitive properties; the reserved key `handled` is ignored to keep `error.handled` honest.

## 0.9.0

### Minor Changes

- [`6752bc8`](https://github.com/clamp-sh/clamp/commit/6752bc86d84b87672d500549649cf0b05d0d65e4) Thanks [@sbj-o](https://github.com/sbj-o)! - Property values can now be `number` or `boolean` in addition to `string` and `Money`. `false` and `0` are preserved (the ingest path uses strict `typeof` checks rather than truthy ones). Code that exhaustively narrows `EventPropertyValue` may need updated branches for the new variants.

## 0.8.0

### Minor Changes

- [`a67686f`](https://github.com/clamp-sh/clamp/commit/a67686f08e1dd738ff83e4d1f4976815f9857873) Thanks [@sbj-o](https://github.com/sbj-o)! - Add `sectionViews` extension that fires a `section_viewed` event the first time an element with `data-clamp-section="<name>"` becomes visible in the viewport. Fires once per session per section. Useful for measuring which sections of a long page actually get seen by visitors, vs. which sit below the fold. Configurable visibility threshold (defaults to 0.4 — 40% of the section in view).

## 0.7.0

### Minor Changes

- [`92102ba`](https://github.com/clamp-sh/clamp/commit/92102ba2721bcf4f84b0ac4f0bb1d39cd5a20c0e) Thanks [@sbj-o](https://github.com/sbj-o)! - Add `excludePaths` option to `init()` and `<Analytics>` for skipping auto-pageviews on specified pathname prefixes. Matches are case-insensitive and apply to both initial load and SPA navigations. Explicit `track()` calls are unaffected. Useful for signed-in product surfaces (e.g. `/dashboard`, `/admin`) whose pageviews would otherwise pollute a marketing funnel.

## 0.6.1

### Patch Changes

- [`9c06f3b`](https://github.com/clamp-sh/clamp/commit/9c06f3b30cd38d19085d883ac7367f26e5f47363) Thanks [@sbj-o](https://github.com/sbj-o)! - Loud console warning when `init()` is called with a missing or malformed project id. Tracking is now refused instead of silently sending every beacon to `/e/batch` and getting a 400 back. Common cause: an env var like `NEXT_PUBLIC_CLAMP_PROJECT_ID` being unset at build time.

## 0.6.0

### Minor Changes

- [`c460054`](https://github.com/clamp-sh/clamp/commit/c460054aab73cc82d8d786435142d41e2a0bf767) Thanks [@sbj-o](https://github.com/sbj-o)! - Revenue tracking and session-level analytics.

  **SDK** — Event properties now accept a `Money` value (`{ amount, currency }`). Attach revenue to any event and query it by source, country, campaign, or device. Public type aliases `Money`, `CurrencyCode`, `EventPropertyValue`, `EventProperties` are exported for typed event maps. The `dataAttributes` extension recognises `data-clamp-money-<key>="29.00 USD"` for markup-driven revenue tracking.

  **MCP** — Three new tools: `revenue.sum` (revenue split by currency, optionally grouped by any traffic dimension), `sessions.paths` (aggregate entry → exit paths with pages and duration per session), and `pages.engagement` (per-page engagement seconds and bounce rate). Tool descriptions tightened to eliminate overlap between `traffic.breakdown` and the specialized breakdown tools.

## 0.5.0

### Minor Changes

- [`6dde3c9`](https://github.com/clamp-sh/clamp/commit/6dde3c99a72983c84ea65e48a8a65de5c1f4b11f) Thanks [@sbj-o](https://github.com/sbj-o)! - Added five opt-in auto-tracking extensions: `outboundLinks`, `downloads`, `notFound`, `dataAttributes`, and `webVitals`. Enable any combination via `init("proj_xxx", { extensions: { ... } })`. Each extension is lazy-loaded in its own chunk so the base bundle stays small. `webVitals` uses the official `web-vitals` library as an optional peer dependency.

## 0.4.0

### Minor Changes

- [`cd62eef`](https://github.com/clamp-sh/clamp/commit/cd62eef4af225ea8ad72ac1f2be1ef01b3dc2725) Thanks [@sbj-o](https://github.com/sbj-o)! - Added `debug` option to `init()` and the `<Analytics>` component. When enabled, logs every tracked event, pageview, flush, and session rotation to the browser console.

## 0.3.1

### Patch Changes

- [`5fae53b`](https://github.com/clamp-sh/clamp/commit/5fae53bf27792cef8d971c2600907cbf9a14f8c2) Thanks [@sbj-o](https://github.com/sbj-o)! - Skip tracking on localhost, 127.0.0.1, and [::1] to avoid polluting production data with development traffic.

## 0.3.0

### Minor Changes

- [`cac4ec3`](https://github.com/clamp-sh/clamp/commit/cac4ec30cbfa7ffbf28454a4364fca7a741c92d2) Thanks [@sbj-o](https://github.com/sbj-o)! - Engagement tracking, session rotation, pageview dedup, and bfcache support.

  - SDK sends a `pageview_end` event via `sendBeacon` when a page is left, carrying `engagement_seconds` (time the tab was visible). The API uses this for accurate average session duration. `pageview_end` events are excluded from your monthly event quota.
  - Sessions rotate after 30 minutes of the tab being hidden, matching industry-standard idle timeout.
  - Duplicate pageview fires within 500ms on the same path are suppressed, fixing double-counts from Next.js pushState+replaceState and React Strict Mode.
  - Restoring a page from the browser back-forward cache (bfcache) now correctly counts as a new pageview.

## 0.2.0

### Minor Changes

- [`e11896c`](https://github.com/clamp-sh/clamp/commit/e11896c80441e0394501e8d20ba5b5146e5ec60d) Thanks [@sbj-o](https://github.com/sbj-o)! - Add IIFE bundle at `dist/cdn.global.js` for CDN/script-tag usage. Load via `<script src="https://cdn.jsdelivr.net/npm/@clamp-sh/analytics@0.2.0/dist/cdn.global.js"></script>` and call `clamp.init("proj_xxx")`.
