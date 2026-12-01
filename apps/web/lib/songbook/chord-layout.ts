// Where chords are drawn over the words.
//
// A chord is drawn over the character it was placed on in the Chords view
// (its `at`), not worked out from when it's played. Moving it in the Beats
// view (`step`) puts it over the syllable sung then (`charAtStep`). The line is spread out so chords never touch:
// each starts at least `CHORD_GAP` spaces after the one before it ends. Where
// a chord has to move right, the words open up under it so it stays on its
// letter — with dashes inside a word ("Wa-he") or spaces between words.
//
// `stepAtChar` guesses when a chord newly placed on a letter is played: when
// that letter is sung. The Beats view can then move it.

import type { LyricLine } from './lyrics'
import type { LineRhythm } from './rhythm'

/** Spaces between one chord's end and the next one's start. One reads as
 * touching once chords are drawn as chips, so it takes two. */
const CHORD_GAP = 2

/** On a line without words, how many 16ths one column stands for. */
const STEPS_PER_COLUMN = 2

type Timing = Pick<LineRhythm, 'syllables' | 'steps'>
type Syllable = LineRhythm['syllables'][number]

/** How many columns a syllable spans: its letters, and the space after it
 * unless the word goes on. */
function syllableWidth(syllable: Syllable): number {
  return syllable.text.length + (syllable.continues ? 0 : 1)
}

/** When a chord placed over character `at` is first played: when that
 * letter's syllable is sung, or past its letters, while it's held. */
export function stepAtChar(args: { timing: Timing; at: number }): number {
  const { syllables, steps } = args.timing
  const last = steps - 1
  if (syllables.length === 0) {
    return Math.min(last, args.at * STEPS_PER_COLUMN)
  }
  const index = Math.max(
    0,
    syllables.findLastIndex((s) => s.start <= args.at),
  )
  const syllable = syllables[index]
  if (!syllable) return 0
  const end = syllables[index + 1]?.step ?? steps
  const span = Math.max(1, end - syllable.step)
  const width = syllableWidth(syllable)
  const offset = args.at - syllable.start
  // Its letters are sung with it; past them, it's played while it's held —
  // halfway to the next syllable, kept within it.
  if (width < 2 || offset < width - 1) return syllable.step
  const later = Math.max(1, Math.min(span - 1, Math.ceil(span / 2)))
  return Math.min(last, syllable.step + later)
}

/** The character a chord played on `step` is drawn over, the other way from
 * `stepAtChar`: the first letter of the syllable sung then, or, while one is
 * held, the space after it. */
export function charAtStep(args: { timing: Timing; step: number }): number {
  const { syllables } = args.timing
  if (syllables.length === 0) {
    return Math.max(0, Math.floor(args.step / STEPS_PER_COLUMN))
  }
  const on = syllables.find((s) => s.step === args.step)
  if (on) return on.start
  const held = syllables.findLast((s) => s.step < args.step)
  if (!held) return syllables[0]?.start ?? 0
  return held.start + syllableWidth(held) - 1
}

/** A chord to lay out, by its id, the character it's drawn over and its
 * label. */
type PlacedChord = { id: string; at: number; name: string }

export type Spread = {
  /** The lyric with its fillers, as it's shown. */
  text: string
  /** Each run of `text`, and whether it's a filler the lyric doesn't have. */
  runs: { text: string; isFiller: boolean }[]
  /** Where each chord is shown, by id. */
  chordColumns: Map<string, number>
  /** The shown column of each lyric character, and of its end. */
  columns: number[]
}

/** Lays out chords at least `CHORD_GAP` spaces apart, in the order given
 * where they share a character, opening up the lyric under any that had to
 * move. */
export function spreadLine(args: {
  text: string
  chords: PlacedChord[]
}): Spread {
  const { text } = args
  const chords = args.chords.toSorted((a, b) => a.at - b.at)
  // How many fillers go before each lyric character.
  const fillers = new Map<number, number>()
  const chordColumns = new Map<string, number>()
  let shift = 0
  let end = -1 // The column after the last chord placed; none yet.
  let anchor = -1 // The character the last chord was placed over.
  for (const chord of chords) {
    // Chords sharing a character take the ones after it.
    anchor = Math.max(chord.at, anchor + 1)
    const want = anchor + shift
    const column = end < 0 ? want : Math.max(want, end + CHORD_GAP)
    const gap = column - want
    // Past the words there's no lyric to open up; the chord just moves.
    if (gap > 0 && anchor < text.length) {
      fillers.set(anchor, (fillers.get(anchor) ?? 0) + gap)
      shift += gap
    }
    chordColumns.set(chord.id, column)
    end = column + chord.name.length
  }

  const runs: Spread['runs'] = []
  const columns: number[] = []
  let shown = ''
  for (let i = 0; i <= text.length; i++) {
    const count = fillers.get(i) ?? 0
    if (count > 0) {
      const isInWord = /\S/.test(text[i - 1] ?? '') && /\S/.test(text[i] ?? '')
      const filler = (isInWord ? '-' : ' ').repeat(count)
      runs.push({ text: filler, isFiller: true })
      shown += filler
    }
    columns.push(shown.length)
    const char = text[i]
    if (char === undefined) break
    const last = runs.at(-1)
    if (last && !last.isFiller) last.text += char
    else runs.push({ text: char, isFiller: false })
    shown += char
  }
  return { text: shown, runs, chordColumns, columns }
}

/**
 * A line's chords drawn over the letters they were placed on, spread out so
 * none touch. `chordName` is the label shown (e.g. the capo shape); chords
 * still waiting for a name are laid out too, for the editor. Chords on one
 * letter keep the order they're played in.
 */
export function layoutLine(args: {
  line: LyricLine
  chordName?: (name: string) => string
}): Spread {
  const chords = args.line.chords
    .toSorted((a, b) => a.at - b.at || a.step - b.step)
    .map((chord) => ({
      id: chord.id,
      at: chord.at,
      name: args.chordName?.(chord.name) ?? chord.name,
    }))
  return spreadLine({ text: args.line.text, chords })
}

/** The lyric character under a shown column: where a chord dropped there
 * sits. Past the words, columns map one to one. */
export function columnToAt(args: { spread: Spread; column: number }): number {
  const { columns } = args.spread
  const end = columns.at(-1) ?? 0
  if (args.column >= end) return columns.length - 1 + (args.column - end)
  return Math.max(
    0,
    columns.findLastIndex((c) => c <= args.column),
  )
}
