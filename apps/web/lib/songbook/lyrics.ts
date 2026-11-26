// A lyric sheet: lines of text with chords anchored to character offsets.
//
// A chord's `at` is the index of the lyric character it sits over, so chords
// stay attached to their syllable as the words around them are edited. A chord
// may sit past the end of the text (e.g. a chord-only line); those are left
// where they are by edits. Rendered in a monospace font, `at` is also the
// horizontal position in `ch`.
//
// A line with a `section` (e.g. "Chorus") starts that section; it runs until
// the next line with one. A line's `pronunciation` is shown under its lyric.
//
// TODO: the Beats view will map chords to beats; add that alignment here.

import type { Chord, LyricLine, LyricSheet } from '@app/db'

// The shape is stored as JSON on `song.lyrics`, so it is defined with the schema.
export type { Chord, LyricLine, LyricSheet }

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

const newId = () => crypto.randomUUID()

function newLine(args: { text: string; chords?: Chord[] }): LyricLine {
  return {
    id: newId(),
    text: args.text,
    chords: args.chords ?? [],
    section: null,
    pronunciation: null,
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
      },
    ],
  }
}

/**
 * The sheet as it should be stored: chords still waiting for a name are
 * dropped, blank pronunciations become `null`, and a sheet with no text,
 * chords, sections or pronunciations is `null`.
 */
export function sheetToSave(sheet: LyricSheet): LyricSheet | null {
  const lines = sheet.lines.map((line) => ({
    ...line,
    chords: line.chords.filter((chord) => chord.name.trim()),
    pronunciation: line.pronunciation?.trim() || null,
  }))
  const isEmpty = lines.every((line) => {
    return (
      !line.text.trim() &&
      line.chords.length === 0 &&
      !line.section &&
      !line.pronunciation
    )
  })
  return isEmpty ? null : { lines }
}

/** Moves chord anchors to follow a text edit from `before` to `after`. */
export function shiftChords(args: {
  chords: Chord[]
  before: string
  after: string
}): Chord[] {
  const { chords, before, after } = args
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

  return chords.map((chord) => {
    // Before the edit, or floating past the end of the text: stays put.
    if (chord.at < prefix || chord.at >= before.length) return chord
    // After the edit: moves with its character.
    if (chord.at >= removedEnd) return { ...chord, at: chord.at + delta }
    // Its character was deleted: lands where the edit happened.
    return { ...chord, at: prefix }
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
    update: (line) => ({
      ...line,
      text: args.text,
      chords: shiftChords({
        chords: line.chords,
        before: line.text,
        after: args.text,
      }),
    }),
  })
}

/** Splits a line at `at`; chords from `at` on move to the new line. */
export function splitLine(args: {
  sheet: LyricSheet
  lineId: string
  at: number
}): { sheet: LyricSheet; lineId: string } {
  const index = args.sheet.lines.findIndex((l) => l.id === args.lineId)
  const line = args.sheet.lines[index]
  if (!line) return { sheet: args.sheet, lineId: args.lineId }

  const head: LyricLine = {
    ...line,
    text: line.text.slice(0, args.at),
    chords: line.chords.filter((c) => c.at < args.at),
  }
  const tail = newLine({
    text: line.text.slice(args.at),
    chords: line.chords
      .filter((c) => c.at >= args.at)
      .map((c) => ({ ...c, at: c.at - args.at })),
  })
  const lines = [...args.sheet.lines]
  lines.splice(index, 1, head, tail)
  return { sheet: { lines }, lineId: tail.id }
}

/** Joins a line onto the end of the one before it. */
export function mergeWithPrevious(args: {
  sheet: LyricSheet
  lineId: string
}): { sheet: LyricSheet; lineId: string; caret: number } | null {
  const index = args.sheet.lines.findIndex((l) => l.id === args.lineId)
  const previous = args.sheet.lines[index - 1]
  const line = args.sheet.lines[index]
  if (!previous || !line) return null

  const caret = previous.text.length
  const merged: LyricLine = {
    ...previous,
    text: previous.text + line.text,
    pronunciation:
      [previous.pronunciation, line.pronunciation].filter(Boolean).join(' ') ||
      null,
    chords: [
      ...previous.chords,
      ...line.chords.map((c) => ({ ...c, at: c.at + caret })),
    ],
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
    const split = splitLine({ sheet, lineId, at: caret })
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

export function addChord(args: {
  sheet: LyricSheet
  lineId: string
  at: number
}): { sheet: LyricSheet; chordId: string } {
  const chord: Chord = { id: newId(), name: '', at: args.at }
  return {
    sheet: updateLine({
      sheet: args.sheet,
      lineId: args.lineId,
      update: (line) => ({ ...line, chords: [...line.chords, chord] }),
    }),
    chordId: chord.id,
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

/** Moves a chord to `at` on any line. */
export function placeChord(args: {
  sheet: LyricSheet
  chordId: string
  lineId: string
  at: number
}): LyricSheet {
  const chord = args.sheet.lines
    .flatMap((l) => l.chords)
    .find((c) => c.id === args.chordId)
  if (!chord) return args.sheet

  return {
    lines: args.sheet.lines.map((line) => {
      const chords = line.chords.filter((c) => c.id !== args.chordId)
      if (line.id === args.lineId) chords.push({ ...chord, at: args.at })
      return { ...line, chords }
    }),
  }
}
