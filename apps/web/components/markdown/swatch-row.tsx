import type { ReactNode } from 'react'

import { FormatButton } from './format-button'

interface SwatchRowProps {
  label: string
  options: ReadonlyArray<{ name: string; value: string }>
  /** The selection's value, or `null` when it has none. */
  current: string | null
  onPick: (value: string) => void
  onClear: () => void
  renderSwatch: (value: string) => ReactNode
}

/** A "none" button followed by one button per option, e.g. a colour. */
export function SwatchRow({
  label,
  options,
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
      {options.map((option) => (
        <FormatButton
          key={option.value}
          label={`${label}: ${option.name}`}
          isActive={current === option.value}
          onClick={() => onPick(option.value)}
        >
          {renderSwatch(option.value)}
        </FormatButton>
      ))}
    </div>
  )
}
