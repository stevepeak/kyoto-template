'use client'

import { useEffect } from 'react'

const LEAVE_WARNING = 'Leave this page? Your edits to the print aren’t saved.'

/**
 * While `isOn`, the browser asks before a reload, a closed tab or a typed-in
 * address drops the page. In-app links don't unload the page, so they ask
 * with `confirmLeave` themselves.
 * TODO: the browser's back button (App Router has no hook to block it).
 */
export function useLeaveWarning(args: { isOn: boolean }): void {
  const { isOn } = args
  useEffect(() => {
    if (!isOn) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [isOn])
}

/** Asks before an in-app link leaves; `true` to go ahead. */
export function confirmLeave(args: { isOn: boolean }): boolean {
  return !args.isOn || window.confirm(LEAVE_WARNING)
}
