// The Rhythm view of a lyric sheet: each line's syllables and chords placed in
// time, on a grid of 16th notes.
//
// Syllables come from the line's text: words break at spaces, and inside a
// word at the line's `splits`. A syllable is placed in time by a `timing`
// entry anchored to its first letter; syllables without one are spread evenly
// between the placed ones, so a line is never empty. Steps never go
// backwards, so the words always read in order; two may share a step.
//
// A chord is played at its own `step`; the Chords view draws it over the
// syllable sung then (`chord-layout.ts`), so this is the one source of truth.
//
// Strokes (guitar strums, down or up) sit on steps of their own and don't
// follow the words.
//
// A line lasts its own number of `bars`. The song sets how many beats are in
// a bar (`beatsPerBar`, e.g. 3 for 3/4); a beat is always four 16ths.
//
// A line can start early: a syllable or chord on a negative step is a pickup,
// sung up to a bar before the line starts — in the last bar of the line
// before — while it stays part of its own line's words. The song's first line
// has nothing before it, so it can't.

import type { LyricLine, LyricSheet, StrokeDirection } from './lyrics'

/** Whether a line takes any time: it has words or a named chord. Blank lines
 * between verses don't. */
export function takesTime(line: LyricLine): boolean {
  return /\S/.test(line.text) || line.chords.some((c) => c.name.trim())
}

/** The earliest step a line's syllables and chords may sit on: a bar early,
 * as a pickup, unless nothing is played before it. */
function minStep(args: { beatsPerBar: number; canPickUp: boolean }): number {
  return args.canPickUp ? -stepsPerBar(args.beatsPerBar) : 0
}

/** Whether a line has one before it to pick up in. */
function canPickUp(args: { sheet: LyricSheet; lineId: string }): boolean {
  const index = args.sheet.lines.findIndex((l) => l.id === args.lineId)
  return args.sheet.lines.slice(0, Math.max(0, index)).some(takesTime)
}

export const STEPS_PER_BEAT = 4
export const DEFAULT_BEATS_PER_BAR = 4
export const MAX_BARS = 16

/** How many 16ths a bar lasts. */
export function stepsPerBar(beatsPerBar: number): number {
  return beatsPerBar * STEPS_PER_BEAT
}

/** How many 16ths a line lasts. */
export function lineSteps(args: {
  line: Pick<LyricLine, 'bars'>
  beatsPerBar: number
}): number {
  return args.line.bars * stepsPerBar(args.beatsPerBar)
}

const COUNTS = ['', 'e', '&', 'a']

type Syllable = {
  /** Index of its first letter in the line's text. */
  start: number
  text: string
  /** It's the start of a word rather than a piece split off one. */
  isWordStart: boolean
  /** The next syllable is the rest of the same word. */
  continues: boolean
  step: number
}

type TimedChord = { id: string; name: string; step: number }

export type LineRhythm = {
  syllables: Syllable[]
  chords: TimedChord[]
  /** How many 16ths the line lasts. */
  steps: number
}

function clamp(args: { value: number; min: number; max: number }) {
  return Math.min(args.max, Math.max(args.min, args.value))
}

/** How a step is counted, e.g. `2&`, and which bar it's in. */
export function countAt(args: { step: number; beatsPerBar: number }): {
  count: string
  bar: number
} {
  const { step, beatsPerBar } = args
  const beats = Math.floor(step / STEPS_PER_BEAT)
  const beat = (((beats % beatsPerBar) + beatsPerBar) % beatsPerBar) + 1
  return {
    count: `${beat}${COUNTS[((step % STEPS_PER_BEAT) + STEPS_PER_BEAT) % STEPS_PER_BEAT] ?? ''}`,
    bar: Math.floor(step / stepsPerBar(beatsPerBar)) + 1,
  }
}

/** A split can only sit between two letters of one word. */
function isInsideWord(args: { text: string; at: number }): boolean {
  const before = args.text[args.at - 1]
  const after = args.text[args.at]
  return Boolean(before && after && /\S/.test(before) && /\S/.test(after))
}

