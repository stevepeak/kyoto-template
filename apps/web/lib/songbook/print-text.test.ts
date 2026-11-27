import { describe, expect, test } from 'bun:test'

import type { LyricLine } from './lyrics'
import type { PrintUnit } from './print-layout'
import { type LineShown, runRows, type TextRow } from './print-text'

let nextId = 0
function line(args: {
  text: string
  /** Each chord's name and step; lines are two bars of 4/4. */
  chords?: [string, number][]
  pronunciation?: string
  alt?: string
  note?: string
  splits?: number[]
  timing?: LyricLine['timing']
}): LyricLine {
  return {
    id: `l${nextId++}`,
    text: args.text,
    chords: (args.chords ?? []).map(([name, step]) => ({
      id: `c${nextId++}`,
      name,
      step,
    })),
    section: null,
    pronunciation: args.pronunciation ?? null,
    alt: args.alt ?? null,
    note: args.note ?? null,
    splits: args.splits ?? [],
    timing: args.timing ?? [],
    strokes: [],
    bars: 2,
  }
}

const SHOWN: LineShown = {
  chordName: (name) => name,
  beatsPerBar: 4,
  showChords: true,
  showWords: true,
  showPronunciation: true,
  showAlt: true,
  showNotes: true,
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
              // "namah" is sung on the 1 of bar 2.
              ['C', 16],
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

  test('breaks words apart under chords that would touch', () => {
    const rows = runRows({
      run: [
        unit([
          line({
            text: 'ab',
            // "a" on the 1, "b" on the 1 of bar 2.
            splits: [1],
            timing: [
              { at: 0, step: 0 },
              { at: 1, step: 16 },
            ],
            chords: [
              ['Am7', 0],
              ['D', 16],
            ],
          }),
        ]),
      ],
      shown: SHOWN,
      join: false,
      widthCh: 80,
    })
    expect(text(rows)).toEqual(['Am7  D', 'a----b'])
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

  test('prints alternate lyrics under the words and the note after them', () => {
    const rows = runRows({
      run: [
        unit([
          line({
            text: 'Om namah',
            chords: [['G', 0]],
            alt: '**Hari** om',
            note: 'x2',
          }),
        ]),
        unit([line({ text: '', note: 'hold / breath' })]),
      ],
      shown: SHOWN,
      join: false,
      widthCh: 80,
    })
    expect(text(rows)).toEqual([
      'G',
      'Om namah  x2',
      'Hari om',
      'hold / breath',
    ])
  })

  test('leaves them out when not shown', () => {
    const rows = runRows({
      run: [unit([line({ text: 'Om', alt: 'Hari', note: 'x2' })])],
      shown: { ...SHOWN, showAlt: false, showNotes: false },
      join: false,
      widthCh: 80,
    })
    expect(text(rows)).toEqual(['Om'])
  })
})
