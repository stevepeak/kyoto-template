'use client'

import { trpc } from '@/lib/trpc'

import { readSongsView, songIdsInView } from './songs-view-store'

type Neighbor = { id: string; title: string }

/**
 * The songs before and after this one, in the order the song list last
 * showed them (its search, filters and grouping in this tab). A song outside
 * that view — say, opened from ⌘K — walks the whole list instead.
 */
export function useSongNeighbors(args: {
  songId: string | null
  isEnabled?: boolean
}): { prev: Neighbor | null; next: Neighbor | null } {
  const songs = trpc.songs.list.useQuery(undefined, {
    enabled: args.isEnabled ?? true,
  })
  if (!songs.data || args.songId === null) return { prev: null, next: null }
  const inView = songIdsInView({ songs: songs.data, view: readSongsView() })
  const ids = inView.includes(args.songId)
    ? inView
    : songs.data.map((song) => song.id)
  const at = ids.indexOf(args.songId)
  const find = (id: string | undefined): Neighbor | null => {
    const song = songs.data.find((s) => s.id === id)
    return song ? { id: song.id, title: song.title } : null
  }
  if (at === -1) return { prev: null, next: null }
  return { prev: find(ids[at - 1]), next: find(ids[at + 1]) }
}
