// The key a song is in, guessed from its chords: the key whose chords fit the
// sheet best, leaning on the first and last chord, which usually sit on the
// tonic.

import { CHORD_ROOTS, NO_CHORD, parseChord } from './chords'
import type { LyricSheet } from './lyrics'

/** How a chord sounds, for fitting it to a key. `either` (sus, power chords)
 * fits a degree of either quality. */
type Flavor = 'major' | 'minor' | 'either'

/** A key's chords: semitones above the tonic, quality, and how well it fits. */
type Degree = { offset: number; flavor: 'major' | 'minor'; weight: number }

const MAJOR_DEGREES: Degree[] = [
  { offset: 0, flavor: 'major', weight: 2 }, // I
  { offset: 2, flavor: 'minor', weight: 1 }, // ii
  { offset: 4, flavor: 'minor', weight: 1 }, // iii
  { offset: 5, flavor: 'major', weight: 1 }, // IV
  { offset: 7, flavor: 'major', weight: 1 }, // V
  { offset: 9, flavor: 'minor', weight: 1 }, // vi
  // Borrowed, and common in folk and kirtan (D C G is D major, not G).
  { offset: 10, flavor: 'major', weight: 0.5 }, // bVII
]

const MINOR_DEGREES: Degree[] = [
  { offset: 0, flavor: 'minor', weight: 2 }, // i
  { offset: 3, flavor: 'major', weight: 1 }, // III
  { offset: 5, flavor: 'minor', weight: 1 }, // iv
  { offset: 7, flavor: 'minor', weight: 1 }, // v
  { offset: 7, flavor: 'major', weight: 1 }, // V, from harmonic minor
  { offset: 8, flavor: 'major', weight: 1 }, // VI
  { offset: 10, flavor: 'major', weight: 1 }, // VII
]

/** Extra weight on the tonic for the opening and closing chord. */
const ENDS_WEIGHT = 2

const KEYS = CHORD_ROOTS.flatMap((_, tonic) => [
  { tonic, isMinor: false, degrees: MAJOR_DEGREES },
  { tonic, isMinor: true, degrees: MINOR_DEGREES },
])

function flavorOf(quality: string): Flavor {
  if (/^m(?!aj)/.test(quality)) return 'minor'
  if (/^(?:sus|5)/.test(quality)) return 'either'
  return 'major'
}

/** How well a chord fits a degree of the key, 0 when it isn't one. */
function fit(args: {
  chord: { root: number; flavor: Flavor }
  tonic: number
  degrees: Degree[]
}): number {
  const offset = (args.chord.root - args.tonic + 12) % 12
  const weights = args.degrees
    .filter((d) => d.offset === offset)
    .filter(
      (d) => args.chord.flavor === 'either' || d.flavor === args.chord.flavor,
    )
    .map((d) => d.weight)
  return Math.max(0, ...weights)
}

/**
 * The key the sheet's chords are in, e.g. `G` or `F#m`, or null when it has
 * no chords to judge. Each chord counts every time it's played.
 */
export function detectKey(args: { sheet: LyricSheet }): string | null {
  const chords = args.sheet.lines.flatMap((line) => {
    return line.chords
      .toSorted((a, b) => a.step - b.step)
      .flatMap((c) => {
        const parsed = c.name === NO_CHORD ? null : parseChord(c.name)
        return parsed
          ? [{ root: parsed.root, flavor: flavorOf(parsed.quality) }]
          : []
      })
  })
  const first = chords[0]
  const last = chords.at(-1)
  if (!first || !last) return null

  let best = { score: -1, name: '' }
  for (const key of KEYS) {
    const tonicOnly = key.degrees.filter((d) => d.offset === 0)
    let score = chords.reduce((sum, chord) => {
      return sum + fit({ chord, tonic: key.tonic, degrees: key.degrees })
    }, 0)
    for (const end of [first, last]) {
      if (fit({ chord: end, tonic: key.tonic, degrees: tonicOnly }) > 0) {
        score += ENDS_WEIGHT
      }
    }
    // A tie keeps the earlier key: C before C#, major before its minor.
    if (score > best.score) {
      best = {
        score,
        name: `${CHORD_ROOTS[key.tonic]}${key.isMinor ? 'm' : ''}`,
      }
    }
  }
  return best.name
}
