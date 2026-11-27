// The whole song laid out in time, for playing along. Every line that has
// syllables or chords takes its bars, one after another; blank lines
// between verses take no time. A position is a count of 16ths from the start
// of the song, and may be fractional between steps.

import type { LyricLine, LyricSheet } from './lyrics'
import {
  type LineRhythm,
  lineRhythm,
  STEPS_PER_BEAT,
  stepsPerBar,
} from './rhythm'

/** A line as it's played: where it starts in the song and its rhythm. */
export type TimedLine = {
  line: LyricLine
  /** Position of its first 16th in the song. */
  start: number
  rhythm: LineRhythm
}

export type Timeline = {
  lines: TimedLine[]
  /** How many 16ths the song lasts. */
  length: number
  /** The song's time signature: beats in a bar, e.g. 3 for 3/4. */
  beatsPerBar: number
}

/** A stretch of the song played over and over, `from` up to (not including)
 * `to`. Both sit on a beat. */
export type Loop = { from: number; to: number }

export function songTimeline(args: {
  sheet: LyricSheet
  beatsPerBar: number
}): Timeline {
  const { beatsPerBar } = args
  const lines: TimedLine[] = []
  let length = 0
  for (const line of args.sheet.lines) {
    const rhythm = lineRhythm({ line, beatsPerBar })
    if (rhythm.syllables.length === 0 && rhythm.chords.length === 0) continue
    lines.push({ line, start: length, rhythm })
    length += rhythm.steps
  }
  return { lines, length, beatsPerBar }
}

/** The line playing at `position`, and the step within it. */
export function lineAt(args: {
  timeline: Timeline
  position: number
}): { timed: TimedLine; step: number } | null {
  const timed = args.timeline.lines.find((t) => {
    return args.position >= t.start && args.position < t.start + t.rhythm.steps
  })
  if (!timed) return null
  return { timed, step: args.position - timed.start }
}

/** Where `lineId` starts in the song, or null if it takes no time. */
export function lineStart(args: {
  timeline: Timeline
  lineId: string
}): number | null {
  return (
    args.timeline.lines.find((t) => t.line.id === args.lineId)?.start ?? null
  )
}

/** A stretch of one line's 16ths, `from` (within the line) for `steps`. */
export type RowSegment = { timed: TimedLine; from: number; steps: number }

/**
 * The song's bars wrapped into rows of `barsPerRow`, for the Beats view. A
 * row isn't a line: a long line runs on into the next row, and a row may
 * hold the end of one line and the start of the next.
 */
export function beatRows(args: {
  timeline: Timeline
  barsPerRow: number
}): RowSegment[][] {
  const rowSteps = args.barsPerRow * stepsPerBar(args.timeline.beatsPerBar)
  const rows: RowSegment[][] = []
  let row: RowSegment[] = []
  let used = 0
  for (const timed of args.timeline.lines) {
    let from = 0
    while (from < timed.rhythm.steps) {
      const steps = Math.min(rowSteps - used, timed.rhythm.steps - from)
      row.push({ timed, from, steps })
      used += steps
      from += steps
      if (used === rowSteps) {
        rows.push(row)
        row = []
        used = 0
      }
    }
  }
  if (row.length > 0) rows.push(row)
  return rows
}

/** A position that has run past the end of the loop comes back round. */
export function wrapPosition(args: {
  position: number
  loop: Loop | null
}): number {
  const { position, loop } = args
  if (!loop || position < loop.to) return position
  const length = loop.to - loop.from
  if (length <= 0) return loop.from
  return loop.from + ((position - loop.from) % length)
}

/** The loop covering both positions, widened out to whole beats. */
export function loopBetween(args: { a: number; b: number }): Loop {
  const low = Math.min(args.a, args.b)
  const high = Math.max(args.a, args.b)
  const from = Math.floor(low / STEPS_PER_BEAT) * STEPS_PER_BEAT
  const to = Math.ceil((Math.floor(high) + 1) / STEPS_PER_BEAT) * STEPS_PER_BEAT
  return { from, to }
}

/** The step of whatever sits at a character column of a line: the syllable
 * or chord starting at or before it, so a click lands on what's under it. */
export function stepAtColumn(args: {
  rhythm: LineRhythm
  line: LyricLine
  column: number
}): number {
  const chordAt = new Map(args.line.chords.map((c) => [c.id, c.at]))
  const marks = [
    ...args.rhythm.syllables.map((s) => ({ at: s.start, step: s.step })),
    ...args.rhythm.chords.map((c) => ({
      at: chordAt.get(c.id) ?? 0,
      step: c.step,
    })),
  ]
    .filter((m) => m.at <= args.column)
    .sort((a, b) => a.at - b.at || a.step - b.step)
  return marks.at(-1)?.step ?? 0
}

/** The bar a position falls in, counting from 1. */
export function barAt(args: { position: number; beatsPerBar: number }): number {
  return Math.floor(args.position / stepsPerBar(args.beatsPerBar)) + 1
}

/** Where the bouncing ball lands: on a syllable as it's sung, or on the beat
 * in place during a long rest. `key` is the syllable it lands on, as
 * `lineId:start`. */
export type BallHit = { position: number; key: string }

/** A rest longer than this many 16ths gets a bounce on each beat. */
const LONG_REST = 6

export function syllableKey(args: { lineId: string; start: number }): string {
  return `${args.lineId}:${args.start}`
}

/** Every landing of the bouncing ball through the song, in order. */
export function ballHits(timeline: Timeline): BallHit[] {
  const sung: BallHit[] = []
  for (const { line, start, rhythm } of timeline.lines) {
    for (const syllable of rhythm.syllables) {
      const position = start + syllable.step
      // Syllables on one step are sung together; the ball lands on the first.
      if (sung.at(-1)?.position === position) continue
      sung.push({
        position,
        key: syllableKey({ lineId: line.id, start: syllable.start }),
      })
    }
  }
  const first = sung[0]
  if (!first) return []

  const hits: BallHit[] = []
  // Count in on the first syllable, then keep the beat through long rests.
  const rest = (args: { from: number; to: number; key: string }) => {
    if (args.to - args.from <= LONG_REST) return
    const firstBeat =
      Math.ceil((args.from + 1) / STEPS_PER_BEAT) * STEPS_PER_BEAT
    for (let p = firstBeat; p < args.to - 2; p += STEPS_PER_BEAT) {
      hits.push({ position: p, key: args.key })
    }
  }
  rest({ from: -1, to: first.position, key: first.key })
  for (const [i, hit] of sung.entries()) {
    hits.push(hit)
    const next = sung[i + 1]
    rest({
      from: hit.position,
      to: next?.position ?? timeline.length,
      key: hit.key,
    })
  }
  return hits
}

/** The ball between two landings at `position`: `t` runs 0→1 from `from` to
 * `to`. Before the first landing it waits on it; after the last it rests. */
export function ballAt(args: {
  hits: BallHit[]
  position: number
}): { from: BallHit; to: BallHit; t: number } | null {
  const { hits, position } = args
  const nextIndex = hits.findIndex((h) => h.position > position)
  const from = hits[nextIndex === -1 ? hits.length - 1 : nextIndex - 1]
  const to = hits[nextIndex]
  if (!from) return to ? { from: to, to, t: 0 } : null
  if (!to) return { from, to: from, t: 0 }
  return {
    from,
    to,
    t: (position - from.position) / (to.position - from.position),
  }
}
