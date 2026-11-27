'use client'

import { Plus } from 'lucide-react'
import { type FormEvent, type ReactElement, useState } from 'react'
import { toast } from 'sonner'

import { MarkdownEditor } from '@/components/markdown/markdown-editor'
import { trpc } from '@/lib/trpc'

import {
  FAN_TEXT_FIELDS,
  type FanLinkValues,
  type FanTextKey,
  fanCellInputClass,
  fanNoteCellClass,
} from './fan-fields'
import { FanLinks } from './fan-links'

type Draft = Record<FanTextKey | 'notes', string> & FanLinkValues

const EMPTY_DRAFT: Draft = {
  name: '',
  email: '',
  phone: '',
  notes: '',
  instagramUrl: null,
  facebookUrl: null,
  linkUrl: null,
  linkTitle: null,
}

/** The blank row at the bottom of the fans table; Enter or + adds it. */
export function NewFanRow(): ReactElement {
  const utils = trpc.useUtils()
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT)
  // Bumped after each add, to clear the note editor (it reads its value once).
  const [added, setAdded] = useState(0)
  const create = trpc.fans.create.useMutation({
    onSuccess: async () => {
      await utils.fans.list.invalidate()
      setDraft(EMPTY_DRAFT)
      setAdded((n) => n + 1)
    },
    onError: (error) => {
      toast.error(error.message || 'Could not add — try again.')
    },
  })
  const canAdd = Boolean(
    draft.name.trim() || draft.email.trim() || draft.phone.trim(),
  )

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (canAdd && !create.isPending) create.mutate(draft)
  }

  return (
    <tr className="bg-muted/20">
      {FAN_TEXT_FIELDS.map((field, index) => (
        <td key={field.key} className="px-2 py-1">
          <input
            form="new-fan"
            type={field.type}
            value={draft[field.key]}
            onChange={(e) => {
              setDraft((prev) => ({ ...prev, [field.key]: e.target.value }))
            }}
            placeholder={index === 0 ? 'Add a fan…' : field.label}
            maxLength={field.maxLength}
            aria-label={`New fan ${field.label.toLowerCase()}`}
            className={fanCellInputClass}
          />
        </td>
      ))}
      <td className={fanNoteCellClass}>
        <MarkdownEditor
          key={added}
          variant="inline"
          label="New fan notes"
          value=""
          onChange={(markdown) => {
            setDraft((prev) => ({ ...prev, notes: markdown }))
          }}
        />
      </td>
      <td className="px-2 py-1">
        <FanLinks
          values={draft}
          onChange={(patch) => setDraft((prev) => ({ ...prev, ...patch }))}
        />
      </td>
      <td className="px-2 py-1 text-right">
        <form id="new-fan" onSubmit={handleSubmit}>
          <button
            type="submit"
            disabled={!canAdd || create.isPending}
            aria-label="Add fan"
            title="Add fan"
            className="rounded-md bg-primary p-1.5 text-primary-foreground hover:bg-primary-hover disabled:opacity-40"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      </td>
    </tr>
  )
}
