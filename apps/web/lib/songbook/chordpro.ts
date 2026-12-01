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
// - `{bars: 4}` is how many bars the line above it lasts (2 when left out).
// - `{sung: Wa|he@1:1 Gu|ru,@1:3}` is when the line above it is sung: its
//   words in order, `|` between syllables of a word, and `@bar:count` after a
//   syllable to place it (`2:3&` is the "and" of beat 3 in bar 2; bar 0 is a
//   pickup in the line before). Syllables without a time are spread between
//   the placed ones. Written only for lines that were timed.
// - `[C@2:3&]` plays a chord at that count rather than when the letter after
//   it is sung; the time is written only when the two differ.
// - Every other line, blank ones too, is a line of the sheet.
//
// Reading text back over an existing sheet matches lines by their words: a
// match keeps its id, strums, and the bars and timing the text leaves out.
//
// TODO: a text form for strums, if assistants should edit them too.

import { spellChord } from './chord-catalog'
import { stepAtChar } from './chord-layout'
import {
  type Chord,
  chordStep,
  type LyricLine,
  type LyricSheet,
} from './lyrics'
import {
  countAt,
  lineRhythm,
  lineSteps,
  MAX_BARS,
  STEPS_PER_BEAT,
  stepsPerBar,
} from './rhythm'

const DIRECTIVE = /^\{\s*(section|pron|alt|comment|c|bars|sung)\s*:([^}]*)\}$/i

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
    const rhythm = lineRhythm({ line, beatsPerBar })
    if (line.section) out.push(`{section: ${line.section}}`)
    out.push(lineToText({ line, rhythm, beatsPerBar }))
    if (line.pronunciation) out.push(`{pron: ${line.pronunciation}}`)
    if (line.alt) out.push(`{alt: ${oneLine(line.alt)}}`)
    if (line.note) out.push(`{comment: ${oneLine(line.note)}}`)
    if (line.bars !== DEFAULT_BARS) out.push(`{bars: ${line.bars}}`)
    if (line.timing.length > 0 || line.splits.length > 0) {
      out.push(`{sung: ${sungText({ rhythm, beatsPerBar })}}`)
    }
  }
  return out.join('\n')
}

/** A step as it's counted, e.g. `2:3&`: the "and" of beat 3 in bar 2. */
function countText(args: { step: number; beatsPerBar: number }): string {
  const { count, bar } = countAt(args)
  return `${bar}:${count}`
}

const COUNT = /^(\d+):(\d)([e&a])?$/
const SUBDIVISIONS = ['', 'e', '&', 'a']

/** A count read back to a step, or `null` if it isn't one. */
function countStep(args: { text: string; beatsPerBar: number }): number | null {
  const match = COUNT.exec(args.text.trim())
  if (!match) return null
  const bar = Number(match[1])
  const beat = Number(match[2])
  if (beat < 1 || beat > args.beatsPerBar) return null
  return (
    (bar - 1) * stepsPerBar(args.beatsPerBar) +
    (beat - 1) * STEPS_PER_BEAT +
    SUBDIVISIONS.indexOf(match[3] ?? '')
  )
}

/** Every syllable with when it's sung, e.g. `Wa|he@1:1 Gu|ru,@1:3`. */
function sungText(args: {
  rhythm: ReturnType<typeof lineRhythm>
  beatsPerBar: number
}): string {
  return args.rhythm.syllables
    .map((s, i) => {
      const time = `${s.text}@${countText({ step: s.step, beatsPerBar: args.beatsPerBar })}`
      return i === 0 ? time : `${s.isWordStart ? ' ' : '|'}${time}`
    })
    .join('')
}

/** A directive's value stays on its line. */
function oneLine(text: string): string {
  return text.replaceAll(/\s*\n\s*/g, ' ')
}

function lineToText(args: {
  line: LyricLine
  rhythm: ReturnType<typeof lineRhythm>
  beatsPerBar: number
}): string {
  const { line, rhythm, beatsPerBar } = args
  const chords = line.chords
    .filter((c) => c.name.trim())
    .toSorted((a, b) => a.at - b.at || a.step - b.step)
  let text = ''
  let i = 0
  for (const chord of chords) {
    // Chords past the end of the words are placed by column, with spaces.
    text += line.text.slice(i, chord.at).padEnd(chord.at - i, ' ')
    i = Math.max(i, chord.at)
    // Timed only when it isn't played as the letter after it is sung.
    const sung = stepAtChar({ timing: rhythm, at: chord.at })
    const time =
      chord.step === sung
        ? ''
        : `@${countText({ step: chord.step, beatsPerBar })}`
    text += `[${chord.name}${time}]`
  }
  return text + line.text.slice(i)
}

