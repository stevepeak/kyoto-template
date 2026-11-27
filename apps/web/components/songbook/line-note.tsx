'use client'

interface LineNoteProps {
  /** '' while it's just been added. */
  note: string
  /** Focus it, for a note that was just added. */
  isNew: boolean
  onChange: (note: string) => void
  /** Left empty: the note is removed. */
  onRemove: () => void
  /** Enter or Escape goes back to the lyric. */
  onDone: () => void
}

/** A performance direction for a line, e.g. "x2 w/ Em Am" or "hold /
 * breath". It sits to the right of the song on wide screens, and at the end
 * of the line otherwise. */
export function LineNote({
  note,
  isNew,
  onChange,
  onRemove,
  onDone,
}: LineNoteProps) {
  return (
    <input
      autoFocus={isNew}
      value={note}
      onChange={(e) => onChange(e.target.value)}
      onBlur={() => {
        if (!note.trim()) onRemove()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === 'Escape') {
          e.preventDefault()
          onDone()
        }
      }}
      spellCheck
      aria-label="Note"
      placeholder="Note, e.g. x2"
      className="absolute top-6 right-0 z-10 h-6 max-w-56 min-w-16 rounded bg-background/80 px-1.5 text-xs text-muted-foreground italic outline-none field-sizing-content placeholder:text-muted-foreground/40 hover:bg-muted focus:bg-muted focus:text-foreground xl:right-auto xl:left-full xl:ml-6 xl:bg-transparent"
    />
  )
}
