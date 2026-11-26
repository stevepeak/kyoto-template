'use client'

import type { schema } from '@app/db'
import { ArrowLeft, Check, Play, Plus } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  type FormEvent,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { toast } from 'sonner'

import { MarkdownEditor } from '@/components/markdown/markdown-editor'
import {
  primaryButtonClass,
  secondaryButtonClass,
} from '@/components/settings/styles'
import { emptySheet, type LyricSheet, sheetToSave } from '@/lib/songbook/lyrics'
import { clearSongDraft, saveSongDraft } from '@/lib/songbook/song-draft'
import { trpc } from '@/lib/trpc'

import { ChangeList } from './change-list'
import { ChordSummary } from './chord-summary'
import { type LinkField, ListenLinks, ListenPlayer } from './listen-links'
import { SongActionsMenu } from './song-actions-menu'
import { SongChart } from './song-chart'
import { TagInput } from './tag-input'
import {
  type ChangeOptions,
  UNDO_HISTORY_ATTR,
  useUndoHistory,
} from './use-undo-history'

const TITLE_MAX = 200

const EMPTY_SONG: SongFormValues = {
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
  tags: [],
  lyrics: null,
}

/** What gets saved, as a string, so the form can tell when it has changed. */
function snapshot(args: {
  values: SongFormValues
  lyrics: LyricSheet
}): string {
  return JSON.stringify({ ...args.values, lyrics: sheetToSave(args.lyrics) })
}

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
  // Every edit on the page can be undone with Cmd+Z, as one history.
  const {
    state: doc,
    change,
    changes,
    clear,
  } = useUndoHistory({
    initial: () => ({
      values: initial ?? EMPTY_SONG,
      // The editor always needs a sheet; an empty one is saved as `null`.
      lyrics: initial?.lyrics ?? emptySheet(),
    }),
  })
  const { lyrics } = doc
  // About is rich text with its own undo, and it doesn't follow outside
  // changes, so it stays out of the history.
  const [meaning, setMeaning] = useState(doc.values.meaning)
  const values = useMemo(
    () => ({ ...doc.values, meaning }),
    [doc.values, meaning],
  )
  // contentEditable is uncontrolled: React renders the starting title once and
  // the DOM owns the text after that.
  const [initialTitle] = useState(values.title)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const set = (
    patch: Partial<Omit<SongFormValues, 'meaning' | 'lyrics'>>,
    options: ChangeOptions,
  ) => {
    change((d) => ({ ...d, values: { ...d.values, ...patch } }), options)
  }
  // An undo or redo can change the title under the DOM; copy it back in.
  useLayoutEffect(() => {
    const title = titleRef.current
    if (title && title.textContent !== values.title) {
      title.textContent = values.title
    }
  }, [values.title])
  // The song as last saved; the page bar shows "Saved" while nothing differs.
  const [saved, setSaved] = useState(() => snapshot({ values, lyrics }))
  const current = snapshot({ values, lyrics })
  const isDirty = current !== saved
  const savingRef = useRef(current)
  // About stays out of the undo history, so the change list notes it here.
  const [savedMeaning, setSavedMeaning] = useState(meaning)
  const savingMeaningRef = useRef(meaning)
  const unsaved =
    (meaning ?? '') === (savedMeaning ?? '')
      ? changes
      : [...changes, 'Edited About this song']
  // "About this song" (`meaning`) shows as a pill until it has text or is opened.
  const hasAbout = Boolean(values.meaning?.trim())
  const [isAboutOpen, setIsAboutOpen] = useState(hasAbout)
  // Set when the About pill opens an empty editor, so the cursor lands in it.
  const [shouldFocusAbout, setShouldFocusAbout] = useState(false)
  // View only, not saved: the chart shows the guitar shapes for this capo.
  const [viewCapo, setViewCapo] = useState(0)
  // The listen link playing in the embedded player, above the chords.
  const [playing, setPlaying] = useState<LinkField | null>(null)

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
      setSaved(savingRef.current)
      setSavedMeaning(savingMeaningRef.current)
      // Saved edits leave the change list, and undo starts from here.
      clear()
      await utils.songs.invalidate()
      await utils.events.invalidate()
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
    savingRef.current = current
    savingMeaningRef.current = meaning
    if (songId) update.mutate({ ...song, id: songId })
    else create.mutate(song)
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      {/* Page bar: back on the left, save + actions on the right. Sticks to
          the top of the scrolling pane; the negative margins cancel `main`'s
          padding so it spans the column edge to edge. */}
      <div className="sticky top-0 z-10 -mx-6 -mt-10 flex flex-wrap items-center gap-2 border-b border-border bg-background px-6 py-3 md:-mx-8 md:px-8">
        <Link
          href="/songs"
          onClick={songId ? undefined : clearSongDraft}
          className="inline-flex items-center gap-1.5 rounded-md px-1 py-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Songs
        </Link>
        <span className="text-muted-foreground/50" aria-hidden="true">
          /
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
          {values.title.trim() || (songId ? 'Untitled song' : 'New song')}
        </span>
        <div className="flex items-center gap-2">
          <ChangeList changes={unsaved} />
          {songId && !isDirty ? (
            <span className="inline-flex items-center gap-1.5 px-2 text-sm text-muted-foreground">
              <Check className="h-4 w-4" aria-hidden="true" />
              Saved
            </span>
          ) : (
            <button
              type="submit"
              disabled={isSaving}
              className={songId ? secondaryButtonClass : primaryButtonClass}
            >
              {songId ? 'Save changes' : 'Add song'}
            </button>
          )}
          {songId ? (
            <>
              {/* TODO: Play along — play the YouTube/Spotify recording while
                  the chart follows along (see the Song Page Layout canvas). */}
              <button
                type="button"
                disabled
                title="Coming soon"
                className={primaryButtonClass}
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                Play along
              </button>
              <SongActionsMenu songId={songId} />
            </>
          ) : null}
        </div>
      </div>

      <header className="flex flex-col gap-3">
        <h1
          ref={titleRef}
          contentEditable="plaintext-only"
          suppressContentEditableWarning
          role="textbox"
          {...{ [UNDO_HISTORY_ATTR]: '' }}
          aria-label="Title"
          data-placeholder="Untitled song"
          onInput={(e) => {
            set(
              { title: e.currentTarget.textContent ?? '' },
              { label: 'Edited the title', group: 'title' },
            )
          }}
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
            Key <span className="text-foreground">{values.key ?? '—'}</span>
          </span>
          <ListenLinks
            values={values}
            onChange={(patch, label) => set(patch, { label })}
            playing={playing}
            onPlayingChange={setPlaying}
          />
          {isAboutOpen ? null : (
            <button
              type="button"
              onClick={() => {
                setIsAboutOpen(true)
                setShouldFocusAbout(true)
              }}
              className="inline-flex items-center gap-1 rounded-full border border-dashed border-muted-foreground/30 px-2 py-0.5 text-xs text-muted-foreground hover:border-muted-foreground/60 hover:text-foreground"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
              About
            </button>
          )}
        </div>
        <TagInput
          tags={values.tags}
          onChange={(tags, label) => set({ tags }, { label })}
        />
      </header>

      {isAboutOpen ? (
        <section className="flex flex-col gap-1 rounded-lg bg-muted px-4 py-3">
          {/* Borderless on the grey panel; `!` beats the editor's own box. */}
          <MarkdownEditor
            label="About this song"
            value={values.meaning ?? ''}
            onChange={setMeaning}
            autoFocus={shouldFocusAbout}
            // Left empty, it folds back into the About pill.
            onBlur={({ isEmpty }) => {
              if (!isEmpty) return
              // Back to "no about", so an untouched song still reads as saved.
              setMeaning(null)
              setIsAboutOpen(false)
            }}
            className="border-0! bg-transparent! p-0! text-muted-foreground dark:prose-invert [&_.ProseMirror]:min-h-6!"
          />
        </section>
      ) : null}

      <ListenPlayer values={values} playing={playing} />

      <ChordSummary sheet={lyrics} capo={viewCapo} onCapoChange={setViewCapo} />

      <SongChart
        sheet={lyrics}
        onChange={(sheet, options) => {
          change((d) => ({ ...d, lyrics: sheet }), options)
        }}
        capo={viewCapo}
      />
    </form>
  )
}
