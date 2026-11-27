'use client'

import { SmilePlus } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'

/** A starting set for song circles; any emoji can be typed or pasted too. */
const SUGGESTED = [
  '🎵', '🎶', '🎤', '🎸', '🪕', '🥁', '🪘', '🎹',
  '🪈', '🎻', '🔔', '🪷', '🕉️', '🙏', '🧘', '📿',
  '🕯️', '🔥', '✨', '🌟', '🌙', '☀️', '🌈', '🌊',
  '🌸', '🌺', '🌻', '🌿', '🍃', '🌳', '🏔️', '🏕️',
  '❤️', '🧡', '💛', '💚', '💙', '💜', '🤍', '🫶',
  '🎉', '🎊', '🕊️', '🦋', '🐚', '🍵', '🏡', '📅',
] // prettier-ignore

const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u

/** The first emoji as the eye sees it (a whole flag or family), or `null`
 * when the text has none yet, e.g. a letter typed by mistake. */
function firstEmoji(text: string): string | null {
  for (const { segment } of new Intl.Segmenter().segment(text)) {
    if (EMOJI.test(segment)) return segment
  }
  return null
}

interface EventIconPickerProps {
  icon: string | null
  onChange: (args: { icon: string | null }) => void
}

/**
 * The event's emoji, as on a Notion page: shown large above the name, or an
 * "Add icon" button when there's none. Either opens a picker.
 */
export function EventIconPicker({
  icon,
  onChange,
}: EventIconPickerProps): ReactNode {
  const ref = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (
        e instanceof KeyboardEvent
          ? e.key === 'Escape' && !e.defaultPrevented
          : !(e.target instanceof Node && ref.current?.contains(e.target))
      ) {
        setIsOpen(false)
      }
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [isOpen])

  const choose = (next: string | null) => {
    onChange({ icon: next })
    setIsOpen(false)
  }

  return (
    <div ref={ref} className="relative w-fit">
      {icon ? (
        <button
          type="button"
          aria-label="Change icon"
          title="Change icon"
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
          className="rounded-lg p-1 text-6xl leading-none hover:bg-muted"
        >
          {icon}
        </button>
      ) : (
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
          className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <SmilePlus className="h-4 w-4" aria-hidden="true" />
          Add icon
        </button>
      )}
      {isOpen ? (
        <div
          role="dialog"
          aria-label="Icon"
          className="absolute top-full left-0 z-30 mt-1 flex w-[min(20rem,calc(100vw-2rem))] flex-col gap-2 rounded-md border bg-popover p-3 text-popover-foreground shadow-md"
        >
          <div className="flex items-center gap-2">
            <input
              autoFocus
              aria-label="Type or paste an emoji"
              placeholder="Type or paste an emoji"
              onChange={(e) => {
                const next = firstEmoji(e.target.value)
                if (next) choose(next)
              }}
              className="min-w-0 flex-1 rounded-md border border-input bg-background px-2 py-1 text-sm outline-none focus:border-ring"
            />
            {icon ? (
              <button
                type="button"
                onClick={() => choose(null)}
                className="rounded-md px-2 py-1 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                Remove
              </button>
            ) : null}
          </div>
          <div className="grid grid-cols-8 gap-0.5">
            {SUGGESTED.map((emoji) => (
              <button
                key={emoji}
                type="button"
                aria-label={emoji}
                onClick={() => choose(emoji)}
                className={`rounded-md p-1 text-xl leading-none hover:bg-muted ${
                  emoji === icon ? 'bg-muted' : ''
                }`}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
