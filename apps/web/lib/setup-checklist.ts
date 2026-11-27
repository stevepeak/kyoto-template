import { isGoogleEnabled, turnstileSiteKey } from './auth'
import { isBillingEnabled } from './billing/stripe'
import { PRODUCT_DESCRIPTION, PRODUCT_NAME, X_HANDLE } from './brand'
import { cfEnv, cfVar } from './cf-env'
import { PRIVACY_POLICY } from './legal/privacy-policy'
import { TERMS_OF_USE } from './legal/terms-of-use'
import { configuredAppUrl } from './mcp-resources'

/** The template's placeholders, so the checks notice they were changed. */
const TEMPLATE_PRODUCT_NAME: string = 'Acme Co'
const TEMPLATE_PRODUCT_DESCRIPTION: string =
  'A modern Next.js application template'

export type SetupItem = {
  id: string
  title: string
  /** What it gets you, in a line. */
  why: string
  /** What to do — where the setting lives and what to put there. */
  how: string
  done: boolean
  /** Launch-blocking, versus a feature that's simply off until configured. */
  required: boolean
}

/**
 * What the owner of a project made from this template still has to set up,
 * read from THIS deployment's live config — so `next dev` reports the local
 * `.env` / `.dev.vars`, and production reports its own vars and secrets.
 *
 * Only things the running app can actually observe are listed; a check that
 * can't see the real state would be a guess dressed up as a status.
 */
