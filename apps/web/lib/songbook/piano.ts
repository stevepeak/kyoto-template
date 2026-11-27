// Chords on the piano: which keys to press, which inversion that is, and a
// suggested path through a song that moves the hand as little as possible.
//
// A voicing is the MIDI notes of one chord, low to high (60 = middle C). The
// user's choices are saved per song by chord name (`song.pianoVoicings`); the
// rest are suggested:
//
// 1. The first chord is the root position nearest middle C.
// 2. Each new chord is the inversion and octave closest to the chord before
//    it, so most fingers stay put or move a step.
// 3. A saved voicing is a fixed point: suggestions after it follow from it.
//
// Voicings are close (every note within an octave of the lowest) and kept on
// the keyboard the piano view draws, C3–C5, so they fit one hand position.
//
// TODO: left-hand bass notes, and spread voicings.

import type { PianoVoicings } from '@app/db'

import { CHORD_ROOTS, normalizeChord, parseChord } from './chords'
import type { Timeline } from './timeline'

export type { PianoVoicings }

/** The keys the piano view draws, and that voicings are kept within. */
export const KEYBOARD = { low: 48, high: 72 } as const

/** Where the first chord is placed, unless the user chose otherwise. */
const START_NOTE = 60

/** Chord tones above the root, in semitones, for each catalog quality. */
const QUALITY_INTERVALS: Record<string, readonly number[]> = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  '7': [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  maj7: [0, 4, 7, 11],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  add9: [0, 2, 4, 7],
  // Power chord: no third.
  '5': [0, 7],
  '6': [0, 4, 7, 9],
  m6: [0, 3, 7, 9],
  // Without its fifth, so it fits under one hand.
  '9': [0, 2, 4, 10],
  '7sus4': [0, 5, 7, 10],
  dim: [0, 3, 6],
  dim7: [0, 3, 6, 9],
  m7b5: [0, 3, 6, 10],
  aug: [0, 4, 8],
}

/** A chord's voicing on the piano; `isSaved` when the user chose it. */
export type Voicing = { notes: number[]; isSaved: boolean }

type ChordTones = {
  root: number
  /** Pitch classes (C = 0) of every note, the slash bass included. */
  pitches: number[]
  /** The pitch classes a voicing may start on. */
  bassOptions: number[]
  /** Which pitch class is the 7th, if the chord has one. */
  seventh: number | null
}

function chordTones(name: string): ChordTones | null {
  const chord = parseChord(name)
  if (!chord) return null
  const intervals = QUALITY_INTERVALS[chord.quality]
  if (!intervals) return null
  const pitches = intervals.map((i) => (chord.root + i) % 12)
  const seventhInterval = intervals.find((i) => i === 10 || i === 11)
  const seventh =
    chord.quality === 'dim7'
      ? (chord.root + 9) % 12
      : seventhInterval === undefined
        ? null
        : (chord.root + seventhInterval) % 12
  if (chord.bass === null) {
    return { root: chord.root, pitches, bassOptions: pitches, seventh }
  }
  // A slash chord is always played with its bass lowest.
  const withBass = pitches.includes(chord.bass)
    ? pitches
    : [chord.bass, ...pitches]
  return {
    root: chord.root,
    pitches: withBass,
    bassOptions: [chord.bass],
    seventh,
  }
}

/** Whether the piano view can show `name` (`N.C.` and unknown chords not). */
function isPianoChord(name: string): boolean {
  return chordTones(name) !== null
}

/** A chord change in the song: the chord and when it's played (16ths from
 * the start, as in `timeline.ts`). */
export type ChordChange = { name: string; position: number }

/** The song's chord changes the piano can show, in order; a chord played
 * again straight after itself counts once. */
export function chordChanges(timeline: Timeline): ChordChange[] {
  const changes: ChordChange[] = []
  for (const { start, rhythm } of timeline.lines) {
    for (const chord of rhythm.chords) {
      const name = normalizeChord(chord.name)
      if (!isPianoChord(name) || changes.at(-1)?.name === name) continue
      changes.push({ name, position: start + chord.step })
    }
  }
  return changes
}

/** `C4`, `F#3`: a MIDI note as the chord names spell it. */
export function noteName(note: number): string {
  return `${CHORD_ROOTS[note % 12] ?? 'C'}${Math.floor(note / 12) - 1}`
}

/** `F#`: the note without its octave. */
export function pitchName(note: number): string {
  return CHORD_ROOTS[note % 12] ?? 'C'
}

/** Every close voicing of `tones` on the keyboard, low to high. */
function voicingsOf(tones: ChordTones): number[][] {
  const out: number[][] = []
  for (const bass of tones.bassOptions) {
    const above = tones.pitches
      .map((p) => (p - bass + 12) % 12)
      .filter((offset) => offset !== 0)
      .sort((a, b) => a - b)
    for (let low = KEYBOARD.low; low <= KEYBOARD.high; low++) {
      if (low % 12 !== bass) continue
      const notes = [low, ...above.map((offset) => low + offset)]
      if ((notes.at(-1) ?? low) <= KEYBOARD.high) out.push(notes)
    }
  }
  return out.sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0))
}

/** How far the hand moves between two voicings: each note to the nearest
 * note of the other, both ways, so chords of different sizes compare. */
function movement(args: { from: number[]; to: number[] }): number {
  const nearest = (note: number, others: number[]) => {
    return Math.min(...others.map((other) => Math.abs(other - note)))
  }
  const there = args.to.reduce((sum, n) => sum + nearest(n, args.from), 0)
  const back = args.from.reduce((sum, n) => sum + nearest(n, args.to), 0)
  return there + back
}

