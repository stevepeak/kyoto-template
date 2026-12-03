import { and, eq, schema } from '@app/db'

import { readRequestBand } from '@/lib/band-access'
import { brandImages } from '@/lib/brand-files'
import { getDb } from '@/lib/db'

/** Removes an entry from the band's brand kit, and its image from R2. */
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ assetId: string }> },
) {
  const { assetId } = await params
  const db = getDb()
  const band = await readRequestBand({ req, db })
  if (!band) return Response.json({ error: 'Not found' }, { status: 404 })

  const [asset] = await db
    .delete(schema.brandAsset)
    .where(
      and(
        eq(schema.brandAsset.id, assetId),
        eq(schema.brandAsset.bandId, band.id),
      ),
    )
    .returning({ url: schema.brandAsset.url })
  if (!asset) return Response.json({ error: 'Not found' }, { status: 404 })
  // A font is linked from Google, so has no key.
  const key = brandImages.keyFromUrl(asset.url)
  if (key) await brandImages.bucket().delete(key)
  return new Response(null, { status: 204 })
}
