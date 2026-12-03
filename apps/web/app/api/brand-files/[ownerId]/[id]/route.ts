import { eq, schema } from '@app/db'

import { requestIsBandMember } from '@/lib/band-access'
import { verifyBrandFileToken } from '@/lib/brand-file-token'
import { brandImages } from '@/lib/brand-files'
import { getDb } from '@/lib/db'

/**
 * Serves a brand-kit image (logo, design element) to its band's members, or
 * to anyone holding a signed link from the app MCP's `get_brand_kit`.
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ ownerId: string; id: string }> },
) {
  const { ownerId, id } = await params
  const key = `${ownerId}/${id}`
  const token = new URL(req.url).searchParams.get('token')
  const hasLink = token ? await verifyBrandFileToken({ token, key }) : false
  if (!hasLink) {
    const db = getDb()
    const [asset] = await db
      .select({ bandId: schema.brandAsset.bandId })
      .from(schema.brandAsset)
      .where(eq(schema.brandAsset.url, `/api/brand-files/${key}`))
      .limit(1)
    if (
      !asset ||
      !(await requestIsBandMember({ req, db, bandId: asset.bandId }))
    ) {
      return new Response('Not found', { status: 404 })
    }
  }
  const response = await brandImages.serve(key)
  response.headers.set('Cache-Control', 'private, max-age=31536000, immutable')
  return response
}
