'use client'

import { ExternalLink, Globe } from 'lucide-react'
import { type ReactElement, useEffect, useRef, useState } from 'react'

import { useBand } from '@/components/band/use-band'
import { shareText } from '@/components/public-event/public-event-page'
import { CopyLinkButton } from '@/components/share/copy-link-button'
import { ShareLinks } from '@/components/share/share-links'
import { bandOrigin } from '@/lib/band-host'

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

const fieldClass =
  'w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none'

/**
 * The event page's "Share" menu: puts the public page live and chooses what
 * it shows. The link preview is set on the Marketing tab.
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
          <span
            className="h-2 w-2 rounded-full bg-green-500"
            aria-label="Live"
          />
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
      className="absolute top-full right-0 z-20 mt-1 flex max-h-[80vh] w-[min(22rem,calc(100vw-2rem))] flex-col gap-3 overflow-y-auto rounded-md border bg-popover p-3 text-popover-foreground shadow-md"
    >
      <ToggleSwitch
        label="Live — anyone with the link can see it"
        isOn={values.isLive}
        onChange={toggle('isLive', 'the public page')}
      />
      <div className="flex items-center gap-1">
        <input
          readOnly
          value={url}
          aria-label="Public link"
          onFocus={(e) => e.currentTarget.select()}
          className={`${fieldClass} bg-muted text-muted-foreground`}
        />
        <CopyLinkButton
          url={url}
          className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
        />
        <a
          href={values.isLive ? url : path}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open the public page"
          title="Open the public page"
          className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>
      </div>
      {values.isLive ? (
        <div className="flex justify-center">
          <ShareLinks
            networks={['facebook', 'instagram']}
            url={url}
            title={title}
            text={description ? `${title} — ${description}` : title}
          />
        </div>
      ) : (
        <p className="px-2 text-xs text-muted-foreground">
          Only you can open the link until the event is live.
        </p>
      )}

      <div className="flex flex-col border-t border-border pt-2">
        <ToggleSwitch
          label="Show the song list"
          isOn={values.showSongs}
          onChange={toggle('showSongs', 'the public song list')}
        />
        <ToggleSwitch
          label="Take RSVPs"
          isOn={values.isRsvpOpen}
          onChange={toggle('isRsvpOpen', 'RSVPs')}
        />
        <ToggleSwitch
          label="Show how many are going"
          isOn={values.showRsvpCount}
          onChange={toggle('showRsvpCount', 'the RSVP count')}
        />
      </div>

      <p className="border-t border-border px-0.5 pt-3 text-xs text-muted-foreground">
        The link preview and images to post are on the Marketing tab.
      </p>
    </div>
  )
}
