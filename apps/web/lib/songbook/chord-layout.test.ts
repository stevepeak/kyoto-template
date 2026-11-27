import { describe, expect, test } from 'bun:test'

import {
  chordAt,
  columnToAt,
  layoutLine,
  spreadLine,
  stepAtChar,
} from './chord-layout'
import type { LyricLine } from './lyrics'
import { lineRhythm } from './rhythm'

function line(args: Partial<LyricLine> & { text: string }): LyricLine {
  return {
    id: 'l',
    chords: [],
    section: null,
    pronunciation: null,
    alt: null,
    note: null,
    splits: [],
    timing: [],
    strokes: [],
    bars: 2,
    ...args,
  }
}

function chords(...list: [string, number][]) {
  return list.map(([name, step], i) => ({ id: `c${i}`, name, step }))
}

/** The chord row and the words, as they'd be printed. */
function render(l: LyricLine): [string, string] {
  const layout = layoutLine({ line: l, beatsPerBar: 4 })
  let row = ''
  for (const chord of l.chords.toSorted((a, b) => a.step - b.step)) {
    const column = layout.chordColumns.get(chord.id) ?? 0
    row = row.padEnd(column) + chord.name
  }
  return [row, layout.text]
}

describe('layoutLine', () => {
  test('draws a chord over the syllable sung when it is played', () => {
    // "Om" on the 1, "namah" on the 1 of bar 2.
    const l = line({ text: 'Om namah', chords: chords(['G', 0], ['C', 16]) })
    expect(render(l)).toEqual(['G  C', 'Om namah'])
  })

  test('a chord played while a syllable is held is drawn after it', () => {
    // "Jio" lasts the whole two bars; D comes in halfway, with no lyric.
    const l = line({ text: 'Jio', chords: chords(['C', 0], ['D', 16]) })
    expect(render(l)).toEqual(['C  D', 'Jio'])
  })

  test('a chord after a word opens a space before the next', () => {
    // "Om" on the 1, F on the 3, "namah" on the 1 of bar 2.
    const l = line({
      text: 'Om namah',
      timing: [
        { at: 0, step: 0 },
        { at: 3, step: 16 },
      ],
      chords: chords(['G', 0], ['F', 8], ['C', 16]),
    })
    expect(render(l)).toEqual(['G  F  C', 'Om    namah'])
  })

  test('breaks a word apart where its syllables carry chords', () => {
    // "Wa" on the 1, "he" on the 3: the C and G would touch over "Wahe".
    const l = line({
      text: 'Wahe Guru',
      splits: [2],
      timing: [
        { at: 0, step: 0 },
        { at: 2, step: 8 },
        { at: 5, step: 16 },
      ],
      chords: chords(['C', 0], ['G', 8], ['D', 16]),
    })
    expect(render(l)).toEqual(['C  G  D', 'Wa-he Guru'])
  })

  test('lays out "Wahe Guru" as the Beats view plays it', () => {
    const l = line({
      text: 'Wahe Guru, Wahe Guru, Wahe Guru, Wahe Jio',
      bars: 8,
      splits: [2, 13, 24],
      timing: [
        { at: 0, step: 0 },
        { at: 2, step: 8 },
        { at: 5, step: 16 },
        { at: 11, step: 32 },
        { at: 13, step: 40 },
        { at: 16, step: 48 },
        { at: 22, step: 64 },
        { at: 24, step: 72 },
        { at: 27, step: 80 },
        { at: 33, step: 88 },
        { at: 38, step: 96 },
      ],
      chords: chords(
        ['C', 0],
        ['G', 8],
        ['D', 16],
        ['C', 32],
        ['G', 40],
        ['D', 48],
        ['C', 64],
        ['G', 72],
        ['D', 80],
        ['C', 96],
        ['G', 104],
        ['D', 112],
      ),
    })
    expect(render(l)).toEqual([
      'C  G  D     C  G  D     C  G  D          C  G  D',
      'Wa-he Guru, Wa-he Guru, Wa-he Guru, Wahe Jio',
    ])
  })

  test('a line without words draws a column per 8th note', () => {
    const l = line({ text: '', chords: chords(['D', 0], ['G', 8]) })
    expect(render(l)).toEqual(['D   G', ''])
  })
})

describe('chordAt / stepAtChar', () => {
  const timing = lineRhythm({
    line: line({ text: 'how sweet', bars: 2 }),
    beatsPerBar: 4,
  })

  test('a syllable start or the space after it is drawn back there', () => {
    for (const at of [0, 3, 4, 9]) {
      const step = stepAtChar({ timing, at })
      expect(chordAt({ timing, step })).toBe(at)
    }
  })

  test('a letter inside a syllable is played with it', () => {
    expect(stepAtChar({ timing, at: 1 })).toBe(0)
    expect(stepAtChar({ timing, at: 6 })).toBe(16)
  })

  test('a syllable start is played with it', () => {
    expect(stepAtChar({ timing, at: 4 })).toBe(16)
  })
})

describe('spreadLine', () => {
  test('chords sharing a character take the ones after it', () => {
    const spread = spreadLine({
      text: 'ab',
      chords: [
        { id: 'x', at: 0, name: 'X' },
        { id: 'y', at: 0, name: 'Y' },
      ],
    })
    expect(spread.text).toBe('a--b')
    expect([...spread.chordColumns.values()]).toEqual([0, 3])
  })

  test('opens up a space between words, and shifts what follows', () => {
    const spread = spreadLine({
      text: 'ab cd',
      chords: [
        { id: 'a', at: 0, name: 'Am7' },
        { id: 'b', at: 3, name: 'D' },
      ],
    })
    expect(spread.text).toBe('ab   cd')
    expect(spread.chordColumns.get('b')).toBe(5)
  })
})

describe('columnToAt', () => {
  test('maps shown columns back to lyric characters', () => {
    const spread = spreadLine({
      text: 'wahe',
      chords: [
        { id: 'c', at: 0, name: 'C' },
        { id: 'g', at: 1, name: 'G' },
      ],
    })
    // "w--ahe": the dashes belong to the w.
    expect(
      [0, 1, 2, 3, 4, 5, 7].map((column) => columnToAt({ spread, column })),
    ).toEqual([0, 0, 0, 1, 2, 3, 5])
  })
})
