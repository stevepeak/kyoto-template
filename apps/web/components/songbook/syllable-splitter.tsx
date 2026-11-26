'use client'

import { Fragment, type KeyboardEvent } from 'react'

interface SyllableSplitterProps {
  text: string
  /** Splits before the letter at this index of `text`. */
  onSplit: (index: number) => void
  onDone: () => void
}

/** A syllable opened up to be cut: a notch between each pair of letters.
 * Click one, or move with ←/→ and press Enter; Escape closes it. */
export function SyllableSplitter({
  text,
  onSplit,
  onDone,
}: SyllableSplitterProps) {
  const letters = [...text]
  const middle = Math.max(1, Math.floor(letters.length / 2))

  const handleKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onDone()
      return
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const notches = [
      ...event.currentTarget.querySelectorAll<HTMLButtonElement>('button'),
    ]
    const at = notches.findIndex((n) => n === document.activeElement)
    const next = notches[at + (event.key === 'ArrowLeft' ? -1 : 1)]
    next?.focus()
  }

  return (
    <span
      role="group"
      aria-label={`Split “${text}”`}
      onKeyDown={handleKeyDown}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) onDone()
      }}
      className="inline-flex h-7 items-center rounded bg-background px-1 text-sm ring-1 ring-blue-500"
    >
      {letters.map((letter, index) => (
        <Fragment key={index}>
          {index > 0 && (
            <button
              type="button"
              autoFocus={index === middle}
              aria-label={`Split before “${letter}”`}
              onClick={() => onSplit(index)}
              className="mx-px h-5 w-1 rounded-sm bg-border outline-none hover:bg-blue-500 focus-visible:bg-blue-500"
            />
          )}
          <span>{letter}</span>
        </Fragment>
      ))}
    </span>
  )
}
