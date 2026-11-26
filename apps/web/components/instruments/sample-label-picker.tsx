'use client'

import type { SampleLabel } from '@app/api'
import { Music2, Piano, Waves } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import { ChordInput } from '@/components/songbook/chord-input'
import { pitchRange } from '@/lib/songbook/pitches'

export const PITCHES = pitchRange({ from: 1, to: 6 })

export const KINDS: {
  kind: SampleLabel['kind']
  label: string
  hint: string
  icon: LucideIcon
}[] = [
  {
    kind: 'note',
    label: 'Note',
    hint: 'One pitch — played across the keyboard',
    icon: Piano,
  },
  { kind: 'chord', label: 'Chord', hint: 'One chord, e.g. Am', icon: Music2 },
  { kind: 'riff', label: 'Riff', hint: 'A phrase you name', icon: Waves },
]

/** The picker's fields; only the chosen kind's one is used. */
export type LabelDraft = {
  kind: SampleLabel['kind']
  note: string
  chord: string
  name: string
}

/** The draft as a label to save, or null while its field is empty. */
export function draftLabel(draft: LabelDraft): SampleLabel | null {
  switch (draft.kind) {
    case 'note':
      return { kind: 'note', note: draft.note }
    case 'chord':
      return draft.chord.trim()
        ? { kind: 'chord', chord: draft.chord.trim() }
        : null
    case 'riff':
      return draft.name.trim()
        ? { kind: 'riff', name: draft.name.trim() }
        : null
  }
}

const fieldClass =
  'rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-ring/20'

interface SampleLabelPickerProps {
  draft: LabelDraft
  onChange: (draft: LabelDraft) => void
}

/** Says what a sample is: a note (with its pitch), a chord, or a named riff. */
export function SampleLabelPicker({ draft, onChange }: SampleLabelPickerProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="radiogroup"
        aria-label="What is it?"
        className="inline-flex gap-0.5 rounded-md bg-muted p-0.5"
      >
        {KINDS.map(({ kind, label, hint, icon: Icon }) => (
          <button
            key={kind}
            type="button"
            role="radio"
            aria-checked={draft.kind === kind}
            title={hint}
            onClick={() => onChange({ ...draft, kind })}
            className={`inline-flex items-center gap-1 rounded px-2 py-1 text-sm font-medium ${
              draft.kind === kind
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {draft.kind === 'note' ? (
        <select
          value={draft.note}
          onChange={(event) => onChange({ ...draft, note: event.target.value })}
          aria-label="Pitch"
          className={`${fieldClass} w-20 font-mono`}
        >
          {PITCHES.map((pitch) => (
            <option key={pitch} value={pitch}>
              {pitch}
            </option>
          ))}
        </select>
      ) : null}
      {draft.kind === 'chord' ? (
        <ChordInput
          initial={draft.chord}
          onCommit={(chord) => onChange({ ...draft, chord })}
          placeholder="e.g. Am"
          aria-label="Chord"
          className={`${fieldClass} w-28 font-mono`}
        />
      ) : null}
      {draft.kind === 'riff' ? (
        <input
          value={draft.name}
          onChange={(event) => onChange({ ...draft, name: event.target.value })}
          placeholder="Name it, e.g. Intro lick"
          aria-label="Riff name"
          maxLength={100}
          className={`${fieldClass} w-48`}
        />
      ) : null}
    </div>
  )
}
