import { ArrowLeft, ArrowRight } from 'lucide-react'
import Link from 'next/link'
import type { ReactElement } from 'react'

type SiblingSong = { readonly id: string; readonly title: string }

type PrevNextSongsProps = {
  readonly previous: SiblingSong | null
  readonly next: SiblingSong | null
  /** Where a song's link goes. */
  readonly href: (songId: string) => string
}

/** "← Previous · Next →" between the songs of an event's set list. */
export function PrevNextSongs({
  previous,
  next,
  href,
}: PrevNextSongsProps): ReactElement {
  return (
    <nav className="grid grid-cols-2 gap-3 border-t border-border pt-6 text-sm">
      {previous ? (
        <Link
          href={href(previous.id)}
          className="flex min-w-0 flex-col gap-0.5 rounded-lg px-3 py-2 hover:bg-muted"
        >
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Previous
          </span>
          <span className="truncate font-medium">{previous.title}</span>
        </Link>
      ) : (
        <span />
      )}
      {next ? (
        <Link
          href={href(next.id)}
          className="flex min-w-0 flex-col items-end gap-0.5 rounded-lg px-3 py-2 text-right hover:bg-muted"
        >
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            Next
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span className="max-w-full truncate font-medium">{next.title}</span>
        </Link>
      ) : null}
    </nav>
  )
}
