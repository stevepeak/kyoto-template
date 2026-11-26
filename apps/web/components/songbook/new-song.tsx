'use client'

import { useSyncExternalStore } from 'react'

import { LoadingState } from '@/components/states'
import { parseSongDraft, readSongDraftRaw } from '@/lib/songbook/song-draft'

import { SongForm } from './song-form'

// Nothing to subscribe to: the draft is read once, when the form mounts.
const subscribe = () => () => {}

/** The new-song form, picking up where an unsaved draft left off. */
export function NewSong() {
  // `undefined` on the server and during hydration, so both renders match.
  const raw = useSyncExternalStore(subscribe, readSongDraftRaw, () => undefined)

  if (raw === undefined) return <LoadingState variant="block" />
  return <SongForm initial={parseSongDraft({ raw }) ?? undefined} />
}