function syllablePieces(
  line: LyricLine,
): Omit<Syllable, 'step' | 'continues'>[] {
  const splits = new Set(
    line.splits.filter((at) => isInsideWord({ text: line.text, at })),
  )
  const pieces: Omit<Syllable, 'step' | 'continues'>[] = []
  for (const word of line.text.matchAll(/\S+/g)) {
    let start = word.index
    for (let i = 1; i < word[0].length; i++) {
      const at = word.index + i
      if (!splits.has(at)) continue
      pieces.push({
        start,
        text: line.text.slice(start, at),
        isWordStart: start === word.index,
      })
      start = at
    }
    pieces.push({
      start,
      text: line.text.slice(start, word.index + word[0].length),
      isWordStart: start === word.index,
    })
  }
  return pieces
}

/** Steps for syllables between two placed ones (or the line's ends). */
function spread(args: {
  count: number
  from: number | null
  to: number
  min: number
}): number[] {
  const { count, from, to } = args
  // At the start of the line a run starts on the 1, or as early as it may
  // when it leads into a pickup.
  const base = to < 0 ? args.min : 0
  return Array.from({ length: count }, (_, k) => {
    // After a placed syllable the run starts one slot later.
    return from === null
      ? base + Math.floor(((to - base) * k) / count)
      : from + Math.floor(((to - from) * (k + 1)) / (count + 1))
  })
}

/** The line's syllables and chords, each placed in time. Without
 * `canPickUp` (the song's first line) none start before the line does. */
export function lineRhythm(args: {
  line: LyricLine
  beatsPerBar: number
  canPickUp?: boolean
}): LineRhythm {
  const { line } = args
  const length = lineSteps(args)
  const min = minStep({
    beatsPerBar: args.beatsPerBar,
    canPickUp: args.canPickUp ?? true,
  })
  const pieces = syllablePieces(line)
  const placed = new Map(line.timing.map((t) => [t.at, t.step]))
  const steps: (number | null)[] = pieces.map(
    (p) => placed.get(p.start) ?? null,
  )

  // Fill each run of unplaced syllables between its placed neighbours.
  let i = 0
  while (i < steps.length) {
    if (steps[i] !== null) {
      i++
      continue
    }
    let j = i
    while (j < steps.length && steps[j] === null) j++
    const from = i > 0 ? (steps[i - 1] ?? null) : null
    const to = j < steps.length ? (steps[j] ?? length) : length
    for (const [k, step] of spread({ count: j - i, from, to, min }).entries()) {
      steps[i + k] = step
    }
    i = j
  }

  // Never backwards, and always on the grid.
  let last = min
  const syllables = pieces.map((piece, index) => {
    const step = clamp({
      value: steps[index] ?? 0,
      min: last,
      max: length - 1,
    })
    last = step
    const next = pieces[index + 1]
    return { ...piece, step, continues: Boolean(next && !next.isWordStart) }
  })

  // A line made shorter keeps its chords on its last 16th.
  const chords = line.chords
    .filter((chord) => chord.name.trim())
    .map((chord) => ({
      id: chord.id,
      name: chord.name,
      step: clamp({ value: chord.step, min, max: length - 1 }),
    }))
    .sort((a, b) => a.step - b.step)
  return { syllables, chords, steps: length }
}

/** A line's rhythm where it sits in the sheet. */
function rhythmIn(args: {
  sheet: LyricSheet
  line: LyricLine
  beatsPerBar: number
}): LineRhythm {
  return lineRhythm({
    line: args.line,
    beatsPerBar: args.beatsPerBar,
    canPickUp: canPickUp({ sheet: args.sheet, lineId: args.line.id }),
  })
}

function updateLine(args: {
  sheet: LyricSheet
  lineId: string
  update: (line: LyricLine) => LyricLine
}): LyricSheet {
  return {
    lines: args.sheet.lines.map((line) => {
      return line.id === args.lineId ? args.update(line) : line
    }),
  }
}

/** Every syllable's current step, written down so moving one leaves the rest
 * where they are shown. */
