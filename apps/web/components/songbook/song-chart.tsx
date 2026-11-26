'use client'

import { Metronome } from 'lucide-react'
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
}

/** The song's chart, as lyrics with chords or as beats. */
export function SongChart({ sheet, onChange }: SongChartProps) {
  const [view, setView] = useState<ChartView>('lyrics')

  return (
    <section className="flex flex-col gap-3">
      <div role="tablist" className="flex gap-1 border-b border-border">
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

      {view === 'lyrics' ? (
        <div role="tabpanel">
          <LyricsEditor sheet={sheet} onChange={onChange} />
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
