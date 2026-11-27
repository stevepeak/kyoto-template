import { describe, expect, test } from 'bun:test'

import {
  normalizeChord,
  capoOptions,
  capoShape,
  concertChord,
  sheetChords,
  suggestCapo,
  transposeChord,
} from './chords'
import type { LyricSheet } from './lyrics'

describe('transposeChord', () => {
  test('keeps the quality and moves a slash bass', () => {
    expect(transposeChord({ name: 'F#m7/C#', semitones: 1 })).toBe('Gm7/D')
  })

  test('spells with the usual guitar names', () => {
    expect(transposeChord({ name: 'C', semitones: 3 })).toBe('Eb')
    expect(transposeChord({ name: 'Db', semitones: 0 })).toBe('Db')
    expect(transposeChord({ name: 'E', semitones: -3 })).toBe('C#')
  })

  test('passes unknown names through', () => {
    expect(transposeChord({ name: 'N.C.', semitones: 2 })).toBe('N.C.')
  })
})

describe('capoShape / concertChord', () => {
  test('are each other’s reverse', () => {
    expect(capoShape({ name: 'Eb', capo: 3 })).toBe('C')
    expect(concertChord({ name: 'C', capo: 3 })).toBe('Eb')
  })
})

describe('suggestCapo', () => {
  test('finds the capo that gives open shapes', () => {
    expect(suggestCapo({ chords: ['Eb', 'Fm', 'G'] })).toBe(3)
    // A D E at the first fret.
    expect(suggestCapo({ chords: ['Bb', 'Eb', 'F'] })).toBe(1)
  })

  test('none when the chords are already open shapes', () => {
    expect(suggestCapo({ chords: ['G', 'C', 'D', 'Em'] })).toBeNull()
  })

  test('none without chords', () => {
    expect(suggestCapo({ chords: [] })).toBeNull()
  })
})

describe('capoOptions', () => {
  test('lists every capo with its shapes and how hard they are', () => {
    const options = capoOptions({ chords: ['Eb', 'Fm', 'G'] })
    expect(options.map((o) => o.capo)).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    expect(options[3]?.shapes).toEqual([
      { name: 'C', difficulty: 'easy' },
      { name: 'Dm', difficulty: 'easy' },
      { name: 'E', difficulty: 'easy' },
    ])
    expect(options[0]?.shapes[1]).toEqual({ name: 'Fm', difficulty: 'hard' })
  })
})

test('sheetChords lists each chord once, in playing order', () => {
  const sheet: LyricSheet = {
    lines: [
      {
        id: 'a',
        text: 'Om namah',
        section: null,
        pronunciation: null,
        alt: null,
        note: null,
        splits: [],
        timing: [],
        strokes: [],
        bars: 2,
        chords: [
          { id: '2', name: 'Fm', at: 0, step: 4 },
          { id: '1', name: 'Eb', at: 0, step: 0 },
        ],
      },
      {
        id: 'b',
        text: 'shivaya',
        section: null,
        pronunciation: null,
        alt: null,
        note: null,
        splits: [],
        timing: [],
        strokes: [],
        bars: 2,
        chords: [
          { id: '3', name: 'Eb', at: 0, step: 0 },
          { id: '4', name: 'G', at: 0, step: 3 },
        ],
      },
    ],
  }
  expect(sheetChords(sheet)).toEqual(['Eb', 'Fm', 'G'])
})

describe('sheetChords', () => {
  test('leaves out no chord', () => {
    const chords = [
      { id: 'a', name: 'G', at: 0, step: 0 },
      { id: 'b', name: 'N.C.', at: 0, step: 2 },
      { id: 'c', name: 'C', at: 0, step: 4 },
    ]
    expect(
      sheetChords({
        lines: [
          {
            id: 'l',
            text: 'Om namah',
            chords,
            section: null,
            pronunciation: null,
            alt: null,
            note: null,
            splits: [],
            timing: [],
            strokes: [],
            bars: 2,
          },
        ],
      }),
    ).toEqual(['G', 'C'])
  })

  test('no chord is never transposed', () => {
    expect(transposeChord({ name: 'N.C.', semitones: 5 })).toBe('N.C.')
  })
})

describe('normalizeChord', () => {
  test('spells enharmonic chords the same way', () => {
    expect(normalizeChord('A#m')).toBe(normalizeChord('Bbm'))
    expect(normalizeChord(' D/F# ')).toBe('D/F#')
    expect(normalizeChord('N.C.')).toBe('N.C.')
  })
})
