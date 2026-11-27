import { describe, expect, test } from 'bun:test'

import { detectKey } from './key'
import type { LyricSheet } from './lyrics'

/** A sheet with one line per bar of chords, e.g. `['G C', 'D G']`. */
function sheet(lines: string[]): LyricSheet {
  return {
    lines: lines.map((names, i) => ({
      id: `l${i}`,
      text: '',
      chords: names
        .split(' ')
        .filter(Boolean)
        .map((name, j) => ({ id: `c${i}-${j}`, name, at: 0, step: j * 4 })),
      section: null,
      pronunciation: null,
      alt: null,
      note: null,
      splits: [],
      timing: [],
      strokes: [],
      bars: 1,
    })),
  }
}

describe('detectKey', () => {
  test('is null without chords', () => {
    expect(detectKey({ sheet: sheet(['']) })).toBeNull()
    expect(detectKey({ sheet: sheet(['N.C.']) })).toBeNull()
  })

  test('finds a major key', () => {
    expect(detectKey({ sheet: sheet(['G C', 'D G', 'Em C', 'D G']) })).toBe('G')
  })

  test('tells a minor key from its relative major', () => {
    expect(detectKey({ sheet: sheet(['Am F', 'C G', 'Am F', 'E Am']) })).toBe(
      'Am',
    )
    expect(detectKey({ sheet: sheet(['C Am', 'F G', 'C']) })).toBe('C')
  })

  test('hears bVII as borrowed, not a new key', () => {
    expect(detectKey({ sheet: sheet(['D C', 'G D', 'D C', 'G D']) })).toBe('D')
  })

  test('reads extensions and slash chords by their triad', () => {
    expect(detectKey({ sheet: sheet(['Dm7 G7', 'Cmaj7 C/E', 'F G7 C']) })).toBe(
      'C',
    )
    expect(detectKey({ sheet: sheet(['F#m7 Bm7', 'C#7 F#m']) })).toBe('F#m')
  })

  test('re-evaluates when the chords change', () => {
    expect(detectKey({ sheet: sheet(['G C D G']) })).toBe('G')
    expect(detectKey({ sheet: sheet(['A D E A']) })).toBe('A')
  })
})
