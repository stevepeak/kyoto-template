import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

/** Edits are saved once they've paused this long, so typing doesn't send a
 * save at every short pause. */
export const AUTOSAVE_MS = 2000

/**
 * Saves `doc` shortly after each edit, and on the way out of the page.
 * `problem` holds saving back, e.g. an empty name.
 */
export function useAutosave<Doc>(args: {
  doc: Doc
  problem: string | null
  save: (doc: Doc) => Promise<unknown>
  /** Shown when a save fails. */
  errorMessage: string
}): { isDirty: boolean; hasFailed: boolean; saveNow: () => void } {
  const { doc, problem } = args
  const current = JSON.stringify(doc)
  // The doc as last saved; "Saved" shows while nothing differs.
  const [saved, setSaved] = useState(current)
  // A save that failed isn't retried until the doc changes again.
  const [failed, setFailed] = useState<string | null>(null)
  const [isPending, setIsPending] = useState(false)
  const isDirty = current !== saved

  const latestRef = useRef(args)
  const saveRef = useRef(() => {})
  // Edits not yet saved, for saving on the way out of the page.
  const pendingRef = useRef<Doc | null>(null)
  useLayoutEffect(() => {
    latestRef.current = args
    saveRef.current = () => {
      if (problem !== null) return
      const run = async () => {
        setIsPending(true)
        try {
          await args.save(doc)
          setSaved(current)
        } catch {
          setFailed(current)
          toast.error(args.errorMessage)
        } finally {
          setIsPending(false)
        }
      }
      void run()
    }
    pendingRef.current = isDirty && problem === null ? doc : null
  })

  const canAutosave =
    isDirty && problem === null && !isPending && current !== failed
  useEffect(() => {
    if (!canAutosave) return
    const timer = setTimeout(() => saveRef.current(), AUTOSAVE_MS)
    return () => clearTimeout(timer)
  }, [canAutosave, current])

  useEffect(() => {
    return () => {
      const pending = pendingRef.current
      if (!pending) return
      const { save, errorMessage } = latestRef.current
      save(pending).catch(() => toast.error(errorMessage))
    }
  }, [])

  // Closing the tab can't wait for a save, so the browser asks first.
  useEffect(() => {
    if (!isDirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [isDirty])

  return {
    isDirty,
    hasFailed: failed === current && !isPending,
    saveNow: () => saveRef.current(),
  }
}
