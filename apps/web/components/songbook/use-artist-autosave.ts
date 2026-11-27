import { trpc } from '@/lib/trpc'

import { useAutosave } from './use-autosave'

/** The artist page as it's edited and saved. */
export type ArtistDoc = {
  name: string
  /** Markdown. */
  bio: string | null
  email: string | null
  phone: string | null
  instagramUrl: string | null
  facebookUrl: string | null
  youtubeUrl: string | null
  spotifyUrl: string | null
  websiteUrl: string | null
}

/**
 * Saves the artist shortly after each edit, and on the way out of the page.
 * `problem` holds saving back, e.g. an empty name.
 */
export function useArtistAutosave(args: {
  artistId: string
  doc: ArtistDoc
  problem: string | null
}): { isDirty: boolean; hasFailed: boolean; saveNow: () => void } {
  const utils = trpc.useUtils()
  return useAutosave({
    doc: args.doc,
    problem: args.problem,
    errorMessage: 'Could not save the artist — try again.',
    save: async (doc) => {
      await utils.client.artists.update.mutate({ id: args.artistId, ...doc })
      // Events show their artists' names.
      await Promise.all([utils.artists.invalidate(), utils.events.invalidate()])
    },
  })
}
