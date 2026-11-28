'use client'

import { KeyboardMusic, MicVocal, Music } from 'lucide-react'
import { type ReactElement, useEffect, useMemo, useState } from 'react'

import { MarkdownEditor } from '@/components/markdown/markdown-editor'
import { ListenButtons } from '@/components/public-event/listen-buttons'
import { PublicChordSheet } from '@/components/public-event/public-chord-sheet'
import type { PublicSong } from '@/components/public-event/public-event'
import { emptySheet } from '@/lib/songbook/lyrics'
import { songTimeline } from '@/lib/songbook/timeline'

import { ChordSummary } from './chord-summary'
import { KaraokeView } from './karaoke-view'
import { type LinkField, ListenPlayer } from './listen-links'
import { MetronomeBar } from './metronome-bar'
import { PianoView } from './piano-view'
import { createPlaybackStore } from './playback-store'
import { SlidingToggle } from './sliding-toggle'
import { PlaybackContext } from './use-playback'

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

/** What the reader shows of a song — a public song or the band's own. */
export type SongReaderSong = Pick<
  PublicSong,
  | 'title'
  | 'artist'
  | 'key'
  | 'capo'
  | 'bpm'
  | 'beatsPerBar'
  | 'type'
  | 'youtubeUrl'
  | 'spotifyUrl'
  | 'meaning'
  | 'tags'
  | 'lyrics'
  | 'pianoVoicings'
>

type SongReaderProps = {
  readonly song: SongReaderSong
}

/**
 * A song read-only but playable: the chords over the lyrics, sing-along
 * karaoke and the piano chords, all in time with the metronome. The capo,
 * tempo and voicings can be tried out but aren't saved; the recording plays
 * in place. The public song page, and the song page on a phone.
 */
export function SongReader({ song }: SongReaderProps): ReactElement {
  const sheet = useMemo(() => song.lyrics ?? emptySheet(), [song.lyrics])
  const [view, setView] = useState<ChartView>('chords')
  const [capo, setCapo] = useState(song.capo)
  const [voicings, setVoicings] = useState(song.pianoVoicings)
  const [playing, setPlaying] = useState<LinkField | null>(null)
  const [showChords, setShowChords] = useState(true)
  const hasPronunciation = sheet.lines.some((line) => line.pronunciation)
  const [showPronunciation, setShowPronunciation] = useState(hasPronunciation)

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

  return (
    <div className="flex flex-col gap-6">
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
    </div>
  )
}
