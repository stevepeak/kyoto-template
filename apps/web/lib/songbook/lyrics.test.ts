import { describe, expect, test } from 'bun:test'

import {
  addChord,
  type Chord,
  type LyricSheet,
  insertText,
  mergeWithPrevious,
  placeChord,
  setLineText,
  plainAlt,
  renameChord,
  setAlt,
  setNote,
  setPronunciation,
  setSection,
  sheetToSave,
  shiftAnchors,
  splitLine,
} from './lyrics'

const BEATS = { beatsPerBar: 4 }

function chord(args: { step: number; at?: number }): Chord {
  return { id: `c${args.step}`, name: 'G', at: args.at ?? 0, step: args.step }
}
const steps = (chords: Chord[]) => chords.map((c) => c.step)

const anchor = (at: number) => ({ at })
const ats = (anchors: { at: number }[]) => anchors.map((a) => a.at)

describe('shiftAnchors', () => {
  // "Amazing grace" — anchors on the "A" (0) and the "g" (8).
  const chords = [anchor(0), anchor(8)]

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
      anchors: [anchor(20)],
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
        // Two bars: "Amazing" on the 1, "grace" on the 1 of bar 2.
        chords: [chord({ step: 0 })],
        section: 'Verse',
        pronunciation: 'ah-MAY-zing',
        alt: null,
        note: null,
        splits: [],
        timing: [],
        strokes: [],
        bars: 2,
      },
      {
        id: 'b',
        text: 'how sweet',
        // Over "sweet", on the 1 of bar 2.
        chords: [chord({ step: 16, at: 4 })],
        section: null,
        pronunciation: null,
        alt: null,
        note: null,
        splits: [],
        timing: [],
        strokes: [],
        bars: 2,
      },
    ],
  }
}

describe('splitLine / mergeWithPrevious', () => {
  test('splitting carries what is played from there on, by the bar', () => {
    const { sheet: split, lineId } = splitLine({
      sheet: sheet(),
      lineId: 'b',
      at: 4,
      ...BEATS,
    })
    expect(split.lines.map((l) => l.text)).toEqual([
      'Amazing grace',
      'how ',
      'sweet',
    ])
    const [, head, tail] = split.lines
    expect(tail?.id).toBe(lineId)
    // "sweet" was in bar 2: the new line starts there, on its 1.
    expect(steps(tail?.chords ?? [])).toEqual([0])
    expect(tail?.timing).toEqual([{ at: 0, step: 0 }])
    expect([head?.bars, tail?.bars]).toEqual([1, 1])
  })

  test('splitting at the end starts a fresh line', () => {
    const { sheet: split } = splitLine({
      sheet: sheet(),
      lineId: 'b',
      at: 9,
      ...BEATS,
    })
    expect(split.lines[1]?.bars).toBe(2)
    expect(steps(split.lines[1]?.chords ?? [])).toEqual([16])
    expect(split.lines[2]?.bars).toBe(2)
  })

  test('merging plays the joined line after the first one’s bars', () => {
    const merged = mergeWithPrevious({ sheet: sheet(), lineId: 'b', ...BEATS })
    expect(merged?.caret).toBe(13)
    expect(merged?.sheet.lines).toHaveLength(1)
    const line = merged?.sheet.lines[0]
    expect(steps(line?.chords ?? [])).toEqual([0, 48])
    expect(line?.bars).toBe(4)
    expect(line?.timing.map((t) => t.step)).toEqual([0, 16, 32, 48])
  })

  test('the first line has nothing to merge into', () => {
    expect(
      mergeWithPrevious({ sheet: sheet(), lineId: 'a', ...BEATS }),
    ).toBeNull()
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
      ...BEATS,
    })
    expect(result.sheet.lines.map((l) => l.text)).toEqual([
      'Amazing grace',
      'how very',
      'very sweet',
    ])
    expect(result.caret).toBe(5)
    // The chord stays over "sweet", now on the new line.
    expect(result.sheet.lines[1]?.chords).toEqual([])
    expect(ats(result.sheet.lines[2]?.chords ?? [])).toEqual([5])
  })
})

