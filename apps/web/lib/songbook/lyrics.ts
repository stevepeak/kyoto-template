// A lyric sheet: lines of text with chords played in time.
//
// A chord sits over a letter (`at`, set in the Chords view) and is played at
// its `step` (set in the Beats view); the two don't move each other. A chord
// newly placed on a letter is first played when that letter is sung. Editing
// the words moves chords with their letters and leaves them on their beat.
//
// A line with a `section` (e.g. "Chorus") starts that section; it runs until
// the next line with one. A line's `pronunciation` is shown under its lyric,
// then its `alt` (other words sung to it); its `note` (a performance
// direction, e.g. "x2") sits to the right of the song.
//
// A line's `splits` and `timing` are anchored to characters, and follow text
// edits; `rhythm.ts` turns them into syllables placed in time for the Beats
// view.

import type { Chord, LyricLine, LyricSheet, StrokeDirection } from '@app/db'

import { stepAtChar } from './chord-layout'
import {
  lineRhythm,
  lineSteps,
  MAX_BARS,
  pinnedTiming,
  stepsPerBar,
} from './rhythm'

// The shape is stored as JSON on `song.lyrics`, so it is defined with the schema.
export type { Chord, LyricLine, LyricSheet, StrokeDirection }

/** Suggested section labels. */
export const SECTION_PRESETS = [
  'Intro',
  'Verse',
  'Pre-Chorus',
  'Chorus',
  'Bridge',
  'Solo',
  'Outro',
] as const

/** Lines start two bars long; the Beats view adds or removes bars. */
const DEFAULT_BARS = 2

const newId = () => crypto.randomUUID()

function newLine(args: { text: string } & Partial<LyricLine>): LyricLine {
  return {
    id: newId(),
    chords: [],
    section: null,
    pronunciation: null,
    alt: null,
    note: null,
    splits: [],
    timing: [],
    strokes: [],
    bars: DEFAULT_BARS,
    ...args,
  }
}

/** A fixed first id keeps server and client renders identical. */
export function emptySheet(): LyricSheet {
  return {
    lines: [
      {
        id: 'line-0',
        text: '',
        chords: [],
        section: null,
        pronunciation: null,
        alt: null,
        note: null,
        splits: [],
        timing: [],
        strokes: [],
        bars: DEFAULT_BARS,
      },
    ],
  }
}

/**
 * The sheet as it should be stored: chords still waiting for a name are
 * dropped, blank pronunciations become `null`, and a sheet with no text,
 * chords, sections, pronunciations, alternate lyrics or notes is `null`.
 */
export function sheetToSave(sheet: LyricSheet): LyricSheet | null {
  const lines = sheet.lines.map((line) => ({
    ...line,
    chords: line.chords.filter((chord) => chord.name.trim()),
    pronunciation: line.pronunciation?.trim() || null,
    alt: line.alt?.trim() || null,
    note: line.note?.trim() || null,
  }))
  const isEmpty = lines.every((line) => {
    return (
      !line.text.trim() &&
      line.chords.length === 0 &&
      !line.section &&
      !line.pronunciation &&
      !line.alt &&
      !line.note
    )
  })
  return isEmpty ? null : { lines }
}

/** Alternate lyrics (Markdown) as the words alone: no `**`, `_` or colour
 * spans. */
