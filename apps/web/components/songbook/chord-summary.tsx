'use client'

import { Guitar } from 'lucide-react'

import { capoShape, sheetChords, suggestCapo } from '@/lib/songbook/chords'
import type { LyricSheet } from '@/lib/songbook/lyrics'

interface ChordSummaryProps {
  sheet: LyricSheet
  /** The capo being viewed; 0 shows the chords as they sound. */
  capo: number
  onCapoChange: (capo: number) => void
}

/** The song's chords at a glance, with the guitar shapes for a capo. The
 * capo is suggested from the chords; clicking it plays the chart with it. */
export function ChordSummary({ sheet, capo, onCapoChange }: ChordSummaryProps) {
  const chords = sheetChords(sheet)
  if (chords.length === 0) return null

  const isCapoOn = capo > 0
  const shownCapo = isCapoOn ? capo : suggestCapo({ chords })

  return (
    <div className="overflow-x-auto">
      <div
        className="grid items-center gap-x-4 gap-y-1.5 font-mono text-sm"
        style={{
          gridTemplateColumns: `max-content repeat(${chords.length}, max-content)`,
        }}
      >
        <span className="text-xs text-muted-foreground">Chords</span>
        {chords.map((name) => (
          <span
            key={name}
            className={`font-bold ${
              isCapoOn
                ? 'text-muted-foreground'
                : 'text-blue-700 dark:text-blue-400'
            }`}
          >
            {name}
          </span>
        ))}

        {shownCapo ? (
          <>
            <button
              type="button"
              aria-pressed={isCapoOn}
              onClick={() => onCapoChange(isCapoOn ? 0 : shownCapo)}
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
                  isCapoOn
                    ? 'text-blue-700 dark:text-blue-400'
                    : 'text-muted-foreground'
                }`}
              >
                {capoShape({ name, capo: shownCapo })}
              </span>
            ))}
          </>
        ) : null}
      </div>
    </div>
  )
}