describe('chords', () => {
  test('placeChord plays a chord dropped after a word while it is held', () => {
    const moved = placeChord({
      sheet: sheet(),
      chordId: 'c0',
      lineId: 'b',
      at: 3,
      ...BEATS,
    })
    expect(moved.lines[0]?.chords).toHaveLength(0)
    // The space after "how": halfway through it, as it lasts a bar.
    expect(steps(moved.lines[1]?.chords ?? [])).toEqual([16, 8])
  })

  test('addChord takes the nearest beat no other chord is on', () => {
    const { sheet: added } = addChord({
      sheet: sheet(),
      lineId: 'b',
      at: 4,
      ...BEATS,
    })
    expect(steps(added.lines[1]?.chords ?? [])).toEqual([16, 17])
  })

  test('renaming to blank removes the chord', () => {
    const renamed = renameChord({ sheet: sheet(), chordId: 'c0', name: ' ' })
    expect(renamed.lines[0]?.chords).toHaveLength(0)
  })
})

describe('sections', () => {
  test('splitting keeps the section on the first half', () => {
    const { sheet: split } = splitLine({
      sheet: sheet(),
      lineId: 'a',
      at: 8,
      ...BEATS,
    })
    expect(split.lines.map((l) => l.section)).toEqual(['Verse', null, null])
  })

  test('merging keeps the earlier line’s section', () => {
    const merged = mergeWithPrevious({ sheet: sheet(), lineId: 'b', ...BEATS })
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
      ...BEATS,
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
    const merged = mergeWithPrevious({ sheet: withB, lineId: 'b', ...BEATS })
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

describe('alternate lyrics and notes', () => {
  const withBoth = () => {
    const alt = setAlt({ sheet: sheet(), lineId: 'a', alt: 'Hari om' })
    return setNote({ sheet: alt, lineId: 'a', note: 'x2' })
  }

  test('a split keeps them on the first half', () => {
    const { sheet: split, lineId } = splitLine({
      sheet: withBoth(),
      lineId: 'a',
      at: 3,
      ...BEATS,
    })
    const tail = split.lines.find((l) => l.id === lineId)
    expect([tail?.alt, tail?.note]).toEqual([null, null])
    expect([split.lines[0]?.alt, split.lines[0]?.note]).toEqual([
      'Hari om',
      'x2',
    ])
  })

  test('merging joins both lines', () => {
    const withB = setNote({
      sheet: setAlt({ sheet: withBoth(), lineId: 'b', alt: 'shivaya' }),
      lineId: 'b',
      note: 'hold',
    })
    const merged = mergeWithPrevious({ sheet: withB, lineId: 'b', ...BEATS })
    expect(merged?.sheet.lines[0]?.alt).toBe('Hari om shivaya')
    expect(merged?.sheet.lines[0]?.note).toBe('x2 · hold')
  })

  test('save stores blank ones as null', () => {
    const blank = setNote({
      sheet: setAlt({ sheet: sheet(), lineId: 'a', alt: ' ' }),
      lineId: 'a',
      note: '  ',
    })
    const saved = sheetToSave(blank)?.lines[0]
    expect([saved?.alt, saved?.note]).toEqual([null, null])
  })

  test('a note alone keeps the sheet', () => {
    const only: LyricSheet = {
      lines: sheet()
        .lines.slice(0, 1)
        .map((l) => ({
          ...l,
          text: '',
          chords: [],
          section: null,
          pronunciation: null,
        })),
    }
    expect(sheetToSave(only)).toBeNull()
    const noted = setNote({ sheet: only, lineId: 'a', note: 'x2' })
    expect(sheetToSave(noted)).not.toBeNull()
  })
})

describe('plainAlt', () => {
  test('drops Markdown marks and colour spans', () => {
    expect(
      plainAlt('**Hari** om <span style="color: red">_namah_</span>\\*'),
    ).toBe('Hari om namah*')
  })
})

describe('placeChord', () => {
  test('on its own line moves where it’s drawn, not when it’s played', () => {
    const moved = placeChord({
      sheet: sheet(),
      chordId: 'c16',
      lineId: 'b',
      at: 1,
      ...BEATS,
    })
    expect(moved.lines[1]?.chords).toEqual([
      { id: 'c16', name: 'G', at: 1, step: 16 },
    ])
  })

  test('onto another line it’s played when its letter is sung', () => {
    const moved = placeChord({
      sheet: sheet(),
      chordId: 'c16',
      lineId: 'a',
      at: 0,
      ...BEATS,
    })
    expect(moved.lines[0]?.chords.map((c) => [c.at, c.step])).toEqual([
      [0, 0],
      [0, 1],
    ])
  })

  test('editing the words keeps chords over their letters', () => {
    const edited = setLineText({
      sheet: sheet(),
      lineId: 'b',
      text: 'oh how sweet',
    })
    expect(edited.lines[1]?.chords).toEqual([
      { id: 'c16', name: 'G', at: 7, step: 16 },
    ])
  })
})
