// Chord names: listing a sheet's chords, transposing them, and picking a capo
// that turns them into easy open guitar shapes.
//
// A name is a root (`A`–`G` plus `#`/`b`), a quality (`m`, `7`, `sus4`, …) and
// an optional slash bass (`/F#`). Names that don't parse (e.g. `N.C.`) are
// passed through unchanged.

import type { LyricSheet } from './lyrics'

/** The highest capo suggested; past this most guitars run out of neck. */
const MAX_CAPO = 7

const PITCH: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
}

/** How chord roots are spelled: the usual guitar names. */
export const CHORD_ROOTS = [
  'C',
  'C#',
  'D',
  'Eb',
  'E',
  'F',
  'F#',
  'G',
  'Ab',
  'A',
  'Bb',
  'B',
] as const

/** Open shapes a beginner knows, by root + quality. */
const EASY_SHAPES = new Set([
  'C',
  'D',
  'E',
  'G',
  'A',
  'Am',
  'Dm',
  'Em',
  'A7',
  'B7',
  'C7',
  'D7',
  'E7',
  'G7',
  'Am7',
  'Dm7',
  'Em7',
  'Cmaj7',
  'Dmaj7',
  'Fmaj7',
  'Gmaj7',
  'Amaj7',
  'Asus2',
  'Dsus2',
  'Asus4',
  'Dsus4',
  'Esus4',
  'Cadd9',
  'A5',
  'D5',
  'E5',
])

/** Common barre chords — playable, but harder than an open shape. */
const OK_SHAPES = new Set(['F', 'Bm', 'F#m', 'Bm7', 'F#m7', 'B'])

/** A chord name split up: pitch classes (C = 0) for the root and any slash
 * bass, and the quality between them (`m7`, `sus4`, …). */
export type ParsedChord = {
  root: number
  quality: string
  bass: number | null
}

function parseNote(note: string): number | null {
  const match = /^([A-G])([#b]?)$/.exec(note)
  if (!match?.[1]) return null
  const base = PITCH[match[1]] ?? 0
  const shift = match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0
  return (base + shift + 12) % 12
}

/** "No chord": a rest the chart marks, e.g. a cappella bars. It isn't a
 * chord, so it's never transposed, voiced or counted as one of the song's
 * chords. */
export const NO_CHORD = 'N.C.'

/** The parts of a chord name, or null when it isn't one (e.g. `N.C.`). */
export function parseChord(name: string): ParsedChord | null {
  const match = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(name.trim())
  if (!match?.[1]) return null
  const root = parseNote(match[1])
  if (root === null) return null
  const bass = match[3] ? parseNote(match[3]) : null
  return { root, quality: match[2] ?? '', bass }
}

function spell(pitch: number): string {
  return CHORD_ROOTS[(pitch + 120) % 12] ?? 'C'
}

/** A chord moved by `semitones`; unparseable names come back unchanged. */
export function transposeChord(args: {
  name: string
  semitones: number
}): string {
  const chord = parseChord(args.name)
  if (!chord || args.semitones % 12 === 0) return args.name
  const bass =
    chord.bass === null ? '' : `/${spell(chord.bass + args.semitones)}`
  return `${spell(chord.root + args.semitones)}${chord.quality}${bass}`
}

/** One spelling per chord, so `A#m` and `Bbm` compare equal; unparseable
 * names come back trimmed. */
export function normalizeChord(name: string): string {
  const chord = parseChord(name)
  if (!chord) return name.trim()
  const bass = chord.bass === null ? '' : `/${spell(chord.bass)}`
  return `${spell(chord.root)}${chord.quality}${bass}`
}

/** The shape a guitarist plays for `name` with a capo on fret `capo`. */
export function capoShape(args: { name: string; capo: number }): string {
  return transposeChord({ name: args.name, semitones: -args.capo })
}

/** The sounding chord for a shape played at `capo` — the reverse of `capoShape`. */
export function concertChord(args: { name: string; capo: number }): string {
  return transposeChord({ name: args.name, semitones: args.capo })
}

/** The sheet's distinct chord names, in the order they first appear. */
export function sheetChords(sheet: LyricSheet): string[] {
  const names = sheet.lines.flatMap((line) => {
    return line.chords.toSorted((a, b) => a.step - b.step).map((c) => c.name)
  })
  return [
    ...new Set(names.map((n) => n.trim()).filter((n) => n && n !== NO_CHORD)),
  ]
}

/** 0 for an open shape, up to 3 for something awkward. */
function shapeCost(name: string): number {
  const chord = parseChord(name)
  if (!chord) return 0
  const shape = `${spell(chord.root)}${chord.quality}`
  if (EASY_SHAPES.has(shape)) return 0
  if (OK_SHAPES.has(shape)) return 1
  // An unfamiliar extension: judge it by its plain major/minor triad.
  const isMinor = /^m(?!aj)/.test(chord.quality)
  const triad = `${spell(chord.root)}${isMinor ? 'm' : ''}`
  if (EASY_SHAPES.has(triad)) return 1
  if (OK_SHAPES.has(triad)) return 2
  return 3
}

/** How hard a shape is to play: an open shape, a barre, or worse. */
export type ShapeDifficulty = 'easy' | 'barre' | 'hard'

/** One capo position and the shapes a guitarist plays with it. */
export type CapoOption = {
  capo: number
  shapes: { name: string; difficulty: ShapeDifficulty }[]
  /** Lower is easier; a little per fret, so ties go to the lower capo. */
  cost: number
}

/** Every capo from none up to `MAX_CAPO`, with its shapes for these chords. */
export function capoOptions(args: { chords: string[] }): CapoOption[] {
  return Array.from({ length: MAX_CAPO + 1 }, (_, capo) => {
    const shapes = args.chords.map((chord) => {
      const name = capoShape({ name: chord, capo })
      const cost = shapeCost(name)
      const difficulty: ShapeDifficulty =
        cost === 0 ? 'easy' : cost === 1 ? 'barre' : 'hard'
      return { name, cost, difficulty }
    })
    const cost =
      shapes
        .filter((_, i) => parseChord(args.chords[i] ?? ''))
        .reduce((sum, shape) => sum + shape.cost, 0) +
      capo * 0.1
    return {
      capo,
      shapes: shapes.map(({ name, difficulty }) => ({ name, difficulty })),
      cost,
    }
  })
}

/**
 * The capo (1–7) whose shapes are easiest for these chords, or `null` when
 * they're already easiest without one (or there's nothing to judge).
 */
export function suggestCapo(args: { chords: string[] }): number | null {
  if (!args.chords.some((name) => parseChord(name))) return null
  const best = capoOptions(args).reduce((a, b) => (b.cost < a.cost ? b : a))
  return best.capo === 0 ? null : best.capo
}
