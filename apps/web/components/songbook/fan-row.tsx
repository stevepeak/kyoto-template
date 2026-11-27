'use client'

import { Trash2 } from 'lucide-react'
import { type ReactElement, useRef, useState } from 'react'
import { toast } from 'sonner'

import { MarkdownEditor } from '@/components/markdown/markdown-editor'
import { trpc } from '@/lib/trpc'

import {
  FAN_TEXT_FIELDS,
  type Fan,
  fanCellInputClass,
  fanNoteCellClass,
} from './fan-fields'
import { FanLinks } from './fan-links'

type FanRowProps = { readonly fan: Fan }

/** One fan; each cell saves on blur when it changed, each link on commit. */
export function FanRow({ fan }: FanRowProps): ReactElement {
  const utils = trpc.useUtils()
  const [isArmed, setIsArmed] = useState(false)
  // The note as last typed; saved when the editor loses focus.
  const noteRef = useRef(fan.notes ?? '')
  const update = trpc.fans.update.useMutation({
    onSuccess: () => utils.fans.list.invalidate(),
    onError: (error) => {
      toast.error(error.message || 'Could not save — try again.')
    },
  })
  const remove = trpc.fans.delete.useMutation({
    onSuccess: () => utils.fans.list.invalidate(),
    onError: () => toast.error('Could not delete — try again.'),
  })

  return (
    <tr className="hover:bg-muted/30">
      {FAN_TEXT_FIELDS.map((field) => (
        <td key={field.key} className="px-2 py-1">
          <input
            // Re-mounts with the saved value after each save.
            key={fan[field.key] ?? ''}
            type={field.type}
            defaultValue={fan[field.key] ?? ''}
            maxLength={field.maxLength}
            aria-label={field.label}
            onBlur={(e) => {
              const value = e.target.value.trim()
              if (value === (fan[field.key] ?? '')) return
              update.mutate({ id: fan.id, [field.key]: value })
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
            }}
            className={fanCellInputClass}
          />
        </td>
      ))}
      <td className={fanNoteCellClass}>
        <MarkdownEditor
          variant="inline"
          label="Notes"
          value={fan.notes ?? ''}
          onChange={(markdown) => {
            noteRef.current = markdown
          }}
          onBlur={() => {
            const notes = noteRef.current.trim() || null
            if (notes !== fan.notes) update.mutate({ id: fan.id, notes })
          }}
        />
      </td>
      <td className="px-2 py-1">
        <FanLinks
          values={fan}
          onChange={(patch) => update.mutate({ id: fan.id, ...patch })}
        />
      </td>
      <td className="px-2 py-1 text-right">
        <button
          type="button"
          disabled={remove.isPending}
          onClick={() => {
            if (isArmed) remove.mutate({ id: fan.id })
            else setIsArmed(true)
          }}
          onBlur={() => setIsArmed(false)}
          aria-label={isArmed ? 'Confirm delete' : 'Delete fan'}
          title={isArmed ? 'Click again to delete' : 'Delete'}
          className={`rounded-md p-1.5 hover:bg-muted disabled:opacity-50 ${
            isArmed ? 'text-destructive' : 'text-muted-foreground'
          }`}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </td>
    </tr>
  )
}
