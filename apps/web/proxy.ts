import { getSessionCookie } from 'better-auth/cookies'
import { type NextRequest, NextResponse } from 'next/server'

import { BAND_SITE_HEADER, bandHandleFromHost } from '@/lib/band-host'

// TODO: list the routes that require a signed-in user.
const protectedRoutes = [
  '/admin',
  '/artists',
  '/chats',
  '/emails',
  '/events',
  '/fans',
  '/home',
  '/instruments',
  '/onboarding',
  '/settings',
  '/setup',
  '/songs',
  '/workflows',
]
const authRoutes = ['/login', '/forgot-password']

/** The app's own origin. A Worker gets `APP_URL` from its vars. */
function appUrl(): URL {
  // eslint-disable-next-line no-process-env
  return new URL(process.env.APP_URL || 'http://localhost:3000')
}

/** Paths a band's subdomain serves itself: its home and its events. */
function isBandSitePath(pathname: string): boolean {
  return pathname === '/' || pathname.startsWith('/e/')
}

/** Files every host serves as-is (robots.txt, link-preview images, …). */
function isFile(pathname: string): boolean {
  return (
    /\.[a-z0-9]+$/i.test(pathname) || pathname.startsWith('/opengraph-image')
  )
}

/**
 * A request on a band's subdomain (`<handle>.<app host>`): its public pages
 * are rewritten to `/b/<handle>/…`; anything else — sign-in, the app — goes
 * to the app's own host, which is the only place the session cookie lives.
 */
function bandSite(args: {
  request: NextRequest
  handle: string
  app: URL
}): NextResponse {
  const { pathname, search } = args.request.nextUrl
  if (args.handle === 'www') {
    return NextResponse.redirect(new URL(`${pathname}${search}`, args.app), 308)
  }
  if (isBandSitePath(pathname)) {
    const url = args.request.nextUrl.clone()
    url.pathname = `/b/${args.handle}${pathname === '/' ? '' : pathname}`
    const headers = new Headers(args.request.headers)
    headers.set(BAND_SITE_HEADER, args.handle)
    return NextResponse.rewrite(url, { request: { headers } })
  }
  if (isFile(pathname)) return NextResponse.next()
  return NextResponse.redirect(new URL(`${pathname}${search}`, args.app))
}

/**
 * Band subdomains first, then a cookie-presence check only — no D1 read on
 * every navigation. The real session check happens server-side (tRPC
 * `protectedProcedure`, route handlers); this just routes people to the
 * right page.
 */
export function proxy(request: NextRequest) {
  const app = appUrl()
  const host = request.headers.get('host') ?? request.nextUrl.host
  const handle = bandHandleFromHost({ host, appHost: app.host })
  if (handle) return bandSite({ request, handle, app })

  const { pathname } = request.nextUrl
  const hasSession = Boolean(getSessionCookie(request))

  const isProtectedRoute = protectedRoutes.some((route) => {
    return pathname.startsWith(route)
  })
  if (isProtectedRoute && !hasSession) {
    const url = new URL('/login', request.url)
    url.searchParams.set('redirectTo', pathname)
    return NextResponse.redirect(url)
  }

  const isAuthRoute = authRoutes.some((route) => pathname.startsWith(route))
  if (isAuthRoute && hasSession) {
    return NextResponse.redirect(new URL('/', request.url))
  }

  // Never trust a band-site marker the client sent on the app's own host.
  if (request.headers.has(BAND_SITE_HEADER)) {
    const headers = new Headers(request.headers)
    headers.delete(BAND_SITE_HEADER)
    return NextResponse.next({ request: { headers } })
  }
  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|icon.svg).*)'],
}
