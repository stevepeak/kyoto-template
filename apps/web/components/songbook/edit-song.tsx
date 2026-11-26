'use client'

import { EmptyState, LoadingState } from '@/components/states'
import { trpc } from '@/lib/trpc'

import { SongForm } from './song-form'

interface EditSongProps {
  songId: string
}

/** The song page: loads a song, then shows it as its editable form. */
export function EditSong({ songId }: EditSongProps) {
  const song = trpc.songs.get.useQuery({ id: songId }, { retry: false })

  if (song.isLoading) return <LoadingState variant="block" />
  if (!song.data) return <EmptyState title="Song not found" />
  return <SongForm songId={songId} initial={song.data} />
}
