import { Eczar, Mukta, Tiro_Devanagari_Sanskrit } from 'next/font/google'

// Self-hosted at build. Each exposes a CSS variable the landing page sets on
// its root; use them with `font-(family-name:--font-display)` etc.
const display = Eczar({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-display',
})
const body = Mukta({
  subsets: ['latin'],
  weight: ['400', '500', '700'],
  variable: '--font-body',
})
const devanagari = Tiro_Devanagari_Sanskrit({
  subsets: ['devanagari'],
  weight: '400',
  variable: '--font-deva',
})

export const LANDING_FONT_VARIABLES = [
  display.variable,
  body.variable,
  devanagari.variable,
].join(' ')
