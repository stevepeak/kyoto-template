# Cold-request performance

Investigated and fixed on 2026-11-27. Production pages were noticeably slower
than local dev. This records what was measured, what changed, and how to
measure it again.

## Summary

Pages were slow because of **cold requests**, not because of slow steady-state
code. A request that lands on a Worker instance which hasn't served that route
yet has to evaluate all the JavaScript the route needs. On a low-traffic site
that happens constantly: Cloudflare runs many instances per data centre and
drops idle ones.

| Production, CPU time per request | Before      | After       |
| -------------------------------- | ----------- | ----------- |
| Median                           | 72 ms       | 54 ms       |
| 75th percentile                  | 602 ms      | 189 ms      |
| 90th percentile                  | 830 ms      | 484 ms      |
| Requests costing 400 ms or more  | 36%         | 15%         |
| Cold landing page (`/`)          | 600–1255 ms | 236–484 ms  |
| Landing page response from Utah  | 1.2–2.4 s   | 0.19–0.26 s |
| Worker upload, gzipped           | 11.2 MB     | 4.7 MB      |
| Server handler (`handler.mjs`)   | 36.5 MB     | 12.8 MB     |

Both samples are small and taken soon after a deploy: 1,000 requests before,
115 after (mostly synthetic, health checks excluded). Read them as direction,
not precision. A local test with a fresh Worker per run is more repeatable:

| Local, first request on a fresh instance | Before | webpack only | After  |
| ---------------------------------------- | ------ | ------------ | ------ |
| Any first request (`/robots.txt`)        | 355 ms | 300 ms       | 178 ms |
| Landing page, first hit after that       | 205 ms | 215 ms       | 90 ms  |

## What was wrong

1. **`@sentry/nextjs` was bundled four to six times.** Each place that
   imported it got its own 1.2–1.7 MB copy: `instrumentation.ts`, the proxy,
   the server-component layer, the SSR layer (through `error.tsx` and
   `global-error.tsx`), and `worker.ts`. Most copies were evaluated on a cold
   request: about 47% of cold module-evaluation time. This happened under both
   Turbopack and webpack. Production had no `SENTRY_DSN` set, so none of it was
   sending anything.
2. **Turbopack duplicated shared server libraries across route chunks**, which
   doubled the bundle. This mattered less for speed than expected (webpack
   alone made cold requests about 15% faster) but the upload was at
   Cloudflare's 10 MB compressed limit, one dependency away from failing
   deploys.
3. **The Worker ran next to the visitor, far from D1.** Every D1 query was a
   round trip to western North America, one after another. It also spread
   traffic over every data centre, so more requests were cold.
4. **The landing page loaded the whole auth stack** (Better Auth, Stripe,
   kysely) on the server to decide between "Open app" and "Start your book".

## What changed

### 1. One copy of Sentry on the server

- `worker.ts` uses `@sentry/cloudflare` (was `@sentry/nextjs/cloudflare`). It
  is the only server-side Sentry import.
- `lib/report-error.ts` is a small bridge: `worker.ts` registers its
  `captureException` on `globalThis`, and Next's server code calls
  `reportError()`. Importing an SDK from server code would bring the copies
  back.
- `instrumentation.ts` implements Next's `onRequestError` with `reportError`,
  so errors in Server Components, route handlers and the proxy are still
  reported. `sentry.server.config.ts` is deleted (it only mattered for
  `next start` on Node).
- `app/api/trpc/[trpc]/route.ts` reports unexpected tRPC errors through
  `reportError`.
- The browser uses `@sentry/browser`: `instrumentation-client.ts`,
  `app/error.tsx`, `app/global-error.tsx`.
- `next.config.js` no longer wraps the config in `withSentryConfig`.
- `app/monitoring/route.ts` replaces the tunnel `withSentryConfig` provided.
  The browser posts events there; it forwards only envelopes addressed to this
  app's own DSN. Tests in `app/monitoring/route.test.ts`.
- Source maps: `withSentryConfig` used to upload them. Now the build emits
  browser source maps only when `SENTRY_AUTH_TOKEN` is set, and CI runs
  `sourcemaps:upload` (sentry-cli) between build and deploy, which also deletes
  the maps from the deployed assets. `deploy:cloudflare` is split into
  `build:cloudflare` + `deploy:built` so that step fits in between.
- `@sentry/browser` and `@sentry/cloudflare` are in the root catalog;
  `apps/workflows` uses the catalog entry too.

What is lost: `@sentry/nextjs`'s automatic instrumentation. Browser
navigation traces are named by URL rather than by route pattern, and server
spans come from `@sentry/cloudflare` only.

### 2. webpack for the production build

`apps/web/package.json` `build` is now `next build --webpack`. `dev` still
uses Turbopack. `opennextjs-cloudflare build` runs the `build` script itself
and sets standalone output, so nothing else changes. Do not use
`--skipNextBuild` without `output: 'standalone'`: OpenNext fails on a missing
`instrumentation.js.nft.json`.

The risk is a bug that only shows up in the production bundler. Preview
deploys build the same way, so they would catch it. Switching back is this one
flag; check the gzipped upload size if you do.

