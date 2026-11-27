'use client'

import { Guitar } from 'lucide-react'
import { useState } from 'react'

import { capoShape, sheetChords, suggestCapo } from '@/lib/songbook/chords'
import type { LyricSheet } from '@/lib/songbook/lyrics'

import { CapoDialog } from './capo-dialog'

interface ChordSummaryProps {
  sheet: LyricSheet
  /** The song's capo: a fret shows its shapes; 0 is "no capo" chosen (no
   * shapes row); `null` is none picked, so the suggestion is offered. */
  capo: number | null
  onCapoChange: (capo: number | null) => void
}

/** The song's chords at a glance, with the guitar shapes for a capo. The
 * capo is suggested from the chords; clicking it plays the chart with it,
 * and "Change" picks another. */
export function ChordSummary({ sheet, capo, onCapoChange }: ChordSummaryProps) {
  // A capo picked in the dialog stays in the row when switched off (until a
  // reload, when the suggestion returns). "No capo" (0) drops the row.
  const [pickedCapo, setPickedCapo] = useState<number | null>(null)
  const [isPicking, setIsPicking] = useState(false)
  const chords = sheetChords(sheet)
  if (chords.length === 0) return null

  const suggested = suggestCapo({ chords })
  const isCapoOn = capo !== null && capo > 0
  const shownCapo = isCapoOn
    ? capo
    : (pickedCapo ?? (capo === 0 ? null : suggested))
  const changeButton = (
    <button
      type="button"
      onClick={() => setIsPicking(true)}
      className="rounded-md px-2 py-0.5 font-sans text-xs text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:bg-muted hover:text-foreground focus-visible:opacity-100 pointer-coarse:opacity-100"
    >
      {shownCapo ? 'Change' : 'Add Capo'}
    </button>
  )

  return (
    <div className="overflow-x-auto">
      <div
        className="grid items-center gap-x-4 gap-y-1.5 font-mono text-sm"
        style={{
          gridTemplateColumns: `max-content repeat(${chords.length}, max-content) max-content`,
        }}
      >
        <div className="group col-span-full grid grid-cols-subgrid items-center">
          <span className="text-xs text-muted-foreground">Chords</span>
          {chords.map((name) => (
            <span
              key={name}
              className={`font-bold ${
                isCapoOn ? 'text-muted-foreground' : 'text-chord'
              }`}
            >
              {name}
            </span>
          ))}
          {shownCapo ? <span /> : changeButton}
        </div>

        {shownCapo ? (
          <div className="group col-span-full grid grid-cols-subgrid items-center">
            <button
              type="button"
              aria-pressed={isCapoOn}
              onClick={() => onCapoChange(isCapoOn ? null : shownCapo)}
              title={
                isCapoOn
                  ? 'Show the chords as they sound'
                  : 'Show the guitar shapes for this capo'
              }
              className={`inline-flex items-center gap-1.5 justify-self-start rounded-full px-2.5 py-0.5 text-xs transition-colors ${
                isCapoOn
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'border border-dashed border-muted-foreground/40 text-muted-foreground hover:border-muted-foreground/70 hover:text-foreground'
              }`}
            >
              <Guitar className="h-3.5 w-3.5" aria-hidden="true" />
              Capo {shownCapo}
            </button>
            {chords.map((name) => (
              <span
                key={name}
                className={`font-bold ${
                  isCapoOn ? 'text-chord' : 'text-muted-foreground'
                }`}
              >
                {capoShape({ name, capo: shownCapo })}
              </span>
            ))}
            {changeButton}
          </div>
        ) : null}
      </div>
      {isPicking ? (
        <CapoDialog
          chords={chords}
          capo={isCapoOn ? capo : (pickedCapo ?? capo)}
          suggested={suggested}
          onPick={(fret) => {
            setPickedCapo(fret)
            onCapoChange(fret)
          }}
          onClose={() => setIsPicking(false)}
        />
      ) : null}
    </div>
  )
}
