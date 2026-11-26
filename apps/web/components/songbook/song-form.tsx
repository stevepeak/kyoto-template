'use client'

import type { schema } from '@app/db'
import { ArrowLeft, Check, Loader2, Plus, Printer } from 'lucide-react'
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
import type { PianoVoicings } from '@/lib/songbook/piano'
import { clearSongDraft, saveSongDraft } from '@/lib/songbook/song-draft'
import { trpc } from '@/lib/trpc'

import { ChangeList } from './change-list'
import { ChordSummary } from './chord-summary'
import { type LinkField, ListenLinks, ListenPlayer } from './listen-links'
import { createPlaybackStore } from './playback-store'
import { PrintSongDialog } from './print-song-dialog'
import { SongActionsMenu } from './song-actions-menu'
import { SongChart } from './song-chart'
import { TagInput } from './tag-input'
import { PlaybackContext } from './use-playback'
import {
  type ChangeOptions,
  UNDO_HISTORY_ATTR,
  useUndoHistory,
} from './use-undo-history'

const TITLE_MAX = 200
/** Edits are saved this long after the last one. */
const AUTOSAVE_MS = 800
/** The metronome's tempo for a song that hasn't set one. */
const DEFAULT_BPM = 80

const EMPTY_SONG: SongFormValues = {
  title: '',
  artist: null,
  key: null,
  capo: 0,
  bpm: null,
  barsPerRow: 2,
  type: null,
  youtubeUrl: null,
  spotifyUrl: null,
  recordingUrl: null,
  isPublic: false,
  meaning: null,
  tags: [],
  lyrics: null,
  pianoVoicings: {},
}

/** Whether a key press is going into a text field. */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.isContentEditable ||
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT'
  )
}

