'use client'

import { Check, ChevronsUpDown, Settings } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

import { authClient } from '@/lib/auth-client'
import { trpc } from '@/lib/trpc'

import { RailTooltip } from './rail-tooltip'

function BandMark({ name }: { name: string }) {
  return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-gray-900 text-xs font-medium text-white">
      {name.trim()[0]?.toUpperCase() ?? '?'}
    </span>
  )
}

const itemClass =
  'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-gray-700 hover:bg-gray-100 hover:text-gray-900'

/**
 * The band the app works in, under the brand. With more than one band it
 * opens a list to switch the session's active band.
 * TODO: start another band from here (onboarding only serves band-less users).
 */
export function BandSwitcher({ collapsed }: { collapsed: boolean }) {
  const router = useRouter()
  const utils = trpc.useUtils()
  const whoami = trpc.me.whoami.useQuery(undefined, { staleTime: 60_000 })
  const [open, setOpen] = useState(false)
  const [switching, setSwitching] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const band = whoami.data?.band
  const bands = whoami.data?.bands ?? []
  if (!band) return null

  const switchTo = async (args: { bandId: string }) => {
    setOpen(false)
    if (args.bandId === band.id) return
    setSwitching(true)
    try {
      await authClient.organization.setActive({ organizationId: args.bandId })
      // Everything in the app is band-scoped: refetch it all.
      await utils.invalidate()
      router.refresh()
    } finally {
      setSwitching(false)
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <RailTooltip label={band.name} enabled={collapsed && !open}>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          disabled={switching}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={collapsed ? `Band: ${band.name}` : undefined}
          className={`flex w-full items-center gap-2 rounded-md hover:bg-gray-100 disabled:opacity-60 ${
            collapsed ? 'justify-center p-1' : 'px-2 py-1.5'
          }`}
        >
          <BandMark name={band.name} />
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1 truncate text-left text-sm font-medium text-gray-900">
                {band.name}
              </span>
              <ChevronsUpDown
                className="h-4 w-4 shrink-0 text-gray-400"
                aria-hidden="true"
              />
            </>
          )}
        </button>
      </RailTooltip>

      {open && (
        <div
          role="menu"
          className={`absolute top-full left-0 z-50 mt-1 rounded-lg border border-gray-200 bg-white p-1 shadow-lg ${
            collapsed ? 'w-60' : 'right-0'
          }`}
        >
          <span className="block px-2 py-1 text-xs font-medium text-gray-400">
            Bands
          </span>
          {bands.map((b) => (
            <button
              key={b.id}
              type="button"
              role="menuitemradio"
              aria-checked={b.id === band.id}
              onClick={() => void switchTo({ bandId: b.id })}
              className={itemClass}
            >
              <BandMark name={b.name} />
              <span className="min-w-0 flex-1 truncate text-left">
                {b.name}
              </span>
              {b.id === band.id && (
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
            </button>
          ))}
          <div className="my-1 h-px bg-gray-200" />
          <Link
            href="/settings/band"
            role="menuitem"
            onClick={() => setOpen(false)}
            className={itemClass}
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
            Band settings
          </Link>
        </div>
      )}
    </div>
  )
}
