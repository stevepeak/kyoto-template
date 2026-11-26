'use client'

import { X } from 'lucide-react'
import { useRef, useState } from 'react'

import { SECTION_PRESETS } from '@/lib/songbook/lyrics'

interface SectionLabelProps {
  section: string
  /** Focus the label, for a section that was just added. */
  isNew: boolean
  /** Called when editing ends; an empty label removes the section. */
  onRename: (section: string) => void
  onRemove: () => void
  /** Enter moves on to the section's first lyric line. */
  onDone: () => void
}

/** The heading over a section, e.g. "Chorus". Edited in place; while
 * focused, the usual labels sit beside it as one-click picks. */
export function SectionLabel({
  section,
  isNew,
  onRename,
  onRemove,
  onDone,
}: SectionLabelProps) {
  const [draft, setDraft] = useState(section)
  const [isFocused, setIsFocused] = useState(isNew)
  const isPickingRef = useRef(false)

  function pick(preset: string): void {
    // The blur from moving on would save the stale draft; skip it.
    isPickingRef.current = true
    setDraft(preset)
    onRename(preset)
    onDone()
  }

  return (
    <div className="group/section flex items-center gap-1">
      <input
        autoFocus={isNew}
        onFocus={(e) => {
          setIsFocused(true)
          e.currentTarget.select()
        }}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          setIsFocused(false)
          if (isPickingRef.current) isPickingRef.current = false
          else onRename(draft)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            onRename(draft)
            onDone()
          } else if (e.key === 'Escape') {
            setDraft(section)
          }
        }}
        maxLength={24}
        placeholder="Section"
        aria-label="Section name"
        style={{ width: `${Math.max(draft.length, 7) + 2}ch` }}
        className="rounded bg-transparent px-1 -ml-1 py-0.5 font-sans text-xs font-semibold tracking-wider text-muted-foreground uppercase outline-none hover:bg-muted focus:bg-muted focus:text-foreground"
      />
      {isFocused ? (
        <div className="flex flex-wrap items-center gap-1">
          {SECTION_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              // Keep focus in the label until the pick is committed.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(preset)}
              className={`rounded-full border px-2 py-0.5 font-sans text-xs transition-colors ${
                preset.toLowerCase() === draft.trim().toLowerCase()
                  ? 'border-blue-500/60 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400'
                  : 'border-border text-muted-foreground hover:border-blue-500/60 hover:text-foreground'
              }`}
            >
              {preset}
            </button>
          ))}
        </div>
      ) : (
        <button
          type="button"
          onClick={onRemove}
          aria-label="Remove section"
          className="rounded p-0.5 text-muted-foreground opacity-0 transition-opacity group-hover/section:opacity-100 hover:bg-muted hover:text-foreground focus-visible:opacity-100"
        >
          <X className="size-3" />
        </button>
      )}
    </div>
  )
}
