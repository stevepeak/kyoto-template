// How a lyric sheet's lines are laid out for print: repeats collapsed into
// one copy marked `×N`, and short lines joined into runs that the page wraps.

import type { LyricLine } from './lyrics'

/** Lines printed once, sung `times` times in a row. */
export type PrintUnit = { lines: LyricLine[]; times: number }

/** The longest run of lines that's looked for as a repeated block. */
const MAX_BLOCK = 8

/** A line's words as compared: case, spacing and punctuation don't count. */
export function normalizeWords(text: string): string {
  return text
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}\s]/gu, '')
    .replaceAll(/\s+/g, ' ')
    .trim()
}

/**
 * Groups lines that repeat straight after themselves: `A A A` is `A ×3`,
 * `A B A B` is `(A B) ×2`. Two lines are the same when their `key` is; a
 * blank key (`''`) never repeats, and a block can't run across a section
 * start, so `Verse` and `Chorus` labels all stay.
 */
export function repeatUnits(args: {
  lines: LyricLine[]
  key: (line: LyricLine) => string
}): PrintUnit[] {
  const { lines } = args
  const keys = lines.map(args.key)
  // A copy's lines can't start a section; only the first copy's first can.
  const isSameCopy = (args: { from: number; to: number; size: number }) => {
    for (let j = 0; j < args.size; j++) {
      if (keys[args.from + j] !== keys[args.to + j]) return false
      if (lines[args.to + j]?.section) return false
    }
    return true
  }

  const units: PrintUnit[] = []
  let i = 0
  while (i < lines.length) {
    let unit: PrintUnit = { lines: [lines[i]], times: 1 }
    const maxSize = Math.min(MAX_BLOCK, Math.floor((lines.length - i) / 2))
    for (let size = 1; size <= maxSize; size++) {
      const last = i + size - 1
      // A blank line or a section start ends every bigger block too.
      if (keys[last] === '' || (size > 1 && lines[last].section)) break
      let times = 1
      while (
        i + (times + 1) * size <= lines.length &&
        isSameCopy({ from: i, to: i + times * size, size })
      ) {
        times++
      }
      if (times > 1) {
        unit = { lines: lines.slice(i, i + size), times }
        break
      }
    }
    units.push(unit)
    i += unit.lines.length * unit.times
  }
  return units
}

/** Every line on its own. */
export function singleUnits(lines: LyricLine[]): PrintUnit[] {
  return lines.map((line) => ({ lines: [line], times: 1 }))
}

/**
 * Splits units into runs that can share a printed row: a run ends at a
 * blank unit (which is a run of its own) and before a section start.
 */
export function joinableRuns(args: {
  units: PrintUnit[]
  isBlank: (unit: PrintUnit) => boolean
}): PrintUnit[][] {
  const runs: PrintUnit[][] = []
  let run: PrintUnit[] = []
  const flush = () => {
    if (run.length > 0) runs.push(run)
    run = []
  }
  for (const unit of args.units) {
    if (args.isBlank(unit)) {
      flush()
      runs.push([unit])
      continue
    }
    if (unit.lines[0].section) flush()
    run.push(unit)
  }
  flush()
  return runs
}
