import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { trpc } from '@/lib/trpc'

/** The event page as it's edited and saved. */
export type EventDoc = {
  name: string
  /** An emoji before the name. */
  icon: string | null
  /** Markdown. */
  description: string | null
  /** `YYYY-MM-DD`, or `null` when not scheduled yet. */
  date: string | null
  time: string | null
  location: string | null
  mapsUrl: string | null
  youtubeUrl: string | null
  venmoUrl: string | null
  link: string | null
  linkTitle: string | null
  mapsTitle: string | null
  youtubeTitle: string | null
  venmoTitle: string | null
  /** In playing order; an empty note is no note. */
  songs: { songId: string; note: string }[]
}

/** Edits are saved this long after the last one. */
const AUTOSAVE_MS = 800

const onError = () => toast.error('Could not save the event — try again.')

/**
 * Saves the event shortly after each edit, and on the way out of the page.
 * `problem` holds saving back, e.g. an empty name.
 */
export function useEventAutosave(args: {
  eventId: string
  doc: EventDoc
  problem: string | null
}): { isDirty: boolean; hasFailed: boolean; saveNow: () => void } {
  const { eventId, doc, problem } = args
  const utils = trpc.useUtils()
  const current = JSON.stringify(doc)
  // The event as last saved; "Saved" shows while nothing differs.
  const [saved, setSaved] = useState(current)
  const savingRef = useRef(current)
  // A save that failed isn't retried until the event changes again.
  const [failed, setFailed] = useState<string | null>(null)
  const isDirty = current !== saved

  const update = trpc.events.update.useMutation({
    onSuccess: async () => {
      setSaved(savingRef.current)
      await utils.events.invalidate()
    },
    onError: () => {
      setFailed(savingRef.current)
      onError()
    },
  })

  const saveRef = useRef(() => {})
  // Edits not yet saved, for saving on the way out of the page.
  const pendingRef = useRef<EventDoc | null>(null)
  useLayoutEffect(() => {
    saveRef.current = () => {
      if (problem !== null) return
      savingRef.current = current
      update.mutate({ id: eventId, ...doc })
    }
    pendingRef.current = isDirty && problem === null ? doc : null
  })

  const canAutosave =
    isDirty && problem === null && !update.isPending && current !== failed
  useEffect(() => {
    if (!canAutosave) return
    const timer = setTimeout(() => saveRef.current(), AUTOSAVE_MS)
    return () => clearTimeout(timer)
  }, [canAutosave, current])

  useEffect(() => {
    return () => {
      const pending = pendingRef.current
      if (!pending) return
      void utils.client.events.update
        .mutate({ id: eventId, ...pending })
        .then(() => utils.events.invalidate(), onError)
    }
  }, [utils, eventId])

  // Closing the tab can't wait for a save, so the browser asks first.
  useEffect(() => {
    if (!isDirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [isDirty])

  return {
    isDirty,
    hasFailed: failed === current && !update.isPending,
    saveNow: () => saveRef.current(),
  }
}
