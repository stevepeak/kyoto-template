'use client'

import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
} from 'lucide-react'
import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react'

import {
  chordChanges,
  fingering,
  inversion,
  inversionChoices,
  moveOctave,
  noteName,
  type PianoVoicings,
  pitchName,
  songVoicings,
  withoutVoicing,
} from '@/lib/songbook/piano'
import type { Timeline } from '@/lib/songbook/timeline'

import { PianoKeyboard } from './piano-keyboard'
import { usePlayback, usePlaybackStore } from './use-playback'

interface PianoViewProps {
  timeline: Timeline
  /** The voicings the user chose; the rest are suggested. */
  voicings: PianoVoicings
  onVoicingsChange: (voicings: PianoVoicings, label: string) => void
}

/** How much each chord further from the current one fades, and how faint
 * the furthest get. */
const CHIP_FADE_STEP = 0.18
const CHIP_MIN_OPACITY = 0.25

const pillButtonClass =
  'inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40'

/** Learn the chords on the piano: each chord's keys and fingers, where the
 * next one goes, and a voicing per chord that can be changed and is saved
 * with the song. Steps through the chords by hand or follows Play along;
 * full screen is made for a phone on its side. */
export function PianoView({
  timeline,
  voicings,
  onVoicingsChange,
}: PianoViewProps) {
  const changes = useMemo(() => chordChanges(timeline), [timeline])
  const resolved = useMemo(() => {
    return songVoicings({ chords: changes.map((c) => c.name), saved: voicings })
  }, [changes, voicings])
  const playback = usePlaybackStore()
  const [index, setIndex] = useState(0)
  const [isEditing, setIsEditing] = useState(false)
  const [isFullScreen, setIsFullScreen] = useState(false)

  // While playing along, the chord follows the song.
  const playingIndex = usePlayback(({ state, position }) => {
    if (!state.isPlaying) return null
    const at = changes.findLastIndex((c) => c.position <= position)
    return Math.max(0, at)
  })
  const [followed, setFollowed] = useState<number | null>(null)
  if (playingIndex !== followed) {
    setFollowed(playingIndex)
    if (playingIndex !== null) setIndex(playingIndex)
  }

  const count = changes.length
  const current = Math.min(index, Math.max(0, count - 1))
  const go = (to: number) => {
    const next = (to + count) % count
    const change = changes[next]
    if (!change) return
    if (playback.getState().isPlaying) playback.playFrom(change.position)
    else setIndex(next)
  }
  const goRef = useRef(go)
  useEffect(() => {
    goRef.current = go
  })

  // Full screen takes the arrow keys for stepping, and Escape to leave.
  useEffect(() => {
    if (!isFullScreen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsFullScreen(false)
      else if (event.key === 'ArrowRight') goRef.current(current + 1)
      else if (event.key === 'ArrowLeft') goRef.current(current - 1)
      else return
      event.preventDefault()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isFullScreen, current])

  // Keep the current chord's chip in view.
  const chipsRef = useRef(new Map<number, HTMLButtonElement>())
  useEffect(() => {
    chipsRef.current
      .get(current)
      ?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [current])

  const change = changes[current]
  const voicing = change ? resolved.get(change.name) : undefined
  if (!change || !voicing) {
    return (
      <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
        Add chords in Chords to learn them on the piano here.
      </p>
    )
  }

  const { name } = change
  const { notes } = voicing
  const nextChange = changes[(current + 1) % count]
  const nextVoicing = nextChange ? resolved.get(nextChange.name) : undefined
  const nextNotes = nextVoicing?.notes ?? []
  const held = nextNotes.filter((n) => notes.includes(n)).length
  const moving = nextNotes.length - held
  const showsNext = !isEditing && count > 1 && nextChange !== undefined

  const save = (to: number[], label: string) => {
    onVoicingsChange({ ...voicings, [name]: to }, label)
  }
  const choices = inversionChoices({ name, notes })
  const up = moveOctave({ notes, by: 1 })
  const down = moveOctave({ notes, by: -1 })
  const range = `${noteName(notes[0] ?? 0)} – ${noteName(notes.at(-1) ?? 0)}`
  const badge = (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${
        voicing.isSaved
          ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
          : 'border border-border text-muted-foreground'
      }`}
    >
      {voicing.isSaved ? 'Your voicing' : 'Suggested'}
    </span>
  )

  return (
    <div
      className={
        isFullScreen
          ? 'fixed inset-0 z-50 flex flex-col gap-2 overflow-y-auto bg-background p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:gap-3 sm:p-4'
          : 'flex flex-col gap-3 rounded-xl border border-border bg-card p-3'
      }
    >
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto py-0.5">
          {changes.map((c, i) => {
            const isCurrent = i === current
            const v = resolved.get(c.name)
            const fade = Math.max(
              CHIP_MIN_OPACITY,
              1 - Math.abs(i - current) * CHIP_FADE_STEP,
            )
            return (
              <button
                key={`${c.position}-${c.name}`}
                ref={(el) => {
                  if (el) chipsRef.current.set(i, el)
                  else chipsRef.current.delete(i)
                }}
                type="button"
                onClick={() => go(i)}
                aria-current={isCurrent ? 'step' : undefined}
                style={{ '--fade': fade } as CSSProperties}
                className={`relative flex h-11 min-w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg border px-2 font-mono opacity-(--fade) transition-opacity hover:opacity-100 focus-visible:opacity-100 ${
                  isCurrent
                    ? 'border-amber-400 bg-amber-400 text-stone-900'
                    : 'border-border bg-background text-foreground hover:bg-muted'
                }`}
              >
                <span className="text-sm leading-none font-bold">{c.name}</span>
                <span
                  className={`text-[10px] leading-none ${
                    isCurrent ? 'text-stone-700' : 'text-muted-foreground'
                  }`}
                >
                  {v ? inversion({ name: c.name, notes: v.notes }).short : ''}
                </span>
                {v?.isSaved ? (
                  <span
                    aria-label="Your voicing"
                    className="absolute top-1 right-1 size-1.5 rounded-full bg-blue-500"
                  />
                ) : null}
              </button>
            )
          })}
        </div>
        <button
          type="button"
          aria-pressed={isEditing}
          onClick={() => setIsEditing((e) => !e)}
          className={
            isEditing
              ? `${pillButtonClass} border-blue-500 bg-blue-500 text-white hover:bg-blue-600`
              : pillButtonClass
          }
        >
          <Pencil className="h-4 w-4" aria-hidden="true" />
          {isEditing ? 'Done' : 'Voicing'}
        </button>
        <button
          type="button"
          onClick={() => setIsFullScreen((f) => !f)}
          aria-label={isFullScreen ? 'Leave full screen' : 'Full screen'}
          className={pillButtonClass}
        >
          {isFullScreen ? (
            <Minimize2 className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {isFullScreen ? (
        <p className="hidden rounded-lg bg-muted px-3 py-2 text-center text-sm text-muted-foreground portrait:block sm:portrait:hidden">
          Turn your phone sideways for the whole keyboard.
        </p>
      ) : null}

      {isEditing ? (
        <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
          <div className="flex flex-col">
            <span className="text-xs text-muted-foreground">Voicing for</span>
            <span className="font-mono text-3xl leading-tight font-bold">
              {name}
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Inversion</span>
            <div className="flex gap-1 rounded-lg bg-muted p-1">
              {choices.map((choice) => (
                <button
                  key={choice.label}
                  type="button"
                  aria-pressed={choice.isCurrent}
                  onClick={() => {
                    if (choice.isCurrent) return
                    const { long } = inversion({ name, notes: choice.notes })
                    save(choice.notes, `Played ${name} on the piano in ${long}`)
                  }}
                  className={`h-9 min-w-12 rounded-md px-2.5 text-sm font-semibold ${
                    choice.isCurrent
                      ? 'bg-amber-400 text-stone-900'
                      : 'text-foreground hover:bg-background'
                  }`}
                >
                  {choice.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">
              Where on the keyboard
            </span>
            <div className="flex items-center gap-1 rounded-lg bg-muted p-1">
              <button
                type="button"
                disabled={!down}
                onClick={() => {
                  if (down)
                    save(down, `Moved ${name} down an octave on the piano`)
                }}
                aria-label="Down an octave"
                className="flex size-9 items-center justify-center rounded-md hover:bg-background disabled:opacity-40"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="w-24 text-center text-sm font-semibold">
                {range}
              </span>
              <button
                type="button"
                disabled={!up}
                onClick={() => {
                  if (up) save(up, `Moved ${name} up an octave on the piano`)
                }}
                aria-label="Up an octave"
                className="flex size-9 items-center justify-center rounded-md hover:bg-background disabled:opacity-40"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {badge}
            <button
              type="button"
              disabled={!voicing.isSaved}
              onClick={() => {
                onVoicingsChange(
                  withoutVoicing({ saved: voicings, name }),
                  `Put ${name} back to the suggested piano voicing`,
                )
              }}
              className={pillButtonClass}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Use suggested
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => go(current - 1)}
            aria-label="Previous chord"
            className="flex h-16 w-12 shrink-0 items-center justify-center rounded-xl border border-border bg-background hover:bg-muted sm:w-14"
          >
            <ChevronLeft className="h-6 w-6" aria-hidden="true" />
          </button>
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="font-mono text-4xl leading-none font-bold sm:text-5xl">
              {name}
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold sm:text-base">
                  {inversion({ name, notes }).long}
                </span>
                {badge}
              </div>
              <span className="truncate text-sm text-muted-foreground">
                {notes.map(pitchName).join(' · ')} ({range})
              </span>
            </div>
          </div>
          {showsNext ? (
            <div className="hidden shrink-0 flex-col gap-0.5 rounded-xl border border-border bg-background px-3 py-2 text-sm min-[560px]:flex">
              <span className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-3 rounded-full border-2 border-foreground"
                />
                <span className="text-muted-foreground">Next</span>
                <span className="font-mono font-bold">{nextChange.name}</span>
                <span className="text-xs text-muted-foreground">
                  {nextVoicing
                    ? inversion({ name: nextChange.name, notes: nextNotes })
                        .short
                    : ''}
                </span>
              </span>
              <span>
                {moving === 0
                  ? 'Same keys — hold'
                  : `${moving} ${moving === 1 ? 'finger moves' : 'fingers move'} · ${held} held`}
              </span>
            </div>
          ) : null}
          <button
            type="button"
            onClick={() => go(current + 1)}
            aria-label="Next chord"
            className="flex h-16 w-20 shrink-0 items-center justify-center gap-1 rounded-xl bg-amber-400 font-semibold text-stone-900 hover:bg-amber-300 sm:w-24"
          >
            Next
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      )}

      <PianoKeyboard
        notes={notes}
        fingers={fingering(notes)}
        nextNotes={showsNext ? nextNotes : []}
        nextFingers={fingering(nextNotes)}
        label={`${name}, ${inversion({ name, notes }).long}: ${notes.map(noteName).join(', ')}`}
        className={isFullScreen ? 'min-h-36 flex-1' : 'h-44 sm:h-52'}
      />
    </div>
  )
}
