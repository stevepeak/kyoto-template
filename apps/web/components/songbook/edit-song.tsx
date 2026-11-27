'use client'

import { EmptyState, LoadingState } from '@/components/states'
import { useAssistantRevision } from '@/lib/assistant-edits'
import { trpc } from '@/lib/trpc'

import { SongForm } from './song-form'
import { SongNav } from './song-nav'

interface EditSongProps {
  songId: string
}

/** The song page: loads a song, then shows it as its editable form. */
export function EditSong({ songId }: EditSongProps) {
  const song = trpc.songs.get.useQuery({ id: songId }, { retry: false })
  // The form keeps its own copy of the song, so after the chat assistant
  // answers (and maybe edited it), remount it on the refetched data.
  const revision = useAssistantRevision()

  if (song.isLoading) return <LoadingState variant="block" />
  if (!song.data) return <EmptyState title="Song not found" />
  return (
    <>
      <SongForm key={revision} songId={songId} initial={song.data} />
      <SongNav songId={songId} />
    </>
  )
}
