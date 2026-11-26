'use client'

import { type PointerEvent, useState } from 'react'

import type { Chord } from '@/lib/songbook/lyrics'

interface ChordChipProps {
  chord: Chord
  isEditing: boolean
  isDragging: boolean
  onPointerDown: (event: PointerEvent<HTMLElement>) => void
  /** Called when editing ends; an empty name removes the chord. */
  onRename: (name: string) => void
}

const CHIP_CLASS =
  'absolute top-0 -ml-1 rounded px-1 font-mono text-sm leading-6 font-bold text-blue-700 dark:text-blue-400'

/** A chord over the lyrics, positioned by character. Drag it to move it;
 * click it to rename it. */
export function ChordChip({
  chord,
  isEditing,
  isDragging,
  onPointerDown,
  onRename,
}: ChordChipProps) {
  const [draft, setDraft] = useState(chord.name)
  const left = `${chord.at}ch`

  if (isEditing) {
    return (
      <input
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => onRename(draft)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            onRename(draft)
          } else if (e.key === 'Escape') {
            onRename(chord.name)
          }
        }}
        maxLength={12}
        placeholder="C"
        aria-label="Chord name"
        style={{ left, width: `${Math.max(draft.length, 2) + 2}ch` }}
        className={`${CHIP_CLASS} z-10 bg-background ring-1 ring-blue-500 outline-none ring-inset`}
      />
    )
  }

  return (
    <button
      type="button"
      onPointerDown={onPointerDown}
      aria-label={`Chord ${chord.name}`}
      style={{ left }}
      className={`${CHIP_CLASS} cursor-grab touch-none ring-blue-500/60 ring-inset transition-shadow select-none hover:bg-blue-50 hover:ring-1 dark:hover:bg-blue-950/40 ${
        isDragging
          ? 'z-10 cursor-grabbing bg-blue-50 shadow-sm ring-1 dark:bg-blue-950/40'
          : ''
      }`}
    >
      {chord.name}
    </button>
  )
}
