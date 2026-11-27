'use client'

import { useState } from 'react'

import { MarkdownEditor } from '@/components/markdown/markdown-editor'

interface AltLyricLineProps {
  /** Markdown; '' while it's just been added. */
  alt: string
  /** Focus it, for alternate lyrics that were just added. */
  isNew: boolean
  onChange: (alt: string) => void
  /** Left empty: the alternate lyrics are removed. */
  onRemove: () => void
  /** Enter moves on to the next lyric line. */
  onDone: () => void
}

/** Other words sung to a line (e.g. the next verse's), under it. One line of
 * rich text: bold, italic and colour from the selection's menu. */
export function AltLyricLine({
  alt,
  isNew,
  onChange,
  onRemove,
  onDone,
}: AltLyricLineProps) {
  // The editor reads its text once; when the sheet changes it from outside
  // (undo, redo), it starts over with the new text.
  const [synced, setSynced] = useState(alt)
  const [revision, setRevision] = useState(0)
  if (alt !== synced) {
    setSynced(alt)
    setRevision((r) => r + 1)
  }

  return (
    <MarkdownEditor
      key={revision}
      value={alt}
      variant="inline"
      label="Alternate lyrics"
      placeholder="Alternate lyrics"
      autoFocus={isNew && revision === 0}
      onChange={(markdown) => {
        setSynced(markdown)
        onChange(markdown)
      }}
      onBlur={({ isEmpty }) => {
        if (isEmpty) onRemove()
      }}
      onEnter={onDone}
      className="text-sm italic [&_.ProseMirror]:min-h-5"
    />
  )
}
