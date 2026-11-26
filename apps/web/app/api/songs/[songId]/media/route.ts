import { and, eq, schema } from '@app/db'

import { getDb } from '@/lib/db'
import { readSessionUser } from '@/lib/session'
import { mediaKind, songMedia } from '@/lib/song-media'

/**
 * Attaches an uploaded file (`file`) to one of the user's songs: the file
 * goes to R2, and a `song_media` row records it. Renaming goes through tRPC
 * (`songMedia.rename`); deleting is `DELETE /api/media/<r2Key>`.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ songId: string }> },
) {
  const { songId } = await params
  const db = getDb()
  const user = await readSessionUser(req, db)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const [owned] = await db
    .select({ id: schema.song.id })
    .from(schema.song)
    .where(and(eq(schema.song.id, songId), eq(schema.song.userId, user.id)))
    .limit(1)
  if (!owned) return Response.json({ error: 'Not found' }, { status: 404 })

  const upload = await songMedia.readFile(req)
  if ('error' in upload) return upload.error
  const { file } = upload
  // `readFile` only accepts types `mediaKind` knows.
  const kind = mediaKind(file.type)
  if (!kind)
    return Response.json({ error: 'Unsupported file' }, { status: 415 })

  const { key } = await songMedia.put(user.id, file)
  const id = crypto.randomUUID()
  await db.insert(schema.songMedia).values({
    id,
    userId: user.id,
    songId,
    kind,
    name: file.name.slice(0, 200) || 'Untitled',
    r2Key: key,
    contentType: file.type,
    sizeBytes: file.size,
    createdAt: new Date(),
  })
  return Response.json({ id, url: songMedia.url(key) })
}
