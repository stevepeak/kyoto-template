'use client'

import { Trash2 } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'

const HOLD_MS = 800

interface HoldToDeleteButtonProps {
  /** e.g. "Delete morning" — the hint to hold is added. */
  label: string
  onDelete: () => void
  disabled?: boolean
}

/**
 * A trash button that deletes only after being held down (pointer, or Space /
 * Enter). A red fill sweeps across while held, so you can see how long is
 * left; letting go early cancels.
 */
export function HoldToDeleteButton({
  label,
  onDelete,
  disabled = false,
}: HoldToDeleteButtonProps): ReactNode {
  const [isHolding, setIsHolding] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const cancel = () => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = null
    setIsHolding(false)
  }
  const start = () => {
    if (disabled || timerRef.current) return
    setIsHolding(true)
    timerRef.current = setTimeout(() => {
      timerRef.current = null
      setIsHolding(false)
      onDelete()
    }, HOLD_MS)
  }

  useEffect(() => cancel, [])

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={`${label} (press and hold)`}
      title="Press and hold to delete"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        start()
      }}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault()
          start()
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') cancel()
      }}
      onBlur={cancel}
      onContextMenu={(e) => e.preventDefault()}
      className={`relative touch-none overflow-hidden rounded-md p-1.5 select-none hover:bg-muted disabled:opacity-50 ${
        isHolding
          ? 'text-destructive'
          : 'text-muted-foreground hover:text-foreground'
      }`}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 bg-destructive/20"
        style={{
          width: isHolding ? '100%' : '0%',
          transition: isHolding
            ? `width ${HOLD_MS}ms linear`
            : 'width 150ms ease-out',
        }}
      />
      <Trash2 className="relative h-4 w-4" aria-hidden="true" />
    </button>
  )
}
