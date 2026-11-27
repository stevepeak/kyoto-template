'use client'

import {
  ArrowLeft,
  ArrowRight,
  KeyboardMusic,
  MicVocal,
  Music,
} from 'lucide-react'
import Link from 'next/link'
import { type ReactElement, useEffect, useMemo, useState } from 'react'

import { MarkdownEditor } from '@/components/markdown/markdown-editor'
import { ChordSummary } from '@/components/songbook/chord-summary'
import { KaraokeView } from '@/components/songbook/karaoke-view'
import {
  type LinkField,
  ListenPlayer,
} from '@/components/songbook/listen-links'
import { MetronomeBar } from '@/components/songbook/metronome-bar'
import { PianoView } from '@/components/songbook/piano-view'
import { createPlaybackStore } from '@/components/songbook/playback-store'
import { SlidingToggle } from '@/components/songbook/sliding-toggle'
import { PlaybackContext } from '@/components/songbook/use-playback'
import { emptySheet } from '@/lib/songbook/lyrics'
import { songTimeline } from '@/lib/songbook/timeline'

import { ListenButtons } from './listen-buttons'
import { PublicChordSheet } from './public-chord-sheet'
import type { PublicSong } from './public-event'

/** The metronome's tempo for a song that hasn't set one. */
const DEFAULT_BPM = 80

type ChartView = 'chords' | 'karaoke' | 'piano'

const VIEWS = [
  { value: 'chords', label: 'Chords', icon: Music },
  { value: 'karaoke', label: 'Karaoke', icon: MicVocal },
  { value: 'piano', label: 'Piano', icon: KeyboardMusic },
] as const

const chipClass =
  'rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground'
const optionClass =
  'rounded-md px-2 py-1 text-xs hover:bg-muted hover:text-foreground'

type PublicSongPageProps = {
  readonly song: PublicSong
  /** What the band site's links start with (see `bandSiteBase`). */
  readonly basePath: string
}

/**
 * A song from an event's public song list, read-only but playable: the
 * chords over the lyrics, sing-along karaoke and the piano chords, all in
 * time with the metronome; the capo and voicings can be tried out (not
 * saved); the recording plays in place.
 */