export function getSetupChecklist(): SetupItem[] {
  const env = process.env
  const appUrl = configuredAppUrl() ?? cfVar('APP_URL')
  const callbackBase = appUrl ?? 'https://your-domain.com'
  const hasTodo = (doc: unknown) => JSON.stringify(doc).includes('[TODO')

  return [
    {
      id: 'product-name',
      title: 'Product name',
      why: 'Shown on the sign-in consent screen, legal pages and every email.',
      how: 'Set PRODUCT_NAME in apps/web/lib/brand.ts.',
      done: PRODUCT_NAME !== TEMPLATE_PRODUCT_NAME,
      required: true,
    },
    {
      id: 'product-description',
      title: 'Product description',
      why: 'Shown in search results, link previews and the generated social image.',
      how: 'Set PRODUCT_DESCRIPTION in apps/web/lib/brand.ts. Restyle the card in apps/web/app/opengraph-image.tsx.',
      done: PRODUCT_DESCRIPTION !== TEMPLATE_PRODUCT_DESCRIPTION,
      required: true,
    },
    {
      id: 'app-url',
      title: 'App URL',
      why: 'The public origin — used for auth callbacks, email links and MCP URLs.',
      how: 'Set APP_URL in wrangler.jsonc vars (and in .env for local builds).',
      done: Boolean(appUrl),
      required: true,
    },
    {
      id: 'auth-secret',
      title: 'Auth secret',
      why: 'Signs sessions and encrypts stored OAuth tokens.',
      how: 'Generate with `openssl rand -base64 32`, then `wrangler secret put BETTER_AUTH_SECRET`.',
      done: Boolean(cfVar('BETTER_AUTH_SECRET')),
      required: true,
    },
    {
      id: 'email',
      title: 'Email sending',
      why: 'Sign-up confirmation, password resets and security notices. Email/password sign-ups can’t finish without it — until set, emails are only logged.',
      how: 'Onboard a domain to Cloudflare Email Sending, set EMAIL_FROM (and EMAIL_FROM_NAME) in wrangler.jsonc, and list the address in send_email.allowed_sender_addresses.',
      done: Boolean(cfEnv().EMAIL && cfVar('EMAIL_FROM')),
      required: true,
    },
    {
      id: 'legal',
      title: 'Terms & privacy policy',
      why: 'The bundled documents are placeholders with [TODO] gaps.',
      how: 'Complete apps/web/lib/legal/terms-of-use.ts and privacy-policy.ts, and have counsel review them.',
      done: !hasTodo(TERMS_OF_USE) && !hasTodo(PRIVACY_POLICY),
      required: true,
    },
    {
      id: 'workflow-admins',
      title: 'Workflow admins',
      why: 'Who may open the 007 workflow console. In production nobody can until this is set.',
      how: 'Set WF_ADMIN_EMAILS (comma-separated) in wrangler.jsonc vars.',
      done: Boolean(cfVar('WF_ADMIN_EMAILS')),
      required: true,
    },
    {
      id: 'sentry',
      title: 'Error tracking (Sentry)',
      why: 'Server, Worker and browser errors with stack traces, plus replays of the moments before a browser error. Without it, production errors only reach Workers logs.',
      how: 'Create a Sentry project. `wrangler secret put SENTRY_DSN` on BOTH Workers, and pass NEXT_PUBLIC_SENTRY_DSN to the web build (GitHub secret). For readable stack traces add the SENTRY_AUTH_TOKEN secret and SENTRY_ORG / SENTRY_PROJECT variables in GitHub.',
      done: Boolean(cfVar('SENTRY_DSN') && env.NEXT_PUBLIC_SENTRY_DSN),
      required: true,
    },
    {
      id: 'turnstile',
      title: 'Bot protection (Turnstile)',
      why: 'Stops scripted sign-ups, password guessing and reset-email spam. Free with a Cloudflare account.',
      how: 'Cloudflare dashboard → Turnstile → Add widget (Managed) for your hostname. Set TURNSTILE_SITE_KEY in wrangler.jsonc vars and `wrangler secret put TURNSTILE_SECRET_KEY`.',
      done: turnstileSiteKey() !== null,
      required: false,
    },
    {
      id: 'billing',
      title: 'Billing (Stripe)',
      why: 'Paid plans on /pricing, checkout, the billing portal and past invoices under Settings → Billing.',
      how: `Set the plans in apps/web/lib/billing/plans.ts, then \`STRIPE_SECRET_KEY=sk_… bun run --cwd apps/web stripe:sync\` to create them in Stripe. Add a webhook endpoint for ${callbackBase}/api/auth/stripe/webhook (events: checkout.session.completed, customer.subscription.created/updated/deleted). \`wrangler secret put STRIPE_SECRET_KEY\` and \`STRIPE_WEBHOOK_SECRET\`. In Stripe → Settings → Customer emails, turn on receipts and invoice emails.`,
      done: isBillingEnabled(),
      required: false,
    },
    {
      id: 'google',
      title: 'Google sign-in',
      why: 'Adds "Continue with Google" to the login page.',
      how: `Create an OAuth client in Google Cloud (redirect URI ${callbackBase}/api/auth/callback/google). Set GOOGLE_CLIENT_ID in wrangler.jsonc and \`wrangler secret put GOOGLE_CLIENT_SECRET\`.`,
      done: isGoogleEnabled(),
      required: false,
    },
    {
      id: 'social',
      title: 'Social sharing',
      why: 'Link previews on X, LinkedIn, Facebook, Slack and iMessage credit your account, and "Share on X" posts mention it.',
      how: `Set X_HANDLE in apps/web/lib/brand.ts and restyle apps/web/app/opengraph-image.tsx. Share buttons are in apps/web/components/share/share-links.tsx. Check the preview of ${callbackBase} with opengraph.xyz or the LinkedIn Post Inspector.`,
      done: X_HANDLE !== null,
      required: false,
    },
    {
      id: 'posthog',
      title: 'PostHog analytics',
      why: 'Product analytics in the browser, and server events such as MCP tool calls.',
      how: '`wrangler secret put POSTHOG_API_KEY` for server events, and NEXT_PUBLIC_POSTHOG_API_KEY at build time for the browser.',
      done: Boolean(
        cfVar('POSTHOG_API_KEY') && env.NEXT_PUBLIC_POSTHOG_API_KEY,
      ),
      required: false,
    },
    {
      id: 'ai',
      title: 'AI model provider',
      why: 'Lets workflows and agents call a model.',
      how: '`wrangler secret put OPENROUTER_API_KEY`.',
      done: Boolean(cfVar('OPENROUTER_API_KEY')),
      required: false,
    },
    {
      id: 'wf-connectors',
      title: 'Workflow connectors key',
      why: 'Seals the OAuth tokens workflow connectors store. Connectors are off without it.',
      how: 'Generate with `openssl rand -base64 32`, then `wrangler secret put WF_CONNECTOR_KEY` on BOTH the web and workflows Workers.',
      done: Boolean(cfVar('WF_CONNECTOR_KEY')),
      required: false,
    },
  ]
}
