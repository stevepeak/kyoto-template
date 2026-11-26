// Lyrics as ChordPro-style text, so an assistant (the app MCP) can read and
// write them without handling character offsets:
//
//   {section: Verse}
//   [G]Om namah [C]shivaya
//   {pron: ohm NAH-mah shi-VAH-yah}
//
// - `[Chord]` sits before the character it's played over. A line of only
//   chords places them by column: `[G]   [C]` puts C at column 4.
// - `{section: …}` starts a section at the next line.
// - `{pron: …}` is how the line above it is said.
// - Every other line, blank ones too, is a line of the sheet.
//
// Rhythm (syllable timing, strums, bars) has no text form. Reading text back
// over an existing sheet keeps the rhythm of every line whose words didn't
// change, and the timing of every chord still where it was.
//
// TODO: a text form for rhythm, if assistants should edit it too.

import { spellChord } from './chord-catalog'
import type { Chord, LyricLine, LyricSheet } from './lyrics'

const DIRECTIVE = /^\{\s*(section|pron)\s*:([^}]*)\}$/i
const CHORD = /\[([^[\]]+)\]/g

/** Lines start two bars long, as in the editor. */
const DEFAULT_BARS = 2

/** The sheet as text; `null` lyrics are empty text. */
export function sheetToChordPro(sheet: LyricSheet | null): string {
  if (!sheet) return ''
  const out: string[] = []
  for (const line of sheet.lines) {
    if (line.section) out.push(`{section: ${line.section}}`)
    out.push(lineToText(line))
    if (line.pronunciation) out.push(`{pron: ${line.pronunciation}}`)
  }
  return out.join('\n')
}

function lineToText(line: LyricLine): string {
  const chords = [...line.chords].sort((a, b) => a.at - b.at)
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
}

function parseLine(raw: string): Omit<ParsedLine, 'section' | 'pronunciation'> {
  const chords: { name: string; at: number }[] = []
  let text = ''
  let last = 0
  for (const match of raw.matchAll(CHORD)) {
    text += raw.slice(last, match.index)
    chords.push({ name: spellChord(match[1] ?? ''), at: text.length })
    last = match.index + match[0].length
  }
  text += raw.slice(last)
  // Trailing spaces only placed chords past the end of the words.
  return { text: text.trimEnd(), chords: chords.filter((c) => c.name) }
}

function parse(text: string): ParsedLine[] {
  const lines: ParsedLine[] = []
  let section: string | null = null
  const rows = text.replaceAll(/\r\n?/g, '\n').replaceAll(/^\n+|\n+$/g, '')
  for (const raw of rows ? rows.split('\n') : []) {
    const directive = DIRECTIVE.exec(raw.trim())
    if (directive) {
      const value = directive[2]?.trim() || null
      if (directive[1]?.toLowerCase() === 'section') {
        section = value
      } else {
        const previous = lines.at(-1)
        if (previous) previous.pronunciation = value
      }
      continue
    }
    lines.push({ ...parseLine(raw), section, pronunciation: null })
    section = null
  }
  // A section label with no line after it still starts one.
  if (section) {
    lines.push({ text: '', chords: [], section, pronunciation: null })
  }
  return lines
}

/**
 * Text back to a sheet, or `null` for empty text. Lines are matched to
 * `previous` by their words, in order: a match keeps its id and rhythm, and
 * its chords keep their timing where name and place are unchanged.
 */
export function chordProToSheet(args: {
  text: string
  previous: LyricSheet | null
}): LyricSheet | null {
  const parsed = parse(args.text)
  if (parsed.length === 0) return null

  const unused = new Map<string, LyricLine[]>()
  for (const line of args.previous?.lines ?? []) {
    const key = line.text.trimEnd()
    unused.set(key, [...(unused.get(key) ?? []), line])
  }

  const lines = parsed.map((line): LyricLine => {
    const match = unused.get(line.text)?.shift()
    const oldChords = [...(match?.chords ?? [])]
    const chords = line.chords.map((chord): Chord => {
      const index = oldChords.findIndex((old) => {
        return old.name === chord.name && old.at === chord.at
      })
      const [old] = index === -1 ? [] : oldChords.splice(index, 1)
      return old ?? { id: crypto.randomUUID(), ...chord, step: null }
    })
    const fields = {
      text: line.text,
      chords,
      section: line.section,
      pronunciation: line.pronunciation,
    }
    if (match) return { ...match, ...fields }
    return {
      id: crypto.randomUUID(),
      ...fields,
      splits: [],
      timing: [],
      strokes: [],
      bars: DEFAULT_BARS,
    }
  })
  return { lines }
}
