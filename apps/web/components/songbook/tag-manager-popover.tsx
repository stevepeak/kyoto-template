'use client'

import { Tags } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'

import { TagManager } from './tag-manager'

/** A ghost icon button that opens the tag manager in a popover. */
export function TagManagerPopover(): ReactNode {
  const ref = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (
        e instanceof KeyboardEvent
          ? e.key === 'Escape' && !e.defaultPrevented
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

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Edit tags"
        title="Edit tags"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <Tags className="h-4 w-4" aria-hidden="true" />
      </button>
      {isOpen && (
        <div
          role="dialog"
          aria-label="Tags"
          className="absolute top-full right-0 z-30 mt-1 w-[min(24rem,calc(100vw-2rem))] rounded-md border bg-popover p-3 text-popover-foreground shadow-md"
        >
          <TagManager />
        </div>
      )}
    </div>
  )
}
