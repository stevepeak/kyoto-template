'use client'

import type { AssetCrop, AssetCrops, EventAssetKind } from '@app/db'
import { Download, ImagePlus, Undo2 } from 'lucide-react'
import { type ReactElement, useState } from 'react'

import { eventAsset, resolveAsset } from '@/lib/event-assets'
import { trpc } from '@/lib/trpc'

import { AssetCard, assetButtonClass } from './asset-card'
import { CropFrame } from './crop-frame'
import { useImageUpload } from './use-image-upload'

type EventAssetProps = {
  readonly eventId: string
  readonly kind: EventAssetKind
  /** The public page's path (`/b/<handle>/e/<id>`); its images render under it. */
  readonly pagePath: string | null
  readonly coverUrl: string | null
  readonly coverPosition: number
  readonly assetCrops: AssetCrops
  readonly initialImageUrl: string | null
  /** The link preview is set to the title card, not an image. */
  readonly isCard: boolean
  /** Unsaved edits: a download now would miss them. */
  readonly isDirty: boolean
  /** `null` goes back to the default crop. */
  readonly onCrop: (args: {
    kind: EventAssetKind
    crop: AssetCrop | null
  }) => void
}

/**
 * One of the event's marketing images: a crop of the cover, or an image of
 * its own — repositioned, replaced, and (for posts) downloaded at its size.
 */
export function EventAsset({
  eventId,
  kind,
  pagePath,
  coverUrl,
  coverPosition,
  assetCrops,
  initialImageUrl,
  isCard,
  isDirty,
  onCrop,
}: EventAssetProps): ReactElement {
  const utils = trpc.useUtils()
  const asset = eventAsset(kind)
  const image = useImageUpload({
    endpoint: `/api/events/${eventId}/assets/${kind}`,
    initialUrl: initialImageUrl,
    noun: asset.label.toLowerCase(),
    onChange: () => {
      // A new image starts from the middle, not the old one's crop.
      onCrop({ kind, crop: null })
      return Promise.all([
        utils.events.invalidate(),
        utils.publicEvents.invalidate(),
      ])
    },
  })
  // Busts the browser's cache of a rendered card each time the tab opens.
  const [version] = useState(() => Date.now())
  const resolved = resolveAsset({
    kind,
    coverUrl,
    coverPosition,
    assetCrops,
    assetImages: image.url ? { [kind]: image.url } : {},
  })
  const rendered = pagePath ? `${pagePath}/image/${kind}` : null

  const frame =
    resolved.url && !isCard ? (
      <CropFrame
        url={resolved.url}
        crop={resolved.crop}
        width={asset.width}
        height={asset.height}
        onCrop={(crop) => onCrop({ kind, crop })}
      />
    ) : rendered && asset.isDownloadable ? (
      // The title card, drawn by the server from the event's details.
      <img
        src={`${rendered}?v=${version}`}
        alt=""
        style={{ aspectRatio: `${asset.width} / ${asset.height}` }}
        className={`max-h-full max-w-full rounded-md bg-muted object-cover ${asset.width / asset.height >= 1.3 ? 'w-full' : 'h-full'}`}
      />
    ) : (
      <p className="px-4 text-center text-xs text-muted-foreground">
        No image — add a cover or upload one.
      </p>
    )

  return (
    <AssetCard
      label={asset.label}
      width={asset.width}
      height={asset.height}
      usedIn={asset.usedIn}
      actions={
        <>
          <button
            type="button"
            disabled={image.isPending}
            onClick={image.pick}
            className={assetButtonClass}
          >
            <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
            {image.isPending
              ? 'Uploading…'
              : image.url
                ? 'Replace image'
                : 'Use another image'}
          </button>
          {image.url ? (
            <button
              type="button"
              disabled={image.isPending}
              onClick={() => void image.remove()}
              className={assetButtonClass}
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              Use the cover
            </button>
          ) : null}
          {rendered && asset.isDownloadable ? (
            isDirty ? (
              <span className={assetButtonClass}>Saving…</span>
            ) : (
              <a href={`${rendered}?download`} className={assetButtonClass}>
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download
              </a>
            )
          ) : null}
        </>
      }
    >
      {frame}
    </AssetCard>
  )
}
