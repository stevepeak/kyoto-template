'use client'

import { useSyncExternalStore } from 'react'

/** Phones: below Tailwind's `md`, or a touch screen that short — a phone
 * held sideways is wider than `md`. Songs open read-only there; tablets and
 * up open in the editors. */
const PHONE_QUERY =
  '(max-width: 767px), (pointer: coarse) and (max-height: 500px)'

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
