import { describe, expect, test } from 'bun:test'

import { parseGoogleFontInput } from './google-fonts'

describe('parseGoogleFontInput', () => {
  test.each([
    ['Cormorant Garamond', 'Cormorant Garamond'],
    ['  cormorant   garamond ', 'cormorant garamond'],
    [
      'https://fonts.google.com/specimen/Cormorant+Garamond?query=corm',
      'Cormorant Garamond',
    ],
    [
      'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;1,700&display=swap',
      'Playfair Display',
    ],
    [
      'https://fonts.google.com/specimen/Noto%20Serif%20Devanagari',
      'Noto Serif Devanagari',
    ],
  ])('%s → %s', (input, family) => {
    expect(parseGoogleFontInput(input)).toBe(family)
  })

  test.each(['', 'https://example.com/x', '<script>', 'a'.repeat(80)])(
    'nothing usable in %s',
    (input) => {
      expect(parseGoogleFontInput(input)).toBeNull()
    },
  )
})
