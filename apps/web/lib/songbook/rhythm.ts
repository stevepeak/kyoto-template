// The Rhythm view of a lyric sheet: each line's syllables and chords placed in
// time, on a grid of 16th notes.
//
// Syllables come from the line's text: words break at spaces, and inside a
// word at the line's `splits`. A syllable is placed in time by a `timing`
// entry anchored to its first letter; syllables without one are spread evenly
// between the placed ones, so a line is never empty. Steps never go
// backwards, so the words always read in order; two may share a step.
//
// A chord is played at its own `step`, or with the syllable under it.
//
// Strokes (guitar strums, down or up) sit on steps of their own and don't
// follow the words.
//
// A line lasts its own number of `bars`. The song sets how many beats are in
// a bar (`beatsPerBar`, e.g. 3 for 3/4); a beat is always four 16ths.

import type { LyricLine, LyricSheet, StrokeDirection } from './lyrics'

export const STEPS_PER_BEAT = 4
export const DEFAULT_BEATS_PER_BAR = 4
export const MAX_BARS = 16

/** How many 16ths a bar lasts. */
export function stepsPerBar(beatsPerBar: number): number {
  return beatsPerBar * STEPS_PER_BEAT
}

/** How many 16ths a line lasts. */
function lineSteps(args: {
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
  const beat = (Math.floor(step / STEPS_PER_BEAT) % beatsPerBar) + 1
  return {
    count: `${beat}${COUNTS[step % STEPS_PER_BEAT] ?? ''}`,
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
}): number[] {
  const { count, from, to } = args
  return Array.from({ length: count }, (_, k) => {
    // After a placed syllable the run starts one slot later; at the start of
    // the line it starts on the 1.
    return from === null
      ? Math.floor((to * k) / count)
      : from + Math.floor(((to - from) * (k + 1)) / (count + 1))
  })
}

/** The line's syllables and chords, each placed in time. */
export function lineRhythm(args: {
  line: LyricLine
  beatsPerBar: number
}): LineRhythm {
  const { line } = args
  const length = lineSteps(args)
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
    for (const [k, step] of spread({ count: j - i, from, to }).entries()) {
      steps[i + k] = step
    }
    i = j
  }

  // Never backwards, and always on the grid.
  let last = 0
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

  const chords = [...line.chords]
    .filter((chord) => chord.name.trim())
    .sort((a, b) => a.at - b.at)
    .map((chord) => {
      const under = syllables.findLast((s) => s.start <= chord.at)
      return {
        id: chord.id,
        name: chord.name,
        step: clamp({
          value: chord.step ?? under?.step ?? 0,
          min: 0,
          max: length - 1,
        }),
      }
    })
  return { syllables, chords, steps: length }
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
function pinnedTiming(syllables: Syllable[]): LyricLine['timing'] {
  return syllables.map((s) => ({ at: s.start, step: s.step }))
}

/**
 * Moves the syllable starting at `start` to `step`. Alone it stops at its
 * neighbours; with `ripple` the rest of the line moves by the same amount.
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
      const { syllables, steps } = lineRhythm({
        line,
        beatsPerBar: args.beatsPerBar,
      })
      const index = syllables.findIndex((s) => s.start === args.start)
      const syllable = syllables[index]
      if (!syllable) return line

      const min = syllables[index - 1]?.step ?? 0
      let moved: Syllable[]
      if (args.ripple) {
        const lastStep = syllables.at(-1)?.step ?? 0
        const delta = clamp({
          value: args.step - syllable.step,
          min: min - syllable.step,
          max: steps - 1 - lastStep,
        })
        moved = syllables.map((s, i) => {
          return i >= index ? { ...s, step: s.step + delta } : s
        })
      } else {
        const max = syllables[index + 1]?.step ?? steps - 1
        const step = clamp({ value: args.step, min, max })
        moved = syllables.map((s, i) => (i === index ? { ...s, step } : s))
      }
      return { ...line, timing: pinnedTiming(moved) }
    },
  })
}

/** Plays a chord at `step`, between the chords before and after it. */
export function moveChord(args: {
  sheet: LyricSheet
  lineId: string
  beatsPerBar: number
  chordId: string
  step: number
}): LyricSheet {
  return updateLine({
    sheet: args.sheet,
    lineId: args.lineId,
    update: (line) => {
      const { chords, steps } = lineRhythm({
        line,
        beatsPerBar: args.beatsPerBar,
      })
      const index = chords.findIndex((c) => c.id === args.chordId)
      if (index === -1) return line
      const min = (chords[index - 1]?.step ?? -1) + 1
      const max = (chords[index + 1]?.step ?? steps) - 1
      const step = clamp({ value: args.step, min, max: Math.max(min, max) })
      return {
        ...line,
        chords: line.chords.map((c) => {
          return c.id === args.chordId ? { ...c, step } : c
        }),
      }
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
      const { syllables, steps } = lineRhythm({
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
      const { syllables } = lineRhythm({ line, beatsPerBar: args.beatsPerBar })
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

/** Adds an empty bar to the end of the line, to move things into. The rest
 * of the song moves along a bar. */
export function addBar(args: {
  sheet: LyricSheet
  lineId: string
  beatsPerBar: number
}): LyricSheet {
  return updateLine({
    sheet: args.sheet,
    lineId: args.lineId,
    update: (line) => {
      if (line.bars >= MAX_BARS) return line
      // Pin the syllables first, so the spread ones stay where they are
      // rather than stretching into the new bar.
      return {
        ...line,
        timing: pinnedTiming(
          lineRhythm({ line, beatsPerBar: args.beatsPerBar }).syllables,
        ),
        bars: line.bars + 1,
      }
    },
  })
}

/** Removes the line's last bar. Its strums go; syllables and chords in it
 * move back onto the line's last 16th. */
export function removeBar(args: {
  sheet: LyricSheet
  lineId: string
  beatsPerBar: number
}): LyricSheet {
  return updateLine({
    sheet: args.sheet,
    lineId: args.lineId,
    update: (line) => {
      if (line.bars <= 1) return line
      const shorter = { ...line, bars: line.bars - 1 }
      const { syllables, chords } = lineRhythm({
        line: shorter,
        beatsPerBar: args.beatsPerBar,
      })
      const stepOf = new Map(chords.map((c) => [c.id, c.step]))
      const steps = lineSteps({ line: shorter, beatsPerBar: args.beatsPerBar })
      return {
        ...shorter,
        timing: pinnedTiming(syllables),
        // Chords played with their syllable keep doing so.
        chords: line.chords.map((c) => {
          return c.step === null ? c : { ...c, step: stepOf.get(c.id) ?? null }
        }),
        strokes: line.strokes.filter((s) => s.step < steps),
      }
    },
  })
}
