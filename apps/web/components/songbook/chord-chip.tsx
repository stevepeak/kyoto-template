'use client'

import type { PointerEvent } from 'react'

import { NO_CHORD } from '@/lib/songbook/chords'
import type { Chord } from '@/lib/songbook/lyrics'

import { ChordInput } from './chord-input'

interface ChordChipProps {
  chord: Chord
  /** The column it's shown at, which can be right of `chord.at`. */
  column: number
  isEditing: boolean
  isDragging: boolean
  onPointerDown: (event: PointerEvent<HTMLElement>) => void
  /** Called when editing ends; an empty name removes the chord. */
  onRename: (name: string) => void
}

const CHIP_CLASS =
  'absolute top-0 -ml-1 rounded px-1 font-mono text-sm leading-6 font-bold'

/** A chord over the lyrics, positioned by character. Drag it to move it;
 * click it to pick another chord (or clear it to remove it). */
export function ChordChip({
  chord,
  column,
  isEditing,
  isDragging,
  onPointerDown,
  onRename,
}: ChordChipProps) {
  const left = `${column}ch`

  if (isEditing) {
    return (
      <span className="absolute top-0 z-10 -ml-1" style={{ left }}>
        <ChordInput
          autoFocus
          initial={chord.name}
          allowEmpty
          onCommit={onRename}
          onCancel={() => onRename(chord.name)}
          placeholder="C"
          aria-label="Chord name"
          inputStyle={{ width: `${Math.max(chord.name.length, 3) + 3}ch` }}
          className="rounded bg-background px-1 font-mono text-sm leading-6 font-bold text-chord ring-1 ring-chord outline-none ring-inset"
        />
      </span>
    )
  }

  return (
    <button
      type="button"
      onPointerDown={onPointerDown}
      aria-label={`Chord ${chord.name}`}
      style={{ left }}
      className={`${CHIP_CLASS} ${
        chord.name === NO_CHORD ? 'text-muted-foreground' : 'text-chord'
      } cursor-grab touch-none ring-chord/60 ring-inset transition-shadow select-none hover:bg-chord/10 hover:ring-1 ${
        isDragging ? 'z-10 cursor-grabbing bg-chord/10 shadow-sm ring-1' : ''
      }`}
    >
      {chord.name}
    </button>
  )
}
