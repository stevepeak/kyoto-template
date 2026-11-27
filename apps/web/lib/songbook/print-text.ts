// Lyrics as plain monospace text rows, for the editable print: chords are
// spaced out over their syllables, and joined lines are padded side by side.

import { layoutLine } from './chord-layout'
import { type LyricLine, plainAlt } from './lyrics'
import { normalizeWords, type PrintUnit } from './print-layout'

export type SegStyle = 'chord' | 'pronunciation' | 'note' | 'muted'
/** A run of text in one style; `null` is plain. */
export type Seg = { text: string; style: SegStyle | null }
type RowKind = 'chords' | 'words' | 'pronunciation' | 'alt'
export type TextRow = { kind: RowKind; segs: Seg[] }

/** Which parts of a line are printed, and how. */
export type LineShown = {
  chordName: (name: string) => string
  /** The song's time signature, which places chords over the words. */
  beatsPerBar: number
  showChords: boolean
  showWords: boolean
  showPronunciation: boolean
  showAlt: boolean
  showNotes: boolean
}

/** Spaces between lines joined on one row. */
const GAP = 3
const ROW_KINDS: RowKind[] = ['chords', 'words', 'pronunciation', 'alt']

/** Spaces between a line and its note. */
const NOTE_GAP = 2

/** What's printed of a line, to compare for repeats; `''` when nothing is. */
export function lineKey(args: { line: LyricLine; shown: LineShown }): string {
  const { line, shown } = args
  const parts = [
    shown.showWords ? normalizeWords(line.text) : '',
    shown.showChords
      ? line.chords
          .filter((c) => c.name.trim())
          .map((c) => `${c.step}:${c.name}`)
          .join(' ')
      : '',
    shown.showPronunciation ? normalizeWords(line.pronunciation ?? '') : '',
    shown.showAlt ? normalizeWords(plainAlt(line.alt ?? '')) : '',
    shown.showNotes ? normalizeWords(line.note ?? '') : '',
  ]
  return parts.some(Boolean) ? parts.join('|') : ''
}

function rowWidth(segs: Seg[]): number {
  return segs.reduce((sum, seg) => sum + seg.text.length, 0)
}

function padTo(args: { segs: Seg[]; width: number }): Seg[] {
  const missing = args.width - rowWidth(args.segs)
  return missing > 0
    ? [...args.segs, { text: ' '.repeat(missing), style: null }]
    : args.segs
}

/** Drops the trailing spaces padding left. */
function trimEnd(segs: Seg[]): Seg[] {
  const out = [...segs]
  while (out.length > 0) {
    const last = out.at(-1)!
    const text = last.text.trimEnd()
    if (text) {
      out[out.length - 1] = { ...last, text }
      break
    }
    out.pop()
  }
  return out
}

/** A line's chord, word, pronunciation and alternate-lyric rows, with its
 * note at the end of the first; none when nothing shows. */
function lineRows(args: { line: LyricLine; shown: LineShown }): TextRow[] {
  const { line, shown } = args
  const rows: TextRow[] = []
  const chords = shown.showChords
    ? line.chords
        .filter((c) => c.name.trim())
        .map((c) => ({ ...c, name: shown.chordName(c.name) }))
    : []
  // Chords too close together open up the words under them.
  const spread = layoutLine({
    line: { ...line, text: line.text.trimEnd(), chords },
    beatsPerBar: shown.beatsPerBar,
  })
  if (chords.length > 0) {
    const segs: Seg[] = []
    let column = 0
    const placed = chords
      .map((c) => ({ ...c, at: spread.chordColumns.get(c.id) ?? 0 }))
      .sort((a, b) => a.at - b.at)
    for (const chord of placed) {
      if (chord.at > column) {
        segs.push({ text: ' '.repeat(chord.at - column), style: null })
      }
      segs.push({ text: chord.name, style: 'chord' })
      column = chord.at + chord.name.length
    }
    rows.push({ kind: 'chords', segs })
  }
  if (shown.showWords && line.text.trim()) {
    rows.push({
      kind: 'words',
      segs: spread.runs.map((run) => ({
        text: run.text,
        style: run.isFiller ? ('muted' as const) : null,
      })),
    })
  }
  if (shown.showPronunciation && line.pronunciation?.trim()) {
    rows.push({
      kind: 'pronunciation',
      segs: [{ text: line.pronunciation.trim(), style: 'pronunciation' }],
    })
  }
  const alt = shown.showAlt ? plainAlt(line.alt ?? '') : ''
  if (alt)
    rows.push({ kind: 'alt', segs: [{ text: alt, style: 'pronunciation' }] })
  const note = shown.showNotes ? line.note?.trim() : ''
  if (note) {
    // After the words, or the chords of a line without any.
    const row =
      rows.find((r) => r.kind === 'words') ??
      rows.find((r) => r.kind === 'chords')
    const seg: Seg = { text: note, style: 'note' }
    if (row) {
      row.segs.push({ text: ' '.repeat(NOTE_GAP), style: null }, seg)
    } else {
      rows.push({ kind: 'words', segs: [seg] })
    }
  }
  return rows
}

