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
// Strokes (guitar strums, down or up) sit on steps of their own; moving a
// syllable takes the chords and strums on its step along.
//
// Moving never passes: a syllable or chord that reaches the next one pushes
// it, and everything after it in the line, along with it, spaced as it was.
//
// A line lasts its own number of `bars`. The song sets how many beats are in
// a bar (`beatsPerBar`, e.g. 3 for 3/4); a beat is always four 16ths. Pushed
// past its end, or into the next line's pickup, a line grows, and the rest of
// the song moves along. The song's last line also loses empty bars at its
// end.
//
// A line can start early: a syllable or chord on a negative step is a pickup,
// sung up to a bar before the line starts — in the last bar of the line
// before — while it stays part of its own line's words. It stays after what
// that line ends with, so the two read in order. The song's first line has
// nothing before it, so it can't.

import { charAtStep, stepAtChar } from './chord-layout'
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

/** The lines that take time just before and after a line, if any. */
function neighbours(args: { sheet: LyricSheet; lineId: string }): {
  previous: LyricLine | null
  next: LyricLine | null
} {
  const { lines } = args.sheet
  const index = lines.findIndex((l) => l.id === args.lineId)
  if (index < 0) return { previous: null, next: null }
  return {
    previous: lines.slice(0, index).findLast(takesTime) ?? null,
    next: lines.slice(index + 1).find(takesTime) ?? null,
  }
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

/** A line fitted to what's in it. Anything pushed past its end, or into the
 * next line's pickup, adds bars, so the rest of the song moves along and the
 * two lines still read in order. The song's last line also loses the empty
 * bars at its end; other lines keep theirs. */
function fitBars(args: {
  sheet: LyricSheet
  line: LyricLine
  beatsPerBar: number
}): LyricLine {
  const { line } = args
  const { next } = neighbours({ sheet: args.sheet, lineId: line.id })
  const pickup = next ? rhythmIn({ ...args, line: next }) : null
  // How many 16ths a track needs: past its last step, and clear of where the
  // next line's pickup on the same track starts.
  const needs = (steps: number[], pickups: { step: number }[] = []) => {
    if (steps.length === 0) return 0
    return Math.max(...steps) + 1 - Math.min(0, ...pickups.map((p) => p.step))
  }
  const needed = Math.max(
    needs(
      line.timing.map((t) => t.step),
      pickup?.syllables,
    ),
    needs(
      line.chords.filter((c) => c.name.trim()).map((c) => c.step),
      pickup?.chords,
    ),
    needs(line.strokes.map((s) => s.step)),
  )
  const fits = Math.ceil(needed / stepsPerBar(args.beatsPerBar))
  const bars = clamp({
    value: next ? Math.max(line.bars, fits) : fits,
    min: 1,
    max: MAX_BARS,
  })
  return bars === line.bars ? line : { ...line, bars }
}

/** Each chord drawn over the syllable sung when it's played, so the Chords
 * view follows where the Beats view moved it. Chords whose letter already
 * plays on their step keep it. */
function anchorChords(args: {
  sheet: LyricSheet
  line: LyricLine
  beatsPerBar: number
}): LyricLine {
  const timing = rhythmIn(args)
  return {
    ...args.line,
    chords: args.line.chords.map((chord) => {
      if (!chord.name.trim()) return chord
      if (stepAtChar({ timing, at: chord.at }) === chord.step) return chord
      return { ...chord, at: charAtStep({ timing, step: chord.step }) }
    }),
  }
}

/** A line after a move: fitted to what's in it, and its chords over the
 * syllables they're played on. */
function settleMove(args: {
  sheet: LyricSheet
  line: LyricLine
  beatsPerBar: number
}): LyricLine {
  return anchorChords({ ...args, line: fitBars(args) })
}

/** What a move takes along: by syllable index, chord and strum step. */
type Moving = {
  syllable: (index: number) => boolean
  chord: (chord: TimedChord) => boolean
  stroke: (step: number) => boolean
}

/** One of a line's syllables, chords or strums, as a move sees it. */
type Piece = { step: number; isMoving: boolean; min: number }

/**
 * Where every piece lands when the moving ones go `delta` 16ths. Syllables
 * and chords can't pass the ones that stay: once one reaches the next, it
 * pushes everything from there on along with it, spaced as it was, so the
 * chords on a syllable stay on it. Strums don't push; a strum goes with its
 * syllable unless another strum is already where it lands.
 *
 * Tracks are syllables, chords and strums, each in its own order.
 */
function placePieces(args: {
  tracks: { pieces: Piece[]; pushes: boolean }[]
  delta: number
}): number[][] {
  const { tracks, delta } = args
  const sign = Math.sign(delta)
  const placed = tracks.map(({ pieces }) => {
    return pieces.map((p) => (p.isMoving ? p.step + delta : p.step))
  })
  if (delta === 0) return placed

  // How far the pieces in the way are pushed, and the step the push starts
  // at: going forward everything from there on goes, back everything up to
  // it.
  let push = 0
  let from = sign > 0 ? Infinity : -Infinity
  for (const [t, { pieces, pushes }] of tracks.entries()) {
    if (!pushes) continue
    const order = sign > 0 ? pieces.keys() : [...pieces.keys()].reverse()
    let lead: number | null = null
    for (const i of order) {
      const piece = pieces[i]
      const at = placed[t]?.[i]
      if (!piece || at === undefined) continue
      if (piece.isMoving) {
        lead =
          lead === null
            ? at
            : sign > 0
              ? Math.max(lead, at)
              : Math.min(lead, at)
        continue
      }
      if (lead === null) continue
      const needed = sign > 0 ? lead + 1 - piece.step : piece.step - (lead - 1)
      if (needed <= 0) continue
      push = Math.max(push, needed)
      from = sign > 0 ? Math.min(from, piece.step) : Math.max(from, piece.step)
    }
  }

  for (const [t, { pieces }] of tracks.entries()) {
    // Pieces on the far side of the moving ones in their own order stay.
    const firstMoving = pieces.findIndex((p) => p.isMoving)
    const lastMoving = pieces.findLastIndex((p) => p.isMoving)
    for (const [i, piece] of pieces.entries()) {
      if (piece.isMoving || push === 0) continue
      const isAhead =
        sign > 0
          ? piece.step >= from && (firstMoving < 0 || i > firstMoving)
          : piece.step <= from && (lastMoving < 0 || i < lastMoving)
      const row = placed[t]
      if (isAhead && row) row[i] = piece.step + sign * push
    }
  }

  // A moving strum stays put rather than land on another.
  for (const [t, { pieces, pushes }] of tracks.entries()) {
    if (pushes) continue
    const row = placed[t]
    if (!row) continue
    for (const [i, piece] of pieces.entries()) {
      if (!piece.isMoving) continue
      const at = row[i]
      const isTaken = row.some((other, j) => j !== i && other === at)
      if (isTaken || (at ?? 0) < piece.min) row[i] = piece.step
    }
  }
  return placed
}

/** Moves a line's syllables, chords and strums that `moving` picks by
 * `delta` 16ths, pushing what's in the way, as far as everything fits. The
 * song's last line grows to fit; others stop at their end. */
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
  // A pickup stays after what the line before ends with, so the two read in
  // order.
  const { previous } = neighbours({ sheet: args.sheet, lineId: line.id })
  const before = previous
    ? rhythmIn({ ...args, line: previous })
    : { syllables: [], chords: [], steps: 0 }
  const after = (items: { step: number }[]) => {
    const end = items.at(-1)
    return end ? Math.max(first, end.step - before.steps + 1) : first
  }
  // Pushed past its end, a line grows: the rest of the song moves along.
  const last = MAX_BARS * stepsPerBar(args.beatsPerBar) - 1
  const strokes = line.strokes.toSorted((a, b) => a.step - b.step)
  const tracks = [
    {
      pushes: true,
      pieces: rhythm.syllables.map((s, i) => ({
        step: s.step,
        isMoving: moving.syllable(i),
        min: after(before.syllables),
      })),
    },
    {
      pushes: true,
      pieces: rhythm.chords.map((c) => ({
        step: c.step,
        isMoving: moving.chord(c),
        min: after(before.chords),
      })),
    },
    {
      pushes: false,
      pieces: strokes.map((s) => ({
        step: s.step,
        isMoving: moving.stroke(s.step),
        min: 0,
      })),
    },
  ]

  // Each time something would leave the line, move that much less.
  let delta = args.delta
  let placed = placePieces({ tracks, delta })
  while (delta !== 0) {
    let over = 0
    for (const [t, { pieces }] of tracks.entries()) {
      for (const [i, piece] of pieces.entries()) {
        const at = placed[t]?.[i] ?? piece.step
        // Only what moves is held to the line; the rest is where it was.
        if (at === piece.step) continue
        over = Math.max(over, delta > 0 ? at - last : piece.min - at)
      }
    }
    if (over <= 0) break
    delta -= Math.sign(delta) * Math.min(Math.abs(delta), over)
    placed = placePieces({ tracks, delta })
  }
  if (delta === 0) return line

  const [syllableSteps = [], chordSteps = [], strokeSteps = []] = placed
  const chordStepById = new Map(
    rhythm.chords.map((c, i) => [c.id, chordSteps[i] ?? c.step]),
  )
  return {
    ...line,
    timing: pinnedTiming(
      rhythm.syllables.map((s, i) => ({
        ...s,
        step: syllableSteps[i] ?? s.step,
      })),
    ),
    chords: line.chords.map((c) => ({
      ...c,
      step: chordStepById.get(c.id) ?? c.step,
    })),
    strokes: strokes.map((s, i) => ({ ...s, step: strokeSteps[i] ?? s.step })),
  }
}

/**
 * Moves the syllable starting at `start` to `step`, with the chords and
 * strums placed on its step: they were placed together, so they go
 * together. What it reaches is pushed along; with `ripple` everything after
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
      return settleMove({
        ...args,
        line: moveTogether({
          ...args,
          line,
          rhythm,
          moving,
          delta: args.step - from,
        }),
      })
    },
  })
}

/** Plays a chord at `step`, pushing the chords it reaches (and what's on
 * their steps) along. With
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
      return settleMove({
        ...args,
        line: moveTogether({
          ...args,
          line,
          rhythm,
          moving,
          delta: args.step - from,
        }),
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
      return fitBars({
        sheet: args.sheet,
        beatsPerBar: args.beatsPerBar,
        line: { ...line, strokes: strokes.sort((a, b) => a.step - b.step) },
      })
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
