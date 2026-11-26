'use client'

import { Check, Pencil, Plus, Tag, Trash2, X } from 'lucide-react'
import { type FormEvent, useState } from 'react'

import { EmptyState, LoadingState } from '@/components/states'
import { trpc } from '@/lib/trpc'

const inputClass =
  'rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring/20'
const iconButton =
  'rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50'

/** Lists saved tags with song counts; add, rename and delete them. */
export function TagManager() {
  const utils = trpc.useUtils()
  const tags = trpc.tags.list.useQuery()
  const refresh = () => {
    void utils.tags.list.invalidate()
    void utils.songs.invalidate()
  }
  const create = trpc.tags.create.useMutation({ onSuccess: refresh })
  const rename = trpc.tags.rename.useMutation({ onSuccess: refresh })
  const remove = trpc.tags.delete.useMutation({ onSuccess: refresh })

  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(
    null,
  )

  const handleCreate = (e: FormEvent) => {
    e.preventDefault()
    const name = draft.trim()
    if (!name) return
    create.mutate({ name }, { onSuccess: () => setDraft('') })
  }
  const handleRename = (e: FormEvent) => {
    e.preventDefault()
    if (!editing?.name.trim()) return
    rename.mutate(
      { id: editing.id, name: editing.name.trim() },
      { onSuccess: () => setEditing(null) },
    )
  }

  if (tags.isLoading) return <LoadingState variant="block" />

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={handleCreate} className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={40}
          placeholder="New tag"
          aria-label="New tag"
          className={`${inputClass} flex-1 placeholder:text-muted-foreground`}
        />
        <button
          type="submit"
          disabled={!draft.trim() || create.isPending}
          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add
        </button>
      </form>

      {!tags.data || tags.data.length === 0 ? (
        <EmptyState
          icon={Tag}
          title="No tags yet"
          description="Add one here, or tag a song and it's saved for next time."
        />
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {tags.data.map((tag) => (
            <li key={tag.id} className="flex items-center gap-3 px-4 py-2.5">
              {editing?.id === tag.id ? (
                <form
                  onSubmit={handleRename}
                  className="flex flex-1 items-center gap-2"
                >
                  <input
                    value={editing.name}
                    onChange={(e) => {
                      return setEditing({ id: tag.id, name: e.target.value })
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setEditing(null)
                    }}
                    maxLength={40}
                    autoFocus
                    aria-label={`Rename ${tag.name}`}
                    className={`${inputClass} flex-1`}
                  />
                  <button
                    type="submit"
                    disabled={rename.isPending}
                    aria-label="Save"
                    className={iconButton}
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(null)}
                    aria-label="Cancel"
                    className={iconButton}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </form>
              ) : (
                <>
                  <Tag
                    className="h-4 w-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span className="flex-1 text-sm text-foreground">
                    {tag.name}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {tag.songCount} {tag.songCount === 1 ? 'song' : 'songs'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditing({ id: tag.id, name: tag.name })}
                    aria-label={`Rename ${tag.name}`}
                    className={iconButton}
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={remove.isPending}
                    onClick={() => remove.mutate({ id: tag.id })}
                    aria-label={`Delete ${tag.name}`}
                    className={iconButton}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
