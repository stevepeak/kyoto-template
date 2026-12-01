import { and, type DB, eq, schema } from '@app/db'
import { z } from 'zod'

import { readRequestBand } from '@/lib/band-access'
import { getDb } from '@/lib/db'
import { eventCovers } from '@/lib/event-covers'

type Params = { params: Promise<{ eventId: string; kind: string }> }

const kindSchema = z.enum(schema.EVENT_ASSET_KINDS)

/**
 * The caller's band's event, the asset kind and its current image — or null
 * when the event isn't theirs or the kind isn't one.
 */
async function ownAsset(
  args: { req: Request; db: DB } & Awaited<Params['params']>,
) {
  const kind = kindSchema.safeParse(args.kind)
  if (!kind.success) return null
  const band = await readRequestBand(args)
  if (!band) return null
  const [event] = await args.db
    .select({ id: schema.event.id })
    .from(schema.event)
    .where(
      and(eq(schema.event.id, args.eventId), eq(schema.event.bandId, band.id)),
    )
    .limit(1)
  if (!event) return null
  const [image] = await args.db
    .select({ url: schema.eventAssetImage.url })
    .from(schema.eventAssetImage)
    .where(
      and(
        eq(schema.eventAssetImage.eventId, args.eventId),
        eq(schema.eventAssetImage.kind, kind.data),
      ),
    )
    .limit(1)
  return { bandId: band.id, kind: kind.data, previous: image?.url ?? null }
}

/** Deletes the replaced image from R2, once the row no longer points at it. */
async function deletePrevious(previous: string | null): Promise<void> {
  const key = eventCovers.keyFromUrl(previous)
  if (key) await eventCovers.bucket().delete(key)
}

/** Uploads an image (`file`) for one of the event's assets, in place of the cover. */
export async function POST(req: Request, { params }: Params) {
  const db = getDb()
  const { eventId, kind } = await params
  const asset = await ownAsset({ req, db, eventId, kind })
  if (!asset) return Response.json({ error: 'Not found' }, { status: 404 })

  const upload = await eventCovers.readFile(req)
  if ('error' in upload) return upload.error
  const { url } = await eventCovers.put(asset.bandId, upload.file)
  await db
    .insert(schema.eventAssetImage)
    .values({ eventId, kind: asset.kind, url })
    .onConflictDoUpdate({
      target: [schema.eventAssetImage.eventId, schema.eventAssetImage.kind],
      set: { url },
    })
  await deletePrevious(asset.previous)
  return Response.json({ url })
}

/** Removes the asset's own image; it goes back to a crop of the cover. */
export async function DELETE(req: Request, { params }: Params) {
  const db = getDb()
  const { eventId, kind } = await params
  const asset = await ownAsset({ req, db, eventId, kind })
  if (!asset) return Response.json({ error: 'Not found' }, { status: 404 })

  await db
    .delete(schema.eventAssetImage)
    .where(
      and(
        eq(schema.eventAssetImage.eventId, eventId),
        eq(schema.eventAssetImage.kind, asset.kind),
      ),
    )
  await deletePrevious(asset.previous)
  return new Response(null, { status: 204 })
}
