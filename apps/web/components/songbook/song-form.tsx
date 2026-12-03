'use client'

import type { schema } from '@app/db'
import { ArrowLeft, Plus } from 'lucide-react'
import Link from 'next/link'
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
import { detectKey } from '@/lib/songbook/key'
import { emptySheet, type LyricSheet, sheetToSave } from '@/lib/songbook/lyrics'
import type { PianoVoicings } from '@/lib/songbook/piano'
import { trpc } from '@/lib/trpc'

import { ChangeList } from './change-list'
import { ChordSummary } from './chord-summary'
import { type LinkField, ListenLinks, ListenPlayer } from './listen-links'
import { createPlaybackStore } from './playback-store'
import { PrintSongDialog } from './print-song-dialog'
import { SaveStatus } from './save-status'
import { SongActionsMenu } from './song-actions-menu'
import { SongChart } from './song-chart'
import { type SongMode, SongModeButton } from './song-mode-button'
import { TagInput } from './tag-input'
import { AUTOSAVE_MS } from './use-autosave'
import { PlaybackContext } from './use-playback'
import { useSaveBeforeLeave } from './use-save-before-leave'
import {
  type ChangeOptions,
  UNDO_HISTORY_ATTR,
  useUndoHistory,
} from './use-undo-history'

const TITLE_MAX = 200
/** The metronome's tempo for a song that hasn't set one. */
const DEFAULT_BPM = 80

/** Whether a key press is going into a text field. */
export function isTyping(target: EventTarget | null): boolean {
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
  /** 0 is "no capo" chosen; `null` is never picked (one is suggested). */
  capo: number | null
  /** Tempo for the metronome; `null` until set. */
  bpm: number | null
  /** The time signature: quarter-note beats in a bar, e.g. 3 for 3/4. */
  beatsPerBar: number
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
  songId: string
  initial: SongFormValues
  onModeChange: (mode: SongMode) => void
}

