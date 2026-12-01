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
        { id: 'c-1', name: 'G', at: 0, step: 0 },
        // Over "shi", sung on the 1 of bar 3.
        { id: 'c-2', name: 'C', at: 9, step: 32 },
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
        { id: 'c-3', name: 'Am', at: 0, step: 0 },
        { id: 'c-4', name: 'D', at: 4, step: 8 },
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
        '{bars: 4}',
        '{sung: Om@1:1 namah@2:1 sh@3:1|ivaya@4:1}',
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
    const text = sheetToChordPro({ sheet, beatsPerBar: 4 })
      .replace('shivaya', 'shivayah')
      .replaceAll(/^\{(?:bars|sung):.*\n/gm, '')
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
      'Line 3: "{title: Om}" isn\'t a directive this songbook knows (only {section: …}, {pron: …}, {alt: …}, {comment: …}, {bars: …} and {sung: …}), so it was kept as a lyric line.',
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

  test('writes a chord played off its letter with its count', () => {
    const text = sheetToChordPro({
      sheet: {
        lines: [
          line({
            text: 'Om namah',
            chords: [
              { id: 'c-1', name: 'G', at: 0, step: 0 },
              // "namah" is sung on step 16; this G comes in on the 4& before.
              { id: 'c-2', name: 'D', at: 3, step: 14 },
            ],
          }),
        ],
      },
      beatsPerBar: 4,
    })
    expect(text).toBe('[G]Om [D@1:4&]namah')
  })

  test('reads bars, sung timing and chord counts', () => {
    const { sheet: next, warnings } = chordProToSheet({
      text: [
        '[C]Wahe [G]Guru, [D@2:3]Wahe Guru',
        '{bars: 4}',
        '{sung: Wa@1:1|he Gu@1:3|ru, Wa@3:1|he Gu@3:3|ru}',
      ].join('\n'),
      previous: null,
      beatsPerBar: 4,
    })
    expect(warnings).toEqual([])
    const [first] = next?.lines ?? []
    expect(first).toMatchObject({
      bars: 4,
      splits: [2, 7, 13, 18],
      timing: [
        { at: 0, step: 0 },
        { at: 5, step: 8 },
        { at: 11, step: 32 },
        { at: 16, step: 40 },
      ],
      chords: [
        // With "Wa", then with "Gu", then on its own count.
        { name: 'C', step: 0 },
        { name: 'G', step: 8 },
        { name: 'D', step: 24 },
      ],
    })
  })

  test('re-timing a line moves the chords that follow its words', () => {
    const before = chordProToSheet({
      text: '[C]Wahe [G]Guru',
      previous: null,
      beatsPerBar: 4,
    }).sheet
    const after = chordProToSheet({
      text: '[C]Wahe [G]Guru\n{bars: 4}\n{sung: Wa@1:1|he Gu@3:1|ru}',
      previous: before,
      beatsPerBar: 4,
    }).sheet
    expect(after?.lines[0]?.id).toBe(before?.lines[0]?.id)
    expect(after?.lines[0]?.chords).toMatchObject([
      { id: before?.lines[0]?.chords[0]?.id, step: 0 },
      { id: before?.lines[0]?.chords[1]?.id, step: 32 },
    ])
  })

  test('keeps the timing when {sung} does not spell the line', () => {
    const { sheet: next, warnings } = chordProToSheet({
      text: 'Wahe Guru\n{sung: Wa@1:1|he Jio@1:3}\n[C@1:9]Om',
      previous: null,
      beatsPerBar: 4,
    })
    expect(next?.lines[0]?.timing).toEqual([])
    expect(next?.lines[1]?.chords[0]?.step).toBe(0)
    expect(warnings).toEqual([
      'Line 3: "@1:9" on [C] isn\'t a count like 2:3& (bar:beat, beats 1–4), so it\'s played as its letter is sung.',
      'Line 2: {sung} doesn\'t spell the words of the line above it ("Guru" is word 2), so the line\'s timing was left as it was.',
    ])
  })
})
