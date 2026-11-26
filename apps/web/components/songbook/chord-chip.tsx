'use client'

import type { PointerEvent } from 'react'

import type { Chord } from '@/lib/songbook/lyrics'

import { ChordInput } from './chord-input'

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
 * click it to pick another chord (or clear it to remove it). */
export function ChordChip({
  chord,
  isEditing,
  isDragging,
  onPointerDown,
  onRename,
}: ChordChipProps) {
  const left = `${chord.at}ch`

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
          className="rounded bg-background px-1 font-mono text-sm leading-6 font-bold text-blue-700 ring-1 ring-blue-500 outline-none ring-inset dark:text-blue-400"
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
