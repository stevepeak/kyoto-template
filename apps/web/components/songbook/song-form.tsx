'use client'

import type { schema } from '@app/db'
import { Guitar } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { MarkdownEditor } from '@/components/markdown/markdown-editor'
import {
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '@/components/settings/styles'
import { emptySheet, type LyricSheet, sheetToSave } from '@/lib/songbook/lyrics'
import { clearSongDraft, saveSongDraft } from '@/lib/songbook/song-draft'
import { trpc } from '@/lib/trpc'

import { DeleteSongButton } from './delete-song-button'
import { ListenLinks } from './listen-links'
import { SongChart } from './song-chart'
import { TagInput } from './tag-input'

const TITLE_MAX = 200

/** A song as stored; fields the form doesn't edit are kept as they were. */
export type SongFormValues = {
  title: string
  artist: string | null
  key: string | null
  capo: number
  type: schema.SongType | null
  youtubeUrl: string | null
  spotifyUrl: string | null
  recordingUrl: string | null
  isPublic: boolean
  meaning: string | null
  pronunciation: string | null
  tags: string[]
  /** `null` when the song has no lyrics yet. */
  lyrics: LyricSheet | null
}

interface SongFormProps {
  /** Set when editing an existing song. */
  songId?: string
  initial?: SongFormValues
}

/** Create a song, or view and edit one — the song page is this form. */
export function SongForm({ songId, initial }: SongFormProps) {
  const router = useRouter()
  const utils = trpc.useUtils()
  const [values, setValues] = useState<SongFormValues>(
    initial ?? {
      title: '',
      artist: null,
      key: null,
      capo: 0,
      type: null,
      youtubeUrl: null,
      spotifyUrl: null,
      recordingUrl: null,
      isPublic: false,
      meaning: null,
      pronunciation: null,
      tags: [],
      lyrics: null,
    },
  )
  // The editor always needs a sheet; an empty one is saved as `null`.
  const [lyrics, setLyrics] = useState<LyricSheet>(
    () => initial?.lyrics ?? emptySheet(),
  )
  // contentEditable is uncontrolled: React renders the starting title once and
  // the DOM owns the text after that.
  const [initialTitle] = useState(values.title)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const set = (patch: Partial<SongFormValues>) => {
    setValues((current) => ({ ...current, ...patch }))
  }

  // A new song is kept as a draft in this browser until it's saved or
  // cancelled, so leaving the page doesn't lose it.
  useEffect(() => {
    if (!songId) saveSongDraft({ values: { ...values, lyrics } })
  }, [songId, values, lyrics])

  const onError = () => toast.error('Could not save the song — try again.')
  const create = trpc.songs.create.useMutation({
    onSuccess: async ({ id }) => {
      clearSongDraft()
      await utils.songs.invalidate()
      router.push(`/songs/${id}`)
    },
    onError,
  })
  // Editing stays on the song's page.
  const update = trpc.songs.update.useMutation({
    onSuccess: async () => {
      await utils.songs.invalidate()
      await utils.events.invalidate()
      toast.success('Saved')
    },
    onError,
  })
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
    const song = { ...values, lyrics: sheetToSave(lyrics) }
    if (songId) update.mutate({ ...song, id: songId })
    else create.mutate(song)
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
        <div className="flex flex-wrap items-center gap-2">
          {/* TODO: the key is detected from the song's chart once it exists. */}
          <span className="rounded-full bg-muted px-2.5 py-0.5 font-mono text-xs text-muted-foreground">
            Key {values.key ?? '—'}
          </span>
          {/* TODO: the capo is worked out from the song's chords. */}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 font-mono text-xs text-muted-foreground">
            <Guitar className="h-3.5 w-3.5" aria-hidden="true" />
            {values.capo ? `Capo ${values.capo}` : 'No capo'}
          </span>
          <ListenLinks values={values} onChange={set} />
        </div>
        <TagInput tags={values.tags} onChange={(tags) => set({ tags })} />
      </header>

      <SongChart sheet={lyrics} onChange={setLyrics} />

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
          href="/songs"
          onClick={songId ? undefined : clearSongDraft}
          className={secondaryButtonClass}
        >
          {songId ? 'Back' : 'Cancel'}
        </Link>
        {songId ? (
          <div className="ml-auto">
            <DeleteSongButton songId={songId} />
          </div>
        ) : null}
      </div>
    </form>
  )
}