/** View and edit a song — the song page is this form. It saves itself. */
export function SongForm({ songId, initial, onModeChange }: SongFormProps) {
  const utils = trpc.useUtils()
  // Every edit on the page can be undone with Cmd+Z, as one history.
  const {
    state: doc,
    change,
    changes,
  } = useUndoHistory({
    initial: () => ({
      values: initial,
      // The editor always needs a sheet; an empty one is saved as `null`.
      lyrics: initial.lyrics ?? emptySheet(),
    }),
  })
  const { lyrics } = doc
  // About is rich text with its own undo, and it doesn't follow outside
  // changes, so it stays out of the history.
  const [meaning, setMeaning] = useState(doc.values.meaning)
  // The key follows the chords; a song without any keeps the one it has.
  const values = useMemo(
    () => ({
      ...doc.values,
      meaning,
      key: detectKey({ sheet: lyrics }) ?? doc.values.key,
    }),
    [doc.values, meaning, lyrics],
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
  // The song as last saved.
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
      beatsPerBar: values.beatsPerBar,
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
  useEffect(() => {
    playback.setBeatsPerBar(values.beatsPerBar)
  }, [playback, values.beatsPerBar])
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

  // Editing stays on the song's page. The song's own query isn't refetched,
  // since this form already holds what was saved, but it's written to the
  // cache: the song page shows the cached song at once when it's opened
  // again, and the form doesn't follow later fetches.
  const update = trpc.songs.update.useMutation({
    onSuccess: async () => {
      setSaved(savingRef.current)
      await utils.songs.list.invalidate()
      await utils.events.invalidate()
    },
    onError: () => {
      setFailed(savingRef.current)
      toast.error('Could not save the song — try again.')
    },
  })
  // An existing song saves itself shortly after each edit.
  const canAutosave =
    isDirty && problem === null && !update.isPending && current !== failed
  const saveRef = useRef((): Promise<boolean> => Promise.resolve(true))
  const inflightRef = useRef<Promise<boolean> | null>(null)
  // Edits not yet saved, for saving on the way out of the page.
  const pendingRef = useRef<{ id: string; song: SongFormValues } | null>(null)
  useLayoutEffect(() => {
    const song = { ...values, lyrics: sheetToSave(lyrics) }
    saveRef.current = () => {
      savingRef.current = current
      const saving = update
        .mutateAsync({ ...song, id: songId })
        .then(() => {
          utils.songs.get.setData({ id: songId }, (old) => {
            return old ? { ...old, ...song } : old
          })
          return true
        })
        // `onError` reports it.
        .catch(() => false)
      inflightRef.current = saving
      return saving
    }
    pendingRef.current =
      isDirty && problem === null ? { id: songId, song } : null
  })
  useEffect(() => {
    if (!canAutosave) return
    const timer = setTimeout(() => void saveRef.current(), AUTOSAVE_MS)
    return () => clearTimeout(timer)
  }, [canAutosave, current])
  // Leaving the page mid-edit still saves it.
  useEffect(() => {
    return () => {
      const pending = pendingRef.current
      if (!pending) return
      // Cached now, not once saved: coming straight back must show it.
      utils.songs.get.setData({ id: pending.id }, (old) => {
        return old ? { ...old, ...pending.song } : old
      })
      void utils.client.songs.update
        .mutate({ ...pending.song, id: pending.id })
        .then(() => utils.songs.invalidate())
    }
  }, [utils])
  // An in-app link waits for the save before it leaves.
  useSaveBeforeLeave({
    isDirty,
    flush: async () => {
      await inflightRef.current
      // Unsavable edits (e.g. no title) can't hold the page.
      if (!pendingRef.current) return true
      return await saveRef.current()
    },
  })
  // Closing the tab can't wait for a save, so the browser asks first.
  useEffect(() => {
    if (!isDirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [isDirty])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (problem) {
      toast.error(problem)
      titleRef.current?.focus()
      return
    }
    void saveRef.current()
  }

  return (
    <form
      onSubmit={handleSubmit}
      data-capo={values.capo ? '' : undefined}
      className="flex flex-col gap-5"
    >
      {/* Page bar: back on the left, save + actions on the right. Sticks to
          the top of the scrolling pane; the negative margins cancel `main`'s
          padding so it spans the column edge to edge. */}
      <div className="sticky top-0 z-10 -mx-4 -mt-6 flex flex-wrap items-center gap-2 border-b border-border bg-background px-4 py-3 sm:-mx-6 sm:px-6 md:-mx-8 md:-mt-10 md:px-8">
        <Link
          href="/songs"
          className="inline-flex items-center gap-1.5 rounded-md px-1 py-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Songs
        </Link>
        <span className="text-muted-foreground/50" aria-hidden="true">
          /
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
          {values.title.trim() || 'Untitled song'}
        </span>
        <div className="flex items-center gap-2">
          <ChangeList changes={edits} />
          <SaveStatus
            problem={problem}
            hasFailed={failed === current && !update.isPending}
          />
          {/* TODO: play the YouTube/Spotify recording in time with the
              metronome (see the Song Page Layout canvas). */}
          <SongActionsMenu
            songId={songId}
            onPrint={() => setIsPrinting(true)}
          />
          <SongModeButton mode="edit" onModeChange={onModeChange} />
        </div>
      </div>

      <header className="flex flex-col gap-3">
        <h1
          ref={titleRef}
          contentEditable="plaintext-only"
          spellCheck={false}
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
            // Single line: Enter saves now instead of adding a line break.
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
          set(
            { capo },
            {
              label: capo
                ? `Set capo ${capo}`
                : capo === 0
                  ? 'Set no capo'
                  : 'Turned the capo off',
            },
          )
        }}
      />

      <PlaybackContext value={playback}>
        <SongChart
          songId={songId}
          sheet={lyrics}
          onChange={(sheet, options) => {
            change((d) => ({ ...d, lyrics: sheet }), options)
          }}
          capo={values.capo ?? 0}
          beatsPerBar={values.beatsPerBar}
          onBeatsPerBarChange={(beatsPerBar) => {
            set(
              { beatsPerBar },
              { label: `Set the time signature to ${beatsPerBar}/4` },
            )
          }}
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

      {isPrinting ? (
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
