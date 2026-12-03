'use client'

import { Check, ExternalLink, Link2 } from 'lucide-react'
import { type ReactElement, useState } from 'react'

import { Tooltip } from '@/components/tooltip'

type ShareLinkFieldProps = {
  /** The public link, copied on click. */
  readonly url: string
  /** What "open in a new tab" opens; a draft opens on the app's host. */
  readonly openHref: string
}

/** The event's public link as a pill: click it to copy, or open it. */
export function ShareLinkField({
  url,
  openHref,
}: ShareLinkFieldProps): ReactElement {
  const [isCopied, setIsCopied] = useState(false)

  const copy = async () => {
    await navigator.clipboard.writeText(url)
    setIsCopied(true)
    setTimeout(() => setIsCopied(false), 2000)
  }

  return (
    <div className="flex items-center gap-1 rounded-full border border-border bg-background p-0.5">
      <Tooltip
        content={isCopied ? 'Copied!' : 'Click to copy'}
        className="min-w-0 flex-1"
      >
        <button
          type="button"
          onClick={() => void copy()}
          aria-label={isCopied ? 'Link copied' : 'Copy the public link'}
          className="flex w-full min-w-0 items-center gap-2 rounded-full py-1 pr-2 pl-2.5 text-left text-xs text-foreground hover:bg-muted"
        >
          {isCopied ? (
            <Check
              className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
          ) : (
            <Link2
              className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          )}
          <span className="truncate">{url.replace(/^https?:\/\//, '')}</span>
        </button>
      </Tooltip>
      <Tooltip content="Open in a new tab">
        <a
          href={openHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open the public page in a new tab"
          className="rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>
      </Tooltip>
    </div>
  )
}