### 3. Placement next to D1

`apps/web/wrangler.jsonc` sets `"placement": { "region": "aws:us-west-1" }`.
The Worker now runs in San Jose (response header `cf-placement: remote-SJC`).
A `select 1` on D1 takes about 22 ms from there, against about 40 ms from
`us-west-2` (Seattle). Static assets are still served from the visitor's
nearest data centre. Smart Placement (`"mode": "smart"`) was not used because
it needs steady traffic from several locations before it decides anything.

### 4. Landing page without the auth stack

`app/(home)/page.tsx` no longer reads the session. `StartLink` and
`SignInLink` (in `components/landing/`) check it in the browser through
`useIsSignedIn`, and only when the browser has a last-login cookie, so a
first-time visitor makes no session request at all. A signed-in visitor sees
"Start your book" for a moment before it becomes "Open app".

The page stays `force-dynamic` on purpose. Prerendering it would bake the
build machine's `APP_URL` into the canonical and share URLs, and local `.env`
has `http://localhost:3000`.

## Not verified

- **Sentry event delivery.** Production has no `SENTRY_DSN` and no
  `NEXT_PUBLIC_SENTRY_DSN`, so no event has been sent end to end through the
  new setup. The tunnel route is unit-tested; the `reportError` bridge and the
  browser SDK are not exercised against a real project. Set the DSNs and
  trigger a test error before relying on it.
- **The CI source-map step.** `sourcemaps:upload` has not run with a real
  token. sentry-cli's `inject` and `upload` commands exist in the installed
  version; the paths and the delete step are untested.
- **Signed-in pages.** Cold timings were taken on public routes. App pages
  share the same base and auth costs, so they should improve similarly.

## What is left

- **The auth stack is the largest remaining cold cost.** A cold `/login` or
  `/pricing` cost 290–800 ms of CPU in production after the changes above.
- **Removing Stripe does not help.** Billing (the Stripe SDK and the Better
  Auth Stripe plugin) was removed as a test and then restored. An earlier
  profile attributed about 20% of a cold `/login` to Stripe; that was an
  over-count (the attribution matched any module mentioning "stripe").
  Measured with and without it: module evaluation on a cold `/login` is 80 ms
  against 76–82 ms, and the handler is 12.8 against 12.3 MB.
- **Cold requests cannot be eliminated on Workers**, only made cheaper and
  rarer. More traffic makes them rarer.
- **The 007 and AI code** (about 2 MB) is still bundled into the web Worker
  for the console previews. It is only evaluated on those routes, so it costs
  size, not cold time on ordinary pages.
- **The workflows Worker has no placement.** `/api/health` shows its service
  binding call taking 0–300 ms depending on whether that Worker is warm.
- **Minifying the Worker** made the first request slower in a local test
  (178 → 270 ms), so it is off.
- **Band subdomains:** `<handle>.shrutibook.com/monitoring` is redirected to
  the app host by the proxy, which drops the POST. Browser errors on band
  sites were not reaching Sentry before this change either.
- `bun run check:007-lockfile` and `bun run knip` fail on `main` for reasons
  unrelated to this work (the submodule's lockfile, an unused `ShareNetwork`
  type, a drizzle config path).

## The other projects (newco, 1121law)

Both already build with webpack (since June 2026), set placement, and use
`@sentry/cloudflare` + `@sentry/browser` without `withSentryConfig`. Their cold
requests cost 300–450 ms at the 75th–90th percentile. Nothing in this change
needs porting to them; the template was the one that had drifted. They have no
`onRequestError` hook, so the `lib/report-error.ts` bridge would give them
server-render error reporting they currently lack.

## Measuring again

**Production.** Workers Observability logs record `cpuTimeMs` and `wallTimeMs`
per request (dashboard → Workers → `shrutibook-web` → Logs). Look at the
spread per route: warm requests are 10–60 ms, cold ones are several hundred.

**Local, repeatable.** Build, then time the first hit per route on a fresh
Worker. Use a separate port and a copy of the local D1 state so it doesn't
disturb `next dev`:

```sh
cd apps/web
bun run build:cloudflare
cp -R ../../.wrangler/state /tmp/cold-state
bunx wrangler dev --port 8799 --persist-to /tmp/cold-state --env-file ../../.env &
# once it prints "Ready on":
for p in /robots.txt / /login /api/auth/get-session; do
  curl -s -o /dev/null -w "%{time_starttransfer}s $p\n" http://localhost:8799$p
done
```

Restart the Worker between runs; only the first hit on each route is cold.
(`wrangler dev` opens remote sessions for the AI, Browser and Vectorize
bindings, so it needs Cloudflare credentials.) `wrangler check startup` only
profiles module startup, which is about 20 ms here and is not the problem.

**Bundle contents.** `handler.mjs.meta.json` next to
`.open-next/server-functions/default/apps/web/handler.mjs` is an esbuild
metafile. To see how many copies of a library are bundled, grep the server
output for a string unique to it, for example:

```sh
grep -rl "The destination hostname" apps/web/.next/server --include='*.js'
```

That string is from Sentry's attribute table; it should match nothing now.
