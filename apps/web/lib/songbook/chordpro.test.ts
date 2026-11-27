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
    alt: null,
    note: null,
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
        { id: 'c-1', name: 'G', step: 0 },
        // "shi" is sung on the 1 of bar 3.
        { id: 'c-2', name: 'C', step: 32 },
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
        { id: 'c-3', name: 'Am', step: 0 },
        // Two beats later: four 8th-note columns.
        { id: 'c-4', name: 'D', step: 8 },
      ],
    }),
  ],
}

describe('chordpro', () => {
  test('writes sections, chords, pronunciation and chord-only lines', () => {
    expect(sheetToChordPro({ sheet, beatsPerBar: 4 })).toBe(
      [
        '{section: Verse}',
        '[G]Om namah [C]shivaya',
        '{pron: ohm NAH-mah shi-VAH-yah}',
        '',
        '[Am]    [D]',
      ].join('\n'),
    )
    expect(sheetToChordPro({ sheet: null, beatsPerBar: 4 })).toBe('')
  })

  test('reading its own text back changes nothing', () => {
    expect(
      chordProToSheet({
        text: sheetToChordPro({ sheet, beatsPerBar: 4 }),
        previous: sheet,
        beatsPerBar: 4,
      }),
    ).toEqual({ sheet, respelled: [], warnings: [] })
  })

  test('a line with new words loses its rhythm; the rest keep theirs', () => {
    const text = sheetToChordPro({ sheet, beatsPerBar: 4 }).replace(
      'shivaya',
      'shivayah',
    )
    const next = chordProToSheet({
      text,
      previous: sheet,
      beatsPerBar: 4,
    }).sheet
    const [first, ...rest] = next?.lines ?? []
    expect(first).toMatchObject({
      text: 'Om namah shivayah',
      section: 'Verse',
      pronunciation: 'ohm NAH-mah shi-VAH-yah',
      splits: [],
      timing: [],
      strokes: [],
      bars: 2,
      // Played when the letters they're written over are sung, spread out.
      chords: [
        { name: 'G', step: 0 },
        { name: 'C', step: 21 },
      ],
    })
    expect(first?.id).not.toBe('l-1')
    expect(rest).toEqual(sheet.lines.slice(1))
  })

  test('a moved chord is played where it now is; an unmoved one keeps its timing', () => {
    const text = sheetToChordPro({ sheet, beatsPerBar: 4 }).replace(
      '[C]shivaya',
      'shi[C]vaya',
    )
    const [first] =
      chordProToSheet({ text, previous: sheet, beatsPerBar: 4 }).sheet?.lines ??
      []
    expect(first?.id).toBe('l-1')
    expect(first?.chords).toMatchObject([
      { id: 'c-1', name: 'G', step: 0 },
      // Inside "ivaya" (split at 11): played with it, on the 1 of bar 4.
      { name: 'C', step: 48 },
    ])
  })

  test('spells chords as the catalog does and reports what it changed', () => {
    const result = chordProToSheet({
      text: '[a#m]Hari [ ]om [a#m]om [G]',
      previous: null,
      beatsPerBar: 4,
    })
    const [first] = result.sheet?.lines ?? []
    expect(first?.text).toBe('Hari om om')
    expect(first?.chords).toMatchObject([
      { name: 'Bbm', step: 0 },
      { name: 'Bbm', step: 21 },
      // After the last word: played while "om" is held.
      { name: 'G', step: 27 },
    ])
    expect(result.respelled).toEqual([{ from: 'a#m', to: 'Bbm' }])
    expect(result.warnings).toEqual(['Line 1: an empty chord was dropped.'])
  })

  test('a trailing section still starts a line; empty text is no lyrics', () => {
    const next = chordProToSheet({
      text: 'Om\n{section: Outro}',
      previous: null,
      beatsPerBar: 4,
    }).sheet
    expect(next?.lines.map((l) => [l.text, l.section])).toEqual([
      ['Om', null],
      ['', 'Outro'],
    ])
    expect(
      chordProToSheet({ text: '\n\n', previous: sheet, beatsPerBar: 4 }).sheet,
    ).toBeNull()
  })

  test('two sections in a row keep both', () => {
    const next = chordProToSheet({
      text: '{section: Intro}\n{section: Verse}\nOm',
      previous: null,
      beatsPerBar: 4,
    }).sheet
    expect(next?.lines.map((l) => [l.text, l.section])).toEqual([
      ['', 'Intro'],
      ['Om', 'Verse'],
    ])
  })

  test('warns about directives it drops or does not know', () => {
    const { sheet: next, warnings } = chordProToSheet({
      text: '{pron: ohm}\nOm\n{title: Om}',
      previous: null,
      beatsPerBar: 4,
    })
    expect(next?.lines.map((l) => l.text)).toEqual(['Om', '{title: Om}'])
    expect(warnings).toEqual([
      'Line 1: {pron} has no line above it, so it was dropped.',
      'Line 3: "{title: Om}" isn\'t a directive this songbook knows (only {section: …}, {pron: …}, {alt: …} and {comment: …}), so it was kept as a lyric line.',
    ])
  })

  test('reads alternate lyrics and notes onto the line above', () => {
    const { sheet: next, warnings } = chordProToSheet({
      text: [
        '[N.C.]Om namah [C]shivaya',
        '{alt: *Hari* om namah shivaya}',
        '{comment: x2 w/ Em Am}',
        'Shivaya',
        '{c: hold / breath}',
      ].join('\n'),
      previous: null,
      beatsPerBar: 4,
    })
    expect(warnings).toEqual([])
    expect(
      next?.lines.map((l) => [
        l.text,
        l.alt,
        l.note,
        l.chords[0]?.name ?? null,
      ]),
    ).toEqual([
      ['Om namah shivaya', '*Hari* om namah shivaya', 'x2 w/ Em Am', 'N.C.'],
      ['Shivaya', null, 'hold / breath', null],
    ])
  })

  test('writes alternate lyrics and notes after their line', () => {
    const text = sheetToChordPro({
      sheet: {
        lines: [
          line({ text: 'Om', alt: 'Hari\nom', note: 'x2' }),
          line({ id: 'l-2', text: 'Shivaya' }),
        ],
      },
      beatsPerBar: 4,
    })
    expect(text).toBe('Om\n{alt: Hari om}\n{comment: x2}\nShivaya')
  })

  test('changing only a note keeps the line’s rhythm', () => {
    const before = chordProToSheet({
      text: 'Om\n{c: x2}',
      previous: null,
      beatsPerBar: 4,
    })
    const after = chordProToSheet({
      text: 'Om\n{c: x3}',
      previous: before.sheet,
      beatsPerBar: 4,
    })
    expect(after.sheet?.lines[0]?.id).toBe(before.sheet?.lines[0]?.id)
    expect(after.sheet?.lines[0]?.note).toBe('x3')
  })

  test('a note with no line above it is dropped', () => {
    const { sheet: next, warnings } = chordProToSheet({
      text: '{comment: x2}\nOm',
      previous: null,
      beatsPerBar: 4,
    })
    expect(next?.lines.map((l) => l.note)).toEqual([null])
    expect(warnings).toEqual([
      'Line 1: {comment} has no line above it, so it was dropped.',
    ])
  })
})
