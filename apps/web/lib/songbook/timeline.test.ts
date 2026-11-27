import { describe, expect, test } from 'bun:test'

import type { LyricLine } from './lyrics'
import {
  ballAt,
  beatRows,
  ballHits,
  lineAt,
  lineStart,
  loopBetween,
  songTimeline,
  stepAtColumn,
  wrapPosition,
} from './timeline'

function line(
  args: Partial<LyricLine> & { id: string; text: string },
): LyricLine {
  return {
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

describe('songTimeline', () => {
  test('lines follow each other and blank lines take no time', () => {
    const timeline = songTimeline({
      beatsPerBar: 4,
      sheet: {
        lines: [
          line({ id: 'a', text: 'one two', bars: 3 }),
          line({ id: 'gap', text: '' }),
          line({
            id: 'b',
            text: '',
            chords: [{ id: 'c', name: 'G', at: 0, step: 0 }],
          }),
        ],
      },
    })
    expect(timeline.lines.map((t) => [t.line.id, t.start])).toEqual([
      ['a', 0],
      ['b', 16 * 3],
    ])
    expect(timeline.length).toBe(16 * 5)
    expect(lineStart({ timeline, lineId: 'gap' })).toBeNull()
    expect(lineAt({ timeline, position: 16 * 3 + 3.5 })).toMatchObject({
      timed: { line: { id: 'b' } },
      step: 3.5,
    })
    expect(lineAt({ timeline, position: 16 * 5 })).toBeNull()
  })
})

describe('pickups', () => {
  test('are sung at the end of the line before, in order', () => {
    const timeline = songTimeline({
      sheet: {
        lines: [
          line({ id: 'a', text: 'one two', bars: 1 }),
          line({
            id: 'b',
            text: 'It Wahe',
            bars: 1,
            timing: [
              { at: 0, step: -2 },
              { at: 3, step: 0 },
            ],
          }),
        ],
      },
      beatsPerBar: 4,
    })
    expect(timeline.lines[1]?.start).toBe(16)
    expect(ballHits(timeline).map((h) => [h.position, h.key])).toEqual([
      [0, 'a:0'],
      [4, 'a:0'],
      [8, 'a:4'],
      [14, 'b:0'],
      [16, 'b:3'],
      // Then the beat through the rest of the line.
      [20, 'b:3'],
      [24, 'b:3'],
      [28, 'b:3'],
    ])
  })

  test('the first line can’t start before the song', () => {
    const timeline = songTimeline({
      sheet: {
        lines: [line({ id: 'a', text: 'one', timing: [{ at: 0, step: -2 }] })],
      },
      beatsPerBar: 4,
    })
    expect(timeline.lines[0]?.rhythm.syllables[0]?.step).toBe(0)
  })
})

describe('wrapPosition', () => {
  test('comes back round the loop once past its end', () => {
    const loop = { from: 16, to: 32 }
    expect(wrapPosition({ position: 10, loop })).toBe(10)
    expect(wrapPosition({ position: 31.5, loop })).toBe(31.5)
    expect(wrapPosition({ position: 32, loop })).toBe(16)
    expect(wrapPosition({ position: 52, loop })).toBe(20)
    expect(wrapPosition({ position: 52, loop: null })).toBe(52)
  })
})

describe('loopBetween', () => {
  test('widens to whole beats, either way round', () => {
    expect(loopBetween({ a: 5, b: 18 })).toEqual({ from: 4, to: 20 })
    expect(loopBetween({ a: 18, b: 5 })).toEqual({ from: 4, to: 20 })
    expect(loopBetween({ a: 8, b: 8 })).toEqual({ from: 8, to: 12 })
  })
})

describe('stepAtColumn', () => {
  test('lands on the syllable at or before the column', () => {
    const l = line({
      id: 'a',
      text: 'one two',
      timing: [
        { at: 0, step: 0 },
        { at: 4, step: 8 },
      ],
    })
    const rhythm = songTimeline({ sheet: { lines: [l] }, beatsPerBar: 4 })
      .lines[0]?.rhythm
    if (!rhythm) throw new Error('no rhythm')
    expect(stepAtColumn({ rhythm, column: 2 })).toBe(0)
    expect(stepAtColumn({ rhythm, column: 5 })).toBe(8)
  })
})

describe('ballHits', () => {
  test('lands on each syllable, and on the beat through long rests', () => {
    const timeline = songTimeline({
      beatsPerBar: 4,
      sheet: {
        lines: [
          line({
            id: 'a',
            text: 'la la',
            timing: [
              { at: 0, step: 8 },
              { at: 3, step: 10 },
            ],
          }),
        ],
      },
    })
    expect(ballHits(timeline)).toEqual([
      // Counting in on the first syllable.
      { position: 0, key: 'a:0' },
      { position: 4, key: 'a:0' },
      { position: 8, key: 'a:0' },
      { position: 10, key: 'a:3' },
      // Then resting on the last one to the end of the line.
      { position: 12, key: 'a:3' },
      { position: 16, key: 'a:3' },
      { position: 20, key: 'a:3' },
      { position: 24, key: 'a:3' },
      { position: 28, key: 'a:3' },
    ])
  })

  test('ballAt is part-way between landings', () => {
    const hits = [
      { position: 4, key: 'a' },
      { position: 8, key: 'b' },
    ]
    expect(ballAt({ hits, position: 6 })).toEqual({
      from: { position: 4, key: 'a' },
      to: { position: 8, key: 'b' },
      t: 0.5,
    })
    expect(ballAt({ hits, position: 0 })?.from.key).toBe('a')
    expect(ballAt({ hits, position: 20 })).toMatchObject({ t: 0 })
    expect(ballAt({ hits: [], position: 0 })).toBeNull()
  })
})

describe('beatRows', () => {
  const sheet = {
    lines: [
      line({ id: 'a', text: 'one two', bars: 3 }),
      line({ id: 'gap', text: '' }),
      line({ id: 'b', text: 'three' }),
    ],
  }
  const rowsOf = (barsPerRow: number) => {
    return beatRows({
      timeline: songTimeline({ sheet, beatsPerBar: 4 }),
      barsPerRow,
    }).map((row) => {
      return row.map((s) => [s.timed.line.id, s.from, s.steps])
    })
  }

  test('wraps the bars into rows, a long line running into the next', () => {
    expect(rowsOf(2)).toEqual([
      [['a', 0, 32]],
      [
        ['a', 32, 16],
        ['b', 0, 16],
      ],
      [['b', 16, 16]],
    ])
  })

  test('takes the bars per row', () => {
    expect(rowsOf(4)).toEqual([
      [
        ['a', 0, 48],
        ['b', 0, 16],
      ],
      [['b', 16, 16]],
    ])
  })
})
