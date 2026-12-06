import type { ReactNode } from 'react'

interface FormatButtonProps {
  label: string
  isActive: boolean
  onClick: () => void
  children: ReactNode
}

/** A pressable square button in the format menu, named in a tooltip on hover. */
export function FormatButton({
  label,
  isActive,
  onClick,
  children,
}: FormatButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={isActive}
      onClick={onClick}
      className="group/format hover:bg-muted aria-pressed:bg-muted aria-pressed:text-foreground relative flex size-7 items-center justify-center rounded"
    >
      {children}
      <span
        aria-hidden="true"
        className="bg-foreground text-background pointer-events-none absolute bottom-full left-1/2 z-10 mb-1.5 -translate-x-1/2 rounded px-1.5 py-0.5 text-xs whitespace-nowrap opacity-0 shadow-sm transition-opacity group-hover/format:opacity-100 group-focus-visible/format:opacity-100"
      >
        {label}
      </span>
    </button>
  )
}
