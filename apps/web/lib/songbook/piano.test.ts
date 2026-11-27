import { describe, expect, test } from 'bun:test'

import {
  fingering,
  inversion,
  inversionChoices,
  moveOctave,
  noteName,
  songVoicings,
  withoutVoicing,
} from './piano'

function notesOf(
  voicings: ReturnType<typeof songVoicings>,
  name: string,
): string[] | undefined {
  return voicings.get(name)?.notes.map(noteName)
}

describe('songVoicings', () => {
  test('starts in root position near middle C and moves the least', () => {
    const voicings = songVoicings({ chords: ['Am', 'F', 'C', 'G'], saved: {} })
    expect(notesOf(voicings, 'Am')).toEqual(['A3', 'C4', 'E4'])
    expect(notesOf(voicings, 'F')).toEqual(['A3', 'C4', 'F4'])
    expect(notesOf(voicings, 'C')).toEqual(['G3', 'C4', 'E4'])
    expect(notesOf(voicings, 'G')).toEqual(['G3', 'B3', 'D4'])
    expect(voicings.get('F')?.isSaved).toBe(false)
  })

  test('follows on from a saved voicing', () => {
    // F in root position, up the keyboard.
    const voicings = songVoicings({
      chords: ['Am', 'F', 'C'],
      saved: { F: [65, 69, 72] },
    })
    expect(voicings.get('F')).toEqual({ notes: [65, 69, 72], isSaved: true })
    expect(notesOf(voicings, 'C')).toEqual(['E4', 'G4', 'C5'])
  })

  test('voices a chord once, where it is first played', () => {
    const voicings = songVoicings({ chords: ['C', 'G', 'C'], saved: {} })
    expect([...voicings.keys()]).toEqual(['C', 'G'])
  })

  test('skips chords it cannot voice', () => {
    const voicings = songVoicings({ chords: ['N.C.', 'C'], saved: {} })
    expect([...voicings.keys()]).toEqual(['C'])
  })

  test('plays a power chord as root and fifth, no third', () => {
    const voicings = songVoicings({ chords: ['C5'], saved: {} })
    expect(
      voicings
        .get('C5')
        ?.notes.map((note) => note % 12)
        .toSorted(),
    ).toEqual([0, 7])
  })

  test('plays a slash chord with its bass lowest', () => {
    const voicings = songVoicings({ chords: ['D/F#', 'Am/G'], saved: {} })
    expect(voicings.get('D/F#')?.notes[0]).toBe(54)
    expect((voicings.get('Am/G')?.notes[0] ?? 0) % 12).toBe(7)
    expect(voicings.get('Am/G')?.notes).toHaveLength(4)
  })
})

describe('inversion', () => {
  test('names the inversion from the lowest note', () => {
    expect(inversion({ name: 'C', notes: [60, 64, 67] }).long).toBe(
      'Root position',
    )
    expect(inversion({ name: 'F', notes: [57, 60, 65] }).short).toBe('1st')
    expect(inversion({ name: 'C', notes: [55, 60, 64] }).short).toBe('2nd')
    expect(inversion({ name: 'G7', notes: [53, 55, 59, 62] }).short).toBe('3rd')
    expect(inversion({ name: 'Csus2', notes: [62, 67, 72] }).long).toBe(
      'D in the bass',
    )
  })
})

describe('inversionChoices', () => {
  test('offers each inversion near the current voicing', () => {
    const choices = inversionChoices({ name: 'C', notes: [55, 60, 64] })
    expect(choices.map((c) => c.label)).toEqual(['Root', '1st', '2nd'])
    expect(choices.find((c) => c.isCurrent)?.notes).toEqual([55, 60, 64])
    expect(choices[0]?.notes).toEqual([60, 64, 67])
  })
})

describe('moveOctave', () => {
  test('moves within the keyboard only', () => {
    expect(moveOctave({ notes: [57, 60, 64], by: -1 })).toBeNull()
    expect(moveOctave({ notes: [48, 52, 55], by: 1 })).toEqual([60, 64, 67])
  })
})

describe('fingering', () => {
  test('uses 1-2-5 for a 1st inversion triad, else 1-3-5', () => {
    expect(fingering([60, 64, 67])).toEqual([1, 3, 5])
    expect(fingering([64, 67, 72])).toEqual([1, 2, 5])
    expect(fingering([55, 60, 64])).toEqual([1, 3, 5])
  })
})

describe('withoutVoicing', () => {
  test('drops one chord, matched by its spelling', () => {
    expect(
      withoutVoicing({ saved: { Bb: [58], C: [60] }, name: 'A#' }),
    ).toEqual({ C: [60] })
  })
})
