'use client'

import { Pencil } from 'lucide-react'
import Link from 'next/link'

import { MarkdownEditor } from '@/components/markdown/markdown-editor'
import { secondaryButtonClass } from '@/components/settings/styles'
import { EmptyState, LoadingState } from '@/components/states'
import { trpc } from '@/lib/trpc'

import { ChartComingSoon } from './chart-coming-soon'
import { DeleteSongButton } from './delete-song-button'

const chipClass =
  'rounded-full bg-muted px-2.5 py-0.5 font-mono text-xs text-foreground'
const notesHeadingClass =
  'mb-1 text-xs font-semibold tracking-widest text-muted-foreground uppercase'

interface SongViewProps {
  songId: string
}

/** One song: its details, meaning and pronunciation. */
export function SongView({ songId }: SongViewProps) {
  const song = trpc.songs.get.useQuery({ id: songId }, { retry: false })

  if (song.isLoading) return <LoadingState variant="block" />
  if (!song.data) return <EmptyState title="Song not found" />
  const { title, artist, key, capo, meaning, pronunciation } = song.data

  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            {title}
          </h1>
          {artist ? (
            <p className="mt-1 text-muted-foreground">{artist}</p>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-2">
            {key ? <span className={chipClass}>Key {key}</span> : null}
            <span className={chipClass}>
              {capo ? `Capo ${capo}` : 'No capo'}
            </span>
          </div>
        </div>
        <div className="flex gap-2">
          <Link href={`/songs/${songId}/edit`} className={secondaryButtonClass}>
            <Pencil className="h-4 w-4" aria-hidden="true" />
            Edit
          </Link>
          <DeleteSongButton songId={songId} />
        </div>
      </header>

      <div className="border-t border-border pt-6">
        <ChartComingSoon />
      </div>

      {meaning || pronunciation ? (
        <div className="grid gap-6 border-t border-border pt-6 sm:grid-cols-2">
          {meaning ? (
            <section>
              <h2 className={notesHeadingClass}>Meaning</h2>
              <MarkdownEditor readOnly value={meaning} />
            </section>
          ) : null}
          {pronunciation ? (
            <section>
              <h2 className={notesHeadingClass}>Pronunciation</h2>
              <MarkdownEditor readOnly value={pronunciation} />
            </section>
          ) : null}
        </div>
      ) : null}
    </article>
  )
}
