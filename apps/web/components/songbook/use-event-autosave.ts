import type { AssetCrops, ShareImage } from '@app/db'

import { trpc } from '@/lib/trpc'

import { useAutosave } from './use-autosave'

/** The event page as it's edited and saved. */
export type EventDoc = {
  name: string
  /** An emoji before the name. */
  icon: string | null
  /** Which part of the cover shows: % from its top. */
  coverPosition: number
  /** Each marketing image's crop; a missing one follows the cover's. */
  assetCrops: AssetCrops
  /** Markdown. */
  description: string | null
  /** `YYYY-MM-DD`, or `null` when not scheduled yet. */
  date: string | null
  time: string | null
  location: string | null
  mapsUrl: string | null
  youtubeUrl: string | null
  venmoUrl: string | null
  link: string | null
  linkTitle: string | null
  mapsTitle: string | null
  youtubeTitle: string | null
  venmoTitle: string | null
  /** The public page (`/e/<id>`) is up. */
  isLive: boolean
  showSongs: boolean
  isRsvpOpen: boolean
  showRsvpCount: boolean
  /** Link-preview overrides; `null` uses the name and details. */
  shareTitle: string | null
  shareDescription: string | null
  shareImage: ShareImage
  /** In playing order; an empty note is no note. */
  songs: { songId: string; note: string }[]
  /** The artists playing, in billing order. */
  artistIds: string[]
}

/**
 * Saves the event shortly after each edit, and on the way out of the page.
 * `problem` holds saving back, e.g. an empty name.
 */
export function useEventAutosave(args: {
  eventId: string
  doc: EventDoc
  problem: string | null
}): { isDirty: boolean; hasFailed: boolean; saveNow: () => void } {
  const utils = trpc.useUtils()
  return useAutosave({
    doc: args.doc,
    problem: args.problem,
    errorMessage: 'Could not save the event — try again.',
    save: async (doc) => {
      await utils.client.events.update.mutate({ id: args.eventId, ...doc })
      // Their past events list this one; the preview shows the public page.
      await Promise.all([
        utils.events.invalidate(),
        utils.artists.invalidate(),
        utils.publicEvents.invalidate(),
      ])
    },
  })
}
