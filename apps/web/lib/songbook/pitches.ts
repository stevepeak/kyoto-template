// Pitch names as Tone.js spells them (`C4`, `F#3`), for labelling samples and
// laying out the sampler's keyboard.

const NAMES = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
] as const

/** Every pitch from C of `from` to B of `to`, low to high. */
export function pitchRange(args: { from: number; to: number }): string[] {
  const pitches: string[] = []
  for (let octave = args.from; octave <= args.to; octave++) {
    for (const name of NAMES) pitches.push(`${name}${octave}`)
  }
  return pitches
}

/** A black key on a piano (a sharp). */
export function isSharp(pitch: string): boolean {
  return pitch.includes('#')
}
