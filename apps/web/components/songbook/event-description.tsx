'use client'

import { type ReactNode, useState } from 'react'

import { MarkdownEditor } from '@/components/markdown/markdown-editor'

interface EventDescriptionProps {
  /** Markdown; `null` for none. */
  value: string | null
  onChange: (args: { value: string | null }) => void
}

/**
 * The event's description in the rich-text editor (headings, lists, bold,
 * colour… — select text for the format menu).
 */
export function EventDescription({
  value,
  onChange,
}: EventDescriptionProps): ReactNode {
  // The editor reads its value once. When the value changes from outside —
  // an undo or redo — remount it with the new text.
  const [emitted, setEmitted] = useState(value)
  const [version, setVersion] = useState(0)
  if (value !== emitted) {
    setEmitted(value)
    setVersion(version + 1)
  }

  return (
    <MarkdownEditor
      key={version}
      label="Description"
      placeholder="Describe the event — what to expect, what to bring…"
      value={value ?? ''}
      onChange={(markdown) => {
        const next = markdown || null
        setEmitted(next)
        onChange({ value: next })
      }}
    />
  )
}
