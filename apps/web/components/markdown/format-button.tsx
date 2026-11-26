import type { ReactNode } from 'react'

interface FormatButtonProps {
  label: string
  isActive: boolean
  onClick: () => void
  children: ReactNode
}

/** A pressable square button in the format menu. */
export function FormatButton({
  label,
  isActive,
  onClick,
  children,
}: FormatButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={isActive}
      onClick={onClick}
      className="hover:bg-muted aria-pressed:bg-muted aria-pressed:text-foreground flex size-7 items-center justify-center rounded"
    >
      {children}
    </button>
  )
}
