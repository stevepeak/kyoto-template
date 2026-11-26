'use client'

import type { TagColor, TagIcon } from '@app/db'
import { type ReactNode, useLayoutEffect, useRef } from 'react'
import { toast } from 'sonner'

import { HoldToDeleteButton } from '@/components/hold-to-delete-button'
import { trpc } from '@/lib/trpc'

import { TagLookPicker } from './tag-look-picker'
import { TAG_COLOR_CLASSES } from './tag-style'

const TAG_MAX = 40

interface TagRowProps {
  tag: {
    id: string
    name: string
    color: TagColor
    icon: TagIcon
    songCount: number
  }
}

/** One saved tag: click its icon to restyle it, edit its name in place
 * (Enter or blur saves, Escape reverts), or delete it. */
export function TagRow({ tag }: TagRowProps): ReactNode {
  const utils = trpc.useUtils()
  const nameRef = useRef<HTMLSpanElement>(null)
  const refresh = () => {
    void utils.tags.list.invalidate()
    void utils.songs.invalidate()
  }
  const update = trpc.tags.update.useMutation({
    onSuccess: refresh,
    onError: () => {
      if (nameRef.current) nameRef.current.textContent = tag.name
      toast.error('Could not update the tag — try again.')
    },
  })
  const remove = trpc.tags.delete.useMutation({ onSuccess: refresh })

  // The name is edited in the DOM, so React doesn't render it as a child.
  useLayoutEffect(() => {
    if (nameRef.current) nameRef.current.textContent = tag.name
  }, [tag.name])

  const saveName = () => {
    const el = nameRef.current
    if (!el) return
    const name = (el.textContent ?? '').trim().slice(0, TAG_MAX)
    if (name === '' || name === tag.name) {
      el.textContent = tag.name
      return
    }
    el.textContent = name
    update.mutate({ id: tag.id, name })
  }

  return (
    <li className="flex items-center gap-3 px-3 py-2">
      <div
        className={`inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full border py-0.5 pr-2.5 pl-2 text-sm ${TAG_COLOR_CLASSES[tag.color].pill}`}
      >
        <TagLookPicker
          name={tag.name}
          look={tag}
          onChange={(look) => update.mutate({ id: tag.id, ...look })}
        />
        <span
          ref={nameRef}
          contentEditable="plaintext-only"
          role="textbox"
          aria-label={`Name of ${tag.name}`}
          spellCheck={false}
          onBlur={saveName}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              e.currentTarget.blur()
            } else if (e.key === 'Escape') {
              // Reverts the name without closing the surrounding popover.
              e.preventDefault()
              e.currentTarget.textContent = tag.name
              e.currentTarget.blur()
            }
          }}
          className="min-w-0 cursor-text truncate outline-none"
        />
      </div>
      <span className="flex-1" />
      <span className="text-xs text-muted-foreground tabular-nums">
        {tag.songCount} {tag.songCount === 1 ? 'song' : 'songs'}
      </span>
      <HoldToDeleteButton
        label={`Delete ${tag.name}`}
        disabled={remove.isPending}
        onDelete={() => remove.mutate({ id: tag.id })}
      />
    </li>
  )
}
