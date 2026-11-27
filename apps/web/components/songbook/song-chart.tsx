'use client'

import {
  Drum,
  Images,
  KeyboardMusic,
  type LucideIcon,
  MicVocal,
  Music,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import type { LyricSheet } from '@/lib/songbook/lyrics'
import type { PianoVoicings } from '@/lib/songbook/piano'
import { songTimeline } from '@/lib/songbook/timeline'

import { KaraokeView } from './karaoke-view'
import { LyricsEditor } from './lyrics-editor'
import { MetronomeBar } from './metronome-bar'
import { PianoView } from './piano-view'
import { RhythmEditor } from './rhythm-editor'
import { SongMedia } from './song-media'
import { usePlaybackStore } from './use-playback'
import type { ChangeOptions } from './use-undo-history'

type ChartView = 'chords' | 'beats' | 'karaoke' | 'piano' | 'media'

const VIEWS: { id: ChartView; label: string; icon: LucideIcon }[] = [
  { id: 'chords', label: 'Chords', icon: Music },
  { id: 'beats', label: 'Beats', icon: Drum },
  { id: 'karaoke', label: 'Karaoke', icon: MicVocal },
  { id: 'piano', label: 'Piano', icon: KeyboardMusic },
  { id: 'media', label: 'Media', icon: Images },
]

interface SongChartProps {
  /** The saved song's id; Media shows only once there is one. */
  songId: string | null
  sheet: LyricSheet
  onChange: (sheet: LyricSheet, change: ChangeOptions) => void
  /** Chords show as the guitar shapes for this capo; 0 as they sound. */
  capo: number
  /** The time signature: quarter-note beats in a bar, e.g. 3 for 3/4. */
  beatsPerBar: number
  onBeatsPerBarChange: (beatsPerBar: number) => void
  /** How many bars each row of the Beats view shows. */
  barsPerRow: number
  onBarsPerRowChange: (barsPerRow: number) => void
  pianoVoicings: PianoVoicings
  /** A voicing was chosen or reset; `label` is the change, for undo. */
  onPianoVoicingsChange: (voicings: PianoVoicings, label: string) => void
}

/** The song's chart: lyrics with chords, syllables and chords in time, or
 * big lyrics to sing along to. The metronome plays along in every view. */
export function SongChart({
  songId,
  sheet,
  onChange,
  capo,
  beatsPerBar,
  onBeatsPerBarChange,
  barsPerRow,
  onBarsPerRowChange,
  pianoVoicings,
  onPianoVoicingsChange,
}: SongChartProps) {
  const [view, setView] = useState<ChartView>('chords')
  const playback = usePlaybackStore()
  const timeline = useMemo(() => {
    return songTimeline({ sheet, beatsPerBar })
  }, [sheet, beatsPerBar])
  useEffect(() => {
    playback.setLength(timeline.length)
  }, [playback, timeline.length])
  // On when the song already has some, so it's seen; off keeps a new chart clean.
  const [showPronunciation, setShowPronunciation] = useState(() => {
    return sheet.lines.some((line) => line.pronunciation)
  })
  const views = songId ? VIEWS : VIEWS.filter((v) => v.id !== 'media')
  const index = views.findIndex((v) => v.id === view)

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <span id="chart-view-label" className="text-sm text-muted-foreground">
          View as
        </span>
        <div
          role="radiogroup"
          aria-labelledby="chart-view-label"
          style={{
            gridTemplateColumns: `repeat(${views.length}, minmax(0, 1fr))`,
          }}
          className="relative grid rounded-lg bg-muted p-0.5"
        >
          {/* The pill slides under whichever view is picked. */}
          <span
            aria-hidden="true"
            style={{
              transform: `translateX(${index * 100}%)`,
              width: `calc((100% - 0.25rem) / ${views.length})`,
            }}
            className="absolute inset-y-0.5 left-0.5 rounded-md bg-background shadow-sm transition-transform duration-200"
          />
          {views.map(({ id, label, icon: Icon }) => (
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
      </div>

      {view === 'media' ? null : <MetronomeBar />}

      {view === 'media' && songId ? (
        <SongMedia songId={songId} />
      ) : view === 'piano' ? (
        <PianoView
          timeline={timeline}
          voicings={pianoVoicings}
          onVoicingsChange={onPianoVoicingsChange}
        />
      ) : view === 'karaoke' ? (
        <KaraokeView timeline={timeline} capo={capo} />
      ) : view === 'beats' ? (
        <RhythmEditor
          sheet={sheet}
          onChange={onChange}
          capo={capo}
          timeline={timeline}
          onBeatsPerBarChange={onBeatsPerBarChange}
          barsPerRow={barsPerRow}
          onBarsPerRowChange={onBarsPerRowChange}
        />
      ) : (
        <LyricsEditor
          sheet={sheet}
          onChange={onChange}
          showPronunciation={showPronunciation}
          onShowPronunciationChange={setShowPronunciation}
          capo={capo}
          timeline={timeline}
        />
      )}
    </section>
  )
}
