'use client'

import { type ReactNode, type SyntheticEvent, useState } from 'react'

interface RailTooltipProps {
  label: ReactNode
  /** Off when the sidebar is expanded — the label is already visible. */
  enabled: boolean
  children: ReactNode
}

/**
 * Shows `label` to the right of `children` on hover or keyboard focus, for the
 * collapsed sidebar rail. Fixed-positioned so the scrolling nav doesn't clip
 * it. Always renders its wrapper so toggling `enabled` doesn't remount the
 * trigger. Decorative — give the trigger its own `aria-label` or sr-only text.
 */
export function RailTooltip({
  label,
  enabled,
  children,
}: RailTooltipProps): ReactNode {
  const [anchor, setAnchor] = useState<{ top: number; left: number } | null>(
    null,
  )

  const show = (e: SyntheticEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    setAnchor({ top: rect.top + rect.height / 2, left: rect.right + 8 })
  }
  const hide = () => setAnchor(null)

  return (
    <div
      className="flex flex-col"
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={(e) => {
        if (e.target.matches(':focus-visible')) show(e)
      }}
      onBlur={hide}
      onClick={hide}
    >
      {children}
      {enabled && anchor && (
        <span
          role="presentation"
          style={{ top: anchor.top, left: anchor.left }}
          className="pointer-events-none fixed z-50 -translate-y-1/2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs text-background shadow-md"
        >
          {label}
        </span>
      )}
    </div>
  )
}
