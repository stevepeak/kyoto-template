'use client'

import { type ReactElement, useState } from 'react'
import { toast } from 'sonner'

import {
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '@/components/settings/styles'
import { trpc } from '@/lib/trpc'

import { STYLE_GUIDE_TEMPLATE } from './style-guide-template'

/**
 * The band's style guide as Markdown — the standard AI assistants follow
 * when they make its flyers and posts (read via the app MCP).
 */
export function BrandStyleGuide({
  guide,
}: {
  guide: string | null
}): ReactElement {
  const utils = trpc.useUtils()
  const [markdown, setMarkdown] = useState(guide ?? '')
  const save = trpc.brand.setGuide.useMutation({
    onSuccess: async () => {
      toast.success('Style guide saved')
      await utils.brand.get.invalidate()
    },
    onError: () => toast.error('Could not save the style guide — try again.'),
  })
  const isDirty = markdown.trim() !== (guide ?? '')

  return (
    <div className="flex flex-col gap-2">
      <textarea
        value={markdown}
        onChange={(e) => setMarkdown(e.target.value)}
        rows={markdown ? 16 : 4}
        maxLength={20_000}
        placeholder="Your looks, voice, what every flyer includes, and what to avoid."
        aria-label="Style guide"
        className={`${inputClass} font-mono text-xs leading-relaxed`}
      />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => save.mutate({ markdown })}
          disabled={!isDirty || save.isPending}
          className={primaryButtonClass}
        >
          {save.isPending ? 'Saving…' : 'Save style guide'}
        </button>
        {markdown ? null : (
          <button
            type="button"
            onClick={() => setMarkdown(STYLE_GUIDE_TEMPLATE)}
            className={secondaryButtonClass}
          >
            Start from a template
          </button>
        )}
      </div>
    </div>
  )
}