export function pinnedTiming(syllables: Syllable[]): LyricLine['timing'] {
  return syllables.map((s) => ({ at: s.start, step: s.step }))
}

/** What a move takes along: by syllable index, chord id and strum step. */
type Moving = {
  syllable: (index: number) => boolean
  chord: (chord: TimedChord) => boolean
  stroke: (step: number) => boolean
}

/**
 * How far things can move together by `delta` without passing what stays —
 * syllables may share a step, chords and strums may not — or leaving the
 * line. Clamped towards 0.
 */
function allowedDelta(args: {
  delta: number
  lists: { steps: number[]; moving: boolean[]; gap: number; min: number }[]
  last: number
}): number {
  let lo = -Infinity
  let hi = Infinity
  for (const { steps, moving, gap, min } of args.lists) {
    for (const [i, step] of steps.entries()) {
      if (!moving[i]) continue
      lo = Math.max(lo, min - step)
      hi = Math.min(hi, args.last - step)
      const before = steps[i - 1]
      const after = steps[i + 1]
      if (before !== undefined && !moving[i - 1]) {
        lo = Math.max(lo, before + gap - step)
      }
      if (after !== undefined && !moving[i + 1]) {
        hi = Math.min(hi, after - gap - step)
      }
    }
  }
  if (lo > hi) return 0
  return clamp({
    value: args.delta,
    min: Math.min(0, lo),
    max: Math.max(0, hi),
  })
}

/** Moves a line's syllables, chords and strums that `moving` picks by
 * `delta` 16ths together, as far as they can all go. */
function moveTogether(args: {
  sheet: LyricSheet
  line: LyricLine
  beatsPerBar: number
  rhythm: LineRhythm
  moving: Moving
  delta: number
}): LyricLine {
  const { line, rhythm, moving } = args
  const first = minStep({
    beatsPerBar: args.beatsPerBar,
    canPickUp: canPickUp({ sheet: args.sheet, lineId: line.id }),
  })
  const syllablesMoving = rhythm.syllables.map((_, i) => moving.syllable(i))
  const chordsMoving = rhythm.chords.map((c) => moving.chord(c))
  const strokesMoving = line.strokes.map((s) => moving.stroke(s.step))
  const delta = allowedDelta({
    delta: args.delta,
    last: rhythm.steps - 1,
    lists: [
      {
        steps: rhythm.syllables.map((s) => s.step),
        moving: syllablesMoving,
        gap: 0,
        min: first,
      },
      {
        steps: rhythm.chords.map((c) => c.step),
        moving: chordsMoving,
        gap: 1,
        min: first,
      },
      {
        steps: line.strokes.map((s) => s.step),
        moving: strokesMoving,
        gap: 1,
        min: 0,
      },
    ],
  })
  if (delta === 0) return line
  const chordSteps = new Map(
    rhythm.chords.map((c, i) => {
      return [c.id, chordsMoving[i] ? c.step + delta : c.step]
    }),
  )
  return {
    ...line,
    timing: pinnedTiming(
      rhythm.syllables.map((s, i) => {
        return syllablesMoving[i] ? { ...s, step: s.step + delta } : s
      }),
    ),
    chords: line.chords.map((c) => ({
      ...c,
      step: chordSteps.get(c.id) ?? c.step,
    })),
    strokes: line.strokes.map((s, i) => {
      return strokesMoving[i] ? { ...s, step: s.step + delta } : s
    }),
  }
}

/**
 * Moves the syllable starting at `start` to `step`, with the chords and
 * strums placed on its step: they were placed together, so they go
 * together. Alone it stops at its neighbours; with `ripple` everything after
 * it in the line — syllables, chords and strums — moves by the same amount.
 */
