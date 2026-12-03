'use client'

import { History } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

interface ChangeListProps {
  /** The edits made on this page, oldest first. */
  changes: string[]
}

/** Runs of the same edit in a row, e.g. nudging one chord again and again,
 * as one entry with how many times it happened. Oldest first. */
export function groupRuns(
  changes: string[],
): { label: string; times: number }[] {
  const runs: { label: string; times: number }[] = []
  for (const label of changes) {
    const last = runs.at(-1)
    if (last?.label === label) last.times += 1
    else runs.push({ label, times: 1 })
  }
  return runs
}

/** The song page bar's count of edits made since the page opened, opening to
 * list them, newest first. */
export function ChangeList({ changes }: ChangeListProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (
        e instanceof KeyboardEvent
          ? e.key === 'Escape'
          : !(e.target instanceof Node && ref.current?.contains(e.target))
      ) {
        setIsOpen(false)
      }
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [isOpen])

  if (changes.length === 0) return null
  const runs = groupRuns(changes)
  const count = `${runs.length} ${runs.length === 1 ? 'change' : 'changes'}`

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <History className="h-4 w-4" aria-hidden="true" />
        {count}
      </button>
      {isOpen && (
        <div
          role="dialog"
          aria-label="Changes"
          className="absolute top-full right-0 z-20 mt-1 flex w-72 flex-col rounded-md border bg-popover text-popover-foreground shadow-md"
        >
          <ol className="flex max-h-80 flex-col overflow-y-auto p-1">
            {runs.toReversed().map((run, i) => (
              <li
                // Labels repeat; a run's place in the list is its identity.
                key={runs.length - i}
                className="flex items-baseline justify-between gap-2 rounded px-2 py-1.5 text-sm text-foreground"
              >
                {run.label}
                {run.times > 1 && (
                  <span className="text-xs text-muted-foreground tabular-nums">
                    ×{run.times}
                  </span>
                )}
              </li>
            ))}
          </ol>
          <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
            ⌘Z undoes the newest
          </p>
        </div>
      )}
    </div>
  )
}
