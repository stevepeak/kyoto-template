import { createCaller } from '@app/api'
import { TRPCError } from '@trpc/server'
import { headers } from 'next/headers'
import { cache } from 'react'

import type {
  PublicEvent,
  PublicSong,
} from '@/components/public-event/public-event'

import { BAND_SITE_HEADER, bandOrigin } from './band-host'
import { getAuth } from './auth'
import { getDb } from './db'
import { resourceUrl } from './mcp-resources'
import { getWorkflowsClient } from './workflows'

/** The absolute URL of a band's public site, e.g. `https://jai-achala.shrutibook.com`. */
export function bandSiteUrl(args: { handle: string; path?: string }): string {
  const origin = bandOrigin({ handle: args.handle, appUrl: resourceUrl('/') })
  return `${origin}${args.path ?? '/'}`
}

/**
 * What a band site's links start with on this request: nothing on the band's
 * own subdomain (the proxy rewrote `/e/…` to `/b/<handle>/e/…`), else the
 * `/b/<handle>` path — the app's host, where members preview drafts.
 */
export async function bandSiteBase(handle: string): Promise<string> {
  const site = (await headers()).get(BAND_SITE_HEADER)
  return site === handle ? '' : `/b/${handle}`
}

/** An event's public page, as a path on its band's site. */
export function publicEventPath(eventId: string): string {
  return `/e/${eventId}`
}

/** The public page's absolute URL — what gets shared. */
export function publicEventUrl(args: {
  handle: string
  eventId: string
}): string {
  return bandSiteUrl({
    handle: args.handle,
    path: publicEventPath(args.eventId),
  })
}

/** A tRPC caller as this request's visitor — signed in or not. */
export async function visitorCaller(): Promise<
  ReturnType<typeof createCaller>
> {
  const db = getDb()
  const session = await getAuth(db).api.getSession({
    headers: await headers(),
  })
  const user = session?.user
    ? {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name ?? null,
        activeBandId: session.session.activeOrganizationId ?? null,
      }
    : null
  return createCaller({ db, user, workflows: getWorkflowsClient() })
}

/** `null` for a NOT_FOUND, so the page can 404. */
async function orNull<T>(read: Promise<T>): Promise<T | null> {
  try {
    return await read
  } catch (error) {
    if (error instanceof TRPCError && error.code === 'NOT_FOUND') return null
    throw error
  }
}

/**
 * The event's public page for this request's visitor, or `null` when it
 * isn't live (unless they're in its band), isn't `handle`'s, or doesn't exist.
 * Cached per request, so the page and its metadata read it once (positional
 * args, since `cache` keys on argument identity).
 */
export const loadPublicEvent = cache(
  async (handle: string, eventId: string): Promise<PublicEvent | null> => {
    const caller = await visitorCaller()
    return await orNull(caller.publicEvents.get({ id: eventId, handle }))
  },
)

/** A band's public home page, or `null` for an unknown handle; cached like the above. */
export const loadBandHome = cache(async (handle: string) => {
  const caller = await visitorCaller()
  return await orNull(caller.site.home({ handle }))
})

/** A song on an event's public song list, or `null`; cached like the above. */
export const loadPublicSong = cache(
  async (
    handle: string,
    eventId: string,
    songId: string,
  ): Promise<PublicSong | null> => {
    const caller = await visitorCaller()
    return await orNull(caller.publicEvents.song({ eventId, handle, songId }))
  },
)