export function plainAlt(markdown: string): string {
  return markdown
    .replaceAll(/<\/?[a-z][^>]*>/gi, '')
    .replaceAll(/(\*\*|__|~~|\*|_)(?=\S)([\s\S]*?\S)\1/g, '$2')
    .replaceAll(/\\([\\`*_{}[\]()#+\-.!~<>])/g, '$1')
    .replaceAll(/\s+/g, ' ')
    .trim()
}

/** Moves character anchors (splits, timing, chords) to follow a text edit
 * from `before` to `after`. */
export function shiftAnchors<T extends { at: number }>(args: {
  anchors: T[]
  before: string
  after: string
}): T[] {
  const { anchors, before, after } = args
  const max = Math.min(before.length, after.length)
  let prefix = 0
  while (prefix < max && before[prefix] === after[prefix]) prefix++
  let suffix = 0
  while (
    suffix < max - prefix &&
    before[before.length - 1 - suffix] === after[after.length - 1 - suffix]
  ) {
    suffix++
  }
  const removedEnd = before.length - suffix
  const delta = after.length - before.length

  return anchors.map((anchor) => {
    // Before the edit, or floating past the end of the text: stays put.
    if (anchor.at < prefix || anchor.at >= before.length) return anchor
    // After the edit: moves with its character.
    if (anchor.at >= removedEnd) return { ...anchor, at: anchor.at + delta }
    // Its character was deleted: lands where the edit happened.
    return { ...anchor, at: prefix }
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

export function setLineText(args: {
  sheet: LyricSheet
  lineId: string
  text: string
}): LyricSheet {
  return updateLine({
    sheet: args.sheet,
    lineId: args.lineId,
    update: (line) => {
      const edit = { before: line.text, after: args.text }
      return {
        ...line,
        text: args.text,
        splits: shiftAnchors({
          anchors: line.splits.map((at) => ({ at })),
          ...edit,
        }).map(({ at }) => at),
        timing: shiftAnchors({ anchors: line.timing, ...edit }),
        chords: shiftAnchors({ anchors: line.chords, ...edit }),
      }
    },
  })
}

/**
 * Splits a line before character `at`. The new line starts at the bar the
 * first syllable after `at` is sung in, and takes what's played from that
 * syllable on — chords, timing and strums — keeping their place in the bar.
 */
export function splitLine(args: {
  sheet: LyricSheet
  lineId: string
  at: number
  beatsPerBar: number
}): { sheet: LyricSheet; lineId: string } {
  const index = args.sheet.lines.findIndex((l) => l.id === args.lineId)
  const line = args.sheet.lines[index]
  if (!line) return { sheet: args.sheet, lineId: args.lineId }

  const { beatsPerBar } = args
  const { syllables, steps } = lineRhythm({ line, beatsPerBar })
  const bar = stepsPerBar(beatsPerBar)
  // Where the new line's part is played from.
  const from = syllables.find((s) => s.start >= args.at)?.step ?? steps
  const hasTail = from < steps || line.chords.some((c) => c.at >= args.at)
  // A pickup stays a pickup on the new line.
  const startBar = Math.max(0, Math.floor(from / bar))
  const offset = startBar * bar
  const timing = pinnedTiming(syllables)

  const head: LyricLine = {
    ...line,
    text: line.text.slice(0, args.at),
    chords: line.chords.filter((c) => c.at < args.at),
    splits: line.splits.filter((at) => at < args.at),
    timing: timing.filter((t) => t.at < args.at),
    strokes: line.strokes.filter((s) => s.step < from),
    // Up to the bar the new line starts in; all of it, when nothing moves.
    bars: hasTail ? Math.max(1, Math.ceil(from / bar)) : line.bars,
  }
  const tail = newLine({
    text: line.text.slice(args.at),
    ...(hasTail && {
      chords: line.chords
        .filter((c) => c.at >= args.at)
        .map((c) => ({
          ...c,
          at: c.at - args.at,
          step: Math.max(0, c.step - offset),
        })),
      splits: line.splits
        .filter((at) => at > args.at)
        .map((at) => at - args.at),
      timing: timing
        .filter((t) => t.at >= args.at)
        .map((t) => ({ at: t.at - args.at, step: t.step - offset })),
      strokes: line.strokes
        .filter((s) => s.step >= from)
        .map((s) => ({ ...s, step: s.step - offset })),
      bars: Math.max(1, line.bars - startBar),
    }),
  })
  const lines = [...args.sheet.lines]
  lines.splice(index, 1, head, tail)
  return { sheet: { lines }, lineId: tail.id }
}

/** Joins a line onto the end of the one before it: its bars, and everything
 * played in them, follow the first line's. */
export function mergeWithPrevious(args: {
  sheet: LyricSheet
  lineId: string
  beatsPerBar: number
}): { sheet: LyricSheet; lineId: string; caret: number } | null {
  const index = args.sheet.lines.findIndex((l) => l.id === args.lineId)
  const previous = args.sheet.lines[index - 1]
  const line = args.sheet.lines[index]
  if (!previous || !line) return null

  const { beatsPerBar } = args
  const caret = previous.text.length
  const offset = lineSteps({ line: previous, beatsPerBar })
  const pinned = (l: LyricLine) => {
    return pinnedTiming(lineRhythm({ line: l, beatsPerBar }).syllables)
  }
  const merged: LyricLine = {
    ...previous,
    text: previous.text + line.text,
    pronunciation:
      [previous.pronunciation, line.pronunciation].filter(Boolean).join(' ') ||
      null,
    alt: [previous.alt, line.alt].filter(Boolean).join(' ') || null,
    note: [previous.note, line.note].filter(Boolean).join(' · ') || null,
    chords: [
      ...previous.chords,
      ...line.chords.map((c) => ({
        ...c,
        at: c.at + caret,
        step: c.step + offset,
      })),
    ],
    splits: [...previous.splits, ...line.splits.map((at) => at + caret)],
    timing: [
      ...pinned(previous),
      ...pinned(line).map((t) => ({
        at: t.at + caret,
        step: t.step + offset,
      })),
    ],
    strokes: [
      ...previous.strokes,
      ...line.strokes.map((s) => ({ ...s, step: s.step + offset })),
    ],
    bars: Math.min(MAX_BARS, previous.bars + line.bars),
  }
  const lines = [...args.sheet.lines]
  lines.splice(index - 1, 2, merged)
  return { sheet: { lines }, lineId: previous.id, caret }
}

/** Replaces `start`–`end` of a line with text that may span several lines. */
export function insertText(args: {
  sheet: LyricSheet
  lineId: string
  start: number
  end: number
  text: string
  beatsPerBar: number
}): { sheet: LyricSheet; lineId: string; caret: number } {
  const line = args.sheet.lines.find((l) => l.id === args.lineId)
  if (!line) return { sheet: args.sheet, lineId: args.lineId, caret: 0 }

  const [first = '', ...rest] = args.text.split(/\r?\n/)
  let sheet = setLineText({
    sheet: args.sheet,
    lineId: line.id,
    text: line.text.slice(0, args.start) + first + line.text.slice(args.end),
  })
  let lineId = line.id
  let caret = args.start + first.length
  for (const part of rest) {
    const split = splitLine({
      sheet,
      lineId,
      at: caret,
      beatsPerBar: args.beatsPerBar,
    })
    const tail = split.sheet.lines.find((l) => l.id === split.lineId)
    sheet = setLineText({
      sheet: split.sheet,
      lineId: split.lineId,
      text: part + (tail?.text ?? ''),
    })
    lineId = split.lineId
    caret = part.length
  }
  return { sheet, lineId, caret }
}

/** Sets how a line is said; a blank one is kept until save trims it. */
export function setPronunciation(args: {
  sheet: LyricSheet
  lineId: string
  pronunciation: string
}): LyricSheet {
  return updateLine({
    sheet: args.sheet,
    lineId: args.lineId,
    update: (line) => ({ ...line, pronunciation: args.pronunciation }),
  })
}

/** Sets the other words sung to a line (Markdown); `null` removes them, and a
 * blank one is kept until save trims it. */
export function setAlt(args: {
  sheet: LyricSheet
  lineId: string
  alt: string | null
}): LyricSheet {
  return updateLine({
    sheet: args.sheet,
    lineId: args.lineId,
    update: (line) => ({ ...line, alt: args.alt }),
  })
}

/** Sets a line's performance direction; `null` removes it, and a blank one
 * is kept until save trims it. */
export function setNote(args: {
  sheet: LyricSheet
  lineId: string
  note: string | null
}): LyricSheet {
  return updateLine({
    sheet: args.sheet,
    lineId: args.lineId,
    update: (line) => ({ ...line, note: args.note }),
  })
}

/** Starts a section at a line; a blank label removes it. */
export function setSection(args: {
  sheet: LyricSheet
  lineId: string
  section: string | null
}): LyricSheet {
  const section = args.section?.trim() || null
  return updateLine({
    sheet: args.sheet,
    lineId: args.lineId,
    update: (line) => ({ ...line, section }),
  })
}

/** When a chord dropped on character `at` of a line is played: the step that
 * letter is sung at, or the nearest one no other chord is played on. */
export function chordStep(args: {
  line: LyricLine
  at: number
  beatsPerBar: number
  chordId: string | null
}): number {
  const timing = lineRhythm({ line: args.line, beatsPerBar: args.beatsPerBar })
  const step = stepAtChar({ timing, at: args.at })
  const taken = new Set(
    args.line.chords.filter((c) => c.id !== args.chordId).map((c) => c.step),
  )
  for (let d = 0; d < timing.steps; d++) {
    if (step + d < timing.steps && !taken.has(step + d)) return step + d
    if (step - d >= 0 && !taken.has(step - d)) return step - d
  }
  return step
}

/** Adds an unnamed chord over character `at`, played when it's sung. */
export function addChord(args: {
  sheet: LyricSheet
  lineId: string
  at: number
  beatsPerBar: number
}): { sheet: LyricSheet; chordId: string } {
  const id = newId()
  return {
    sheet: updateLine({
      sheet: args.sheet,
      lineId: args.lineId,
      update: (line) => {
        const step = chordStep({ ...args, line, chordId: null })
        const chord = { id, name: '', at: args.at, step }
        return { ...line, chords: [...line.chords, chord] }
      },
    }),
    chordId: id,
  }
}

/** Renames a chord; an empty name removes it. */
export function renameChord(args: {
  sheet: LyricSheet
  chordId: string
  name: string
}): LyricSheet {
  const name = args.name.trim()
  return {
    lines: args.sheet.lines.map((line) => ({
      ...line,
      chords: name
        ? line.chords.map((c) => (c.id === args.chordId ? { ...c, name } : c))
        : line.chords.filter((c) => c.id !== args.chordId),
    })),
  }
}

/** Moves a chord over character `at` of any line. On its own line it keeps
 * its beat; moved to another, it's played when that letter is sung. */
export function placeChord(args: {
  sheet: LyricSheet
  chordId: string
  lineId: string
  at: number
  beatsPerBar: number
}): LyricSheet {
  const chord = args.sheet.lines
    .flatMap((l) => l.chords)
    .find((c) => c.id === args.chordId)
  if (!chord) return args.sheet

  return {
    lines: args.sheet.lines.map((line) => {
      const isHere = line.chords.some((c) => c.id === chord.id)
      // On its own line it keeps its place in the list (and its element on
      // screen, so a drag doesn't lose the pointer).
      if (line.id === args.lineId && isHere) {
        return {
          ...line,
          chords: line.chords.map((c) => {
            return c.id === chord.id ? { ...c, at: args.at } : c
          }),
        }
      }
      const chords = line.chords.filter((c) => c.id !== chord.id)
      if (line.id === args.lineId) {
        const step = chordStep({ ...args, line, chordId: chord.id })
        chords.push({ ...chord, at: args.at, step })
      }
      return { ...line, chords }
    }),
  }
}
