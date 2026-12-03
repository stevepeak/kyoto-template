'use client'

import {
  CalendarCheck,
  Globe,
  ListMusic,
  Lock,
  type LucideIcon,
  Radio,
  Rocket,
  Users,
} from 'lucide-react'
import { type ReactElement, useEffect, useRef, useState } from 'react'

import { useBand } from '@/components/band/use-band'
import { shareText } from '@/components/public-event/public-event-page'
import { ShareLinks } from '@/components/share/share-links'
import { bandOrigin } from '@/lib/band-host'

import { ShareLinkField } from './share-link-field'
import { ToggleSwitch } from './toggle-switch'
import type { EventDoc } from './use-event-autosave'

type ShareFields = Pick<
  EventDoc,
  | 'name'
  | 'date'
  | 'time'
  | 'location'
  | 'isLive'
  | 'showSongs'
  | 'isRsvpOpen'
  | 'showRsvpCount'
  | 'shareTitle'
  | 'shareDescription'
>

type EventShareMenuProps = {
  readonly eventId: string
  readonly values: ShareFields
  /** `label` names the edit in the page's change list; `group` merges
   * keystrokes into one undo step. */
  readonly onChange: (
    patch: Partial<EventDoc>,
    options: { label: string; group?: string },
  ) => void
}

/**
 * The event page's "Share" menu: puts the public page live and chooses what
 * it shows.
 */
export function EventShareMenu({
  eventId,
  values,
  onChange,
}: EventShareMenuProps): ReactElement {
  const ref = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (
        e instanceof KeyboardEvent
          ? e.key === 'Escape'
          : !(e.target instanceof Node && ref.current?.contains(e.target))
      ) {
        setIsOpen(false)
      }
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [isOpen])

  const toggle = (field: keyof ShareFields, label: string) => {
    return (isOn: boolean) => {
      onChange(
        { [field]: isOn },
        { label: `${isOn ? 'Turned on' : 'Turned off'} ${label}` },
      )
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <Globe className="h-4 w-4" aria-hidden="true" />
        Share
        {values.isLive ? (
          <span className="relative flex h-2 w-2" aria-label="Live">
            <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500/60 [animation-duration:2s]" />
            <span className="relative h-2 w-2 rounded-full bg-emerald-500" />
          </span>
        ) : null}
      </button>
      {isOpen ? (
        <ShareMenuPanel
          eventId={eventId}
          values={values}
          onChange={onChange}
          toggle={toggle}
        />
      ) : null}
    </div>
  )
}

function ShareMenuPanel({
  eventId,
  values,
  toggle,
}: EventShareMenuProps & {
  readonly toggle: (
    field: keyof ShareFields,
    label: string,
  ) => (isOn: boolean) => void
}): ReactElement {
  const band = useBand()
  // Only rendered after a click, so `window` is there.
  const site = band
    ? bandOrigin({ handle: band.slug, appUrl: window.location.origin })
    : window.location.origin
  const url = `${site}/e/${eventId}`
  // A draft opens on the app's host, where the session lets members see it.
  const path = band ? `/b/${band.slug}/e/${eventId}` : url
  const title = values.shareTitle ?? values.name
  const description = values.shareDescription ?? shareText(values)

  return (
    <div
      role="dialog"
      aria-label="Share"
      className="absolute top-full right-0 z-20 mt-1 flex max-h-[80vh] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-y-auto rounded-xl border bg-popover text-popover-foreground shadow-lg"
    >
      <div
        className={`flex flex-col gap-3 p-4 transition-colors duration-500 ${
          values.isLive
            ? 'bg-linear-to-br from-emerald-500/15 via-emerald-500/5 to-transparent'
            : 'bg-muted/50'
        }`}
      >
        <div className="flex items-center gap-3">
          <span
            className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors duration-500 ${
              values.isLive
                ? 'bg-emerald-500 text-white'
                : 'border border-border bg-background text-muted-foreground'
            }`}
          >
            {values.isLive ? (
              <span
                aria-hidden="true"
                className="absolute inset-0 animate-ping rounded-full bg-emerald-500/40 [animation-duration:2s]"
              />
            ) : null}
            {values.isLive ? (
              <Radio className="relative h-5 w-5" aria-hidden="true" />
            ) : (
              <Lock className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground">
              {values.isLive ? 'Live' : 'Draft'}
            </p>
            <p className="text-xs text-muted-foreground">
              {values.isLive
                ? 'Anyone with the link can see it.'
                : 'Only your band can open the link.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => toggle('isLive', 'the public page')(!values.isLive)}
            className={
              values.isLive
                ? 'rounded-md px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-background hover:text-foreground'
                : 'inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover'
            }
          >
            {values.isLive ? (
              'Unpublish'
            ) : (
              <>
                <Rocket className="h-4 w-4" aria-hidden="true" />
                Go live
              </>
            )}
          </button>
        </div>

        <ShareLinkField url={url} openHref={values.isLive ? url : path} />
      </div>

      <section className="flex flex-col gap-2 border-t border-border p-4">
        <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Link preview
        </h3>
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          {band ? (
            <img
              src={`/b/${band.slug}/e/${eventId}/image/preview`}
              alt=""
              className="aspect-[1.91/1] w-full bg-muted object-cover"
            />
          ) : null}
          <div className="flex flex-col gap-0.5 px-3 py-2">
            <p className="truncate text-[11px] text-muted-foreground uppercase">
              {new URL(url).host}
            </p>
            <p className="truncate text-sm font-medium text-foreground">
              {title.trim() || 'Untitled event'}
            </p>
            {description ? (
              <p className="line-clamp-2 text-xs text-muted-foreground">
                {description}
              </p>
            ) : null}
          </div>
        </div>
        {values.isLive ? (
          <div className="flex justify-center pt-1">
            <ShareLinks
              networks={['facebook', 'instagram']}
              url={url}
              title={title}
              text={description ? `${title} — ${description}` : title}
            />
          </div>
        ) : null}
      </section>

      <section className="flex flex-col border-t border-border p-2">
        <h3 className="px-2 pt-2 pb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
          On the public page
        </h3>
        <ToggleSwitch
          label={<OptionLabel icon={ListMusic} text="Show the song list" />}
          isOn={values.showSongs}
          onChange={toggle('showSongs', 'the public song list')}
        />
        <ToggleSwitch
          label={<OptionLabel icon={CalendarCheck} text="Take RSVPs" />}
          isOn={values.isRsvpOpen}
          onChange={toggle('isRsvpOpen', 'RSVPs')}
        />
        <ToggleSwitch
          label={<OptionLabel icon={Users} text="Show how many are going" />}
          isOn={values.showRsvpCount}
          onChange={toggle('showRsvpCount', 'the RSVP count')}
        />
      </section>
    </div>
  )
}

/** A share option's icon and name. */
function OptionLabel({
  icon: Icon,
  text,
}: {
  readonly icon: LucideIcon
  readonly text: string
}): ReactElement {
  return (
    <span className="inline-flex items-center gap-2">
      <Icon className="h-4 w-4" aria-hidden="true" />
      {text}
    </span>
  )
}
