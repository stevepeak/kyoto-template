import type { KnipConfig } from 'knip'

const config: KnipConfig = {
  // The 007 submodule is linted, typechecked and tested in its own repo.
  ignoreWorkspaces: ['packages/007'],
  workspaces: {
    '.': {
      entry: ['scripts/*.ts'],
      // Editor-tooling shim that re-exports apps/web's Tailwind config.
      ignore: ['tailwind.config.js'],
    },
    'apps/web': {
      entry: [
        'app/**/*.{ts,tsx}',
        // Typed PostHog flags for server code — template API, no caller yet.
        'lib/server-feature-flags.ts',
        'open-next.config.ts',
        'scripts/*.ts',
        // Product-email sender: no caller until the first optional email.
        'lib/notification-email.ts',
        // `planLimits` — for gating features by plan; no caller yet.
        'lib/billing/subscription.ts',
      ],
      project: ['**/*.{ts,tsx}'],
      // Loaded via `@plugin` in globals.css, which knip doesn't follow.
      ignoreDependencies: ['@tailwindcss/typography'],
    },
    'apps/workflows': {
      project: ['src/**/*.ts'],
    },
    'packages/db': {
      // The drizzle plugin would load drizzle.config.local.ts, which reads the
      // on-disk miniflare SQLite at load time; `db:studio:local`'s --config
      // arg still makes that one an entry.
      drizzle: false,
      entry: ['drizzle.config.ts'],
    },
    'packages/email': {
      // `email dev` previews every file under src/templates.
      entry: ['src/templates/*.tsx'],
    },
  },
}

export default config
