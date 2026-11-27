// The chords you pick from: a standard catalog (every root with the common
// qualities) plus the user's custom chords (`custom_chord`). Picking from a
// list, rather than typing free text, keeps one spelling per chord, so a
// chord sample can be looked up by a song's chord.

import { CHORD_ROOTS, NO_CHORD, normalizeChord } from './chords'

/** Most-used first, so an empty search shows the everyday chords. */
const QUALITIES = [
  '',
  'm',
  '7',
  'm7',
  'maj7',
  'sus2',
  'sus4',
  'add9',
  // Power chord: root and fifth, no third.
  '5',
  '6',
  'm6',
  '9',
  '7sus4',
  'dim',
  'dim7',
  'm7b5',
  'aug',
] as const

/** Every standard chord: all majors, then all minors, and so on. */
export const CHORD_CATALOG: readonly string[] = QUALITIES.flatMap((quality) => {
  return CHORD_ROOTS.map((root) => `${root}${quality}`)
})

const CATALOG_SET = new Set([...CHORD_CATALOG, NO_CHORD])

/** `nc`, `n.c`, `N.C.`: ways of writing "no chord". */
const NO_CHORD_TEXT = /^n\.?\s*c\.?$/i

/** Note letters capitalised (the root, and a slash bass): `d/f#` → `D/F#`. */
function capitalise(text: string): string {
  return text
    .trim()
    .replace(/^[a-g]/, (letter) => letter.toUpperCase())
    .replace(/\/[a-g]/, (bass) => bass.toUpperCase())
}

/** What the user typed, spelled as the catalog spells it: `a#m` → `Bbm`.
 * Unparseable text comes back trimmed and capitalised. */
export function spellChord(text: string): string {
  if (NO_CHORD_TEXT.test(text.trim())) return NO_CHORD
  return normalizeChord(capitalise(text))
}

/** Whether `name` is a standard chord (not a custom one). */
export function isCatalogChord(name: string): boolean {
  return CATALOG_SET.has(name)
}

/** The known chord `text` names, or null when it isn't one yet. */
export function resolveChord(args: {
  text: string
  custom: readonly string[]
}): string | null {
  const name = spellChord(args.text)
  if (!name) return null
  return CATALOG_SET.has(name) || args.custom.includes(name) ? name : null
}

/**
 * Chords matching what's typed so far, best first: an exact match, then
 * chords starting with it (as typed or respelled, so `A#` finds `Bb`),
 * shortest first. With nothing typed, the most common chords.
 */
export function searchChords(args: {
  query: string
  custom: readonly string[]
  limit?: number
}): string[] {
  const { custom, limit = 8 } = args
  const all = [...CHORD_CATALOG, ...custom.filter((c) => !CATALOG_SET.has(c))]
  const typed = args.query.trim()
  // "No chord" closes the everyday list, and leads once an `n` is typed.
  if (!typed) return [...all.slice(0, limit - 1), NO_CHORD]
  if (/^n/i.test(typed)) {
    return NO_CHORD.toLowerCase().startsWith(typed.toLowerCase()) ||
      NO_CHORD_TEXT.test(typed)
      ? [NO_CHORD]
      : []
  }

  const prefixes = new Set([capitalise(typed), spellChord(typed)])
  const exact = spellChord(typed)
  return all
    .filter((name) => [...prefixes].some((p) => name.startsWith(p)))
    .sort((a, b) => {
      return Number(b === exact) - Number(a === exact) || a.length - b.length
    })
    .slice(0, limit)
}
