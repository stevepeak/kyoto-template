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

import type { PrintRole } from './print-nodes'
import {
  type ChordInstrument,
  type PrintableSong,
  type PrintPart,
  type PrintParts,
  songPrintInfo,
} from './print-song'
import type { PrintedArtist } from './printed-artists'

/** Turns a song's Markdown (its "about") into the editor's blocks. */
export type ParseMarkdown = (markdown: string) => JSONContent[]

// The paper's colours.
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

/** A paragraph, styled by its `role`. */
function paragraph(args: {
  content: JSONContent[]
  role?: PrintRole | null
  repeat?: boolean
}): JSONContent {
  return {
    type: 'paragraph',
    attrs: { role: args.role ?? null, repeat: args.repeat ?? false },
    // Text nodes can't be empty.
    content: args.content.filter((node) => node.text !== ''),
  }
}

/** A monospace row that keeps its spaces, so chords line up. */
function monoRow(args: {
  segs: Seg[]
  role: PrintRole
  repeat?: boolean
}): JSONContent {
  return paragraph({
    role: args.role,
    repeat: args.repeat,
    content: args.segs.map((seg) => text(seg)),
  })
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
    return monoRow({
      role: 'chordList',
      segs: [
        { text: label.padEnd(labelWidth), style: 'muted' },
        ...(args.showChords
          ? names.map((name, i) => ({
              text: name.padEnd(widths[i]),
              style: 'chord' as const,
            }))
          : []),
      ],
    })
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
              role: 'section',
              content: [colored({ text: section, color: FAINT })],
            }),
          ]
        : []
    if (isBlank(first)) {
      // A blank line keeps verses apart, but only when it has no words.
      return [
        ...label,
        ...(firstText.trim()
          ? []
          : [paragraph({ role: 'blank', content: [] })]),
      ]
    }
    const rows = runRows({
      run,
      shown,
      join: args.joinLines,
      widthCh: args.widthCh,
    })
    return [
      ...label,
      ...rows.map((row) => {
        // Rows of joined lines stay monospace so they line up.
        const isAside =
          !args.joinLines &&
          (row.kind === 'pronunciation' || row.kind === 'alt')
        return monoRow({
          segs: row.segs,
          role: isAside ? 'aside' : 'lyric',
          repeat: row.isRepeat,
        })
      }),
    ]
  })
}

/**
 * A song as a document, laid out as it prints: its heading (with the QR code
 * beside it), chord list, "about" and lyrics. Lyrics are monospace text with
 * chords spaced over their syllables, joined lines packed to `widthCh`
 * characters.
 */
export function songDoc(args: {
  song: PrintableSong
  capo: number | null
  shown: PrintParts
  /** Who reads the chords over the words: a guitar gets the capo shapes
   * (and the capo printed), a piano the chords as they sound. Unset, they
   * follow the Capo switch. */
  instrument?: ChordInstrument
  /** Where the QR code points. */
  songUrl: string
  /** `1` when the song is the whole page, `2` when it's one of a set. */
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
  // The shapes the guitarist plays, over the words.
  const isShapes =
    args.instrument === undefined
      ? isOn('capo')
      : args.instrument === 'guitar' && isAvailable.capo && isOn('lineChords')
  // Shapes always print with their capo, so they aren't read as sounding.
  const isCapoOn = isShapes || (args.instrument !== 'piano' && isOn('capo'))
  const signature = [
    song.key ? `Key ${song.key}` : null,
    song.bpm ? `${song.bpm} bpm` : null,
    `${song.beatsPerBar}/4`,
  ]
    .filter(Boolean)
    .join(' · ')
  const heading: JSONContent[] = [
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
            role: 'muted',
            content: [colored({ text: song.artist, color: MUTED })],
          }),
        ]
      : []),
    ...(isOn('signature')
      ? [
          paragraph({
            role: 'signature',
            content: [colored({ text: signature, color: MUTED })],
          }),
        ]
      : []),
  ]

  return [
    ...(heading.length > 0 || isOn('qr')
      ? [
          header({
            content: heading,
            isRuled: args.level === 1,
            qr: isOn('qr')
              ? {
                  url: args.songUrl,
                  size: args.level === 1 ? 80 : 56,
                  title: `Open ${song.title.trim() || 'this song'}`,
                }
              : null,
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
        chordName: (name) => {
          return isShapes ? capoShape({ name, capo: capoFret }) : name
        },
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

/** A heading block, with a QR code beside it when there's one. */
function header(args: {
  content: JSONContent[]
  isRuled: boolean
  qr: { url: string; size: number; title: string } | null
}): JSONContent {
  return {
    type: 'printHeader',
    attrs: {
      isRuled: args.isRuled,
      qrUrl: args.qr?.url ?? null,
      qrSize: args.qr?.size ?? 80,
      qrTitle: args.qr?.title ?? null,
    },
    content: args.content,
  }
}

/** An event's lyric sheet: its cover and heading, then every song in
 * `columns` columns. `null` leaves a part out. */
export function eventDoc(args: {
  /** `position` is CSS `object-position`, e.g. `50% 30%`. */
  cover: { url: string; position: string } | null
  name: string | null
  details: string | null
  description: string | null
  artists: {
    artists: PrintedArtist[]
    isPhotoShown: boolean
    isLinkShown: boolean
  } | null
  /** Where the QR code points. */
  qrUrl: string | null
  columns: number
  songs: JSONContent[][]
  parseMarkdown: ParseMarkdown
}): JSONContent[] {
  const heading: JSONContent[] = [
    ...(args.name
      ? [
          {
            type: 'heading',
            attrs: { level: 1 },
            content: [text({ text: args.name })],
          },
        ]
      : []),
    ...(args.details
      ? [
          paragraph({
            role: 'muted',
            content: [colored({ text: args.details, color: MUTED })],
          }),
        ]
      : []),
    ...(args.description ? args.parseMarkdown(args.description) : []),
    ...(args.artists ? [{ type: 'printArtists', attrs: args.artists }] : []),
  ]
  const blocks: JSONContent[] = [
    ...(args.cover
      ? [
          {
            type: 'printCover',
            attrs: { src: args.cover.url, position: args.cover.position },
          },
        ]
      : []),
    ...(heading.length > 0 || args.qrUrl
      ? [
          header({
            content: heading,
            isRuled: true,
            qr: args.qrUrl
              ? {
                  url: args.qrUrl,
                  size: 80,
                  title: `Open ${args.name ?? 'the event'}`,
                }
              : null,
          }),
        ]
      : []),
    ...(args.songs.length > 0
      ? [
          {
            type: 'printColumns',
            attrs: { count: args.columns },
            content: args.songs.map((content) => ({
              type: 'printSong',
              content,
            })),
          },
        ]
      : []),
  ]
  // A document needs a block to put the cursor in.
  return blocks.length > 0 ? blocks : [paragraph({ content: [] })]
}
