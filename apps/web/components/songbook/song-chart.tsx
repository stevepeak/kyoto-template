'use client'

import { Metronome, Speech } from 'lucide-react'
import { useState } from 'react'

import { EmptyState } from '@/components/states'
import type { LyricSheet } from '@/lib/songbook/lyrics'

import { LyricsEditor } from './lyrics-editor'

type ChartView = 'lyrics' | 'beats'

const VIEWS: { id: ChartView; label: string }[] = [
  { id: 'lyrics', label: 'Lyrics' },
  { id: 'beats', label: 'Beats' },
]

interface SongChartProps {
  sheet: LyricSheet
  onChange: (sheet: LyricSheet) => void
  /** Chords show as the guitar shapes for this capo; 0 as they sound. */
  capo: number
}

/** The song's chart, as lyrics with chords or as beats. */
export function SongChart({ sheet, onChange, capo }: SongChartProps) {
  const [view, setView] = useState<ChartView>('lyrics')
  // On when the song already has some, so it's seen; off keeps a new chart clean.
  const hasPronunciation = sheet.lines.some((line) => line.pronunciation)
  const [showPronunciation, setShowPronunciation] = useState(hasPronunciation)

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-1 border-b border-border">
        <div role="tablist" className="flex gap-1">
          {VIEWS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={view === id}
              onClick={() => setView(id)}
              className={`-mb-px border-b-2 px-3 py-1.5 text-sm font-medium ${
                view === id
                  ? 'border-foreground text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {view === 'lyrics' && (
          <button
            type="button"
            aria-pressed={showPronunciation}
            aria-label="Show pronunciation"
            onClick={() => setShowPronunciation((isShown) => !isShown)}
            className={`group/tip relative ml-auto rounded-md p-1.5 transition-colors ${
              showPronunciation
                ? 'bg-muted text-foreground'
                : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
            }`}
          >
            <Speech className="h-4 w-4" aria-hidden="true" />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-full right-0 z-20 mt-1.5 rounded-md bg-foreground px-2 py-1 text-xs whitespace-nowrap text-background opacity-0 shadow-sm transition-opacity group-hover/tip:opacity-100 group-focus-visible/tip:opacity-100"
            >
              {showPronunciation ? 'Hide' : 'Show'} pronunciation
            </span>
          </button>
        )}
      </div>

      {view === 'lyrics' ? (
        <div role="tabpanel">
          <LyricsEditor
            sheet={sheet}
            onChange={onChange}
            showPronunciation={showPronunciation}
            capo={capo}
          />
        </div>
      ) : (
        <div role="tabpanel">
          {/* TODO: the beats view, aligned with the lyric sheet's chords. */}
          <EmptyState
            icon={Metronome}
            title="Beats"
            description="Lay the song out by beats and bars — coming soon."
          />
        </div>
      )}
    </section>
  )
}
