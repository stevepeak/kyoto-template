// Band subdomains: a band's public site is `<handle>.<app host>` — e.g.
// `jai-achala.shrutibook.com`, or `jai-achala.localhost:3000` in dev.
// Pure, so the proxy and client components can use it too.

/** One DNS label, as band handles are (see `bandHandleSchema`). */
const LABEL = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Set by the proxy on a request it rewrote from a band's subdomain. */
export const BAND_SITE_HEADER = 'x-band-site'

/**
 * The band handle a `Host` names — `jai-achala.shrutibook.com` →
 * `jai-achala` — or `null` for the app's own host (or anything else).
 */
export function bandHandleFromHost(args: {
  host: string
  appHost: string
}): string | null {
  const host = args.host.toLowerCase()
  const suffix = `.${args.appHost.toLowerCase()}`
  if (!host.endsWith(suffix)) return null
  const label = host.slice(0, -suffix.length)
  return LABEL.test(label) ? label : null
}

/** The origin of `handle`'s public site, given the app's own URL. */
export function bandOrigin(args: { handle: string; appUrl: string }): string {
  const url = new URL(args.appUrl)
  url.hostname = `${args.handle}.${url.hostname}`
  return url.origin
}

/**
 * A best-effort handle from free text, e.g. "Jai Achala!" → "jai-achala". Not
 * checked: `bandHandleSchema` (and the server) decide what's allowed.
 */
export function suggestBandHandle(args: { from: string }): string {
  return args.from
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30)
    .replace(/-+$/, '')
}

/**
 * The band a new account starts with: "{Name}'s band", under a placeholder
 * handle (name + random suffix, so it's free) to be changed in Settings → Band.
 */
export function personalBand(args: { name: string; email: string }): {
  name: string
  handle: string
} {
  const who = args.name.trim() || args.email.split('@')[0] || 'My'
  const base = suggestBandHandle({ from: who }).slice(0, 23).replace(/-+$/, '')
  const suffix = crypto.randomUUID().replaceAll('-', '').slice(0, 6)
  return {
    name: `${who}'s band`,
    handle: `${base || 'band'}-${suffix}`,
  }
}