/** A unit's rows; a repeated block has a bar. */
function unitRows(args: { unit: PrintUnit; shown: LineShown }): TextRow[] {
  const { unit, shown } = args
  const isBlock = unit.lines.length > 1 && unit.times > 1
  return unit.lines.flatMap((line) => {
    return lineRows({ line, shown }).map((row) => {
      return isBlock
        ? {
            ...row,
            segs: [{ text: '│ ', style: 'muted' as const }, ...row.segs],
          }
        : row
    })
  })
}

/** Lines side by side: each kind of row is padded and joined across them. */
function joinBlocks(blocks: TextRow[][]): TextRow[] {
  const widths = blocks.map((rows) => {
    return Math.max(0, ...rows.map((row) => rowWidth(row.segs)))
  })
  return ROW_KINDS.filter((kind) => {
    return blocks.some((rows) => rows.some((row) => row.kind === kind))
  }).map((kind) => {
    const segs = blocks.flatMap((rows, i) => {
      const own = rows.find((row) => row.kind === kind)?.segs ?? []
      const gap: Seg[] = i > 0 ? [{ text: ' '.repeat(GAP), style: null }] : []
      return [...gap, ...padTo({ segs: own, width: widths[i] })]
    })
    return { kind, segs: trimEnd(segs) }
  })
}

/** Packs single lines into rows no wider than `widthCh`, in order. */
function packBlocks(args: { blocks: TextRow[][]; widthCh: number }): TextRow[] {
  const rows: TextRow[] = []
  let group: TextRow[][] = []
  let width = 0
  for (const block of args.blocks) {
    const blockWidth = Math.max(0, ...block.map((row) => rowWidth(row.segs)))
    const joined = group.length > 0 ? width + GAP + blockWidth : blockWidth
    if (group.length > 0 && joined > args.widthCh) {
      rows.push(...joinBlocks(group))
      group = []
      width = blockWidth
    } else {
      width = joined
    }
    group.push(block)
  }
  if (group.length > 0) rows.push(...joinBlocks(group))
  return rows
}

/**
 * A run of units (see `joinableRuns`) as text rows. With `join`, single
 * lines share rows up to `widthCh` wide; a repeated block stays on its own.
 */
export function runRows(args: {
  run: PrintUnit[]
  shown: LineShown
  join: boolean
  widthCh: number
}): TextRow[] {
  const { shown, widthCh } = args
  if (!args.join) {
    return args.run.flatMap((unit) => unitRows({ unit, shown }))
  }
  const rows: TextRow[] = []
  let singles: TextRow[][] = []
  const flush = () => {
    rows.push(...packBlocks({ blocks: singles, widthCh }))
    singles = []
  }
  for (const unit of args.run) {
    const block = unitRows({ unit, shown })
    if (block.length === 0) continue
    if (unit.lines.length > 1) {
      flush()
      rows.push(...block)
    } else {
      singles.push(block)
    }
  }
  flush()
  return rows
}