export function moveSyllable(args: {
  sheet: LyricSheet
  lineId: string
  beatsPerBar: number
  start: number
  step: number
  ripple: boolean
}): LyricSheet {
  return updateLine({
    sheet: args.sheet,
    lineId: args.lineId,
    update: (line) => {
      const rhythm = rhythmIn({
        sheet: args.sheet,
        line,
        beatsPerBar: args.beatsPerBar,
      })
      const index = rhythm.syllables.findIndex((s) => s.start === args.start)
      const syllable = rhythm.syllables[index]
      if (!syllable) return line
      const from = syllable.step
      const moving: Moving = args.ripple
        ? {
            syllable: (i) => i >= index,
            chord: (c) => c.step >= from,
            stroke: (step) => step >= from,
          }
        : {
            syllable: (i) => i === index,
            chord: (c) => c.step === from,
            stroke: (step) => step === from,
          }
      return moveTogether({
        ...args,
        line,
        rhythm,
        moving,
        delta: args.step - from,
      })
    },
  })
}

/** Plays a chord at `step`, between the chords before and after it. With
 * `ripple`, everything from its step on in the line — syllables, chords and
 * strums — moves with it. */
export function moveChord(args: {
  sheet: LyricSheet
  lineId: string
  beatsPerBar: number
  chordId: string
  step: number
  ripple?: boolean
}): LyricSheet {
  return updateLine({
    sheet: args.sheet,
    lineId: args.lineId,
    update: (line) => {
      const rhythm = rhythmIn({
        sheet: args.sheet,
        line,
        beatsPerBar: args.beatsPerBar,
      })
      const chord = rhythm.chords.find((c) => c.id === args.chordId)
      if (!chord) return line
      const from = chord.step
      const moving: Moving = args.ripple
        ? {
            syllable: (i) => (rhythm.syllables[i]?.step ?? -Infinity) >= from,
            chord: (c) => c.step >= from,
            stroke: (step) => step >= from,
          }
        : {
            syllable: () => false,
            chord: (c) => c.id === args.chordId,
            stroke: () => false,
          }
      return moveTogether({
        ...args,
        line,
        rhythm,
        moving,
        delta: args.step - from,
      })
    },
  })
}

/**
 * Splits a word before the letter at `at`. The new piece lands halfway to the
 * next syllable. Does nothing unless `at` is inside a word.
 */
export function splitSyllable(args: {
  sheet: LyricSheet
  lineId: string
  beatsPerBar: number
  at: number
}): LyricSheet {
  return updateLine({
    sheet: args.sheet,
    lineId: args.lineId,
    update: (line) => {
      if (!isInsideWord({ text: line.text, at: args.at })) return line
      if (line.splits.includes(args.at)) return line
      const { syllables, steps } = rhythmIn({
        sheet: args.sheet,
        line,
        beatsPerBar: args.beatsPerBar,
      })
      const index = syllables.findLastIndex((s) => s.start < args.at)
      const syllable = syllables[index]
      if (!syllable) return line
      const next = syllables[index + 1]?.step ?? steps
      const step = Math.min(
        steps - 1,
        syllable.step + Math.max(1, Math.floor((next - syllable.step) / 2)),
      )
      const timing = pinnedTiming(syllables)
      timing.splice(index + 1, 0, { at: args.at, step })
      return {
        ...line,
        splits: [...line.splits, args.at].sort((a, b) => a - b),
        timing,
      }
    },
  })
}

/** Joins the piece starting at `start` back onto the one before it, if it
 * was split off a word. */
export function joinSyllable(args: {
  sheet: LyricSheet
  lineId: string
  beatsPerBar: number
  start: number
}): LyricSheet {
  return updateLine({
    sheet: args.sheet,
    lineId: args.lineId,
    update: (line) => {
      if (!line.splits.includes(args.start)) return line
      const { syllables } = rhythmIn({
        sheet: args.sheet,
        line,
        beatsPerBar: args.beatsPerBar,
      })
      return {
        ...line,
        splits: line.splits.filter((at) => at !== args.start),
        timing: pinnedTiming(syllables).filter((t) => t.at !== args.start),
      }
    },
  })
}

/** Down, then up, then none: what clicking a stroke's step turns it into. */
export function nextStroke(
  direction: StrokeDirection | null,
): StrokeDirection | null {
  if (direction === null) return 'down'
  if (direction === 'down') return 'up'
  return null
}

