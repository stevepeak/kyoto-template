import { BookOpen, Pencil } from 'lucide-react'
import type { ReactElement } from 'react'

/** Whether the song page reads the song or edits it. */
export type SongMode = 'read' | 'edit'

type SongModeButtonProps = {
  readonly mode: SongMode
  readonly onModeChange: (mode: SongMode) => void
}

/** Switches the song page between reading the song and editing it. */
export function SongModeButton({
  mode,
  onModeChange,
}: SongModeButtonProps): ReactElement {
  const isEditing = mode === 'edit'
  const Icon = isEditing ? BookOpen : Pencil
  return (
    <button
      type="button"
      onClick={() => onModeChange(isEditing ? 'read' : 'edit')}
      title={isEditing ? 'Stop editing — read only' : 'Edit this song'}
      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-border px-2.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
      {isEditing ? 'Read' : 'Edit'}
    </button>
  )
}
