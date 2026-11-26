// Lyrics as plain monospace text rows, for the editable print: chords are
// spaced out over their syllables, and joined lines are padded side by side.

import type { LyricLine } from './lyrics'
import { normalizeWords, type PrintUnit } from './print-layout'

export type SegStyle = 'chord' | 'pronunciation' | 'muted'
/** A run of text in one style; `null` is plain. */
export type Seg = { text: string; style: SegStyle | null }
type RowKind = 'chords' | 'words' | 'pronunciation'
export type TextRow = { kind: RowKind; segs: Seg[] }

/** Which parts of a line are printed. */
export type LineShown = {
  chordName: (name: string) => string
  showChords: boolean
  showWords: boolean
  showPronunciation: boolean
}

/** Spaces between lines joined on one row. */
const GAP = 3
const ROW_KINDS: RowKind[] = ['chords', 'words', 'pronunciation']

/** What's printed of a line, to compare for repeats; `''` when nothing is. */
export function lineKey(args: { line: LyricLine; shown: LineShown }): string {
  const { line, shown } = args
  const parts = [
    shown.showWords ? normalizeWords(line.text) : '',
    shown.showChords
      ? line.chords
          .filter((c) => c.name.trim())
          .map((c) => `${c.at}:${c.name}`)
          .join(' ')
      : '',
    shown.showPronunciation ? normalizeWords(line.pronunciation ?? '') : '',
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

/** A line's chord, word and pronunciation rows; none when nothing shows. */
function lineRows(args: { line: LyricLine; shown: LineShown }): TextRow[] {
  const { line, shown } = args
  const rows: TextRow[] = []
  if (shown.showChords) {
    const segs: Seg[] = []
    let column = 0
    const chords = line.chords
      .filter((c) => c.name.trim())
      .toSorted((a, b) => a.at - b.at)
    for (const chord of chords) {
      // Chords too close together are nudged right to keep a space between.
      const at = Math.max(chord.at, column === 0 ? 0 : column + 1)
      if (at > column) segs.push({ text: ' '.repeat(at - column), style: null })
      const name = shown.chordName(chord.name)
      segs.push({ text: name, style: 'chord' })
      column = at + name.length
    }
    if (segs.length > 0) rows.push({ kind: 'chords', segs })
  }
  if (shown.showWords && line.text.trim()) {
    rows.push({
      kind: 'words',
      segs: [{ text: line.text.trimEnd(), style: null }],
    })
  }
  if (shown.showPronunciation && line.pronunciation?.trim()) {
    rows.push({
      kind: 'pronunciation',
      segs: [{ text: line.pronunciation.trim(), style: 'pronunciation' }],
    })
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
