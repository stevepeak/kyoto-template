// The metronome and play-along clock for a song page. Time comes from the
// Web Audio clock, so the clicks stay steady; the views read the position each
// animation frame. Positions are 16ths from the start of the song (see
// `lib/songbook/timeline.ts`).

import { STEPS_PER_BEAT, stepsPerBar } from '@/lib/songbook/rhythm'
import { type Loop, wrapPosition } from '@/lib/songbook/timeline'

export type PlaybackState = {
  readonly isPlaying: boolean
  /** Played or paused somewhere; false once stopped back at the start. */
  readonly isStarted: boolean
  readonly bpm: number
  /** The song's time signature; the click accents the first beat of each
   * bar. */
  readonly beatsPerBar: number
  readonly isClickOn: boolean
  readonly loop: Loop | null
  /** A loop being dragged out, shown until it's let go. */
  readonly selecting: Loop | null
}

export type PlaybackStore = {
  subscribe: (listener: () => void) => () => void
  getState: () => PlaybackState
  /** Where the song is now, in 16ths; fractional between steps. */
  getPosition: () => number
  /** Goes up each time listeners are told something changed, so a view
   * reads the position once per change (see `usePlayback`). */
  getVersion: () => number
  play: () => void
  pause: () => void
  /** Pauses and goes back to the start. */
  stop: () => void
  /** Moves to `position` and plays from there. Outside the loop, it ends the
   * loop. */
  playFrom: (position: number) => void
  /** Plays at this tempo from now on. */
  setBpm: (bpm: number) => void
  /** Asks for a new tempo, e.g. from the metronome's controls; it's played
   * once the song takes it (see `setBpm`). */
  changeBpm: (bpm: number) => void
  setBeatsPerBar: (beatsPerBar: number) => void
  setClickOn: (isClickOn: boolean) => void
  /** Plays `loop` over and over from its start; null ends it. */
  setLoop: (loop: Loop | null) => void
  /** Shows a loop being dragged out; null once it's let go. */
  setSelecting: (selecting: Loop | null) => void
  /** How long the song is; playing stops at the end unless it loops. */
  setLength: (length: number) => void
  dispose: () => void
}

export const MIN_BPM = 30
export const MAX_BPM = 240

/** How far ahead clicks are scheduled, and how often the scheduler runs. */
const LOOKAHEAD_S = 0.12
const SCHEDULE_MS = 25
/** A beat of breathing room after pressing play. */
const START_DELAY_S = 0.05

function click(args: { ctx: AudioContext; time: number; isAccent: boolean }) {
  const { ctx, time } = args
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.frequency.value = args.isAccent ? 1600 : 1000
  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.exponentialRampToValueAtTime(
    args.isAccent ? 0.5 : 0.3,
    time + 0.002,
  )
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.05)
  osc.connect(gain).connect(ctx.destination)
  osc.start(time)
  osc.stop(time + 0.06)
}

function clampBpm(bpm: number): number {
  return Math.round(Math.min(MAX_BPM, Math.max(MIN_BPM, bpm)))
}