/** Why the title can't be saved, or null if it can. */
function titleProblem(title: string): string | null {
  const trimmed = title.trim()
  if (!trimmed) return 'Give the song a title.'
  if (trimmed.length > TITLE_MAX) {
    return `Keep the title under ${TITLE_MAX} characters.`
  }
  return null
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
  /** Tempo for the metronome; `null` until set. */
  bpm: number | null
  /** How many bars each row of the Beats view shows. */
  barsPerRow: number
  type: schema.SongType | null
  youtubeUrl: string | null
  spotifyUrl: string | null
  recordingUrl: string | null
  isPublic: boolean
  meaning: string | null
  tags: string[]
  /** `null` when the song has no lyrics yet. */
  lyrics: LyricSheet | null
  /** Where each chord is played on the piano, where the user chose. */
  pianoVoicings: PianoVoicings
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
  // A save that failed isn't retried until the song changes again.
  const [failed, setFailed] = useState<string | null>(null)
  const problem = titleProblem(values.title)
  // About stays out of the undo history, so the change list notes it here.
  const [initialMeaning] = useState(meaning)
  const edits =
    (meaning ?? '') === (initialMeaning ?? '')
      ? changes
      : [...changes, 'Edited About this song']
  // "About this song" (`meaning`) shows as a pill until it has text or is opened.
  const hasAbout = Boolean(values.meaning?.trim())
  const [isAboutOpen, setIsAboutOpen] = useState(hasAbout)
  // Set when the About pill opens an empty editor, so the cursor lands in it.
  const [shouldFocusAbout, setShouldFocusAbout] = useState(false)
  // The listen link playing in the embedded player, above the chords.
  const [playing, setPlaying] = useState<LinkField | null>(null)
  const [isPrinting, setIsPrinting] = useState(false)
  // The metronome every view of the chart plays along with.
  // Its tempo is saved with the song, so a change is an edit like any other.
  const [playback] = useState(() => {
    return createPlaybackStore({
      bpm: values.bpm ?? DEFAULT_BPM,
      onBpmChange: (bpm) => {
        set({ bpm }, { label: `Set the tempo to ${bpm} bpm`, group: 'bpm' })
      },
    })
  })
  useEffect(() => () => playback.dispose(), [playback])
  // Undo and redo change the tempo too.
  useEffect(() => {
    playback.setBpm(values.bpm ?? DEFAULT_BPM)
  }, [playback, values.bpm])
  // Space plays and pauses, unless it's typing a space.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== ' ' || event.repeat || event.isComposing) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (isTyping(event.target)) return
      // Not also pressing the focused button.
      event.preventDefault()
      if (playback.getState().isPlaying) playback.pause()
      else playback.play()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [playback])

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
  // Editing stays on the song's page. The song's own query isn't refetched:
  // this form already holds what was saved.
  const update = trpc.songs.update.useMutation({
    onSuccess: async () => {
      setSaved(savingRef.current)
      await utils.songs.list.invalidate()
      await utils.events.invalidate()
    },
    onError: () => {
      setFailed(savingRef.current)
      onError()
    },
  })
  const isSaving = create.isPending || update.isPending

  // An existing song saves itself shortly after each edit.
  const canAutosave =
    Boolean(songId) &&
    isDirty &&
    problem === null &&
    !update.isPending &&
    current !== failed
  const saveRef = useRef(() => {})
  // Edits not yet saved, for saving on the way out of the page.
  const pendingRef = useRef<{ id: string; song: SongFormValues } | null>(null)
  useLayoutEffect(() => {
    const song = { ...values, lyrics: sheetToSave(lyrics) }
    saveRef.current = () => {
      if (!songId) return
      savingRef.current = current
      update.mutate({ ...song, id: songId })
    }
    pendingRef.current =
      songId && isDirty && problem === null ? { id: songId, song } : null
  })
  useEffect(() => {
    if (!canAutosave) return
    const timer = setTimeout(() => saveRef.current(), AUTOSAVE_MS)
    return () => clearTimeout(timer)
  }, [canAutosave, current])
  // Leaving the page mid-edit still saves it.
  useEffect(() => {
    return () => {
      const pending = pendingRef.current
      if (!pending) return
      void utils.client.songs.update
        .mutate({ ...pending.song, id: pending.id })
        .then(() => utils.songs.invalidate())
    }
  }, [utils])
  // Closing the tab can't wait for a save, so the browser asks first.
  useEffect(() => {
    if (!songId || !isDirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [songId, isDirty])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (problem) {
      toast.error(problem)
      titleRef.current?.focus()
      return
    }
    if (songId) saveRef.current()
    else create.mutate({ ...values, lyrics: sheetToSave(lyrics) })
  }

  return (
    <form
      onSubmit={handleSubmit}
      data-capo={values.capo > 0 ? '' : undefined}
      className="flex flex-col gap-5"
    >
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
          <ChangeList changes={edits} />
          {songId ? (
            <SaveStatus
              isDirty={isDirty}
              problem={problem}
              hasFailed={failed === current && !update.isPending}
            />
          ) : (
            <button
              type="submit"
              disabled={isSaving}
              className={primaryButtonClass}
            >
              Add song
            </button>
          )}
          {songId ? (
            <>
              {/* TODO: play the YouTube/Spotify recording in time with the
                  metronome (see the Song Page Layout canvas). */}
              <button
                type="button"
                aria-label="Print"
                title="Print"
                onClick={() => setIsPrinting(true)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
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
            // Single line: Enter adds a new song, or saves an existing one
            // now, instead of adding a line break.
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
          <TagInput
            tags={values.tags}
            onChange={(tags, label) => set({ tags }, { label })}
          />
        </div>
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

      <ChordSummary
        sheet={lyrics}
        capo={values.capo}
        onCapoChange={(capo) => {
          set({ capo }, { label: capo ? `Set capo ${capo}` : 'Removed capo' })
        }}
      />

      <PlaybackContext value={playback}>
        <SongChart
          songId={songId ?? null}
          sheet={lyrics}
          onChange={(sheet, options) => {
            change((d) => ({ ...d, lyrics: sheet }), options)
          }}
          capo={values.capo}
          barsPerRow={values.barsPerRow}
          onBarsPerRowChange={(barsPerRow) => {
            set(
              { barsPerRow },
              {
                label: `Set ${barsPerRow} ${barsPerRow === 1 ? 'bar' : 'bars'} a row`,
              },
            )
          }}
          pianoVoicings={values.pianoVoicings}
          onPianoVoicingsChange={(pianoVoicings, label) => {
            set({ pianoVoicings }, { label })
          }}
        />
      </PlaybackContext>

      {songId && isPrinting ? (
        <PrintSongDialog
          songId={songId}
          song={{ ...values, lyrics }}
          capo={values.capo}
          onClose={() => setIsPrinting(false)}
        />
      ) : null}
    </form>
  )
}

interface SaveStatusProps {
  isDirty: boolean
  /** Why the song can't be saved yet, e.g. it has no title. */
  problem: string | null
  hasFailed: boolean
}

/** The page bar's autosave state; a failed save can be retried. */
function SaveStatus({ isDirty, problem, hasFailed }: SaveStatusProps) {
  const className =
    'inline-flex items-center gap-1.5 px-2 text-sm text-muted-foreground'
  if (problem) {
    return (
      <span className={`${className} text-amber-700 dark:text-amber-400`}>
        Not saved · {problem}
      </span>
    )
  }
  if (hasFailed) {
    return (
      <button type="submit" className={secondaryButtonClass}>
        Couldn’t save · Retry
      </button>
    )
  }
  if (isDirty) {
    return (
      <span className={className}>
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Saving…
      </span>
    )
  }
  return (
    <span className={className}>
      <Check className="h-4 w-4" aria-hidden="true" />
      Saved
    </span>
  )
}
