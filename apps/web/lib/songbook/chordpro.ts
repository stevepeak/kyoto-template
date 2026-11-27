// Lyrics as ChordPro-style text, so an assistant (the app MCP) can read and
// write them without handling character offsets:
//
//   {section: Verse}
//   [G]Om namah [C]shivaya
//   {pron: ohm NAH-mah shi-VAH-yah}
//   {alt: *Hari* om namah shivaya}
//   {comment: x2}
//
// - `[Chord]` sits before the character sung when it's played. A line of only
//   chords places them by column, an 8th note each: `[G]   [C]` plays C two
//   beats after G. `[N.C.]` is "no chord".
// - `{section: …}` starts a section at the next line.
// - `{pron: …}` is how the line above it is said.
// - `{alt: …}` is other words sung to the line above it (Markdown).
// - `{comment: …}` (or `{c: …}`) is a direction for the line above it, e.g.
//   `x2 w/ Em Am`.
// - Every other line, blank ones too, is a line of the sheet.
//
// Rhythm (syllable timing, strums, bars) has no text form; chords are written
// where `chord-layout.ts` draws them. Reading text back over an existing sheet
// keeps the rhythm of every line whose words didn't change, and the timing of
// every chord still written where it was.
//
// TODO: a text form for rhythm, if assistants should edit it too.

import { spellChord } from './chord-catalog'
import { layoutLine } from './chord-layout'
import {
  type Chord,
  chordStep,
  type LyricLine,
  type LyricSheet,
} from './lyrics'

const DIRECTIVE = /^\{\s*(section|pron|alt|comment|c)\s*:([^}]*)\}$/i

/** The directives that describe the line above them, by the field they set. */
const LINE_DIRECTIVES = new Map<string, 'pronunciation' | 'alt' | 'note'>([
  ['pron', 'pronunciation'],
  ['alt', 'alt'],
  ['comment', 'note'],
  ['c', 'note'],
])
const CHORD = /\[([^[\]]+)\]/g

/** Lines start two bars long, as in the editor. */
const DEFAULT_BARS = 2

/** The sheet as text; `null` lyrics are empty text. */
export function sheetToChordPro(args: {
  sheet: LyricSheet | null
  beatsPerBar: number
}): string {
  const { sheet, beatsPerBar } = args
  if (!sheet) return ''
  const out: string[] = []
  for (const line of sheet.lines) {
    if (line.section) out.push(`{section: ${line.section}}`)
    out.push(lineToText({ line, beatsPerBar }))
    if (line.pronunciation) out.push(`{pron: ${line.pronunciation}}`)
    if (line.alt) out.push(`{alt: ${oneLine(line.alt)}}`)
    if (line.note) out.push(`{comment: ${oneLine(line.note)}}`)
  }
  return out.join('\n')
}

/** A directive's value stays on its line. */
function oneLine(text: string): string {
  return text.replaceAll(/\s*\n\s*/g, ' ')
}

/** Each chord's character in the line's text, as the Chords view draws it. */
function chordAts(args: {
  line: LyricLine
  beatsPerBar: number
}): Map<string, number> {
  return layoutLine(args).chordAts
}

function lineToText(args: { line: LyricLine; beatsPerBar: number }): string {
  const { line } = args
  const ats = chordAts(args)
  const chords = line.chords
    .filter((c) => c.name.trim())
    .map((c) => ({ name: c.name, at: ats.get(c.id) ?? 0 }))
    .sort((a, b) => a.at - b.at)
  let text = ''
  let i = 0
  for (const chord of chords) {
    // Chords past the end of the words are placed by column, with spaces.
    text += line.text.slice(i, chord.at).padEnd(chord.at - i, ' ')
    i = Math.max(i, chord.at)
    text += `[${chord.name}]`
  }
  return text + line.text.slice(i)
}

type ParsedLine = {
  text: string
  chords: { name: string; at: number }[]
  section: string | null
  pronunciation: string | null
  alt: string | null
  note: string | null
}

/** A line with nothing but `section`, e.g. a label with no lines yet. */
function emptyLine(section: string | null): ParsedLine {
  return {
    text: '',
    chords: [],
    section,
    pronunciation: null,
    alt: null,
    note: null,
  }
}

/** What reading the text noticed, for whoever wrote it to check. */
type Report = {
  respelled: Map<string, string>
  warnings: string[]
}

function parseLine(args: {
  raw: string
  row: number
  report: Report
}): Pick<ParsedLine, 'text' | 'chords'> {
  const { raw, report } = args
  const chords: { name: string; at: number }[] = []
  let text = ''
  let last = 0
  for (const match of raw.matchAll(CHORD)) {
    text += raw.slice(last, match.index)
    const written = match[1]?.trim() ?? ''
    const name = spellChord(written)
    if (name) {
      chords.push({ name, at: text.length })
      if (name !== written) report.respelled.set(written, name)
    } else {
      report.warnings.push(`Line ${args.row}: an empty chord was dropped.`)
    }
    last = match.index + match[0].length
  }
  text += raw.slice(last)
  // Trailing spaces only placed chords past the end of the words.
  return { text: text.trimEnd(), chords }
}