/** Strums the line at `step`, or with `null` clears that step. */
export function setStroke(args: {
  sheet: LyricSheet
  lineId: string
  beatsPerBar: number
  step: number
  direction: StrokeDirection | null
}): LyricSheet {
  const { step, direction } = args
  const line = args.sheet.lines.find((l) => l.id === args.lineId)
  if (
    !line ||
    step < 0 ||
    step >= lineSteps({ line, beatsPerBar: args.beatsPerBar })
  )
    return args.sheet
  return updateLine({
    sheet: args.sheet,
    lineId: args.lineId,
    update: (line) => {
      const strokes = line.strokes.filter((s) => s.step !== step)
      if (direction) strokes.push({ step, direction })
      return { ...line, strokes: strokes.sort((a, b) => a.step - b.step) }
    },
  })
}

/** Adds an empty bar to a line before bar `at` (0 = its start, `bars` = its
 * end), to move things into. What comes after it moves along a bar. */
export function addBar(args: {
  sheet: LyricSheet
  lineId: string
  beatsPerBar: number
  at: number
}): LyricSheet {
  const size = stepsPerBar(args.beatsPerBar)
  const from = args.at * size
  const along = (step: number) => (step >= from ? step + size : step)
  return updateLine({
    sheet: args.sheet,
    lineId: args.lineId,
    update: (line) => {
      if (line.bars >= MAX_BARS || args.at < 0 || args.at > line.bars) {
        return line
      }
      // Pin the syllables first, so the spread ones stay where they are
      // rather than stretching into the new bar.
      const { syllables } = rhythmIn({
        sheet: args.sheet,
        line,
        beatsPerBar: args.beatsPerBar,
      })
      return {
        ...line,
        bars: line.bars + 1,
        timing: pinnedTiming(syllables).map((t) => ({
          ...t,
          step: along(t.step),
        })),
        chords: line.chords.map((c) => ({ ...c, step: along(c.step) })),
        strokes: line.strokes.map((s) => ({ ...s, step: along(s.step) })),
      }
    },
  })
}

/** Whether bar `bar` of a line (0 = its first) has nothing of the line's
 * own in it: no syllable, chord or strum. */
export function isBarEmpty(args: {
  sheet: LyricSheet
  lineId: string
  beatsPerBar: number
  bar: number
}): boolean {
  const line = args.sheet.lines.find((l) => l.id === args.lineId)
  if (!line) return false
  const size = stepsPerBar(args.beatsPerBar)
  const inBar = (step: number) => Math.floor(step / size) === args.bar
  const { syllables, chords } = rhythmIn({
    sheet: args.sheet,
    line,
    beatsPerBar: args.beatsPerBar,
  })
  return (
    !syllables.some((s) => inBar(s.step)) &&
    !chords.some((c) => inBar(c.step)) &&
    !line.strokes.some((s) => inBar(s.step))
  )
}

/** Removes an empty bar from a line (0 = its first); what comes after it in
 * the line moves back a bar. A line keeps at least one bar. */
export function removeBar(args: {
  sheet: LyricSheet
  lineId: string
  beatsPerBar: number
  bar: number
}): LyricSheet {
  if (!isBarEmpty(args)) return args.sheet
  const size = stepsPerBar(args.beatsPerBar)
  const after = (args.bar + 1) * size
  const back = (step: number) => (step >= after ? step - size : step)
  return updateLine({
    sheet: args.sheet,
    lineId: args.lineId,
    update: (line) => {
      if (line.bars <= 1 || args.bar >= line.bars) return line
      // Pin the syllables first, so the spread ones keep their place.
      const { syllables } = rhythmIn({
        sheet: args.sheet,
        line,
        beatsPerBar: args.beatsPerBar,
      })
      return {
        ...line,
        bars: line.bars - 1,
        timing: pinnedTiming(syllables).map((t) => ({
          ...t,
          step: back(t.step),
        })),
        chords: line.chords.map((c) => ({ ...c, step: back(c.step) })),
        strokes: line.strokes.map((s) => ({ ...s, step: back(s.step) })),
      }
    },
  })
}
