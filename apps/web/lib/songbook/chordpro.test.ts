import { describe, expect, test } from 'bun:test'

import { chordProToSheet, sheetToChordPro } from './chordpro'
import type { LyricLine } from './lyrics'

function line(overrides: Partial<LyricLine>): LyricLine {
  return {
    id: 'l-1',
    text: '',
    chords: [],
    section: null,
    pronunciation: null,
    splits: [],
    timing: [],
    strokes: [],
    bars: 2,
    ...overrides,
  }
}

const sheet = {
  lines: [
    line({
      id: 'l-1',
      text: 'Om namah shivaya',
      chords: [
        { id: 'c-1', name: 'G', at: 0, step: 0 },
        { id: 'c-2', name: 'C', at: 9, step: 12 },
      ],
      section: 'Verse',
      pronunciation: 'ohm NAH-mah shi-VAH-yah',
      splits: [11],
      timing: [{ at: 0, step: 0 }],
      strokes: [{ step: 0, direction: 'down' as const }],
      bars: 4,
    }),
    line({ id: 'l-2', text: '' }),
    line({
      id: 'l-3',
      text: '',
      chords: [
        { id: 'c-3', name: 'Am', at: 0, step: null },
        { id: 'c-4', name: 'D', at: 4, step: null },
      ],
    }),
  ],
}

describe('chordpro', () => {
  test('writes sections, chords, pronunciation and chord-only lines', () => {
    expect(sheetToChordPro(sheet)).toBe(
      [
        '{section: Verse}',
        '[G]Om namah [C]shivaya',
        '{pron: ohm NAH-mah shi-VAH-yah}',
        '',
        '[Am]    [D]',
      ].join('\n'),
    )
    expect(sheetToChordPro(null)).toBe('')
  })

  test('reading its own text back changes nothing', () => {
    expect(
      chordProToSheet({ text: sheetToChordPro(sheet), previous: sheet }),
    ).toEqual(sheet)
  })

  test('a line with new words loses its rhythm; the rest keep theirs', () => {
    const text = sheetToChordPro(sheet).replace('shivaya', 'shivayah')
    const next = chordProToSheet({ text, previous: sheet })
    const [first, ...rest] = next?.lines ?? []
    expect(first).toMatchObject({
      text: 'Om namah shivayah',
      section: 'Verse',
      pronunciation: 'ohm NAH-mah shi-VAH-yah',
      splits: [],
      timing: [],
      strokes: [],
      bars: 2,
      chords: [
        { name: 'G', at: 0, step: null },
        { name: 'C', at: 9, step: null },
      ],
    })
    expect(first?.id).not.toBe('l-1')
    expect(rest).toEqual(sheet.lines.slice(1))
  })

  test('a moved chord loses its timing; an unmoved one keeps it', () => {
    const text = sheetToChordPro(sheet).replace('[C]shivaya', 'shi[C]vaya')
    const [first] = chordProToSheet({ text, previous: sheet })?.lines ?? []
    expect(first?.id).toBe('l-1')
    expect(first?.chords).toMatchObject([
      { id: 'c-1', name: 'G', at: 0, step: 0 },
      { name: 'C', at: 12, step: null },
    ])
  })

  test('spells chords as the catalog does and ignores empty ones', () => {
    const [first] =
      chordProToSheet({ text: '[a#m]Hari [ ]om', previous: null })?.lines ?? []
    expect(first?.text).toBe('Hari om')
    expect(first?.chords).toMatchObject([{ name: 'Bbm', at: 0 }])
  })

  test('a trailing section still starts a line; empty text is no lyrics', () => {
    const next = chordProToSheet({
      text: 'Om\n{section: Outro}',
      previous: null,
    })
    expect(next?.lines.map((l) => [l.text, l.section])).toEqual([
      ['Om', null],
      ['', 'Outro'],
    ])
    expect(chordProToSheet({ text: '\n\n', previous: sheet })).toBeNull()
  })
})
