'use client'

import { Plus, Tag } from 'lucide-react'
import { type FormEvent, useState } from 'react'

import { EmptyState, LoadingState } from '@/components/states'
import { trpc } from '@/lib/trpc'

import { TagRow } from './tag-row'

const inputClass =
  'rounded-md border border-input bg-card px-3 py-1.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring/20'

/** Lists saved tags with song counts; add, restyle, rename and delete them. */
export function TagManager() {
  const utils = trpc.useUtils()
  const tags = trpc.tags.list.useQuery()
  const refresh = () => {
    void utils.tags.list.invalidate()
    void utils.songs.invalidate()
  }
  const create = trpc.tags.create.useMutation({ onSuccess: refresh })

  const [draft, setDraft] = useState('')

  const handleCreate = (e: FormEvent) => {
    e.preventDefault()
    const name = draft.trim()
    if (!name) return
    create.mutate({ name }, { onSuccess: () => setDraft('') })
  }
  if (tags.isLoading) return <LoadingState variant="block" />

  return (
    <div className="flex flex-col gap-3">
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
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {tags.data.map((tag) => (
            <TagRow key={tag.id} tag={tag} />
          ))}
        </ul>
      )}
    </div>
  )
}
