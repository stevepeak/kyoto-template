'use client'

import { ArrowLeft, CalendarDays, Camera, Mail, Phone } from 'lucide-react'
import Link from 'next/link'
import { type ReactElement, useState } from 'react'
import { z } from 'zod'

import { MarkdownEditor } from '@/components/markdown/markdown-editor'
import { EmptyState } from '@/components/states'
import { formatEventDate } from '@/lib/songbook/format-date'
import { trpc } from '@/lib/trpc'

import { ArtistAvatar } from './artist-avatar'
import { ArtistLinks } from './artist-links'
import { ContactIcon } from './contact-icon'
import { DeleteArtistButton } from './delete-artist-button'
import { SaveStatus } from './save-status'
import { type ArtistDoc, useArtistAutosave } from './use-artist-autosave'
import { useImageUpload } from './use-image-upload'
import { useSaveBeforeLeave } from './use-save-before-leave'

const NAME_MAX = 200

/** A borderless field in the contact line under the name. */
const detailClass =
  'rounded-md bg-transparent px-1.5 py-0.5 text-muted-foreground outline-none placeholder:text-muted-foreground/50 hover:bg-muted/60 focus:bg-muted focus:text-foreground field-sizing-content'

const photoButtonClass =
  'text-xs text-muted-foreground hover:text-foreground hover:underline disabled:opacity-50'

type PastEvent = {
  id: string
  name: string
  icon: string | null
  date: string | null
  location: string | null
}

type ArtistEditorProps = {
  readonly artistId: string
  readonly initial: ArtistDoc
  /** The avatar, saved apart from the rest of the page. */
  readonly initialPhotoUrl: string | null
  /** The events they're booked for, newest first. */
  readonly events: readonly PastEvent[]
}

/** Why the artist can't be saved, or null if they can. */
function problemOf(doc: ArtistDoc): string | null {
  const name = doc.name.trim()
  if (!name) return 'Give the artist a name.'
  if (name.length > NAME_MAX)
    return `Keep the name under ${NAME_MAX} characters.`
  if (doc.email && !z.email().safeParse(doc.email.trim()).success) {
    return 'Check the email address.'
  }
  return null
}

/**
 * One artist, edited in place: photo, name, contact details, social links,
 * notes about them, and the events they've played. Every edit saves itself.
 */
export function ArtistEditor({
  artistId,
  initial,
  initialPhotoUrl,
  events,
}: ArtistEditorProps): ReactElement {
  const utils = trpc.useUtils()
  const photo = useImageUpload({
    endpoint: `/api/artists/${artistId}/photo`,
    initialUrl: initialPhotoUrl,
    noun: 'photo',
    onChange: async () => {
      await Promise.all([utils.artists.invalidate(), utils.events.invalidate()])
    },
  })
  const [doc, setDoc] = useState(initial)
  const set = (patch: Partial<ArtistDoc>) => setDoc((d) => ({ ...d, ...patch }))
  const problem = problemOf(doc)
  const { isDirty, hasFailed, saveNow, flush } = useArtistAutosave({
    artistId,
    doc,
    problem,
  })
  // An in-app link waits for the save before it leaves.
  useSaveBeforeLeave({ isDirty, flush })

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        saveNow()
      }}
      className="flex flex-col gap-8"
    >
      {/* Page bar, as on the event page. */}
      <div className="sticky top-0 z-10 -mx-4 -mt-6 flex flex-wrap items-center gap-2 border-b border-border bg-background px-4 py-3 sm:-mx-6 sm:px-6 md:-mx-8 md:-mt-10 md:px-8">
        <Link
          href="/artists"
          className="inline-flex items-center gap-1.5 rounded-md px-1 py-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Artists
        </Link>
        <span className="text-muted-foreground/50" aria-hidden="true">
          /
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
          {doc.name.trim() || 'Unnamed artist'}
        </span>
        <div className="flex items-center gap-2">
          <SaveStatus problem={problem} hasFailed={hasFailed} />
          <DeleteArtistButton artistId={artistId} />
        </div>
      </div>

      <header className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <div className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={photo.pick}
            disabled={photo.isPending}
            aria-label={photo.url ? 'Change photo' : 'Add a photo'}
            className="group/photo relative rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <ArtistAvatar name={doc.name} photoUrl={photo.url} size="lg" />
            <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 text-white opacity-0 transition-opacity group-hover/photo:opacity-100 group-focus-visible/photo:opacity-100">
              <Camera className="h-6 w-6" aria-hidden="true" />
            </span>
          </button>
          {photo.isPending ? (
            <span className="text-xs text-muted-foreground">Uploading…</span>
          ) : photo.url ? (
            <button
              type="button"
              onClick={() => void photo.remove()}
              className={photoButtonClass}
            >
              Remove photo
            </button>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <input
            value={doc.name}
            onChange={(e) => set({ name: e.target.value })}
            maxLength={NAME_MAX}
            placeholder="Unnamed artist"
            aria-label="Artist name"
            className="-mx-1.5 rounded-md bg-transparent px-1.5 text-3xl font-semibold tracking-tight text-foreground outline-none placeholder:text-muted-foreground hover:bg-muted/40 focus:bg-muted/40"
          />
          <div className="-mx-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span className="inline-flex items-center">
              <ContactIcon
                href={doc.email ? `mailto:${doc.email}` : null}
                label="Email them"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
              </ContactIcon>
              <input
                type="email"
                value={doc.email ?? ''}
                onChange={(e) => set({ email: e.target.value || null })}
                maxLength={320}
                placeholder="Add an email"
                aria-label="Email"
                className={detailClass}
              />
            </span>
            <span className="inline-flex items-center">
              <ContactIcon
                href={
                  doc.phone ? `tel:${doc.phone.replaceAll(/\s/g, '')}` : null
                }
                label="Call them"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
              </ContactIcon>
              <input
                type="tel"
                value={doc.phone ?? ''}
                onChange={(e) => set({ phone: e.target.value || null })}
                maxLength={50}
                placeholder="Add a phone"
                aria-label="Phone"
                className={detailClass}
              />
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ArtistLinks values={doc} onChange={set} />
          </div>
        </div>
      </header>

      <MarkdownEditor
        label="About"
        placeholder="What they play, how to book them, what they like to sing…"
        value={doc.bio ?? ''}
        onChange={(markdown) => set({ bio: markdown || null })}
      />

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Events
        </h2>
        {events.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title="Not booked yet"
            description="Add them to an event from the event's page."
          />
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {events.map((event) => (
              <li key={event.id}>
                <Link
                  href={`/events/${event.id}`}
                  className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/50"
                >
                  <span className="w-5 text-center" aria-hidden="true">
                    {event.icon ?? '🎶'}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                    {event.name}
                  </span>
                  {event.location ? (
                    <span className="hidden truncate text-sm text-muted-foreground sm:inline">
                      {event.location}
                    </span>
                  ) : null}
                  <span className="text-sm whitespace-nowrap text-muted-foreground">
                    {event.date ? formatEventDate(event.date) : 'No date'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </form>
  )
}
