import type { ReactNode } from 'react'

import { FormatButton } from './format-button'

interface SwatchRowProps {
  label: string
  colors: ReadonlyArray<{ name: string; value: string }>
  /** The selection's colour, or `null` when it has none. */
  current: string | null
  onPick: (color: string) => void
  onClear: () => void
  renderSwatch: (color: string) => ReactNode
}

/** A "none" button followed by one button per colour. */
export function SwatchRow({
  label,
  colors,
  current,
  onPick,
  onClear,
  renderSwatch,
}: SwatchRowProps) {
  return (
    <div role="group" aria-label={label} className="flex gap-0.5">
      <FormatButton
        label={`No ${label.toLowerCase()}`}
        isActive={current === null}
        onClick={onClear}
      >
        <span className="text-sm">∅</span>
      </FormatButton>
      {colors.map((color) => (
        <FormatButton
          key={color.value}
          label={`${label}: ${color.name}`}
          isActive={current === color.value}
          onClick={() => onPick(color.value)}
        >
          {renderSwatch(color.value)}
        </FormatButton>
      ))}
    </div>
  )
}
