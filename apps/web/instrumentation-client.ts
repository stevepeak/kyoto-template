import * as Sentry from '@sentry/browser'

import {
  SENTRY_TRACES_SAMPLE_RATE,
  SENTRY_TUNNEL_PATH,
  sentryEnabled,
} from './lib/sentry-options'

// Browser half of Sentry. `NEXT_PUBLIC_SENTRY_DSN` is inlined at build time
// (CI passes it to the web build); without it nothing is sent.
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN

Sentry.init({
  dsn,
  enabled: sentryEnabled(dsn),
  // Events go through this app's own route (app/monitoring/route.ts):
  // same-origin, so the CSP stays `connect-src 'self'` and ad blockers don't
  // drop them.
  tunnel: SENTRY_TUNNEL_PATH,
  tracesSampleRate: SENTRY_TRACES_SAMPLE_RATE,
  integrations: [
    // Page loads and client-side navigations (history API).
    Sentry.browserTracingIntegration(),
    // Replays only around errors — none of ordinary sessions.
    // TODO: replays record the page; check your privacy policy covers it.
    Sentry.replayIntegration(),
  ],
  replaysSessionSampleRate: 0,
  replaysOnErrorSampleRate: 1.0,
})
