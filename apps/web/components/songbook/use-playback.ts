'use client'

import { createContext, useContext, useSyncExternalStore } from 'react'

import type { PlaybackState, PlaybackStore } from './playback-store'

/** The song page's metronome, shared by every view of the chart. */
export const PlaybackContext = createContext<PlaybackStore | null>(null)

export function usePlaybackStore(): PlaybackStore {
  const store = useContext(PlaybackContext)
  if (!store) throw new Error('usePlayback needs a PlaybackContext')
  return store
}

/**
 * A value read from the metronome, re-rendering only when it changes. While
 * playing it's read every animation frame, so `select` should return a
 * primitive (or a stable object from the state) and stay cheap.
 */
export function usePlayback<T>(
  select: (args: { state: PlaybackState; position: number }) => T,
): T {
  const store = usePlaybackStore()
  const read = () => {
    return select({ state: store.getState(), position: store.getPosition() })
  }
  return useSyncExternalStore(store.subscribe, read, read)
}