export function createPlaybackStore(args: {
  bpm: number
  beatsPerBar: number
  /** The tempo was changed from the controls; the song saves it. */
  onBpmChange: (bpm: number) => void
}): PlaybackStore {
  let state: PlaybackState = {
    isPlaying: false,
    isStarted: false,
    bpm: args.bpm,
    beatsPerBar: args.beatsPerBar,
    isClickOn: true,
    loop: null,
    selecting: null,
  }
  let length = 0
  const listeners = new Set<() => void>()
  let version = 0

  let ctx: AudioContext | null = null
  // While playing, the position is `anchor.position` at audio time
  // `anchor.time`, moving on at the tempo. Paused, it's `pausedAt`.
  let anchor = { time: 0, position: 0 }
  let pausedAt = 0
  // The next 16th to schedule, counted on from the anchor without the loop.
  let nextTick = 0
  let timer: ReturnType<typeof setInterval> | null = null
  let frame: number | null = null

  const emit = () => {
    version++
    for (const listener of listeners) listener()
  }
  const setState = (patch: Partial<PlaybackState>) => {
    state = { ...state, ...patch }
    emit()
  }
  const stepsPerSecond = () => (state.bpm / 60) * STEPS_PER_BEAT

  const rawAt = (time: number) => {
    return anchor.position + Math.max(0, time - anchor.time) * stepsPerSecond()
  }
  const getPosition = () => {
    if (!state.isPlaying || !ctx) return pausedAt
    return wrapPosition({ position: rawAt(ctx.currentTime), loop: state.loop })
  }

  const schedule = () => {
    if (!ctx) return
    const until = ctx.currentTime + LOOKAHEAD_S
    while (true) {
      const time = anchor.time + (nextTick - anchor.position) / stepsPerSecond()
      if (time >= until) break
      const step = Math.round(
        wrapPosition({ position: nextTick, loop: state.loop }),
      )
      if (
        state.isClickOn &&
        step % STEPS_PER_BEAT === 0 &&
        time >= ctx.currentTime
      ) {
        click({
          ctx,
          time,
          isAccent: step % stepsPerBar(state.beatsPerBar) === 0,
        })
      }
      nextTick++
    }
  }

  const tick = () => {
    if (!state.isPlaying) return
    if (!state.loop && length > 0 && getPosition() >= length) {
      stop()
      return
    }
    emit()
    frame = requestAnimationFrame(tick)
  }

  const clearTimers = () => {
    if (timer !== null) clearInterval(timer)
    if (frame !== null) cancelAnimationFrame(frame)
    timer = null
    frame = null
  }

  /** Carries on from `position`, as of now. */
  const anchorAt = (position: number) => {
    if (!ctx) return
    anchor = { time: ctx.currentTime + START_DELAY_S, position }
    nextTick = Math.ceil(position)
  }

  function play() {
    if (state.isPlaying) return
    ctx ??= new AudioContext()
    void ctx.resume()
    const start = length > 0 && pausedAt >= length ? 0 : pausedAt
    anchorAt(start)
    setState({ isPlaying: true, isStarted: true })
    clearTimers()
    schedule()
    timer = setInterval(schedule, SCHEDULE_MS)
    frame = requestAnimationFrame(tick)
  }

  function pause() {
    if (!state.isPlaying) return
    pausedAt = getPosition()
    clearTimers()
    setState({ isPlaying: false })
  }

  function stop() {
    clearTimers()
    pausedAt = 0
    setState({ isPlaying: false, isStarted: false })
  }

  const isInLoop = (position: number, loop: Loop | null) => {
    return !loop || (position >= loop.from && position < loop.to)
  }

  return {
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getState: () => state,
    getPosition,
    getVersion: () => version,
    play,
    pause,
    stop,
    playFrom: (position) => {
      if (!isInLoop(position, state.loop)) setState({ loop: null })
      pausedAt = position
      if (state.isPlaying) {
        anchorAt(position)
        emit()
      } else {
        play()
      }
    },
    setBpm: (bpm) => {
      const next = clampBpm(bpm)
      if (next === state.bpm) return
      if (state.isPlaying && ctx) {
        // Keep the place: carry on from here at the new tempo.
        const position = rawAt(ctx.currentTime)
        anchor = { time: ctx.currentTime, position }
        nextTick = Math.max(Math.ceil(position), nextTick)
      }
      setState({ bpm: next })
    },
    changeBpm: (bpm) => args.onBpmChange(clampBpm(bpm)),
    setBeatsPerBar: (beatsPerBar) => {
      if (beatsPerBar !== state.beatsPerBar) setState({ beatsPerBar })
    },
    setClickOn: (isClickOn) => setState({ isClickOn }),
    setLoop: (loop) => {
      setState({ loop })
      if (!loop) return
      pausedAt = loop.from
      if (state.isPlaying) anchorAt(loop.from)
      else play()
    },
    setSelecting: (selecting) => setState({ selecting }),
    setLength: (next) => {
      length = next
    },
    dispose: () => {
      clearTimers()
      if (state.isPlaying) {
        pausedAt = getPosition()
        state = { ...state, isPlaying: false }
      }
      void ctx?.close()
      ctx = null
    },
  }
}
