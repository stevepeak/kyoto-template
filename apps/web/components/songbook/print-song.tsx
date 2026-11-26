'use client'

import { QRCodeSVG } from 'qrcode.react'

import { MarkdownEditor } from '@/components/markdown/markdown-editor'
import { capoShape, sheetChords, suggestCapo } from '@/lib/songbook/chords'
import type { LyricLine, LyricSheet } from '@/lib/songbook/lyrics'
import {
  joinableRuns,
  normalizeWords,
  type PrintUnit,
  repeatUnits,
  singleUnits,
} from '@/lib/songbook/print-layout'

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
  | 'collapseRepeats'
  | 'joinLines'

export type PrintParts = Record<PrintPart, boolean>

export type PrintGroup<Part extends string> = {
  label: string
  parts: { id: Part; label: string }[]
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
      { id: 'lineChords', label: 'Chords' },
      { id: 'words', label: 'Words' },
      { id: 'pronunciation', label: 'Pronunciation' },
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
  collapseRepeats: false,
  joinLines: false,
}

export type PrintableSong = {
  title: string
  artist: string | null
  key: string | null
  bpm: number | null
  meaning: string | null
  lyrics: LyricSheet
}

/**
 * What a song has to print: its chords, the capo it's printed with (the one
 * it's viewed with, else the suggested one; 0 for none) and which parts it
 * has anything for.
 */
export function songPrintInfo(args: { song: PrintableSong; capo: number }): {
  chords: string[]
  capoFret: number
  isAvailable: PrintParts
} {
  const { song } = args
  const chords = sheetChords(song.lyrics)
  const capoFret = args.capo > 0 ? args.capo : (suggestCapo({ chords }) ?? 0)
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
    collapseRepeats: repeatUnits({
      lines: song.lyrics.lines,
      key: (line) => normalizeWords(line.text),
    }).some((unit) => unit.times > 1),
    joinLines: lyricLines.length > 1,
  }
  return { chords, capoFret, isAvailable }
}

interface PrintedSongProps {
  song: PrintableSong
  /** The capo the chart is viewed with; 0 uses the suggested one. */
  capo: number
  shown: PrintParts
  /** Where the QR code points. */
  songUrl: string
  /** `1` when the song is the whole page, `2` when it's one of a set. */
  level?: 1 | 2
}

/**
 * A song as printed. The paper's colours are fixed (not theme tokens) so it
 * prints as dark text on white whatever the app theme is.
 */
export function PrintedSong({
  song,
  capo,
  shown,
  songUrl,
  level = 1,
}: PrintedSongProps) {
  const { chords, capoFret, isAvailable } = songPrintInfo({ song, capo })
  const isOn = (part: PrintPart) => isAvailable[part] && shown[part]
  const isCapoOn = isOn('capo')
  // With a capo the chart shows the shapes the guitarist plays.
  const chordName = (name: string) => {
    return isCapoOn ? capoShape({ name, capo: capoFret }) : name
  }

  const signature = [
    song.key ? `Key ${song.key}` : null,
    song.bpm ? `${song.bpm} bpm` : null,
    // TODO: a per-song time signature (see `STEPS_PER_BAR`).
    '4/4',
  ]
    .filter(Boolean)
    .join(' · ')
  const Title = level === 1 ? 'h1' : 'h2'

  return (
    <>
      {isOn('title') || isOn('artist') || isOn('signature') || isOn('qr') ? (
        <header
          className={`flex items-start gap-4 break-after-avoid ${
            level === 1 ? 'mb-4 border-b border-[#bbb] pb-3' : 'mb-2'
          }`}
        >
          <div className="min-w-0 flex-1">
            {isOn('title') ? (
              <Title
                className={`font-bold tracking-tight ${
                  level === 1 ? 'text-3xl' : 'text-xl'
                }`}
              >
                {song.title}
              </Title>
            ) : null}
            {isOn('artist') ? (
              <p className="text-[#555]">{song.artist}</p>
            ) : null}
            {isOn('signature') ? (
              <p className="mt-1 font-mono text-xs text-[#555]">{signature}</p>
            ) : null}
          </div>
          {isOn('qr') ? (
            <QRCodeSVG
              value={songUrl}
              size={level === 1 ? 80 : 56}
              marginSize={0}
              bgColor="#fff"
              fgColor="#111"
              title={`Open ${song.title.trim() || 'this song'}`}
              className="shrink-0"
            />
          ) : null}
        </header>
      ) : null}

      {isOn('chordList') || isCapoOn ? (
        <ChordList
          chords={chords}
          showChords={isOn('chordList')}
          capo={isCapoOn ? capoFret : 0}
        />
      ) : null}

      {isOn('about') && song.meaning ? (
        <div className="mb-4 text-[15px]">
          <MarkdownEditor readOnly value={song.meaning} className="" />
        </div>
      ) : null}

      {isOn('lineChords') || isOn('words') || isOn('pronunciation') ? (
        <PrintLyrics
          lines={song.lyrics.lines}
          chordName={chordName}
          showChords={isOn('lineChords')}
          showWords={isOn('words')}
          showPronunciation={isOn('pronunciation')}
          collapseRepeats={isOn('collapseRepeats')}
          joinLines={isOn('joinLines')}
        />
      ) : null}
    </>
  )
}

