'use client'

import { useSyncExternalStore } from 'react'

/**
 * A counter that ticks after the chat assistant answers you and the page's
 * data has been refetched. The assistant edits through the app MCP, on the
 * server, so the page can't see it happen. tRPC queries are simply
 * invalidated. A form that copied its data into local state (the song page)
 * keys itself on this to reload.
 */
let revision = 0
const listeners = new Set<() => void>()

export function bumpAssistantRevision(): void {
  revision += 1
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useAssistantRevision(): number {
  return useSyncExternalStore(
    subscribe,
    () => revision,
    () => 0,
  )
}
