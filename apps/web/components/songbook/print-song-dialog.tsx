'use client'

import { Printer, X } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { MarkdownEditor } from '@/components/markdown/markdown-editor'
import {
  primaryButtonClass,
  secondaryButtonClass,
} from '@/components/settings/styles'
import { capoShape, sheetChords, suggestCapo } from '@/lib/songbook/chords'
import type { LyricLine, LyricSheet } from '@/lib/songbook/lyrics'

import { ToggleSwitch } from './toggle-switch'

/** The dialog's class; `globals.css` prints only it while it's open. */
const PRINT_DIALOG_CLASS = 'song-print-dialog'

type PrintPart =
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

const GROUPS: { label: string; parts: { id: PrintPart; label: string }[] }[] = [
  {
    label: 'Heading',
    parts: [
      { id: 'title', label: 'Title' },
      { id: 'artist', label: 'Artist' },
      { id: 'signature', label: 'Key & tempo' },
      { id: 'qr', label: 'QR code to this song' },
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
]

type PrintableSong = {
  title: string
  artist: string | null
  key: string | null
  bpm: number | null
  meaning: string | null
  lyrics: LyricSheet
}

interface PrintSongDialogProps {
  songId: string
  song: PrintableSong
  /** The capo the chart is viewed with; 0 uses the suggested one. */
  capo: number
  onClose: () => void
}

/**
 * A preview of the song as printed, with each part switched on or off. The
 * paper's colours are fixed (not theme tokens) so it prints as dark text on
 * white whatever the app theme is.
 */
export function PrintSongDialog({
  songId,
  song,
  capo,
  onClose,
}: PrintSongDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const [shown, setShown] = useState<Record<PrintPart, boolean>>({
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
  })

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  const chords = sheetChords(song.lyrics)
  const capoFret = capo > 0 ? capo : (suggestCapo({ chords }) ?? 0)
  const isCapoOn = shown.capo && capoFret > 0
  // With a capo the chart shows the shapes the guitarist plays.
  const chordName = (name: string) => {
    return isCapoOn ? capoShape({ name, capo: capoFret }) : name
  }

  // Parts the song has nothing for aren't offered.
  const isAvailable: Record<PrintPart, boolean> = {
    title: Boolean(song.title.trim()),
    artist: Boolean(song.artist),
    signature: Boolean(song.key || song.bpm),
    qr: true,
    chordList: chords.length > 0,
    capo: capoFret > 0,
    about: Boolean(song.meaning?.trim()),
    lineChords: chords.length > 0,
    words: song.lyrics.lines.some((line) => line.text.trim()),
    pronunciation: song.lyrics.lines.some((line) => line.pronunciation),
  }
  const isOn = (part: PrintPart) => isAvailable[part] && shown[part]

  // Only rendered after a click, so `window` is always there.
  // TODO: a public song page, so the code works for people not signed in.
  const songUrl = `${window.location.origin}/songs/${songId}`

  const print = () => {
    // The browser names the PDF after the page title.
    const pageTitle = document.title
    if (song.title.trim()) document.title = song.title.trim()
    window.print()
    document.title = pageTitle
  }

  const signature = [
    song.key ? `Key ${song.key}` : null,
    song.bpm ? `${song.bpm} bpm` : null,
    // TODO: a per-song time signature (see `STEPS_PER_BAR`).
    '4/4',
  ]
    .filter(Boolean)
    .join(' · ')

  return createPortal(
    <dialog
      ref={ref}
      onClose={onClose}
      // A click on the backdrop lands on the <dialog> itself.
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close()
      }}
      className={`${PRINT_DIALOG_CLASS} m-auto h-[90vh] w-full max-w-5xl overflow-hidden rounded-xl border bg-background p-0 text-foreground shadow-xl`}
    >
      <div className="flex h-full flex-col md:flex-row print:block">
        <aside className="flex shrink-0 flex-col gap-4 border-b p-5 md:w-60 md:border-r md:border-b-0 print:hidden">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Print</h2>
            <button
              type="button"
              onClick={() => ref.current?.close()}
              aria-label="Close"
              className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-4 overflow-y-auto md:flex-col">
            {GROUPS.map((group) => (
              <fieldset key={group.label} className="-mx-2 flex flex-col">
                <legend className="mb-1 px-2 text-xs font-medium text-muted-foreground">
                  {group.label}
                </legend>
                {group.parts.map((part) => (
                  <ToggleSwitch
                    key={part.id}
                    label={
                      part.id === 'capo' && capoFret > 0
                        ? `Capo ${capoFret}`
                        : part.label
                    }
                    isOn={isOn(part.id)}
                    isDisabled={!isAvailable[part.id]}
                    onChange={(isOn) => setShown({ ...shown, [part.id]: isOn })}
                  />
                ))}
              </fieldset>
            ))}
          </div>
          <div className="mt-auto flex gap-2">
            <button
              type="button"
              onClick={() => ref.current?.close()}
              className={secondaryButtonClass}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={print}
              className={primaryButtonClass}
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print
            </button>
          </div>
        </aside>

        <div className="flex-1 overflow-y-auto bg-muted p-6 print:overflow-visible print:bg-transparent print:p-0">
          <article className="mx-auto max-w-[8.5in] bg-[#fff] p-12 text-[#111] shadow-sm print:max-w-none print:p-0 print:shadow-none">
            {isOn('title') ||
            isOn('artist') ||
            isOn('signature') ||
            isOn('qr') ? (
              <header className="mb-4 flex items-start gap-4 border-b border-[#bbb] pb-3">
                <div className="min-w-0 flex-1">
                  {isOn('title') ? (
                    <h1 className="text-3xl font-bold tracking-tight">
                      {song.title}
                    </h1>
                  ) : null}
                  {isOn('artist') ? (
                    <p className="text-[#555]">{song.artist}</p>
                  ) : null}
                  {isOn('signature') ? (
                    <p className="mt-1 font-mono text-xs text-[#555]">
                      {signature}
                    </p>
                  ) : null}
                </div>
                {isOn('qr') ? (
                  <QRCodeSVG
                    value={songUrl}
                    size={80}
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
              <div className="flex flex-col font-mono text-[15px] leading-snug">
                {song.lyrics.lines.map((line) => (
                  <PrintLine
                    key={line.id}
                    line={line}
                    chordName={chordName}
                    showChords={isOn('lineChords')}
                    showWords={isOn('words')}
                    showPronunciation={isOn('pronunciation')}
                  />
                ))}
              </div>
            ) : null}
          </article>
        </div>
      </div>
    </dialog>,
    document.body,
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

interface PrintLineProps {
  line: LyricLine
  chordName: (name: string) => string
  showChords: boolean
  showWords: boolean
  showPronunciation: boolean
}

/** One lyric line: chords over the words (both monospace, so a chord's `at`
 * is its column in `ch`), and how to say it under them. */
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

  return (
    <>
      {line.section ? (
        <p className="mt-4 mb-1 font-sans text-[11px] font-semibold tracking-widest text-[#666] uppercase">
          {line.section}
        </p>
      ) : null}
      {isEmpty ? (
        // A blank line keeps verses apart, but only when it has no words.
        line.text.trim() ? null : (
          <div className="h-3" />
        )
      ) : (
        <div className="break-inside-avoid py-0.5">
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
      )}
    </>
  )
}