function center(notes: number[]): number {
  return notes.reduce((sum, n) => sum + n, 0) / Math.max(1, notes.length)
}

/** The voicing of `name` to play after `previous`, or to start on. */
function suggestVoicing(args: {
  name: string
  previous: number[] | null
}): number[] | null {
  const tones = chordTones(args.name)
  if (!tones) return null
  const { previous } = args
  const cost = (notes: number[]) => {
    if (!previous) {
      // Root position near middle C, unless that doesn't fit.
      const isRoot = (notes[0] ?? 0) % 12 === tones.root
      return Math.abs((notes[0] ?? 0) - START_NOTE) + (isRoot ? 0 : 4)
    }
    // A little pull back to the middle, so a long song doesn't drift away.
    return (
      movement({ from: previous, to: notes }) +
      Math.abs(center(notes) - START_NOTE) * 0.1
    )
  }
  let best: number[] | null = null
  for (const notes of voicingsOf(tones)) {
    if (!best || cost(notes) < cost(best)) best = notes
  }
  return best
}

/** The voicing saved for `name`, if it's still usable. */
function savedVoicing(args: {
  name: string
  saved: PianoVoicings
}): number[] | null {
  const notes = args.saved[normalizeChord(args.name)]
  if (!notes || notes.length === 0) return null
  return [...notes].sort((a, b) => a - b)
}

/**
 * Every chord's voicing for a song, by chord name. `chords` are the song's
 * chords in the order they're played; each name is voiced where it's first
 * played, from the chord before it, and keeps that voicing after.
 */
export function songVoicings(args: {
  chords: readonly string[]
  saved: PianoVoicings
}): Map<string, Voicing> {
  const voicings = new Map<string, Voicing>()
  let previous: number[] | null = null
  for (const raw of args.chords) {
    const name = normalizeChord(raw)
    let voicing = voicings.get(name)
    if (!voicing) {
      const saved = savedVoicing({ name, saved: args.saved })
      const notes: number[] | null = saved ?? suggestVoicing({ name, previous })
      if (!notes) continue
      voicing = { notes, isSaved: saved !== null }
      voicings.set(name, voicing)
    }
    previous = voicing.notes
  }
  return voicings
}

/** What the user saved for every chord except `name`, so its suggestion
 * can be worked out again. */
export function withoutVoicing(args: {
  saved: PianoVoicings
  name: string
}): PianoVoicings {
  const key = normalizeChord(args.name)
  return Object.fromEntries(
    Object.entries(args.saved).filter(([name]) => name !== key),
  )
}

/** Which inversion a voicing is: `Root position`, `1st inversion` (the 3rd
 * lowest), …, or `G in the bass` for any other lowest note. */
export function inversion(args: { name: string; notes: number[] }): {
  long: string
  short: string
} {
  const tones = chordTones(args.name)
  const bass = args.notes[0]
  if (!tones || bass === undefined) return { long: '', short: '' }
  const pitch = bass % 12
  const above = (pitch - tones.root + 12) % 12
  if (above === 0) return { long: 'Root position', short: 'Root' }
  if (above === 3 || above === 4) {
    return { long: '1st inversion', short: '1st' }
  }
  if (above >= 6 && above <= 8) return { long: '2nd inversion', short: '2nd' }
  if (pitch === tones.seventh) return { long: '3rd inversion', short: '3rd' }
  const name = pitchName(bass)
  return { long: `${name} in the bass`, short: `/${name}` }
}

/** The other inversions of a chord, each placed nearest `notes` — what the
 * piano view offers to switch to. */
export function inversionChoices(args: {
  name: string
  notes: number[]
}): { label: string; notes: number[]; isCurrent: boolean }[] {
  const tones = chordTones(args.name)
  if (!tones) return []
  const currentBass = (args.notes[0] ?? 0) % 12
  const cost = (notes: number[]) => movement({ from: args.notes, to: notes })
  const byBass = new Map<number, number[]>()
  for (const notes of voicingsOf(tones)) {
    const bass = (notes[0] ?? 0) % 12
    const best = byBass.get(bass)
    if (bass !== currentBass && (!best || cost(notes) < cost(best))) {
      byBass.set(bass, notes)
    }
  }
  byBass.set(currentBass, args.notes)
  return [...byBass]
    .map(([bass, notes]) => ({
      label: inversion({ name: args.name, notes }).short,
      notes,
      isCurrent: bass === currentBass,
    }))
    .sort((a, b) => order(a.label) - order(b.label))
}

function order(label: string): number {
  const at = ['Root', '1st', '2nd', '3rd'].indexOf(label)
  return at === -1 ? 4 : at
}

/** The voicing an octave up (`by: 1`) or down (`-1`), or null when that
 * runs off the keyboard. */
export function moveOctave(args: {
  notes: number[]
  by: 1 | -1
}): number[] | null {
  const moved = args.notes.map((n) => n + 12 * args.by)
  const low = moved[0] ?? 0
  const high = moved.at(-1) ?? 0
  return low >= KEYBOARD.low && high <= KEYBOARD.high ? moved : null
}

/** Right-hand fingers for a voicing, thumb = 1, low to high; null where
 * there's no usual fingering. */
export function fingering(notes: number[]): (number | null)[] {
  if (notes.length === 1) return [1]
  if (notes.length === 2) return [1, 5]
  if (notes.length === 3) {
    const [a = 0, b = 0, c = 0] = notes
    // A wide gap at the top is reached with 2 and 5, as in 1st inversion.
    return c - b >= 5 && b - a < 5 ? [1, 2, 5] : [1, 3, 5]
  }
  if (notes.length === 4) return [1, 2, 3, 5]
  if (notes.length === 5) return [1, 2, 3, 4, 5]
  return notes.map(() => null)
}
