'use client'

import type { EventAssetKind } from '@app/db'
import { ImagePlus, Trash2 } from 'lucide-react'
import type { ReactElement } from 'react'

import { useBand } from '@/components/band/use-band'
import { shareText } from '@/components/public-event/public-event-page'
import { BANNER, EVENT_ASSETS, eventAsset } from '@/lib/event-assets'

import { AssetCard, assetButtonClass } from './asset-card'
import { CropFrame } from './crop-frame'
import { EventAsset } from './event-asset'
import type { EventDoc } from './use-event-autosave'
import type { ChangeOptions } from './use-undo-history'

// The server's limits (`packages/api/src/events.ts`).
const SHARE_TITLE_MAX = 100
const SHARE_DESCRIPTION_MAX = 300

const fieldClass =
  'w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none'

type EventMarketingProps = {
  readonly eventId: string
  readonly doc: EventDoc
  /** The event's cover, uploaded from the top of the page too. */
  readonly cover: {
    readonly url: string | null
    readonly isPending: boolean
    readonly pick: () => void
    readonly remove: () => Promise<void>
  }
  readonly initialAssetImages: Partial<Record<EventAssetKind, string>>
  readonly isDirty: boolean
  readonly onChange: (patch: Partial<EventDoc>, options: ChangeOptions) => void
}

/**
 * The event's Marketing tab: every image made for sharing it — the page
 * banner, the link preview, posts to download, the printed header — at its
 * size, each cropped or replaced on its own; and the link preview's words.
 */
export function EventMarketing({
  eventId,
  doc,
  cover,
  initialAssetImages,
  isDirty,
  onChange,
}: EventMarketingProps): ReactElement {
  const band = useBand()
  const pagePath = band ? `/b/${band.slug}/e/${eventId}` : null
  const autoDescription = shareText(doc)

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium text-foreground">Link preview</h2>
        <p className="text-xs text-muted-foreground">
          The words shown under the image when the event’s link is shared.
        </p>
        <input
          value={doc.shareTitle ?? ''}
          onChange={(e) => {
            onChange(
              { shareTitle: e.target.value || null },
              { label: 'Edited the share title', group: 'shareTitle' },
            )
          }}
          maxLength={SHARE_TITLE_MAX}
          placeholder={doc.name || 'Title'}
          aria-label="Share title"
          className={fieldClass}
        />
        <textarea
          value={doc.shareDescription ?? ''}
          onChange={(e) => {
            onChange(
              { shareDescription: e.target.value || null },
              {
                label: 'Edited the share description',
                group: 'shareDescription',
              },
            )
          }}
          maxLength={SHARE_DESCRIPTION_MAX}
          rows={2}
          placeholder={autoDescription || 'Description'}
          aria-label="Share description"
          className={`${fieldClass} resize-none`}
        />
        <div
          role="radiogroup"
          aria-label="Preview image"
          className="grid grid-cols-2 gap-1 rounded-md bg-muted p-1 text-sm sm:w-80"
        >
          {(
            [
              { value: 'cover', label: 'Image' },
              { value: 'card', label: 'Title card' },
            ] as const
          ).map((option) => {
            const isPicked = doc.shareImage === option.value
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={isPicked}
                onClick={() => {
                  onChange(
                    { shareImage: option.value },
                    {
                      label: `Set the preview image to the ${option.label.toLowerCase()}`,
                    },
                  )
                }}
                className={`rounded px-2 py-1 ${
                  isPicked
                    ? 'bg-background font-medium text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {option.label}
              </button>
            )
          })}
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        <AssetCard
          label={BANNER.label}
          width={BANNER.width}
          height={BANNER.height}
          usedIn={BANNER.usedIn}
          actions={
            <>
              <button
                type="button"
                disabled={cover.isPending}
                onClick={cover.pick}
                className={assetButtonClass}
              >
                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                {cover.isPending
                  ? 'Uploading…'
                  : cover.url
                    ? 'Change cover'
                    : 'Add cover'}
              </button>
              {cover.url ? (
                <button
                  type="button"
                  disabled={cover.isPending}
                  onClick={() => void cover.remove()}
                  className={assetButtonClass}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Remove
                </button>
              ) : null}
            </>
          }
        >
          {cover.url ? (
            <CropFrame
              url={cover.url}
              crop={{ x: 50, y: doc.coverPosition }}
              width={BANNER.width}
              height={BANNER.height}
              isVerticalOnly
              onCrop={({ y }) => {
                onChange(
                  { coverPosition: y },
                  { label: 'Repositioned the cover' },
                )
              }}
            />
          ) : (
            <p className="px-4 text-center text-xs text-muted-foreground">
              No cover. The other images crop it unless they have their own.
            </p>
          )}
        </AssetCard>

        {EVENT_ASSETS.map((asset) => (
          <EventAsset
            key={asset.kind}
            eventId={eventId}
            kind={asset.kind}
            pagePath={pagePath}
            coverUrl={cover.url}
            coverPosition={doc.coverPosition}
            assetCrops={doc.assetCrops}
            initialImageUrl={initialAssetImages[asset.kind] ?? null}
            isCard={asset.kind === 'preview' && doc.shareImage === 'card'}
            isDirty={isDirty}
            onCrop={({ kind, crop }) => {
              const { [kind]: previous, ...rest } = doc.assetCrops
              if (!crop && !previous) return
              const label = eventAsset(kind).label.toLowerCase()
              onChange(
                { assetCrops: crop ? { ...rest, [kind]: crop } : rest },
                {
                  label: crop
                    ? `Repositioned the ${label}`
                    : `Reset the ${label} crop`,
                },
              )
            }}
          />
        ))}
      </div>
    </div>
  )
}
