'use client'

import { History } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

interface ChangeListProps {
  /** The unsaved edits, oldest first. */
  changes: string[]
}

/** The song page bar's count of unsaved edits, opening to list them, newest
 * first. Saving clears it. */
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
  const count = `${changes.length} ${changes.length === 1 ? 'change' : 'changes'}`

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
          aria-label="Unsaved changes"
          className="absolute top-full right-0 z-20 mt-1 flex w-72 flex-col rounded-md border bg-popover text-popover-foreground shadow-md"
        >
          <ol className="flex max-h-80 flex-col overflow-y-auto p-1">
            {changes.toReversed().map((label, i) => (
              <li
                // Labels repeat; a step's place in the list is its identity.
                key={changes.length - i}
                className="rounded px-2 py-1.5 text-sm text-foreground"
              >
                {label}
              </li>
            ))}
          </ol>
          <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
            ⌘Z undoes the newest · saving clears the list
          </p>
        </div>
      )}
    </div>
  )
}