type ParsedLine = {
  text: string
  /** `step` is `null` when the chord is played as its letter is sung. */
  chords: { name: string; at: number; step: number | null }[]
  section: string | null
  pronunciation: string | null
  alt: string | null
  note: string | null
  /** `null` when the text leaves them as they were. */
  bars: number | null
  sung: { value: string; row: number } | null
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
    bars: null,
    sung: null,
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
  beatsPerBar: number
}): Pick<ParsedLine, 'text' | 'chords'> {
  const { raw, report } = args
  const chords: ParsedLine['chords'] = []
  let text = ''
  let last = 0
  for (const match of raw.matchAll(CHORD)) {
    text += raw.slice(last, match.index)
    const [chordText = '', time] = (match[1] ?? '').split('@')
    const written = chordText.trim()
    const name = spellChord(written)
    let step: number | null = null
    if (time !== undefined) {
      step = countStep({ text: time, beatsPerBar: args.beatsPerBar })
      if (step === null) {
        report.warnings.push(
          `Line ${args.row}: "@${time}" on [${written}] isn't a count like 2:3& (bar:beat, beats 1–${args.beatsPerBar}), so it's played as its letter is sung.`,
        )
      }
    }
    if (name) {
      chords.push({ name, at: text.length, step })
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

function parse(args: {
  text: string
  report: Report
  beatsPerBar: number
}): ParsedLine[] {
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
      const previous = lines.at(-1)
      if (name === 'section') {
        // Two labels in a row: the first is a section with no lines yet.
        if (section) lines.push(emptyLine(section))
        section = value
      } else if (previous && name === 'bars') {
        const bars = Number(value)
        if (Number.isSafeInteger(bars) && bars >= 1 && bars <= MAX_BARS) {
          previous.bars = bars
        } else {
          report.warnings.push(
            `Line ${row}: {bars: ${value ?? ''}} isn't a whole number from 1 to ${MAX_BARS}, so it was dropped.`,
          )
        }
      } else if (previous && name === 'sung') {
        previous.sung = { value: value ?? '', row }
      } else {
        const field = LINE_DIRECTIVES.get(name)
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
        `Line ${row}: "${trimmed}" isn't a directive this songbook knows (only {section: …}, {pron: …}, {alt: …}, {comment: …}, {bars: …} and {sung: …}), so it was kept as a lyric line.`,
      )
    }
    lines.push({
      ...emptyLine(section),
      ...parseLine({ raw, row, report, beatsPerBar: args.beatsPerBar }),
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
  const parsed = parse({ text: args.text, report, beatsPerBar })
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
    let line: LyricLine = match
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
    if (parsedLine.bars !== null) {
      line.bars = parsedLine.bars
      const steps = lineSteps({ line, beatsPerBar })
      line.strokes = line.strokes.filter((s) => s.step < steps)
    }
    // The timing as written back unchanged stays as it was, unpinned.
    const sung = parsedLine.sung
    if (
      sung &&
      sung.value !==
        sungText({ rhythm: lineRhythm({ line, beatsPerBar }), beatsPerBar })
    ) {
      line = { ...line, ...readSung({ line, ...sung, beatsPerBar, report }) }
    }

    // Timed chords first, so the rest are played as their letters are sung
    // around them. A chord written where it was keeps its id.
    const oldChords = [...(match?.chords ?? [])]
    const ids = parsedLine.chords.map((chord) => {
      const index = oldChords.findIndex((old) => {
        return old.name === chord.name && old.at === chord.at
      })
      const [old] = index === -1 ? [] : oldChords.splice(index, 1)
      return old?.id ?? crypto.randomUUID()
    })
    const timed = parsedLine.chords.map((chord, i): Chord | null => {
      const id = ids[i] ?? crypto.randomUUID()
      return chord.step === null ? null : { id, ...chord, step: chord.step }
    })
    line.chords = timed.filter((c) => c !== null)
    for (const [i, chord] of parsedLine.chords.entries()) {
      if (chord.step !== null) continue
      timed[i] = {
        id: ids[i] ?? crypto.randomUUID(),
        name: chord.name,
        at: chord.at,
        step: chordStep({ line, at: chord.at, beatsPerBar, chordId: null }),
      }
      line.chords = timed.filter((c) => c !== null)
    }
    return line
  })
  return { sheet: { lines }, ...result }
}

/**
 * A line's syllables and their timing from a `{sung: …}` value. Text whose
 * words aren't the line's leaves the line's timing as it was, with a warning.
 */
function readSung(args: {
  line: LyricLine
  value: string
  row: number
  beatsPerBar: number
  report: Report
}): Pick<LyricLine, 'splits' | 'timing'> {
  const { line, beatsPerBar, report } = args
  const keep = { splits: line.splits, timing: line.timing }
  const words = [...line.text.matchAll(/\S+/g)]
  const written = args.value.split(/\s+/).filter(Boolean)
  const splits: number[] = []
  const timing: LyricLine['timing'] = []
  for (const [i, word] of words.entries()) {
    let at = word.index
    let spelled = ''
    for (const [k, piece] of (written[i] ?? '').split('|').entries()) {
      const mark = piece.lastIndexOf('@')
      const text = mark === -1 ? piece : piece.slice(0, mark)
      if (k > 0) splits.push(at)
      if (mark !== -1) {
        const time = piece.slice(mark + 1)
        const step = countStep({ text: time, beatsPerBar })
        if (step === null) {
          report.warnings.push(
            `Line ${args.row}: "@${time}" in {sung} isn't a count like 2:3& (bar:beat, beats 1–${beatsPerBar}), so the line's timing was left as it was.`,
          )
          return keep
        }
        timing.push({ at, step })
      }
      at += text.length
      spelled += text
    }
    if (spelled !== word[0]) {
      report.warnings.push(
        `Line ${args.row}: {sung} doesn't spell the words of the line above it ("${word[0]}" is word ${i + 1}), so the line's timing was left as it was.`,
      )
      return keep
    }
  }
  if (written.length !== words.length) {
    report.warnings.push(
      `Line ${args.row}: {sung} has ${written.length} words but the line above it has ${words.length}, so the line's timing was left as it was.`,
    )
    return keep
  }
  const steps = lineSteps({ line, beatsPerBar })
  if (timing.some((t) => t.step >= steps)) {
    report.warnings.push(
      `Line ${args.row}: {sung} places a syllable past the end of the line (${line.bars} bars); set {bars: …} to make it longer. It was sung on the line's last 16th.`,
    )
  }
  return { splits, timing }
}
