'use client'

import { Guitar } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { type FormEvent, useRef, useState } from 'react'
import { toast } from 'sonner'

import { MarkdownEditor } from '@/components/markdown/markdown-editor'
import {
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '@/components/settings/styles'
import { trpc } from '@/lib/trpc'

import { ChartComingSoon } from './chart-coming-soon'
import { ListenLinks, type ListenLinksValues } from './listen-links'
import { TagInput } from './tag-input'

const TITLE_MAX = 200

export type SongFormValues = {
  title: string
  artist: string | null
  key: string | null
  capo: number
  meaning: string | null
  pronunciation: string | null
}

/** Not stored yet — kept in the form until the schema has columns for them. */
type SongFormExtras = ListenLinksValues & { tags: string[] }

interface SongFormProps {
  /** Set when editing an existing song. */
  songId?: string
  initial?: SongFormValues
}

/** Create or edit a song's details. */
export function SongForm({ songId, initial }: SongFormProps) {
  const router = useRouter()
  const utils = trpc.useUtils()
  const [values, setValues] = useState<SongFormValues>(
    initial ?? {
      title: '',
      artist: null,
      key: null,
      capo: 0,
      meaning: null,
      pronunciation: null,
    },
  )
  // TODO: persist tags and links once the song schema has them.
  const [extras, setExtras] = useState<SongFormExtras>({
    tags: [],
    youtubeUrl: null,
    spotifyUrl: null,
  })
  const setExtra = (patch: Partial<SongFormExtras>) => {
    setExtras((current) => ({ ...current, ...patch }))
  }
  // contentEditable is uncontrolled: React renders the starting title once and
  // the DOM owns the text after that.
  const [initialTitle] = useState(values.title)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const set = (patch: Partial<SongFormValues>) => {
    setValues((current) => ({ ...current, ...patch }))
  }

  const onSuccess = async ({ id }: { id: string }) => {
    await utils.songs.invalidate()
    await utils.events.invalidate()
    router.push(`/songs/${id}`)
  }
  const onError = () => toast.error('Could not save the song — try again.')
  const create = trpc.songs.create.useMutation({ onSuccess, onError })
  const update = trpc.songs.update.useMutation({ onSuccess, onError })
  const isSaving = create.isPending || update.isPending

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const title = values.title.trim()
    if (!title) {
      toast.error('Give the song a title.')
      titleRef.current?.focus()
      return
    }
    if (title.length > TITLE_MAX) {
      toast.error(`Keep the title under ${TITLE_MAX} characters.`)
      titleRef.current?.focus()
      return
    }
    if (songId) update.mutate({ ...values, id: songId })
    else create.mutate(values)
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <header className="flex flex-col gap-3">
        <h1
          ref={titleRef}
          contentEditable="plaintext-only"
          suppressContentEditableWarning
          role="textbox"
          aria-label="Title"
          data-placeholder="Untitled song"
          onInput={(e) => set({ title: e.currentTarget.textContent ?? '' })}
          onKeyDown={(e) => {
            // Single line: Enter saves instead of adding a line break.
            if (e.key === 'Enter') {
              e.preventDefault()
              e.currentTarget.closest('form')?.requestSubmit()
            }
          }}
          className="text-3xl font-semibold tracking-tight text-foreground outline-none empty:before:text-muted-foreground empty:before:content-[attr(data-placeholder)]"
        >
          {initialTitle}
        </h1>
        <p className="-mt-2 text-muted-foreground">
          By{' '}
          {/* TODO: open a picker over the artist catalog and set `artist`. */}
          <button
            type="button"
            className={
              values.artist
                ? 'text-foreground'
                : 'underline decoration-dashed underline-offset-4 hover:text-foreground'
            }
          >
            {values.artist ?? 'Choose artist'}
          </button>
        </p>
        <div className="flex flex-wrap gap-2">
          {/* TODO: the key is detected from the song's chart once it exists. */}
          <span className="rounded-full bg-muted px-2.5 py-0.5 font-mono text-xs text-muted-foreground">
            Key {values.key ?? '—'}
          </span>
          {/* TODO: the capo is worked out from the song's chords. */}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 font-mono text-xs text-muted-foreground">
            <Guitar className="h-3.5 w-3.5" aria-hidden="true" />
            {values.capo ? `Capo ${values.capo}` : 'No capo'}
          </span>
        </div>
        <TagInput tags={extras.tags} onChange={(tags) => setExtra({ tags })} />
      </header>

      <ListenLinks values={extras} onChange={setExtra} />

      <div>
        <span className={labelClass}>Lyrics and chords</span>
        <ChartComingSoon />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <span className={labelClass}>Meaning</span>
          <MarkdownEditor
            label="Meaning"
            value={values.meaning ?? ''}
            onChange={(meaning) => set({ meaning })}
          />
        </div>
        <div>
          <span className={labelClass}>Pronunciation</span>
          <MarkdownEditor
            label="Pronunciation"
            value={values.pronunciation ?? ''}
            onChange={(pronunciation) => set({ pronunciation })}
          />
        </div>
      </div>

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={isSaving}
          className={primaryButtonClass}
        >
          {songId ? 'Save changes' : 'Add song'}
        </button>
        <Link
          href={songId ? `/songs/${songId}` : '/songs'}
          className={secondaryButtonClass}
        >
          Cancel
        </Link>
      </div>
    </form>
  )
}
