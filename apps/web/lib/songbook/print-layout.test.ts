import { describe, expect, test } from 'bun:test'

import type { LyricLine } from './lyrics'
import {
  joinableRuns,
  normalizeWords,
  repeatUnits,
  singleUnits,
} from './print-layout'

let nextId = 0
function line(text: string, section: string | null = null): LyricLine {
  return {
    id: `l${nextId++}`,
    text,
    chords: [],
    section,
    pronunciation: null,
    alt: null,
    note: null,
    splits: [],
    timing: [],
    strokes: [],
    bars: 2,
  }
}

const key = (l: LyricLine) => normalizeWords(l.text)
/** Units as `text ×N` strings, block lines joined by ` / `. */
function shape(lines: LyricLine[]) {
  return repeatUnits({ lines, key }).map(
    (u) => `${u.lines.map((l) => l.text).join(' / ')} ×${u.times}`,
  )
}

describe('repeatUnits', () => {
  test('collapses a line repeated in a row', () => {
    expect(shape([line('Om'), line('om,'), line('Om'), line('Ram')])).toEqual([
      'Om ×3',
      'Ram ×1',
    ])
  })

  test('collapses a repeated block of lines', () => {
    expect(
      shape([line('A'), line('B'), line('A'), line('B'), line('C')]),
    ).toEqual(['A / B ×2', 'C ×1'])
  })

  test('leaves repeats that are apart alone', () => {
    expect(shape([line('A'), line('B'), line('A')])).toEqual([
      'A ×1',
      'B ×1',
      'A ×1',
    ])
  })

  test('never repeats blank lines or crosses a section start', () => {
    expect(shape([line(''), line('')])).toEqual([' ×1', ' ×1'])
    expect(shape([line('A', 'Verse'), line('A', 'Chorus')])).toEqual([
      'A ×1',
      'A ×1',
    ])
    expect(shape([line('A', 'Verse'), line('A')])).toEqual(['A ×2'])
  })
})

describe('joinableRuns', () => {
  test('splits at blank lines and section starts', () => {
    const lines = [
      line('A', 'Verse'),
      line('B'),
      line(''),
      line('C'),
      line('D', 'Chorus'),
    ]
    const runs = joinableRuns({
      units: singleUnits(lines),
      isBlank: (u) => !u.lines[0].text,
    })
    expect(runs.map((run) => run.map((u) => u.lines[0].text))).toEqual([
      ['A', 'B'],
      [''],
      ['C'],
      ['D'],
    ])
  })
})
