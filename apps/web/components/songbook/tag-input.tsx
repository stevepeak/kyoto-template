'use client'

import { Tag, X } from 'lucide-react'
import { type KeyboardEvent, useState } from 'react'

import { UNDO_HISTORY_ATTR } from './use-undo-history'

const TAG_MAX = 40

interface TagInputProps {
  tags: string[]
  /** `label` names the edit in the song's change list. */
  onChange: (tags: string[], label: string) => void
}

/** Free-form tags as chips. Enter or comma adds one; Backspace on an empty
 * field removes the last. */
export function TagInput({ tags, onChange }: TagInputProps) {
  const [draft, setDraft] = useState('')

  const add = () => {
    const tag = draft.trim().slice(0, TAG_MAX)
    setDraft('')
    if (!tag) return
    const exists = tags.some((t) => t.toLowerCase() === tag.toLowerCase())
    if (!exists) onChange([...tags, tag], `Added tag ${tag}`)
  }
  const remove = (args: { tag: string }) => {
    onChange(
      tags.filter((t) => t !== args.tag),
      `Removed tag ${args.tag}`,
    )
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      // Enter adds a tag here rather than submitting the form.
      e.preventDefault()
      add()
    } else if (e.key === 'Backspace' && !draft && tags.length > 0) {
      onChange(tags.slice(0, -1), `Removed tag ${tags.at(-1)}`)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Tag className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      {tags.map((tag) => (
        <span
          key={tag}
          className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-0.5 text-xs text-foreground"
        >
          {tag}
          <button
            type="button"
            onClick={() => remove({ tag })}
            aria-label={`Remove tag ${tag}`}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        </span>
      ))}
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        // Cmd+Z undoes tag edits, not the half-typed tag.
        {...{ [UNDO_HISTORY_ATTR]: '' }}
        onKeyDown={handleKeyDown}
        onBlur={add}
        maxLength={TAG_MAX}
        placeholder={
          tags.length > 0 ? 'Add tag' : 'Add tags to organize your music'
        }
        aria-label="Add tag"
        className="min-w-32 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
      />
    </div>
  )
}
