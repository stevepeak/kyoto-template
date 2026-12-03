import { schema } from '@app/db'
import { z } from 'zod'

import { readRequestBand } from '@/lib/band-access'
import { brandImages } from '@/lib/brand-files'
import { getDb } from '@/lib/db'

const querySchema = z.object({
  // Fonts are Google Fonts, linked rather than uploaded (`brand.addGoogleFont`).
  kind: z.enum(['logo', 'element']),
  /** The image's label; defaults to the file's name. */
  name: z.string().trim().max(100).optional(),
})

/** Adds an image (`file`) to the band's brand kit: `?kind=logo|element&name=…`. */
export async function POST(req: Request) {
  const query = querySchema.safeParse(
    Object.fromEntries(new URL(req.url).searchParams),
  )
  if (!query.success) {
    return Response.json({ error: 'Invalid request' }, { status: 400 })
  }
  const db = getDb()
  const band = await readRequestBand({ req, db })
  if (!band) return Response.json({ error: 'Not found' }, { status: 404 })

  const upload = await brandImages.readFile(req)
  if ('error' in upload) return upload.error
  const { url } = await brandImages.put(band.id, upload.file)
  const name =
    query.data.name ||
    upload.file.name.replace(/\.[^.]+$/, '').slice(0, 100) ||
    'Untitled'
  const id = crypto.randomUUID()
  await db.insert(schema.brandAsset).values({
    id,
    bandId: band.id,
    kind: query.data.kind,
    name,
    url,
    createdAt: new Date(),
  })
  return Response.json({ id, url, name })
}
