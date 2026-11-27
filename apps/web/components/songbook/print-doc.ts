import type { JSONContent } from '@tiptap/react'

import { capoShape } from '@/lib/songbook/chords'
import type { LyricLine } from '@/lib/songbook/lyrics'
import {
  joinableRuns,
  repeatUnits,
  singleUnits,
} from '@/lib/songbook/print-layout'
import {
  type LineShown,
  lineKey,
  runRows,
  type Seg,
  type SegStyle,
} from '@/lib/songbook/print-text'

import {
  type PrintableSong,
  type PrintPart,
  type PrintParts,
  songPrintInfo,
} from './print-song'

/** Turns a song's Markdown (its "about") into the editor's blocks. */
export type ParseMarkdown = (markdown: string) => JSONContent[]

// The paper's colours, as in `PrintedSong`.
const MUTED = '#555'
const FAINT = '#666'

const MARKS: Record<SegStyle, JSONContent['marks']> = {
  chord: [{ type: 'bold' }],
  pronunciation: [
    { type: 'italic' },
    { type: 'textStyle', attrs: { color: MUTED } },
  ],
  note: [{ type: 'italic' }, { type: 'textStyle', attrs: { color: FAINT } }],
  muted: [{ type: 'bold' }, { type: 'textStyle', attrs: { color: FAINT } }],
}

function text(args: { text: string; style?: SegStyle | null }): JSONContent {
  return {
    type: 'text',
    text: args.text,
    ...(args.style ? { marks: MARKS[args.style] } : {}),
  }
}

/** A paragraph; `mono` ones keep their spacing so chords line up. */
function paragraph(args: {
  content: JSONContent[]
  mono?: boolean
  wide?: boolean
}): JSONContent {
  return {
    type: 'paragraph',
    attrs: { mono: args.mono ?? false, wide: args.wide ?? false },
    // Text nodes can't be empty.
    content: args.content.filter((node) => node.text !== ''),
  }
}

function monoRow(segs: Seg[]): JSONContent {
  return paragraph({ mono: true, content: segs.map((seg) => text(seg)) })
}

function colored(args: { text: string; color: string }): JSONContent {
  return {
    type: 'text',
    text: args.text,
    marks: [{ type: 'textStyle', attrs: { color: args.color } }],
  }
}

/** The chord list as two aligned rows: the chords, and the capo shapes. */
function chordListRows(args: {
  chords: string[]
  showChords: boolean
  capo: number
}): JSONContent[] {
  const { chords, capo } = args
  const shapes = chords.map((name) => capoShape({ name, capo }))
  const labels = ['Chords', capo > 0 ? `Capo ${capo}` : '']
  const labelWidth = Math.max(...labels.map((l) => l.length)) + 2
  const widths = chords.map((name, i) => {
    return Math.max(name.length, capo > 0 ? shapes[i].length : 0) + 2
  })
  const row = (label: string, names: string[]): JSONContent => {
    return monoRow([
      { text: label.padEnd(labelWidth), style: 'muted' },
      ...(args.showChords
        ? names.map((name, i) => ({
            text: name.padEnd(widths[i]),
            style: 'chord' as const,
          }))
        : []),
    ])
  }
  return [
    ...(args.showChords ? [row('Chords', chords)] : []),
    ...(capo > 0 ? [row(labels[1], shapes)] : []),
  ]
}

function lyricBlocks(args: {
  lines: LyricLine[]
  shown: LineShown
  showSections: boolean
  collapseRepeats: boolean
  joinLines: boolean
  widthCh: number
}): JSONContent[] {
  const { lines, shown } = args
  const key = (line: LyricLine) => lineKey({ line, shown })
  const units = args.collapseRepeats
    ? repeatUnits({ lines, key })
    : singleUnits(lines)
  const isBlank = (unit: (typeof units)[number]) => {
    return unit.lines.length === 1 && key(unit.lines[0]) === ''
  }
  const runs = args.joinLines
    ? joinableRuns({ units, isBlank })
    : units.map((unit) => [unit])

  return runs.flatMap((run) => {
    const first = run[0]
    const { section, text: firstText } = first.lines[0]
    const label =
      section && args.showSections
        ? [
            paragraph({
              content: [text({ text: section.toUpperCase(), style: 'muted' })],
            }),
          ]
        : []
    if (isBlank(first)) {
      // A blank line keeps verses apart, but only when it has no words.
      return [...label, ...(firstText.trim() ? [] : [monoRow([])])]
    }
    const rows = runRows({
      run,
      shown,
      join: args.joinLines,
      widthCh: args.widthCh,
    })
    return [...label, ...rows.map((row) => monoRow(row.segs))]
  })
}

/**
 * A song as an editable document: what `PrintedSong` prints with the same
 * parts, as headings and paragraphs. Lyrics are monospace text with chords
 * spaced over their syllables, joined lines packed to `widthCh` characters.
 * The QR code isn't part of it; the page places that.
 */
export function songDoc(args: {
  song: PrintableSong
  capo: number
  shown: PrintParts
  level: 1 | 2
  widthCh: number
  parseMarkdown: ParseMarkdown
}): JSONContent[] {
  const { song, shown } = args
  const { chords, capoFret, isAvailable } = songPrintInfo({
    song,
    capo: args.capo,
  })
  const isOn = (part: PrintPart) => isAvailable[part] && shown[part]
  const isCapoOn = isOn('capo')
  const signature = [
    song.key ? `Key ${song.key}` : null,
    song.bpm ? `${song.bpm} bpm` : null,
    '4/4',
  ]
    .filter(Boolean)
    .join(' · ')

  return [
    ...(isOn('title')
      ? [
          {
            type: 'heading',
            attrs: { level: args.level },
            content: [text({ text: song.title })],
          },
        ]
      : []),
    ...(isOn('artist') && song.artist
      ? [
          paragraph({
            content: [colored({ text: song.artist, color: MUTED })],
          }),
        ]
      : []),
    ...(isOn('signature')
      ? [
          paragraph({
            mono: true,
            content: [colored({ text: signature, color: MUTED })],
          }),
        ]
      : []),
    ...(isOn('chordList') || isCapoOn
      ? chordListRows({
          chords,
          showChords: isOn('chordList'),
          capo: isCapoOn ? capoFret : 0,
        })
      : []),
    ...(isOn('about') && song.meaning ? args.parseMarkdown(song.meaning) : []),
    ...lyricBlocks({
      lines: song.lyrics.lines,
      shown: {
        // With a capo the chart shows the shapes the guitarist plays.
        chordName: (name) => {
          return isCapoOn ? capoShape({ name, capo: capoFret }) : name
        },
        beatsPerBar: song.beatsPerBar,
        showChords: isOn('lineChords'),
        showWords: isOn('words'),
        showPronunciation: isOn('pronunciation'),
        showAlt: isOn('alt'),
        showNotes: isOn('notes'),
      },
      showSections: isOn('sections'),
      collapseRepeats: isOn('collapseRepeats'),
      joinLines: isOn('joinLines'),
      widthCh: args.widthCh,
    }),
  ]
}

/** An event's heading, spanning every column. */
export function eventHeadingDoc(args: {
  name: string | null
  details: string | null
}): JSONContent[] {
  return [
    ...(args.name
      ? [
          {
            type: 'heading',
            attrs: { level: 1, wide: true },
            content: [text({ text: args.name })],
          },
        ]
      : []),
    ...(args.details
      ? [
          paragraph({
            wide: true,
            content: [colored({ text: args.details, color: MUTED })],
          }),
        ]
      : []),
  ]
}
