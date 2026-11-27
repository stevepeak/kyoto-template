import { describe, expect, test } from 'bun:test'

import { columnToAt, layoutLine, spreadLine, stepAtChar } from './chord-layout'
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

/** Chords by name and the letter they're placed on; all played on the 1. */
function chords(...list: [string, number][]) {
  return list.map(([name, at], i) => ({ id: `c${i}`, name, at, step: 0 }))
}

/** The chord row and the words, as they'd be printed. */
function render(l: LyricLine): [string, string] {
  const layout = layoutLine({ line: l })
  let row = ''
  for (const chord of l.chords.toSorted((a, b) => a.at - b.at)) {
    const column = layout.chordColumns.get(chord.id) ?? 0
    row = row.padEnd(column) + chord.name
  }
  return [row, layout.text]
}

describe('layoutLine', () => {
  test('draws a chord over the letter it was placed on', () => {
    const l = line({ text: 'Om namah', chords: chords(['G', 0], ['C', 4]) })
    expect(render(l)).toEqual(['G   C', 'Om namah'])
  })

  test('when a chord is played doesn’t move it', () => {
    const l = line({
      text: 'Om namah',
      chords: [
        { id: 'g', name: 'G', at: 0, step: 20 },
        { id: 'c', name: 'C', at: 4, step: 2 },
      ],
    })
    expect(render(l)).toEqual(['G   C', 'Om namah'])
  })

  test('breaks a word apart where chords would touch', () => {
    const l = line({
      text: 'Wahe Guru',
      chords: chords(['C', 0], ['G', 2], ['D', 5]),
    })
    expect(render(l)).toEqual(['C  G  D', 'Wa-he Guru'])
  })

  test('chords past the words keep their column', () => {
    const l = line({ text: '', chords: chords(['D', 0], ['G', 4]) })
    expect(render(l)).toEqual(['D   G', ''])
  })
})

describe('stepAtChar', () => {
  const timing = lineRhythm({
    line: line({ text: 'how sweet', bars: 2 }),
    beatsPerBar: 4,
  })

  test('a letter inside a syllable is played with it', () => {
    expect(stepAtChar({ timing, at: 1 })).toBe(0)
    expect(stepAtChar({ timing, at: 6 })).toBe(16)
  })

  test('a syllable start is played with it', () => {
    expect(stepAtChar({ timing, at: 4 })).toBe(16)
  })

  test('the space after a word is played while it’s held', () => {
    expect(stepAtChar({ timing, at: 3 })).toBe(8)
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
