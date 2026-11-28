'use client'

import { EmptyState, LoadingState } from '@/components/states'
import { useAssistantRevision } from '@/lib/assistant-edits'
import { trpc } from '@/lib/trpc'
import { useIsPhone } from '@/lib/use-is-phone'

import { SongForm } from './song-form'
import { SongNav } from './song-nav'
import { SongPhoneView } from './song-phone-view'

interface EditSongProps {
  songId: string
}

/** The song page: loads a song, then shows it as its editable form — or,
 * on a phone, read-only to play along with. */
export function EditSong({ songId }: EditSongProps) {
  const song = trpc.songs.get.useQuery({ id: songId }, { retry: false })
  // The form keeps its own copy of the song, so after the chat assistant
  // answers (and maybe edited it), remount it on the refetched data.
  const revision = useAssistantRevision()
  const isPhone = useIsPhone()

  if (song.isLoading) return <LoadingState variant="block" />
  if (!song.data) return <EmptyState title="Song not found" />
  if (isPhone) return <SongPhoneView songId={songId} song={song.data} />
  return (
    <>
      <SongForm key={revision} songId={songId} initial={song.data} />
      <SongNav songId={songId} />
    </>
  )
}
