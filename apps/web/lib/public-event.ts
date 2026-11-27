import { createCaller } from '@app/api'
import { TRPCError } from '@trpc/server'
import { headers } from 'next/headers'
import { cache } from 'react'

import type {
  PublicEvent,
  PublicSong,
} from '@/components/public-event/public-event'

import { getAuth } from './auth'
import { getDb } from './db'
import { resourceUrl } from './mcp-resources'
import { getWorkflowsClient } from './workflows'

/** Where an event's public page lives. */
export function publicEventPath(eventId: string): string {
  return `/e/${eventId}`
}

/** The public page's absolute URL — what gets shared. */
export function publicEventUrl(eventId: string): string {
  return resourceUrl(publicEventPath(eventId))
}

/** A tRPC caller as this request's visitor — signed in or not. */
async function visitorCaller(): Promise<ReturnType<typeof createCaller>> {
  const db = getDb()
  const session = await getAuth(db).api.getSession({
    headers: await headers(),
  })
  const user = session?.user
    ? {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name ?? null,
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
 * isn't live (unless they own it) or doesn't exist. Cached per request, so
 * the page and its metadata read it once (a positional id, since `cache`
 * keys on argument identity).
 */
export const loadPublicEvent = cache(
  async (eventId: string): Promise<PublicEvent | null> => {
    const caller = await visitorCaller()
    return await orNull(caller.publicEvents.get({ id: eventId }))
  },
)

/** A song on an event's public song list, or `null`; cached like the above. */
export const loadPublicSong = cache(
  async (eventId: string, songId: string): Promise<PublicSong | null> => {
    const caller = await visitorCaller()
    return await orNull(caller.publicEvents.song({ eventId, songId }))
  },
)
