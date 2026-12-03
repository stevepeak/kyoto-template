import type { ReactNode } from 'react'

interface TooltipProps {
  content: ReactNode
  children: ReactNode
  /** On the wrapper, e.g. `min-w-0 flex-1` to let the trigger stretch. */
  className?: string
}

/**
 * Shows `content` below `children` on hover or keyboard focus. CSS-only, so
 * it needs no client JS; it is decorative — give the trigger its own
 * `aria-label`.
 */
export function Tooltip({ content, children, className }: TooltipProps) {
  return (
    <span className={`group/tooltip relative inline-flex ${className ?? ''}`}>
      {children}
      <span
        role="presentation"
        className="pointer-events-none invisible absolute left-1/2 top-full z-20 mt-1.5 -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs text-background opacity-0 shadow-md transition-opacity delay-0 group-hover/tooltip:visible group-hover/tooltip:opacity-100 group-hover/tooltip:delay-300 group-has-[:focus-visible]/tooltip:visible group-has-[:focus-visible]/tooltip:opacity-100"
      >
        {content}
      </span>
    </span>
  )
}
