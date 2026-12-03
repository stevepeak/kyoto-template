'use client'

import { Plus } from 'lucide-react'
import { type FormEvent, type ReactElement, useState } from 'react'
import { toast } from 'sonner'

import { inputClass, secondaryButtonClass } from '@/components/settings/styles'
import {
  googleFontUrl,
  loadGoogleFont,
  parseGoogleFontInput,
} from '@/lib/brand/google-fonts'
import { trpc } from '@/lib/trpc'

/**
 * Adds a Google Font to the kit by name or link — checked against Google
 * first, so a typo never lands in the kit.
 */
export function AddGoogleFont(): ReactElement {
  const utils = trpc.useUtils()
  const [input, setInput] = useState('')
  const [isChecking, setIsChecking] = useState(false)
  const add = trpc.brand.addGoogleFont.useMutation({
    onSuccess: () => utils.brand.get.invalidate(),
  })

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault()
    const family = parseGoogleFontInput(input)
    if (!family) {
      toast.error(
        'Enter a Google Fonts name, like “Cormorant Garamond”, or its link.',
      )
      return
    }
    setIsChecking(true)
    try {
      const ok = await loadGoogleFont({
        family,
        url: googleFontUrl({ family }),
      })
      if (!ok) {
        toast.error(
          `Couldn’t load “${family}” from Google Fonts — check the spelling on fonts.google.com.`,
        )
        return
      }
      await add.mutateAsync({ family })
      setInput('')
    } catch {
      toast.error('Could not add the font — try again.')
    } finally {
      setIsChecking(false)
    }
  }

  return (
    <form onSubmit={submit} className="mt-3 flex gap-2">
      <input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Google Font name or link, e.g. Cormorant Garamond"
        aria-label="Google Font name or link"
        className={inputClass}
      />
      <button
        type="submit"
        disabled={isChecking || !input.trim()}
        className={`${secondaryButtonClass} shrink-0`}
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        {isChecking ? 'Checking…' : 'Add'}
      </button>
    </form>
  )
}
