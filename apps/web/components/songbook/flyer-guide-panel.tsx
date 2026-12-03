'use client'

import Link from 'next/link'
import type { ReactElement } from 'react'

import { CopyButton } from '@/components/settings/copy-button'
import { trpc } from '@/lib/trpc'

import { FlyerGuideStep } from './flyer-guide-step'

/**
 * How to make this event's flyers with the Flyer Director skill — Claude,
 * connected through the app MCP — with what's ready and what isn't.
 */
export function FlyerGuidePanel({
  eventName,
  isLive,
}: {
  eventName: string
  isLive: boolean
}): ReactElement {
  const kit = trpc.brand.get.useQuery()
  const hasGuide = kit.data ? kit.data.guide !== null : null
  const hasFontsAndColors = kit.data
    ? kit.data.assets.some((a) => a.kind === 'font') &&
      kit.data.colors.length > 0
    : null
  const request = `Use the Flyer Director to make flyers for our event "${eventName.trim() || 'Untitled event'}".`

  return (
    <div className="absolute top-full right-0 z-20 mt-1 flex max-h-[80vh] w-[min(24rem,calc(100vw-2rem))] flex-col gap-3 overflow-y-auto rounded-md border bg-popover p-4 text-popover-foreground shadow-md">
      <div>
        <h2 className="text-sm font-semibold text-foreground">
          Make flyers with Claude
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          The <strong className="text-foreground">Flyer Director</strong> skill
          designs this event’s flyers in your style — Instagram post and story,
          YouTube cover and a printable page — from its details and your brand
          kit, then writes the captions and texts.
        </p>
      </div>

      <ol className="flex flex-col gap-2.5">
        <FlyerGuideStep number={1} isDone={null}>
          <strong>Connect Claude</strong> to the app —{' '}
          <Link href="/settings/mcp">Settings → MCP</Link>.
        </FlyerGuideStep>
        <FlyerGuideStep number={2} isDone={hasGuide}>
          <strong>Write your style guide</strong> — your looks, voice and
          must-haves. <Link href="/settings/band">Brand kit</Link>
          {hasGuide === false ? ' (Claude can help you write it).' : '.'}
        </FlyerGuideStep>
        <FlyerGuideStep number={3} isDone={hasFontsAndColors}>
          <strong>Add fonts and colours</strong> to the{' '}
          <Link href="/settings/band">brand kit</Link>, plus a logo if you have
          one.
        </FlyerGuideStep>
        <FlyerGuideStep number={4} isDone={isLive}>
          <strong>Put the event live</strong> (Share) so the flyer’s QR code
          opens its page.
        </FlyerGuideStep>
        <FlyerGuideStep number={5} isDone={null}>
          <strong>Ask Claude:</strong>
          <div className="mt-1.5 flex items-start gap-2">
            <p className="min-w-0 flex-1 rounded-md bg-muted px-2.5 py-1.5 text-xs text-foreground">
              {request}
            </p>
            <CopyButton value={request} label="Copy the request" />
          </div>
          <p className="mt-1.5 text-xs">
            In Claude Code, the <code>flyer_director</code> slash command does
            the same. Claude shows you every flyer and asks before it texts or
            posts anything.
          </p>
        </FlyerGuideStep>
      </ol>
    </div>
  )
}
