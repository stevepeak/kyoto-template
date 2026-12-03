'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'

/**
 * While `isDirty`, an in-app link waits for `flush` to save the page before
 * it leaves; if the save fails, it stays put (the save shows its own error).
 * Closing the tab is covered by `useAutosave`'s `beforeunload`.
 * TODO: the browser's back button (App Router has no hook to block it); the
 * autosave's save-on-unmount still sends those edits.
 */
export function useSaveBeforeLeave(args: {
  isDirty: boolean
  flush: () => Promise<boolean>
}): void {
  const router = useRouter()
  const flushRef = useRef(args.flush)
  useEffect(() => {
    flushRef.current = args.flush
  })

  useEffect(() => {
    if (!args.isDirty) return
    let isLeaving = false
    // Capture phase: runs before Next's <Link> sees the click.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0) return
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      if (!(e.target instanceof Element)) return
      const anchor = e.target.closest('a')
      if (
        !anchor ||
        anchor.target === '_blank' ||
        anchor.hasAttribute('download')
      ) {
        return
      }
      const url = new URL(anchor.href, window.location.href)
      if (url.origin !== window.location.origin) return
      if (url.pathname === window.location.pathname) return
      e.preventDefault()
      e.stopPropagation()
      if (isLeaving) return
      isLeaving = true
      const leave = async () => {
        const isSaved = await flushRef.current()
        isLeaving = false
        if (isSaved) router.push(`${url.pathname}${url.search}${url.hash}`)
      }
      void leave()
    }
    document.addEventListener('click', onClick, { capture: true })
    return () => document.removeEventListener('click', onClick, true)
  }, [args.isDirty, router])
}
