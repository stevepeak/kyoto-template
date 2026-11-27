'use client'

import { Command } from 'cmdk'
import { Check, Minus, Plus, Search, Tag } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { toast } from 'sonner'

import { trpc } from '@/lib/trpc'

import { MenuButton } from './menu-button'
import { TagIconBadge, useTagLooks } from './tag-style'

const TAG_MAX = 40

type BulkTagMenuProps = {
  /** The selected songs, with their current tags. */
  readonly songs: readonly { readonly id: string; readonly tags: string[] }[]
}

/** "Tags": toggle a tag on every selected song. A tag on all of them is
 * removed; on some or none, it's added to the rest. Type to create one. */
export function BulkTagMenu({ songs }: BulkTagMenuProps): ReactNode {
  const utils = trpc.useUtils()
  const saved = trpc.tags.list.useQuery()
  const tagLook = useTagLooks()
  const [search, setSearch] = useState('')
  const retag = trpc.songs.retag.useMutation({
    onSuccess: () => {
      void utils.songs.invalidate()
      void utils.tags.list.invalidate()
    },
    onError: (error) => toast.error(error.message),
  })

  const savedNames = (saved.data ?? []).map((tag) => tag.name)
  const options = [
    ...new Set([...savedNames, ...songs.flatMap((song) => song.tags)]),
  ]
  const typed = search.trim().slice(0, TAG_MAX)
  const canCreate =
    typed !== '' &&
    !options.some((name) => name.toLowerCase() === typed.toLowerCase())
  const countWith = (tag: string) => {
    return songs.filter((song) => song.tags.includes(tag)).length
  }

  const toggle = (args: { tag: string }) => {
    const isOnAll = countWith(args.tag) === songs.length
    retag.mutate({
      ids: songs.map((song) => song.id),
      add: isOnAll ? [] : [args.tag],
      remove: isOnAll ? [args.tag] : [],
    })
  }

  return (
    <MenuButton
      label={
        <>
          <Tag className="h-4 w-4" aria-hidden="true" />
          Tags
        </>
      }
    >
      {() => (
        <Command label="Tags">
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
              className="h-9 w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
          </div>
          <Command.List className="max-h-64 overflow-y-auto p-1">
            {!canCreate && (
              <Command.Empty className="px-2 py-4 text-center text-xs text-muted-foreground">
                {saved.isLoading ? 'Loading…' : 'Type to create a tag'}
              </Command.Empty>
            )}
            {options.map((tag) => {
              const count = countWith(tag)
              const Mark = count === songs.length ? Check : Minus
              return (
                <Command.Item
                  key={tag}
                  value={tag}
                  disabled={retag.isPending}
                  onSelect={() => toggle({ tag })}
                  className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm data-[disabled=true]:opacity-60 data-[selected=true]:bg-muted"
                >
                  <Mark
                    className={`h-4 w-4 ${count === 0 ? 'invisible' : 'text-foreground'}`}
                    aria-hidden="true"
                  />
                  <TagIconBadge look={tagLook(tag)} />
                  <span className="min-w-0 flex-1 truncate">{tag}</span>
                  {count > 0 && count < songs.length ? (
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {count}/{songs.length}
                    </span>
                  ) : null}
                </Command.Item>
              )
            })}
            {canCreate && (
              <Command.Item
                // Contains the search, so it survives cmdk's filter.
                value={`create:${typed}`}
                disabled={retag.isPending}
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
    </MenuButton>
  )
}
