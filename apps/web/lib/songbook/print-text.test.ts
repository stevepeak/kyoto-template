import { describe, expect, test } from 'bun:test'

import type { LyricLine } from './lyrics'
import type { PrintUnit } from './print-layout'
import { type LineShown, runRows, type TextRow } from './print-text'

let nextId = 0
function line(args: {
  text: string
  chords?: [string, number][]
  pronunciation?: string
}): LyricLine {
  return {
    id: `l${nextId++}`,
    text: args.text,
    chords: (args.chords ?? []).map(([name, at]) => ({
      id: `c${nextId++}`,
      name,
      at,
      step: null,
    })),
    section: null,
    pronunciation: args.pronunciation ?? null,
    splits: [],
    timing: [],
    strokes: [],
    bars: 2,
  }
}

const SHOWN: LineShown = {
  chordName: (name) => name,
  showChords: true,
  showWords: true,
  showPronunciation: true,
}

function text(rows: TextRow[]): string[] {
  return rows.map((row) => row.segs.map((seg) => seg.text).join(''))
}

function unit(lines: LyricLine[], times = 1): PrintUnit {
  return { lines, times }
}

describe('runRows', () => {
  test('spaces chords over their syllables', () => {
    const rows = runRows({
      run: [
        unit([
          line({
            text: 'Om namah',
            chords: [
              ['G', 0],
              ['C', 3],
            ],
          }),
        ]),
      ],
      shown: SHOWN,
      join: false,
      widthCh: 80,
    })
    expect(text(rows)).toEqual(['G  C', 'Om namah'])
  })

  test('nudges chords that would touch', () => {
    const rows = runRows({
      run: [
        unit([
          line({
            text: 'ab',
            chords: [
              ['Am7', 0],
              ['D', 1],
            ],
          }),
        ]),
      ],
      shown: SHOWN,
      join: false,
      widthCh: 80,
    })
    expect(text(rows)[0]).toBe('Am7 D')
  })

  test('prints a repeated line once and bars a repeated block', () => {
    expect(
      text(
        runRows({
          run: [unit([line({ text: 'Ram', chords: [['G', 0]] })], 3)],
          shown: SHOWN,
          join: false,
          widthCh: 80,
        }),
      ),
    ).toEqual(['G', 'Ram'])
    expect(
      text(
        runRows({
          run: [unit([line({ text: 'A' }), line({ text: 'B' })], 2)],
          shown: SHOWN,
          join: false,
          widthCh: 80,
        }),
      ),
    ).toEqual(['│ A', '│ B'])
  })

  test('joins lines side by side up to the width', () => {
    const run = [
      unit([line({ text: 'Om namah', chords: [['G', 0]] })]),
      unit([line({ text: 'shivaya', pronunciation: 'shi-VAH-yah' })]),
      unit([line({ text: 'Hari om' })]),
    ]
    expect(
      text(runRows({ run, shown: SHOWN, join: true, widthCh: 24 })),
    ).toEqual(['G', 'Om namah   shivaya', '           shi-VAH-yah', 'Hari om'])
  })
})
