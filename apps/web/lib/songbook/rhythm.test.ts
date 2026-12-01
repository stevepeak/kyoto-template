import { describe, expect, test } from 'bun:test'

import { type LyricLine, type LyricSheet, setLineText } from './lyrics'
import {
  addBar,
  countAt,
  joinSyllable,
  lineRhythm,
  moveChord,
  moveSyllable,
  nextStroke,
  isBarEmpty,
  removeBar,
  setStroke,
  splitSyllable,
} from './rhythm'

function line(args: Partial<LyricLine> & { text: string }): LyricLine {
  return {
    id: 'a',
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

const sheetOf = (l: LyricLine): LyricSheet => ({ lines: [l] })
function firstLine(sheet: LyricSheet): LyricLine {
  const [l] = sheet.lines
  if (!l) throw new Error('no line')
  return l
}
function steps(l: LyricLine) {
  return lineRhythm({ line: l, beatsPerBar: 4 }).syllables.map((s) => s.step)
}
function texts(l: LyricLine) {
  return lineRhythm({ line: l, beatsPerBar: 4 }).syllables.map((s) => s.text)
}

test('countAt says the step the way you count it', () => {
  expect(countAt({ step: 0, beatsPerBar: 4 })).toEqual({ count: '1', bar: 1 })
  expect(countAt({ step: 6, beatsPerBar: 4 })).toEqual({ count: '2&', bar: 1 })
  expect(countAt({ step: 19, beatsPerBar: 4 })).toEqual({ count: '1a', bar: 2 })
  // In 3/4 a bar is twelve 16ths.
  expect(countAt({ step: 8, beatsPerBar: 3 })).toEqual({ count: '3', bar: 1 })
  expect(countAt({ step: 13, beatsPerBar: 3 })).toEqual({
    count: '1e',
    bar: 2,
  })
})

test('a bar of 3/4 is twelve 16ths', () => {
  const l = line({ id: 'a', text: 'one two', bars: 2 })
  expect(lineRhythm({ line: l, beatsPerBar: 3 }).steps).toBe(24)
})

describe('lineRhythm', () => {
  test('splits on spaces and at splits inside words', () => {
    const l = line({ text: 'on the harbor', splits: [10] })
    expect(texts(l)).toEqual(['on', 'the', 'har', 'bor'])
    expect(
      lineRhythm({ line: l, beatsPerBar: 4 }).syllables[2]?.continues,
    ).toBe(true)
  })

  test('ignores splits that are not inside a word', () => {
    expect(texts(line({ text: 'on the', splits: [0, 2, 3] }))).toEqual([
      'on',
      'the',
    ])
  })

  test('spreads an untimed line over two bars', () => {
    expect(steps(line({ text: 'a b c d' }))).toEqual([0, 8, 16, 24])
  })

  test('spreads untimed syllables between placed ones', () => {
    const l = line({ text: 'a b c d', timing: [{ at: 6, step: 16 }] })
    expect(steps(l)).toEqual([0, 5, 10, 16])
  })

  test('chords play in order of their step', () => {
    const l = line({
      text: 'a b',
      chords: [
        { id: 'G', name: 'G', at: 0, step: 16 },
        { id: 'C', name: 'C', at: 0, step: 4 },
      ],
    })
    expect(lineRhythm({ line: l, beatsPerBar: 4 }).chords).toEqual([
      { id: 'C', name: 'C', step: 4 },
      { id: 'G', name: 'G', step: 16 },
    ])
  })

  test('a chord past the end of a shortened line plays on its last 16th', () => {
    const l = line({
      text: 'a b',
      chords: [{ id: 'C', name: 'C', at: 0, step: 40 }],
    })
    expect(
      lineRhythm({ line: l, beatsPerBar: 4 }).chords.map((c) => c.step),
    ).toEqual([31])
  })
})

describe('moveSyllable', () => {
  // Spread over two bars: 0, 8, 16, 24.
  const l = line({ text: 'a b c d' })
  // A line after it, so "a" isn't the song's end.
  const tail = line({ id: 'z', text: 'z', bars: 1 })
  const middle = (moved: LyricSheet) => steps(firstLine(moved))

  test('pushes what it reaches, spaced as it was', () => {
    const moved = moveSyllable({
      beatsPerBar: 4,
      sheet: { lines: [l, tail] },
      lineId: 'a',
      start: 0,
      step: 12,
      ripple: false,
    })
    // "a" reaches "b" on 8 and pushes it, "c" and "d" along by 5.
    expect(middle(moved)).toEqual([12, 13, 21, 29])
  })

  test('pushes back too, as far as the start of the line', () => {
    const late = line({
      text: 'a b c d',
      timing: [
        { at: 0, step: 8 },
        { at: 2, step: 12 },
        { at: 4, step: 16 },
        { at: 6, step: 24 },
      ],
    })
    const move = (step: number) => {
      return middle(
        moveSyllable({
          beatsPerBar: 4,
          sheet: { lines: [late, tail] },
          lineId: 'a',
          start: 6,
          step,
          ripple: false,
        }),
      )
    }
    expect(move(10)).toEqual([1, 5, 9, 10])
    expect(move(0)).toEqual([0, 4, 8, 9])
  })

  test('pushed past the end of a line, the line grows', () => {
    const moved = moveSyllable({
      beatsPerBar: 4,
      sheet: { lines: [l, tail] },
      lineId: 'a',
      start: 4,
      step: 40,
      ripple: false,
    })
    expect(middle(moved)).toEqual([0, 8, 40, 41])
    expect(firstLine(moved).bars).toBe(3)
    // The line after is untouched: it just starts later.
    expect(moved.lines[1]).toBe(tail)
  })

  test('ripple moves the rest of the line, growing it too', () => {
    const moved = moveSyllable({
      beatsPerBar: 4,
      sheet: { lines: [l, tail] },
      lineId: 'a',
      start: 4,
      step: 30,
      ripple: true,
    })
    expect(middle(moved)).toEqual([0, 8, 30, 38])
    expect(firstLine(moved).bars).toBe(3)
  })

  test('a line other than the last keeps its empty bars', () => {
    const moved = moveSyllable({
      beatsPerBar: 4,
      sheet: { lines: [line({ text: 'a b', bars: 4 }), tail] },
      lineId: 'a',
      start: 2,
      step: 4,
      ripple: false,
    })
    expect(firstLine(moved).bars).toBe(4)
  })
})

describe('the end of the song', () => {
  test('grows a bar when words are pushed past it', () => {
    const moved = firstLine(
      moveSyllable({
        beatsPerBar: 4,
        sheet: sheetOf(line({ text: 'a b c d' })),
        lineId: 'a',
        start: 4,
        step: 40,
        ripple: false,
      }),
    )
    expect(steps(moved)).toEqual([0, 8, 40, 41])
    expect(moved.bars).toBe(3)
  })

  test('loses the empty bars at its end', () => {
    const moved = firstLine(
      moveSyllable({
        beatsPerBar: 4,
        sheet: sheetOf(line({ text: 'a b', bars: 4 })),
        lineId: 'a',
        start: 2,
        step: 4,
        ripple: false,
      }),
    )
    expect(steps(moved)).toEqual([0, 4])
    expect(moved.bars).toBe(1)
  })

  test('keeps a bar with a strum in it', () => {
    const moved = firstLine(
      moveSyllable({
        beatsPerBar: 4,
        sheet: sheetOf(
          line({
            text: 'a b',
            bars: 3,
            strokes: [{ step: 20, direction: 'down' }],
          }),
        ),
        lineId: 'a',
        start: 2,
        step: 4,
        ripple: false,
      }),
    )
    expect(moved.bars).toBe(2)
  })

  test('only the last line fits itself', () => {
    const moved = moveSyllable({
      beatsPerBar: 4,
      sheet: {
        lines: [line({ text: 'a b', bars: 4 }), line({ id: 'z', text: 'z' })],
      },
      lineId: 'a',
      start: 2,
      step: 4,
      ripple: false,
    })
    expect(firstLine(moved).bars).toBe(4)
  })
})

test('moveChord pushes the chords it reaches, and their syllables', () => {
  const l = line({
    text: 'a b',
    timing: [
      { at: 0, step: 0 },
      { at: 2, step: 16 },
    ],
    chords: [
      { id: 'G', name: 'G', at: 0, step: 0 },
      { id: 'C', name: 'C', at: 2, step: 16 },
    ],
  })
  const moved = firstLine(
    moveChord({
      beatsPerBar: 4,
      sheet: { lines: [l, line({ id: 'z', text: 'z' })] },
      lineId: 'a',
      chordId: 'G',
      step: 20,
    }),
  )
  expect(moved.chords.map((c) => c.step)).toEqual([20, 21])
  // "b" stays under its C.
  expect(steps(moved)).toEqual([0, 21])
})

describe('splitSyllable / joinSyllable', () => {
  const l = line({ text: 'harbor wall' })

  test('a split piece lands halfway to the next syllable', () => {
    const split = firstLine(
      splitSyllable({ beatsPerBar: 4, sheet: sheetOf(l), lineId: 'a', at: 3 }),
    )
    expect(texts(split)).toEqual(['har', 'bor', 'wall'])
    expect(steps(split)).toEqual([0, 8, 16])
  })

  test('splitting outside a word does nothing', () => {
    const sheet = sheetOf(l)
    expect(
      splitSyllable({ beatsPerBar: 4, sheet, lineId: 'a', at: 6 }),
    ).toEqual(sheet)
  })

  test('joining undoes a split and keeps the first piece’s time', () => {
    const split = splitSyllable({
      beatsPerBar: 4,
      sheet: sheetOf(l),
      lineId: 'a',
      at: 3,
    })
    const joined = firstLine(
      joinSyllable({ beatsPerBar: 4, sheet: split, lineId: 'a', start: 3 }),
    )
    expect(texts(joined)).toEqual(['harbor', 'wall'])
    expect(steps(joined)).toEqual([0, 16])
  })

  test('a word can’t be joined across a space', () => {
    const sheet = sheetOf(l)
    expect(
      joinSyllable({ beatsPerBar: 4, sheet, lineId: 'a', start: 7 }),
    ).toEqual(sheet)
  })
})

test('splits and timing follow text edits', () => {
  const l = line({
    text: 'harbor wall',
    splits: [3],
    timing: [
      { at: 0, step: 0 },
      { at: 3, step: 4 },
      { at: 7, step: 12 },
    ],
  })
  const edited = firstLine(
    setLineText({ sheet: sheetOf(l), lineId: 'a', text: 'the harbor wall' }),
  )
  expect(texts(edited)).toEqual(['the', 'har', 'bor', 'wall'])
  expect(steps(edited)).toEqual([0, 0, 4, 12])
})

describe('strokes', () => {
  test('cycle down, up, none', () => {
    expect(nextStroke(null)).toBe('down')
    expect(nextStroke('down')).toBe('up')
    expect(nextStroke('up')).toBe(null)
  })

  test('set one per step, sorted, and clear', () => {
    let sheet = sheetOf(line({ text: 'a b' }))
    sheet = setStroke({
      beatsPerBar: 4,
      sheet,
      lineId: 'a',
      step: 6,
      direction: 'up',
    })
    sheet = setStroke({
      beatsPerBar: 4,
      sheet,
      lineId: 'a',
      step: 0,
      direction: 'down',
    })
    sheet = setStroke({
      beatsPerBar: 4,
      sheet,
      lineId: 'a',
      step: 6,
      direction: 'down',
    })
    expect(sheet.lines[0]?.strokes).toEqual([
      { step: 0, direction: 'down' },
      { step: 6, direction: 'down' },
    ])
    sheet = setStroke({
      beatsPerBar: 4,
      sheet,
      lineId: 'a',
      step: 0,
      direction: null,
    })
    expect(sheet.lines[0]?.strokes).toEqual([{ step: 6, direction: 'down' }])
  })

  test('ignore steps off the line', () => {
    const sheet = sheetOf(line({ text: 'a' }))
    expect(
      setStroke({
        beatsPerBar: 4,
        sheet,
        lineId: 'a',
        step: 99,
        direction: 'down',
      }),
    ).toBe(sheet)
  })
})

describe('bars', () => {
  test('adding a bar lengthens the line and leaves the words in place', () => {
    const sheet = sheetOf(line({ text: 'one two three four' }))
    const before = lineRhythm({
      line: firstLine(sheet),
      beatsPerBar: 4,
    }).syllables.map((s) => s.step)
    const longer = firstLine(
      addBar({ beatsPerBar: 4, sheet, lineId: 'a', at: 2 }),
    )
    expect(longer.bars).toBe(3)
    expect(lineRhythm({ line: longer, beatsPerBar: 4 }).steps).toBe(48)
    expect(
      lineRhythm({ line: longer, beatsPerBar: 4 }).syllables.map((s) => s.step),
    ).toEqual(before)
    // The new bar takes moves.
    const moved = moveSyllable({
      beatsPerBar: 4,
      sheet: { lines: [longer] },
      lineId: 'a',
      start: 14,
      step: 40,
      ripple: false,
    })
    expect(
      lineRhythm({ line: firstLine(moved), beatsPerBar: 4 }).syllables.at(-1)
        ?.step,
    ).toBe(40)
  })

  test('adding a bar between bars pushes what follows along a bar', () => {
    const sheet = sheetOf(
      line({
        text: 'one two',
        bars: 2,
        timing: [
          { at: 0, step: 0 },
          { at: 4, step: 20 },
        ],
        chords: [{ id: 'c', name: 'G', at: 4, step: 20 }],
        strokes: [{ step: 18, direction: 'down' }],
      }),
    )
    const longer = firstLine(
      addBar({ beatsPerBar: 4, sheet, lineId: 'a', at: 1 }),
    )
    expect(longer.bars).toBe(3)
    expect(
      lineRhythm({ line: longer, beatsPerBar: 4 }).syllables.map((s) => s.step),
    ).toEqual([0, 36])
    expect(longer.chords[0]?.step).toBe(36)
    expect(longer.strokes).toEqual([{ step: 34, direction: 'down' }])
  })

  test('removing an empty bar pulls what follows it back a bar', () => {
    const sheet = sheetOf(
      line({
        text: 'one two',
        bars: 3,
        timing: [
          { at: 0, step: 0 },
          { at: 4, step: 36 },
        ],
        chords: [{ id: 'c', name: 'G', at: 4, step: 40 }],
        strokes: [
          { step: 0, direction: 'down' },
          { step: 44, direction: 'up' },
        ],
      }),
    )
    const shorter = firstLine(
      removeBar({ beatsPerBar: 4, sheet, lineId: 'a', bar: 1 }),
    )
    expect(shorter.bars).toBe(2)
    expect(
      lineRhythm({ line: shorter, beatsPerBar: 4 }).syllables.map(
        (s) => s.step,
      ),
    ).toEqual([0, 20])
    expect(shorter.chords[0]?.step).toBe(24)
    expect(shorter.strokes).toEqual([
      { step: 0, direction: 'down' },
      { step: 28, direction: 'up' },
    ])
  })

  test('a bar with something in it stays', () => {
    const sheet = sheetOf(
      line({
        text: 'one two',
        bars: 2,
        timing: [
          { at: 0, step: 0 },
          { at: 4, step: 20 },
        ],
      }),
    )
    expect(isBarEmpty({ beatsPerBar: 4, sheet, lineId: 'a', bar: 1 })).toBe(
      false,
    )
    expect(removeBar({ beatsPerBar: 4, sheet, lineId: 'a', bar: 1 })).toBe(
      sheet,
    )
  })

  test('a line keeps at least one bar', () => {
    const sheet = sheetOf(line({ text: '', bars: 1 }))
    expect(isBarEmpty({ beatsPerBar: 4, sheet, lineId: 'a', bar: 0 })).toBe(
      true,
    )
    expect(
      firstLine(removeBar({ beatsPerBar: 4, sheet, lineId: 'a', bar: 0 })).bars,
    ).toBe(1)
  })
})

describe('pickups', () => {
  const before = line({ id: 'a', text: 'Brahmaadesh Tresha Guru', bars: 1 })
  const after = line({ id: 'b', text: 'It Wahe Guru', bars: 1 })
  const sheet: LyricSheet = { lines: [before, after] }
  const second = (s: LyricSheet) => s.lines[1] ?? after

  test('a line’s first word moves back into the line before, up to a bar', () => {
    const moved = moveSyllable({
      sheet,
      lineId: 'b',
      beatsPerBar: 4,
      start: 0,
      step: -2,
      ripple: false,
    })
    expect(steps(second(moved))[0]).toBe(-2)
    expect(texts(second(moved))).toEqual(['It', 'Wahe', 'Guru'])
    // The rest stay where they were.
    expect(steps(second(moved)).slice(1)).toEqual(steps(after).slice(1))

    const tooFar = moveSyllable({
      sheet,
      lineId: 'b',
      beatsPerBar: 4,
      start: 0,
      step: -40,
      ripple: false,
    })
    // "Guru" ends the line before on 10, so "It" stays after it.
    expect(steps(second(tooFar))[0]).toBe(-5)
  })

  test('words pushed into the next line’s pickup grow their line', () => {
    const withPickup: LyricSheet = {
      lines: [
        before,
        {
          ...after,
          timing: [
            { at: 0, step: -4 },
            { at: 3, step: 0 },
          ],
        },
      ],
    }
    const moved = moveSyllable({
      sheet: withPickup,
      lineId: 'a',
      beatsPerBar: 4,
      start: 19,
      step: 13,
      ripple: false,
    })
    // "Guru" on 13 would come after "It" on 12 (16 - 4), so the line grows a
    // bar and "It" is sung after it, on 28.
    expect(steps(firstLine(moved)).at(-1)).toBe(13)
    expect(firstLine(moved).bars).toBe(2)
  })

  test('the song’s first line has nothing before it to pick up in', () => {
    const moved = moveSyllable({
      sheet,
      lineId: 'a',
      beatsPerBar: 4,
      start: 0,
      step: -2,
      ripple: false,
    })
    expect(steps(firstLine(moved))[0]).toBe(0)
  })

  test('a chord can be a pickup too', () => {
    const withChord = {
      lines: [
        before,
        { ...after, chords: [{ id: 'c', name: 'A', at: 0, step: 0 }] },
      ],
    }
    const moved = moveChord({
      sheet: withChord,
      lineId: 'b',
      beatsPerBar: 4,
      chordId: 'c',
      step: -4,
    })
    expect(second(moved).chords[0]?.step).toBe(-4)
  })

  test('a pickup is counted in the bar before', () => {
    expect(countAt({ step: -2, beatsPerBar: 4 })).toEqual({
      count: '4&',
      bar: 0,
    })
  })
})

describe('moving things placed together', () => {
  // "a" on 0 with G and a down strum; "b" on 8 with D and an up strum.
  const l = line({
    text: 'a b',
    timing: [
      { at: 0, step: 0 },
      { at: 2, step: 8 },
    ],
    chords: [
      { id: 'g', name: 'G', at: 0, step: 0 },
      { id: 'd', name: 'D', at: 2, step: 8 },
    ],
    strokes: [
      { step: 0, direction: 'down' },
      { step: 8, direction: 'up' },
    ],
  })
  const chordSteps = (x: LyricLine) => x.chords.map((c) => c.step)
  const strokeSteps = (x: LyricLine) => x.strokes.map((s) => s.step)

  test('a syllable takes the chord and strum on its step', () => {
    const moved = firstLine(
      moveSyllable({
        sheet: sheetOf(l),
        lineId: 'a',
        beatsPerBar: 4,
        start: 2,
        step: 12,
        ripple: false,
      }),
    )
    expect(steps(moved)).toEqual([0, 12])
    expect(chordSteps(moved)).toEqual([0, 12])
    expect(strokeSteps(moved)).toEqual([0, 12])
  })

  test('shift moves everything after the syllable, chords and strums too', () => {
    const moved = firstLine(
      moveSyllable({
        sheet: sheetOf(l),
        lineId: 'a',
        beatsPerBar: 4,
        start: 0,
        step: 4,
        ripple: true,
      }),
    )
    expect(steps(moved)).toEqual([4, 12])
    expect(chordSteps(moved)).toEqual([4, 12])
    expect(strokeSteps(moved)).toEqual([4, 12])
  })

  test('shift past the end of a line grows it, taking the strums along', () => {
    const moved = firstLine(
      moveSyllable({
        sheet: { lines: [l, line({ id: 'z', text: 'z' })] },
        lineId: 'a',
        beatsPerBar: 4,
        start: 0,
        step: 40,
        ripple: true,
      }),
    )
    expect(steps(moved)).toEqual([40, 48])
    expect(strokeSteps(moved)).toEqual([40, 48])
    expect(moved.bars).toBe(4)
  })

  test('a chord alone moves alone; with shift it takes what follows', () => {
    const alone = firstLine(
      moveChord({
        sheet: sheetOf(l),
        lineId: 'a',
        beatsPerBar: 4,
        chordId: 'd',
        step: 10,
      }),
    )
    expect(steps(alone)).toEqual([0, 8])
    expect(chordSteps(alone)).toEqual([0, 10])
    expect(strokeSteps(alone)).toEqual([0, 8])

    const rippled = firstLine(
      moveChord({
        sheet: sheetOf(l),
        lineId: 'a',
        beatsPerBar: 4,
        chordId: 'd',
        step: 10,
        ripple: true,
      }),
    )
    expect(steps(rippled)).toEqual([0, 10])
    expect(chordSteps(rippled)).toEqual([0, 10])
    expect(strokeSteps(rippled)).toEqual([0, 10])
  })
})

describe('a moved chord is drawn over the syllable it’s played on', () => {
  // "Om" on 0 with G over it; "namah" on 8.
  const l = line({
    text: 'Om namah',
    timing: [
      { at: 0, step: 0 },
      { at: 3, step: 8 },
    ],
    chords: [{ id: 'G', name: 'G', at: 0, step: 0 }],
  })
  const moveTo = (step: number) => {
    return firstLine(
      moveChord({
        beatsPerBar: 4,
        sheet: sheetOf(l),
        lineId: 'a',
        chordId: 'G',
        step,
      }),
    ).chords[0]
  }

  test('onto the next word', () => {
    expect(moveTo(8)).toMatchObject({ step: 8, at: 3 })
  })

  test('between words, while the one before is held', () => {
    // The space after "Om".
    expect(moveTo(4)).toMatchObject({ step: 4, at: 2 })
  })

  test('a chord whose letter is already sung on its step stays on it', () => {
    const syllableMoved = firstLine(
      moveSyllable({
        beatsPerBar: 4,
        sheet: sheetOf(l),
        lineId: 'a',
        start: 0,
        step: 2,
        ripple: false,
      }),
    )
    expect(syllableMoved.chords[0]).toMatchObject({ step: 2, at: 0 })
  })
})
