import { describe, expect, test } from 'bun:test'

import {
  CHORD_CATALOG,
  isCatalogChord,
  resolveChord,
  searchChords,
  spellChord,
} from './chord-catalog'

describe('CHORD_CATALOG', () => {
  test('has every root with each quality, majors first', () => {
    expect(CHORD_CATALOG.slice(0, 3)).toEqual(['C', 'C#', 'D'])
    expect(CHORD_CATALOG).toContain('Bbm7')
    expect(new Set(CHORD_CATALOG).size).toBe(CHORD_CATALOG.length)
  })
})

describe('spellChord', () => {
  test('capitalises and respells', () => {
    expect(spellChord(' a#m ')).toBe('Bbm')
    expect(spellChord('d/f#')).toBe('D/F#')
  })
})

describe('searchChords', () => {
  test('puts the exact chord first, then the shortest', () => {
    expect(searchChords({ query: 'am', custom: [], limit: 3 })).toEqual([
      'Am',
      'Am7',
      'Am6',
    ])
  })

  test('finds a chord by another spelling', () => {
    expect(searchChords({ query: 'A#m', custom: [], limit: 1 })).toEqual([
      'Bbm',
    ])
  })

  test('includes custom chords', () => {
    expect(searchChords({ query: 'D/', custom: ['D/F#'] })).toEqual(['D/F#'])
  })

  test('shows common chords before anything is typed, then no chord', () => {
    expect(searchChords({ query: '', custom: [], limit: 3 })).toEqual([
      'C',
      'C#',
      'N.C.',
    ])
  })

  test('finds no chord by its letters', () => {
    expect(searchChords({ query: 'n', custom: [] })).toEqual(['N.C.'])
    expect(searchChords({ query: 'nc', custom: [] })).toEqual(['N.C.'])
    expect(searchChords({ query: 'nx', custom: [] })).toEqual([])
  })
})

describe('no chord', () => {
  test('is spelled one way and is a standard chord', () => {
    for (const text of ['nc', 'n.c', 'N.C.', ' NC ']) {
      expect(spellChord(text)).toBe('N.C.')
    }
    expect(isCatalogChord('N.C.')).toBe(true)
    expect(resolveChord({ text: 'nc', custom: [] })).toBe('N.C.')
  })
})

describe('resolveChord', () => {
  test('is the known chord, or null', () => {
    expect(resolveChord({ text: 'em', custom: [] })).toBe('Em')
    expect(resolveChord({ text: 'd/f#', custom: ['D/F#'] })).toBe('D/F#')
    expect(resolveChord({ text: 'd/f#', custom: [] })).toBeNull()
  })
})
