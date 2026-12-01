import { sheetChords, suggestCapo } from '@/lib/songbook/chords'
import type { LyricSheet } from '@/lib/songbook/lyrics'
import { normalizeWords, repeatUnits } from '@/lib/songbook/print-layout'

export type PrintPart =
  | 'title'
  | 'artist'
  | 'signature'
  | 'qr'
  | 'chordList'
  | 'capo'
  | 'about'
  | 'lineChords'
  | 'words'
  | 'pronunciation'
  | 'alt'
  | 'notes'
  | 'sections'
  | 'collapseRepeats'
  | 'joinLines'

export type PrintParts = Record<PrintPart, boolean>

/** Which instrument the chords over the words are printed for. */
export type ChordInstrument = 'guitar' | 'piano'

export type PrintGroup<Part extends string> = {
  label: string
  /** `isNested` indents a part that only applies when the one above is on. */
  parts: { id: Part; label: string; isNested?: boolean }[]
}

export const SONG_PRINT_GROUPS: PrintGroup<PrintPart>[] = [
  {
    label: 'Heading',
    parts: [
      { id: 'title', label: 'Title' },
      { id: 'artist', label: 'Artist' },
      { id: 'signature', label: 'Key & tempo' },
      { id: 'qr', label: 'QR code to the song' },
    ],
  },
  {
    label: 'Chords',
    parts: [
      { id: 'chordList', label: 'Chord list' },
      { id: 'capo', label: 'Capo' },
    ],
  },
  { label: 'About', parts: [{ id: 'about', label: 'About this song' }] },
  {
    label: 'Lyrics',
    parts: [
      { id: 'lineChords', label: 'Chords over words' },
      { id: 'words', label: 'Lyrics' },
      { id: 'pronunciation', label: 'Pronunciation' },
      { id: 'alt', label: 'Alternate lyrics' },
      { id: 'notes', label: 'Notes' },
      { id: 'sections', label: 'Section names' },
    ],
  },
  {
    label: 'Save space',
    parts: [
      { id: 'collapseRepeats', label: 'Collapse repeated lines' },
      { id: 'joinLines', label: 'Join short lines' },
    ],
  },
]

/** Everything the song has, laid out line by line as written. */
export const DEFAULT_SONG_PARTS: PrintParts = {
  title: true,
  artist: true,
  signature: true,
  qr: true,
  chordList: true,
  capo: true,
  about: true,
  lineChords: true,
  words: true,
  pronunciation: true,
  alt: true,
  notes: true,
  sections: true,
  collapseRepeats: false,
  joinLines: false,
}

export type PrintableSong = {
  title: string
  artist: string | null
  key: string | null
  bpm: number | null
  /** The time signature: quarter-note beats in a bar, e.g. 3 for 3/4. */
  beatsPerBar: number
  meaning: string | null
  lyrics: LyricSheet
}

/**
 * What a song has to print: its chords, the capo it's printed with (the
 * song's; the suggested one when it has none picked; 0 for none) and which
 * parts it has anything for.
 */
export function songPrintInfo(args: {
  song: PrintableSong
  capo: number | null
}): {
  chords: string[]
  capoFret: number
  isAvailable: PrintParts
} {
  const { song } = args
  const chords = sheetChords(song.lyrics)
  const capoFret = args.capo ?? suggestCapo({ chords }) ?? 0
  const lyricLines = song.lyrics.lines.filter((line) => line.text.trim())
  const isAvailable: PrintParts = {
    title: Boolean(song.title.trim()),
    artist: Boolean(song.artist),
    signature: Boolean(song.key || song.bpm),
    qr: true,
    chordList: chords.length > 0,
    capo: capoFret > 0,
    about: Boolean(song.meaning?.trim()),
    lineChords: chords.length > 0,
    words: lyricLines.length > 0,
    pronunciation: song.lyrics.lines.some((line) => line.pronunciation),
    alt: song.lyrics.lines.some((line) => line.alt),
    notes: song.lyrics.lines.some((line) => line.note),
    sections: song.lyrics.lines.some((line) => line.section),
    collapseRepeats: repeatUnits({
      lines: song.lyrics.lines,
      key: (line) => normalizeWords(line.text),
    }).some((unit) => unit.times > 1),
    joinLines: lyricLines.length > 1,
  }
  return { chords, capoFret, isAvailable }
}
