'use client'

import { useSyncExternalStore } from 'react'

/** Below Tailwind's `md`: phones, where the app reads and plays songs but
 * doesn't edit them. Tablets and up get the editors. */
const PHONE_QUERY = '(max-width: 767px)'

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(PHONE_QUERY)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

/** Whether the screen is phone-sized. False on the server and while
 * hydrating; the pages using it show a loading state until then anyway. */
export function useIsPhone(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(PHONE_QUERY).matches,
    () => false,
  )
}
