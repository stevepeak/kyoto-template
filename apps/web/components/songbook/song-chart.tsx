'use client'

import { Drum, type LucideIcon, Music, Speech } from 'lucide-react'
import { useState } from 'react'

import type { LyricSheet } from '@/lib/songbook/lyrics'

import { LyricsEditor } from './lyrics-editor'
import { RhythmEditor } from './rhythm-editor'
import type { ChangeOptions } from './use-undo-history'

type ChartView = 'chords' | 'beats'

const VIEWS: { id: ChartView; label: string; icon: LucideIcon }[] = [
  { id: 'chords', label: 'Chords', icon: Music },
  { id: 'beats', label: 'Beats', icon: Drum },
]

interface SongChartProps {
  sheet: LyricSheet
  onChange: (sheet: LyricSheet, change: ChangeOptions) => void
  /** Chords show as the guitar shapes for this capo; 0 as they sound. */
  capo: number
}

/** The song's chart: lyrics with chords, or syllables and chords in time. */
export function SongChart({ sheet, onChange, capo }: SongChartProps) {
  const [view, setView] = useState<ChartView>('chords')
  // On when the song already has some, so it's seen; off keeps a new chart clean.
  const [showPronunciation, setShowPronunciation] = useState(() => {
    return sheet.lines.some((line) => line.pronunciation)
  })
  const index = VIEWS.findIndex((v) => v.id === view)
  // The Beats view has no room for pronunciation, so the switch rests there.
  const canShowPronunciation = view === 'chords'
  const isPronunciationOn = canShowPronunciation && showPronunciation

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <span id="chart-view-label" className="text-sm text-muted-foreground">
          View as
        </span>
        <div
          role="radiogroup"
          aria-labelledby="chart-view-label"
          className="relative grid grid-cols-2 rounded-lg bg-muted p-0.5"
        >
          {/* The pill slides under whichever view is picked. */}
          <span
            aria-hidden="true"
            style={{ transform: `translateX(${index * 100}%)` }}
            className="absolute inset-y-0.5 left-0.5 w-[calc((100%-0.25rem)/2)] rounded-md bg-background shadow-sm transition-transform duration-200"
          />
          {VIEWS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={view === id}
              onClick={() => setView(id)}
              className={`relative inline-flex items-center justify-center gap-1.5 px-3 py-1 text-sm font-medium transition-colors ${
                view === id
                  ? 'text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-pressed={isPronunciationOn}
          aria-label="Show pronunciation"
          disabled={!canShowPronunciation}
          onClick={() => setShowPronunciation((isShown) => !isShown)}
          className={`group/tip relative rounded-md p-1.5 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
            isPronunciationOn
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground enabled:hover:bg-muted/60 enabled:hover:text-foreground'
          }`}
        >
          <Speech className="h-4 w-4" aria-hidden="true" />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-full left-1/2 z-20 mt-1.5 -translate-x-1/2 rounded-md bg-foreground px-2 py-1 text-xs whitespace-nowrap text-background opacity-0 shadow-sm transition-opacity group-hover/tip:opacity-100 group-focus-visible/tip:opacity-100"
          >
            {canShowPronunciation
              ? `${showPronunciation ? 'Hide' : 'Show'} pronunciation`
              : 'Pronunciation isn’t shown in Beats'}
          </span>
        </button>
      </div>

      {view === 'beats' ? (
        <RhythmEditor sheet={sheet} onChange={onChange} capo={capo} />
      ) : (
        <LyricsEditor
          sheet={sheet}
          onChange={onChange}
          showPronunciation={showPronunciation}
          capo={capo}
        />
      )}
    </section>
  )
}