/** A line that looks like a `{directive}` but isn't one we know. */
const OTHER_DIRECTIVE = /^\{[^}]*\}$/

function parse(args: { text: string; report: Report }): ParsedLine[] {
  const { report } = args
  const lines: ParsedLine[] = []
  let section: string | null = null
  const rows = args.text.replaceAll(/\r\n?/g, '\n').replaceAll(/^\n+|\n+$/g, '')
  for (const [index, raw] of (rows ? rows.split('\n') : []).entries()) {
    const row = index + 1
    const trimmed = raw.trim()
    const directive = DIRECTIVE.exec(trimmed)
    if (directive) {
      const value = directive[2]?.trim() || null
      const name = directive[1]?.toLowerCase() ?? ''
      if (name === 'section') {
        // Two labels in a row: the first is a section with no lines yet.
        if (section) lines.push(emptyLine(section))
        section = value
      } else {
        const field = LINE_DIRECTIVES.get(name)
        const previous = lines.at(-1)
        if (previous && field) previous[field] = value
        else {
          report.warnings.push(
            `Line ${row}: {${name}} has no line above it, so it was dropped.`,
          )
        }
      }
      continue
    }
    if (OTHER_DIRECTIVE.test(trimmed)) {
      report.warnings.push(
        `Line ${row}: "${trimmed}" isn't a directive this songbook knows (only {section: …}, {pron: …}, {alt: …} and {comment: …}), so it was kept as a lyric line.`,
      )
    }
    lines.push({
      ...emptyLine(section),
      ...parseLine({ raw, row, report }),
    })
    section = null
  }
  // A section label with no line after it still starts one.
  if (section) lines.push(emptyLine(section))
  return lines
}

/** A sheet read from text, with what the reading changed or couldn't use. */
export type ChordProResult = {
  /** `null` for empty text. */
  sheet: LyricSheet | null
  /** Chords written one way and stored as the catalog spells them, e.g.
   * `D#m` → `Ebm`. */
  respelled: { from: string; to: string }[]
  /** Text that was dropped or read differently than it may have been meant. */
  warnings: string[]
}

/**
 * Text back to a sheet, or `null` for empty text. Lines are matched to
 * `previous` by their words, in order: a match keeps its id and rhythm, and
 * its chords keep their timing where name and place are unchanged.
 */
export function chordProToSheet(args: {
  text: string
  previous: LyricSheet | null
  beatsPerBar: number
}): ChordProResult {
  const { beatsPerBar } = args
  const report: Report = { respelled: new Map(), warnings: [] }
  const parsed = parse({ text: args.text, report })
  const result = {
    respelled: [...report.respelled].map(([from, to]) => ({ from, to })),
    warnings: report.warnings,
  }
  if (parsed.length === 0) return { sheet: null, ...result }

  const unused = new Map<string, LyricLine[]>()
  for (const line of args.previous?.lines ?? []) {
    const key = line.text.trimEnd()
    unused.set(key, [...(unused.get(key) ?? []), line])
  }

  const lines = parsed.map((parsedLine): LyricLine => {
    const match = unused.get(parsedLine.text)?.shift()
    const fields = {
      text: parsedLine.text,
      section: parsedLine.section,
      pronunciation: parsedLine.pronunciation,
      alt: parsedLine.alt,
      note: parsedLine.note,
    }
    const line: LyricLine = match
      ? { ...match, ...fields, chords: [] }
      : {
          id: crypto.randomUUID(),
          ...fields,
          chords: [],
          splits: [],
          timing: [],
          strokes: [],
          bars: DEFAULT_BARS,
        }
    // A chord still written where it was keeps its timing; the rest are
    // played when the letter they're written over is sung.
    const oldAts = match ? chordAts({ line: match, beatsPerBar }) : new Map()
    const oldChords = [...(match?.chords ?? [])]
    for (const chord of parsedLine.chords) {
      const index = oldChords.findIndex((old) => {
        return old.name === chord.name && oldAts.get(old.id) === chord.at
      })
      const [old] = index === -1 ? [] : oldChords.splice(index, 1)
      const next: Chord = old ?? {
        id: crypto.randomUUID(),
        name: chord.name,
        step: chordStep({ line, at: chord.at, beatsPerBar, chordId: null }),
      }
      line.chords = [...line.chords, next]
    }
    return line
  })
  return { sheet: { lines }, ...result }
}
