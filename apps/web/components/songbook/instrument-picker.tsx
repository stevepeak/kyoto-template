'use client'

import { Guitar, KeyboardMusic, type LucideIcon } from 'lucide-react'

import type { ChordInstrument } from './print-song'

const OPTIONS: {
  value: ChordInstrument
  label: string
  hint: string
  icon: LucideIcon
}[] = [
  {
    value: 'guitar',
    label: 'Guitar',
    hint: 'Guitar: the shapes to play with the capo',
    icon: Guitar,
  },
  {
    value: 'piano',
    label: 'Piano',
    hint: 'Piano: the chords as they sound',
    icon: KeyboardMusic,
  },
]

interface InstrumentPickerProps {
  value: ChordInstrument
  onChange: (args: { value: ChordInstrument }) => void
}

/** Guitar or piano chords, as a pair of icons under a print switch. */
export function InstrumentPicker({ value, onChange }: InstrumentPickerProps) {
  return (
    <div className="flex items-center justify-between gap-3 py-1 pr-2 pl-6 text-sm text-muted-foreground">
      <span>For</span>
      <div
        role="radiogroup"
        aria-label="Chords for"
        className="flex rounded-lg bg-muted p-0.5"
      >
        {OPTIONS.map(({ value: option, label, hint, icon: Icon }) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={value === option}
            aria-label={label}
            title={hint}
            onClick={() => onChange({ value: option })}
            className={`rounded-md px-2 py-1 transition-colors ${
              value === option
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  )
}
