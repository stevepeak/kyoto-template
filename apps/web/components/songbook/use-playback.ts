'use client'

import { createContext, useContext, useRef, useSyncExternalStore } from 'react'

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
 *
 * The position runs on with the audio clock between reads, so it's read once
 * per change and kept: React reads a snapshot more than once and needs the
 * same value each time.
 */
export function usePlayback<T>(
  select: (args: { state: PlaybackState; position: number }) => T,
): T {
  const store = usePlaybackStore()
  // Keyed on `select` too: a new one (new props) reads afresh.
  const cacheRef = useRef<{
    version: number
    select: typeof select
    value: T
  } | null>(null)
  const read = () => {
    const version = store.getVersion()
    const cached = cacheRef.current
    if (cached?.version === version && cached.select === select) {
      return cached.value
    }
    const value = select({
      state: store.getState(),
      position: store.getPosition(),
    })
    cacheRef.current = { version, select, value }
    return value
  }
  return useSyncExternalStore(store.subscribe, read, read)
}
