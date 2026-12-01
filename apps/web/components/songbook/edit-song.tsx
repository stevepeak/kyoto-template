'use client'

import { useState } from 'react'

import { EmptyState, LoadingState } from '@/components/states'
import { useAssistantRevision } from '@/lib/assistant-edits'
import { trpc } from '@/lib/trpc'
import { useIsPhone } from '@/lib/use-is-phone'

import { SongForm } from './song-form'
import type { SongMode } from './song-mode-button'
import { SongNav } from './song-nav'
import { SongReadView } from './song-read-view'

interface EditSongProps {
  songId: string
}

/** The song page: loads a song, then shows it read-only to play along with,
 * or as its editable form. Phones start read-only, so scrolling can't drag a
 * chord; bigger screens start editing. Either can switch. */
export function EditSong({ songId }: EditSongProps) {
  const song = trpc.songs.get.useQuery({ id: songId }, { retry: false })
  // The form keeps its own copy of the song, so after the chat assistant
  // answers (and maybe edited it), remount it on the refetched data.
  const revision = useAssistantRevision()
  const isPhone = useIsPhone()
  // `null` until switched: follows the screen, which is only known once
  // hydrated. Kept per song (the page remounts this per song).
  const [chosenMode, setChosenMode] = useState<SongMode | null>(null)
  const mode = chosenMode ?? (isPhone ? 'read' : 'edit')

  if (song.isLoading) return <LoadingState variant="block" />
  if (!song.data) return <EmptyState title="Song not found" />
  if (mode === 'read') {
    return (
      <SongReadView
        songId={songId}
        song={song.data}
        onModeChange={setChosenMode}
      />
    )
  }
  return (
    <>
      <SongForm
        key={revision}
        songId={songId}
        initial={song.data}
        onModeChange={setChosenMode}
      />
      <SongNav songId={songId} />
    </>
  )
}
