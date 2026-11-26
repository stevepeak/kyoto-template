'use client'

import { Command } from 'cmdk'
import { Check, Plus, Search, Tag } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'

import { trpc } from '@/lib/trpc'

import { TagIconBadge, TagPill, useTagLooks } from './tag-style'
import { UNDO_HISTORY_ATTR } from './use-undo-history'

const TAG_MAX = 40

interface TagInputProps {
  tags: string[]
  /** `label` names the edit in the song's change list. */
  onChange: (tags: string[], label: string) => void
}

const sameTag = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

/** Tags as a group of pills; clicking them opens a searchable picker to
 * toggle saved tags on or off, or type a new name to create one (saved with
 * the song). */
export function TagInput({ tags, onChange }: TagInputProps): ReactNode {
  const ref = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [search, setSearch] = useState('')
  const saved = trpc.tags.list.useQuery()
  const tagLook = useTagLooks()

  // Saved tags first, then any on this song that aren't saved yet.
  const savedNames = (saved.data ?? []).map((s) => s.name)
  const options = [
    ...savedNames,
    ...tags.filter((t) => !savedNames.some((s) => sameTag(s, t))),
  ]
  const typed = search.trim().slice(0, TAG_MAX)
  const canCreate = typed !== '' && !options.some((o) => sameTag(o, typed))

  const toggle = (args: { tag: string }) => {
    if (tags.some((t) => sameTag(t, args.tag))) {
      onChange(
        tags.filter((t) => !sameTag(t, args.tag)),
        `Removed tag ${args.tag}`,
      )
    } else {
      onChange([...tags, args.tag], `Added tag ${args.tag}`)
    }
  }

  const close = () => {
    setIsOpen(false)
    setSearch('')
  }

  useEffect(() => {
    if (!isOpen) return
    const onPointerDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close()
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [isOpen])

  return (
    <div ref={ref} className="relative">
      {/* The pills are one button: click anywhere on them to edit the list. */}
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={tags.length > 0 ? `Tags: ${tags.join(', ')}` : 'Add tags'}
        title="Edit tags"
        onClick={() => (isOpen ? close() : setIsOpen(true))}
        className="flex flex-wrap items-center gap-1.5 rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        {/* Once there are tags, the pills themselves are the click target. */}
        {tags.length === 0 && (
          <Tag className="mx-1 h-4 w-4" aria-hidden="true" />
        )}
        {tags.map((tag) => (
          <TagPill key={tag} name={tag} look={tagLook(tag)} />
        ))}
      </button>

      {isOpen && (
        <Command
          label="Tags"
          // cmdk prevents Enter's default, so it toggles instead of submitting.
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation()
              close()
            }
          }}
          className="absolute top-full left-0 z-20 mt-1 w-64 overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md"
        >
          <div className="flex items-center gap-2 border-b border-border px-2">
            <Search
              className="h-4 w-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <Command.Input
              autoFocus
              value={search}
              onValueChange={setSearch}
              maxLength={TAG_MAX}
              placeholder="Search or create a tag…"
              // Cmd+Z undoes tag edits, not the half-typed search.
              {...{ [UNDO_HISTORY_ATTR]: '' }}
              className="h-9 w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
          </div>
          <Command.List className="max-h-60 overflow-y-auto p-1">
            {!canCreate && (
              <Command.Empty className="px-2 py-4 text-center text-xs text-muted-foreground">
                {saved.isLoading ? 'Loading…' : 'Type to create a tag'}
              </Command.Empty>
            )}
            {options.map((tag) => {
              const isOn = tags.some((t) => sameTag(t, tag))
              return (
                <Command.Item
                  key={tag}
                  value={tag}
                  onSelect={() => toggle({ tag })}
                  className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm data-[selected=true]:bg-muted"
                >
                  <Check
                    className={`h-4 w-4 ${isOn ? 'text-foreground' : 'invisible'}`}
                    aria-hidden="true"
                  />
                  <TagIconBadge look={tagLook(tag)} />
                  <span className="truncate">{tag}</span>
                </Command.Item>
              )
            })}
            {canCreate && (
              <Command.Item
                // Contains the search, so it survives cmdk's filter.
                value={`create:${typed}`}
                onSelect={() => {
                  toggle({ tag: typed })
                  setSearch('')
                }}
                className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm data-[selected=true]:bg-muted"
              >
                <Plus
                  className="h-4 w-4 text-muted-foreground"
                  aria-hidden="true"
                />
                <span className="truncate">
                  Create <span className="font-medium">“{typed}”</span>
                </span>
              </Command.Item>
            )}
          </Command.List>
        </Command>
      )}
    </div>
  )
}
