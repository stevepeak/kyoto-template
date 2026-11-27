'use client'

import { type ReactNode, useEffect, useRef, useState } from 'react'

type MenuButtonProps = {
  /** The trigger's contents. */
  readonly label: ReactNode
  readonly disabled?: boolean
  /** The open panel; call `close` to dismiss it. */
  readonly children: (args: { close: () => void }) => ReactNode
}

/** A pill button that opens a panel above it; an outside click or Escape
 * closes it. */
export function MenuButton({
  label,
  disabled = false,
  children,
}: MenuButtonProps): ReactNode {
  const ref = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    const onPointerDown = (e: PointerEvent) => {
      if (!(e.target instanceof Node && ref.current?.contains(e.target))) {
        setIsOpen(false)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [isOpen])

  return (
    <div
      ref={ref}
      className="relative"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setIsOpen(false)
      }}
    >
      <button
        type="button"
        disabled={disabled}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-sm text-foreground hover:bg-muted disabled:opacity-50"
      >
        {label}
      </button>
      {isOpen ? (
        <div className="absolute bottom-full left-0 z-30 mb-2 w-72 overflow-hidden rounded-md border border-border bg-popover text-popover-foreground shadow-md">
          {children({ close: () => setIsOpen(false) })}
        </div>
      ) : null}
    </div>
  )
}
