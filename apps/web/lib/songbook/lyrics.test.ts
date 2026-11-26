import { describe, expect, test } from 'bun:test'

import {
  type Chord,
  type LyricSheet,
  insertText,
  mergeWithPrevious,
  placeChord,
  renameChord,
  setPronunciation,
  setSection,
  sheetToSave,
  shiftAnchors,
  splitLine,
} from './lyrics'

function chord(args: { at: number; id?: string }): Chord {
  return {
    id: args.id ?? `c${args.at}`,
    name: 'G',
    at: args.at,
    step: null,
  }
}
const ats = (chords: Chord[]) => chords.map((c) => c.at)

describe('shiftAnchors', () => {
  // "Amazing grace" — chords over the "A" (0) and the "g" (8).
  const chords = [chord({ at: 0 }), chord({ at: 8 })]

  test('typing before a chord pushes it along with its letter', () => {
    const after = shiftAnchors({
      anchors: chords,
      before: 'Amazing grace',
      after: 'Amazing, grace',
    })
    expect(ats(after)).toEqual([0, 9])
  })

  test('typing at a chord’s letter keeps it on that letter', () => {
    const after = shiftAnchors({
      anchors: chords,
      before: 'Amazing grace',
      after: 'Amazing sweet grace',
    })
    expect(ats(after)).toEqual([0, 14])
  })

  test('typing after a chord leaves it alone', () => {
    const after = shiftAnchors({
      anchors: chords,
      before: 'Amazing grace',
      after: 'Amazing grace!',
    })
    expect(ats(after)).toEqual([0, 8])
  })

  test('deleting a chord’s letter moves it to the edit point', () => {
    const after = shiftAnchors({
      anchors: chords,
      before: 'Amazing grace',
      after: 'Amazinrace',
    })
    expect(ats(after)).toEqual([0, 6])
  })

  test('chords past the end of the text stay put', () => {
    const after = shiftAnchors({
      anchors: [chord({ at: 20 })],
      before: 'Amazing',
      after: 'Amazing grace',
    })
    expect(ats(after)).toEqual([20])
  })
})

function sheet(): LyricSheet {
  return {
    lines: [
      {
        id: 'a',
        text: 'Amazing grace',
        chords: [chord({ at: 0 })],
        section: 'Verse',
        pronunciation: 'ah-MAY-zing',
        splits: [],
        timing: [],
        strokes: [],
        bars: 2,
      },
      {
        id: 'b',
        text: 'how sweet',
        chords: [chord({ at: 4 })],
        section: null,
        pronunciation: null,
        splits: [],
        timing: [],
        strokes: [],
        bars: 2,
      },
    ],
  }
}

describe('splitLine / mergeWithPrevious', () => {
  test('splitting carries later chords to the new line', () => {
    const { sheet: split, lineId } = splitLine({
      sheet: sheet(),
      lineId: 'b',
      at: 4,
    })
    expect(split.lines.map((l) => l.text)).toEqual([
      'Amazing grace',
      'how ',
      'sweet',
    ])
    expect(split.lines.find((l) => l.id === lineId)?.chords[0]?.at).toBe(0)
  })

  test('merging offsets the joined chords', () => {
    const merged = mergeWithPrevious({ sheet: sheet(), lineId: 'b' })
    expect(merged?.caret).toBe(13)
    expect(merged?.sheet.lines).toHaveLength(1)
    expect(ats(merged?.sheet.lines[0]?.chords ?? [])).toEqual([0, 17])
  })

  test('the first line has nothing to merge into', () => {
    expect(mergeWithPrevious({ sheet: sheet(), lineId: 'a' })).toBeNull()
  })
})

describe('insertText', () => {
  test('pasting several lines splits them out', () => {
    const result = insertText({
      sheet: sheet(),
      lineId: 'b',
      start: 4,
      end: 4,
      text: 'very\nvery ',
    })
    expect(result.sheet.lines.map((l) => l.text)).toEqual([
      'Amazing grace',
      'how very',
      'very sweet',
    ])
    expect(result.caret).toBe(5)
    // The chord over "s" in "sweet" followed it onto the new line.
    expect(result.sheet.lines[2]?.chords[0]?.at).toBe(5)
  })
})

describe('chords', () => {
  test('placeChord moves a chord across lines', () => {
    const moved = placeChord({
      sheet: sheet(),
      chordId: 'c0',
      lineId: 'b',
      at: 2,
    })
    expect(moved.lines[0]?.chords).toHaveLength(0)
    expect(ats(moved.lines[1]?.chords ?? [])).toEqual([4, 2])
  })

  test('renaming to blank removes the chord', () => {
    const renamed = renameChord({ sheet: sheet(), chordId: 'c0', name: ' ' })
    expect(renamed.lines[0]?.chords).toHaveLength(0)
  })
})

describe('sections', () => {
  test('splitting keeps the section on the first half', () => {
    const { sheet: split } = splitLine({ sheet: sheet(), lineId: 'a', at: 8 })
    expect(split.lines.map((l) => l.section)).toEqual(['Verse', null, null])
  })

  test('merging keeps the earlier line’s section', () => {
    const merged = mergeWithPrevious({ sheet: sheet(), lineId: 'b' })
    expect(merged?.sheet.lines[0]?.section).toBe('Verse')
  })

  test('a blank label removes the section', () => {
    const cleared = setSection({ sheet: sheet(), lineId: 'a', section: '  ' })
    expect(cleared.lines[0]?.section).toBeNull()
  })
})

describe('pronunciation', () => {
  test('a split leaves the new line without one', () => {
    const { sheet: split, lineId } = splitLine({
      sheet: sheet(),
      lineId: 'a',
      at: 8,
    })
    const tail = split.lines.find((l) => l.id === lineId)
    expect(tail?.pronunciation).toBeNull()
    expect(split.lines[0]?.pronunciation).toBe('ah-MAY-zing')
  })

  test('merging joins both lines', () => {
    const withB = setPronunciation({
      sheet: sheet(),
      lineId: 'b',
      pronunciation: 'how sweet',
    })
    const merged = mergeWithPrevious({ sheet: withB, lineId: 'b' })
    expect(merged?.sheet.lines[0]?.pronunciation).toBe('ah-MAY-zing how sweet')
  })

  test('save trims it and stores a blank one as null', () => {
    const blank = setPronunciation({
      sheet: sheet(),
      lineId: 'a',
      pronunciation: '   ',
    })
    expect(sheetToSave(blank)?.lines[0]?.pronunciation).toBeNull()
  })
})
