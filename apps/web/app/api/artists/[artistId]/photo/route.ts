import { and, type DB, eq, schema } from '@app/db'

import { artistPhotos } from '@/lib/artist-photos'
import { getDb } from '@/lib/db'
import { readSessionUser } from '@/lib/session'

type Params = { params: Promise<{ artistId: string }> }

/** The caller's artist and their current photo, or null when not theirs. */
async function ownArtist(args: { req: Request; db: DB; artistId: string }) {
  const user = await readSessionUser(args.req, args.db)
  if (!user) return null
  const [artist] = await args.db
    .select({ photoUrl: schema.artist.photoUrl })
    .from(schema.artist)
    .where(
      and(
        eq(schema.artist.id, args.artistId),
        eq(schema.artist.userId, user.id),
      ),
    )
    .limit(1)
  return artist ? { userId: user.id, photoUrl: artist.photoUrl } : null
}

/** Replaces the artist's photo: deletes the old image once the row is updated. */
async function setPhoto(args: {
  db: DB
  artistId: string
  photoUrl: string | null
  previous: string | null
}): Promise<void> {
  await args.db
    .update(schema.artist)
    .set({ photoUrl: args.photoUrl })
    .where(eq(schema.artist.id, args.artistId))
  const oldKey = artistPhotos.keyFromUrl(args.previous)
  if (oldKey) await artistPhotos.bucket().delete(oldKey)
}

/** Uploads an image (`file`) as the artist's avatar and returns its URL. */
export async function POST(req: Request, { params }: Params) {
  const { artistId } = await params
  const db = getDb()
  const artist = await ownArtist({ req, db, artistId })
  if (!artist) return Response.json({ error: 'Not found' }, { status: 404 })

  const upload = await artistPhotos.readFile(req)
  if ('error' in upload) return upload.error
  const { url } = await artistPhotos.put(artist.userId, upload.file)
  await setPhoto({ db, artistId, photoUrl: url, previous: artist.photoUrl })
  return Response.json({ url })
}

/** Removes the artist's avatar. */
export async function DELETE(req: Request, { params }: Params) {
  const { artistId } = await params
  const db = getDb()
  const artist = await ownArtist({ req, db, artistId })
  if (!artist) return Response.json({ error: 'Not found' }, { status: 404 })

  await setPhoto({ db, artistId, photoUrl: null, previous: artist.photoUrl })
  return new Response(null, { status: 204 })
}
