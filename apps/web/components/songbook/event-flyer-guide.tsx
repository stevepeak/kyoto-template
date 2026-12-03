'use client'

import { Sparkles } from 'lucide-react'
import { type ReactElement, useEffect, useRef, useState } from 'react'

import { FlyerGuidePanel } from './flyer-guide-panel'

/** The event page's "Make flyers" button: opens the Flyer Director guide. */
export function EventFlyerGuide({
  eventName,
  isLive,
}: {
  eventName: string
  isLive: boolean
}): ReactElement {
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

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <Sparkles className="h-4 w-4" aria-hidden="true" />
        Make flyers
      </button>
      {isOpen ? (
        <FlyerGuidePanel eventName={eventName} isLive={isLive} />
      ) : null}
    </div>
  )
}
