'use client'

import {
  Minus,
  Pause,
  Play,
  Plus,
  Repeat,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useRef } from 'react'

import { Tooltip } from '@/components/tooltip'
import { barAt } from '@/lib/songbook/timeline'

import { MetronomeReadout } from './metronome-readout'
import { MAX_BPM, MIN_BPM } from './playback-store'
import { usePlayback, usePlaybackStore } from './use-playback'

const ICON_BUTTON_CLASS =
  'rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground'

/** Taps further apart than this start a new tempo. */
const TAP_RESET_MS = 2000

/** The metronome: play along with the chart in any view, at a tempo. */
export function MetronomeBar() {
  const store = usePlaybackStore()
  const isPlaying = usePlayback(({ state }) => state.isPlaying)
  const isStarted = usePlayback(({ state }) => state.isStarted)
  const bpm = usePlayback(({ state }) => state.bpm)
  const isClickOn = usePlayback(({ state }) => state.isClickOn)
  const loop = usePlayback(({ state }) => state.selecting ?? state.loop)
  const isSelecting = usePlayback(({ state }) => state.selecting !== null)
  const beatsPerBar = usePlayback(({ state }) => state.beatsPerBar)
  const barOf = (position: number) => barAt({ position, beatsPerBar })
  const tapsRef = useRef<number[]>([])

  const tap = (time: number) => {
    const taps = tapsRef.current.filter((t) => time - t < TAP_RESET_MS)
    taps.push(time)
    tapsRef.current = taps.slice(-6)
    if (taps.length < 2) return
    const first = taps[0] ?? time
    const gap = (time - first) / (taps.length - 1)
    store.changeBpm(60_000 / gap)
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-border px-2 py-1.5">
      <div className="flex items-center">
        <button
          type="button"
          onClick={() => (isPlaying ? store.pause() : store.play())}
          aria-label={isPlaying ? 'Pause' : 'Play'}
          className={`rounded-md p-1.5 transition-colors ${
            isPlaying
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-foreground hover:bg-muted'
          }`}
        >
          {isPlaying ? (
            <Pause className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Play className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          onClick={store.stop}
          disabled={!isStarted}
          aria-label="Stop and go back to the start"
          className={`${ICON_BUTTON_CLASS} disabled:pointer-events-none disabled:opacity-40`}
        >
          <Square className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <MetronomeReadout />

      <div className="flex items-center gap-0.5">
        <button
          type="button"
          onClick={() => store.changeBpm(bpm - 1)}
          aria-label="Slower"
          className={ICON_BUTTON_CLASS}
        >
          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <label className="flex items-baseline gap-1">
          <input
            type="number"
            min={MIN_BPM}
            max={MAX_BPM}
            value={bpm}
            onChange={(e) => {
              const next = e.target.valueAsNumber
              if (Number.isFinite(next)) store.changeBpm(next)
            }}
            aria-label="Tempo in beats per minute"
            className="w-10 [appearance:textfield] bg-transparent text-center font-mono text-sm text-foreground tabular-nums outline-none [&::-webkit-inner-spin-button]:appearance-none"
          />
          <span className="text-xs text-muted-foreground">bpm</span>
        </label>
        <button
          type="button"
          onClick={() => store.changeBpm(bpm + 1)}
          aria-label="Faster"
          className={ICON_BUTTON_CLASS}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <Tooltip content="Tap along to the beat a few times to set the tempo">
          <button
            type="button"
            onPointerDown={(e) => tap(e.timeStamp)}
            aria-label="Tap tempo"
            className="ml-1 rounded-md px-2 py-0.5 text-xs text-muted-foreground ring-1 ring-border transition-colors ring-inset hover:bg-muted hover:text-foreground"
          >
            Tap
          </button>
        </Tooltip>
      </div>

      <button
        type="button"
        aria-pressed={isClickOn}
        onClick={() => store.setClickOn(!isClickOn)}
        aria-label={isClickOn ? 'Mute the click' : 'Play the click'}
        className={ICON_BUTTON_CLASS}
      >
        {isClickOn ? (
          <Volume2 className="h-4 w-4" aria-hidden="true" />
        ) : (
          <VolumeX className="h-4 w-4" aria-hidden="true" />
        )}
      </button>

      <div className="ml-auto flex items-center gap-2">
        {loop ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 py-0.5 pr-1 pl-2 text-xs font-medium text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
            <Repeat className="h-3 w-3" aria-hidden="true" />
            {/* `to` is exclusive, so the loop ends in the bar before it. */}
            {isSelecting ? 'Selecting' : 'Loop'} bar {barOf(loop.from)}
            {barOf(loop.to - 1) === barOf(loop.from)
              ? ''
              : `–${barOf(loop.to - 1)}`}
            <button
              type="button"
              onClick={() => store.setLoop(null)}
              aria-label="End the loop"
              className="rounded-full p-0.5 hover:bg-amber-200 dark:hover:bg-amber-900"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </span>
        ) : (
          <span className="hidden text-xs text-muted-foreground xl:inline">
            Space plays · double-click to play from there · drag to loop
          </span>
        )}
      </div>
    </div>
  )
}