export function PublicSongPage({
  song,
  basePath,
}: PublicSongPageProps): ReactElement {
  const sheet = useMemo(() => song.lyrics ?? emptySheet(), [song.lyrics])
  const [view, setView] = useState<ChartView>('chords')
  const [capo, setCapo] = useState(song.capo)
  const [voicings, setVoicings] = useState(song.pianoVoicings)
  const [playing, setPlaying] = useState<LinkField | null>(null)
  const [showChords, setShowChords] = useState(true)
  const [showPronunciation, setShowPronunciation] = useState(() => {
    return sheet.lines.some((line) => line.pronunciation)
  })
  const hasPronunciation = sheet.lines.some((line) => line.pronunciation)

  // The tempo can be changed to practise; it isn't saved.
  const [playback] = useState(() => {
    return createPlaybackStore({
      bpm: song.bpm ?? DEFAULT_BPM,
      beatsPerBar: song.beatsPerBar,
      onBpmChange: () => {},
    })
  })
  useEffect(() => () => playback.dispose(), [playback])
  const timeline = useMemo(() => {
    return songTimeline({ sheet, beatsPerBar: song.beatsPerBar })
  }, [sheet, song.beatsPerBar])
  useEffect(() => {
    playback.setLength(timeline.length)
  }, [playback, timeline.length])

  const eventHref = `${basePath}/e/${song.event.id}`
  const songHref = (songId: string) => `${eventHref}/songs/${songId}`

  return (
    <article className="flex flex-col gap-6">
      <nav className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link
          href={eventHref}
          className="inline-flex min-w-0 items-center gap-1.5 hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {song.event.icon ? `${song.event.icon} ` : ''}
            {song.event.name}
          </span>
        </Link>
        <span className="ml-auto shrink-0 tabular-nums">
          Song {song.position} of {song.songCount}
        </span>
      </nav>

      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">
          {song.title}
        </h1>
        {song.artist ? (
          <p className="-mt-2 text-muted-foreground">By {song.artist}</p>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          {song.key ? (
            <span className={`${chipClass} font-mono`}>
              Key <span className="text-foreground">{song.key}</span>
            </span>
          ) : null}
          {song.bpm ? (
            <span className={chipClass}>
              <span className="text-foreground">{song.bpm}</span> bpm
            </span>
          ) : null}
          <span className={`${chipClass} font-mono`}>{song.beatsPerBar}/4</span>
          {song.type ? (
            <span className={`${chipClass} capitalize`}>{song.type}</span>
          ) : null}
          {song.tags.map((tag) => (
            <span key={tag} className={chipClass}>
              {tag}
            </span>
          ))}
        </div>
        <ListenButtons
          song={song}
          playing={playing}
          onPlayingChange={setPlaying}
        />
      </header>

      <ListenPlayer values={song} playing={playing} />

      {song.meaning ? (
        <section className="rounded-lg bg-muted px-4 py-3">
          <h2 className="mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            About this song
          </h2>
          <MarkdownEditor
            key={song.meaning}
            value={song.meaning}
            readOnly
            className="text-muted-foreground dark:prose-invert"
          />
        </section>
      ) : null}

      <ChordSummary sheet={sheet} capo={capo} onCapoChange={setCapo} />

      <PlaybackContext value={playback}>
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SlidingToggle
              label="View as"
              options={VIEWS}
              value={view}
              onChange={setView}
            />
            {view === 'chords' ? (
              <div className="flex gap-1 text-muted-foreground">
                <button
                  type="button"
                  aria-pressed={showChords}
                  onClick={() => setShowChords(!showChords)}
                  className={`${optionClass} ${showChords ? 'text-foreground' : ''}`}
                >
                  {showChords ? 'Hide chords' : 'Show chords'}
                </button>
                {hasPronunciation ? (
                  <button
                    type="button"
                    aria-pressed={showPronunciation}
                    onClick={() => setShowPronunciation(!showPronunciation)}
                    className={`${optionClass} ${showPronunciation ? 'text-foreground' : ''}`}
                  >
                    {showPronunciation
                      ? 'Hide pronunciation'
                      : 'Show pronunciation'}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          <MetronomeBar />

          {view === 'piano' ? (
            <PianoView
              timeline={timeline}
              voicings={voicings}
              onVoicingsChange={setVoicings}
            />
          ) : view === 'karaoke' ? (
            <KaraokeView timeline={timeline} capo={capo ?? 0} />
          ) : (
            <PublicChordSheet
              sheet={sheet}
              capo={capo ?? 0}
              showChords={showChords}
              showPronunciation={showPronunciation}
            />
          )}
        </section>
      </PlaybackContext>

      <nav className="grid grid-cols-2 gap-3 border-t border-border pt-6 text-sm">
        {song.previous ? (
          <Link
            href={songHref(song.previous.id)}
            className="flex flex-col gap-0.5 rounded-lg px-3 py-2 hover:bg-muted"
          >
            <span className="inline-flex items-center gap-1 text-muted-foreground">
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Previous
            </span>
            <span className="truncate font-medium">{song.previous.title}</span>
          </Link>
        ) : (
          <span />
        )}
        {song.next ? (
          <Link
            href={songHref(song.next.id)}
            className="flex flex-col items-end gap-0.5 rounded-lg px-3 py-2 text-right hover:bg-muted"
          >
            <span className="inline-flex items-center gap-1 text-muted-foreground">
              Next
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="max-w-full truncate font-medium">
              {song.next.title}
            </span>
          </Link>
        ) : null}
      </nav>
    </article>
  )
}