interface ChordListProps {
  chords: string[]
  showChords: boolean
  /** The capo whose shapes are listed under the chords; 0 for none. */
  capo: number
}

/** The song's chords, and the guitar shapes for the capo under them. */
function ChordList({ chords, showChords, capo }: ChordListProps) {
  return (
    <div
      className="mb-4 grid w-fit items-center gap-x-4 gap-y-1 font-mono text-sm"
      style={{
        gridTemplateColumns: `max-content repeat(${chords.length}, max-content)`,
      }}
    >
      {showChords ? (
        <>
          <span className="text-xs text-[#666]">Chords</span>
          {chords.map((name) => (
            <span key={name} className="font-bold">
              {name}
            </span>
          ))}
        </>
      ) : null}
      {capo > 0 ? (
        <>
          <span className="text-xs text-[#666]">Capo {capo}</span>
          {showChords
            ? chords.map((name) => (
                <span key={name} className="font-bold">
                  {capoShape({ name, capo })}
                </span>
              ))
            : null}
        </>
      ) : null}
    </div>
  )
}

type LineShown = {
  chordName: (name: string) => string
  showChords: boolean
  showWords: boolean
  showPronunciation: boolean
}

interface PrintLyricsProps extends LineShown {
  lines: LyricLine[]
  /** Print a line (or block) sung again straight after once, marked `×N`. */
  collapseRepeats: boolean
  /** Let the lines of a stanza share a row when they fit side by side. */
  joinLines: boolean
}

/** The lyric lines, collapsed and joined as asked. */
function PrintLyrics({
  lines,
  collapseRepeats,
  joinLines,
  ...shown
}: PrintLyricsProps) {
  // What's printed of a line; lines that print the same are repeats.
  const lineKey = (line: LyricLine) => {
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
  const units = collapseRepeats
    ? repeatUnits({ lines, key: lineKey })
    : singleUnits(lines)
  const runs = joinLines
    ? joinableRuns({
        units,
        isBlank: (unit) => {
          return unit.lines.length === 1 && lineKey(unit.lines[0]) === ''
        },
      })
    : units.map((unit) => [unit])

  return (
    <div className="flex flex-col font-mono text-[15px] leading-snug">
      {runs.map((run) => {
        const first = run[0]
        const section = first.lines[0].section
        return (
          <div key={first.lines[0].id}>
            {section ? (
              <p className="mt-4 mb-1 font-sans text-[11px] font-semibold tracking-widest text-[#666] uppercase">
                {section}
              </p>
            ) : null}
            {run.length > 1 ? (
              <div className="flex flex-wrap items-end gap-x-[3ch]">
                {run.map((unit) => (
                  <PrintUnitView
                    key={unit.lines[0].id}
                    unit={unit}
                    {...shown}
                  />
                ))}
              </div>
            ) : (
              <PrintUnitView unit={first} {...shown} />
            )}
          </div>
        )
      })}
    </div>
  )
}

interface PrintUnitViewProps extends LineShown {
  unit: PrintUnit
}

/** A line, or a block of lines, with how many times it's sung. */
function PrintUnitView({ unit, ...shown }: PrintUnitViewProps) {
  const lines = unit.lines.map((line) => (
    <PrintLine key={line.id} line={line} {...shown} />
  ))
  if (unit.times === 1) return <>{lines}</>
  return (
    <div className="flex items-end gap-2 break-inside-avoid">
      <div
        className={
          unit.lines.length > 1 ? 'border-l-2 border-[#bbb] pl-2' : undefined
        }
      >
        {lines}
      </div>
      <span className="py-0.5 font-sans text-xs font-semibold text-[#666]">
        ×{unit.times}
      </span>
    </div>
  )
}

interface PrintLineProps extends LineShown {
  line: LyricLine
}

/** One lyric line: chords over the words (both monospace, so a chord's `at`
 * is its column in `ch`), and how to say it under them. Its section label is
 * printed by `PrintLyrics`. */
function PrintLine({
  line,
  chordName,
  showChords,
  showWords,
  showPronunciation,
}: PrintLineProps) {
  const chords = showChords ? line.chords.filter((c) => c.name.trim()) : []
  const hasWords = showWords && line.text.trim()
  const pronunciation = showPronunciation ? line.pronunciation : null
  const isEmpty = chords.length === 0 && !hasWords && !pronunciation
  // Chords can sit past the words; the line is as wide as its last chord.
  const chordsEnd = Math.max(
    0,
    ...chords.map((c) => c.at + chordName(c.name).length),
  )

  if (isEmpty) {
    // A blank line keeps verses apart, but only when it has no words.
    return line.text.trim() ? null : <div className="h-3" />
  }
  return (
    <div
      className="break-inside-avoid py-0.5"
      style={{ minWidth: `${chordsEnd}ch` }}
    >
      {chords.length > 0 ? (
        <div className="relative h-5 font-bold">
          {chords.map((chord) => (
            <span
              key={chord.id}
              className="absolute whitespace-nowrap"
              style={{ left: `${chord.at}ch` }}
            >
              {chordName(chord.name)}
            </span>
          ))}
        </div>
      ) : null}
      {hasWords ? <p className="whitespace-pre">{line.text}</p> : null}
      {pronunciation ? (
        <p className="font-sans text-[13px] text-[#555] italic">
          {pronunciation}
        </p>
      ) : null}
    </div>
  )
}
