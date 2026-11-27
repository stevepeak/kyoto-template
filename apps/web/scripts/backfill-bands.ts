import { bandHandleSchema } from '@app/api'
import { findLocalD1 } from '@app/db/local-d1'
import { Database } from 'bun:sqlite'

import { suggestBandHandle } from '../lib/band-host'

// One-off for the move from user-owned to band-owned songbook rows, against
// the LOCAL shrutibook-db: every user without a band gets one (they're its
// owner), and every songbook row they own (`user_id`) moves to it
// (`band_id`). Run between the migration that adds `band_id` and the one that
// drops `user_id`. Idempotent.
//
// Run from apps/web: `bun scripts/backfill-bands.ts`.
// TODO(bands): delete once every database has run the `user_id` drop.

const SONGBOOK_TABLES = [
  'song',
  'event',
  'regular_event',
  'instrument',
  'sample',
  'custom_chord',
  'song_tag',
  'song_media',
  'artist',
  'fan',
] as const

const file = findLocalD1({
  stateDir: '../../.wrangler/state',
  wranglerConfig: '../../packages/db/wrangler.jsonc',
  databaseName: 'shrutibook-db',
  hint: 'bun run db:migrate:local',
})
const db = new Database(file)
const now = Math.floor(Date.now() / 1000)

function freeHandle(args: { name: string; email: string }): string {
  const base =
    [args.name, args.email.split('@')[0] ?? '']
      .map((from) => suggestBandHandle({ from }))
      .find((handle) => bandHandleSchema.safeParse(handle).success) ?? 'band'
  const taken = db.query<{ n: number }, [string]>(
    `select count(*) as n from band where slug = ?`,
  )
  for (let i = 0; ; i++) {
    const handle = i === 0 ? base : `${base}-${i + 1}`
    if (
      bandHandleSchema.safeParse(handle).success &&
      taken.get(handle)?.n === 0
    ) {
      return handle
    }
  }
}

db.transaction(() => {
  const users = db
    .query<{ id: string; name: string; email: string }, []>(
      `select id, name, email from user
       where id not in (select user_id from member)`,
    )
    .all()
  for (const user of users) {
    const bandId = crypto.randomUUID()
    const slug = freeHandle(user)
    db.run(
      `insert into band (id, name, slug, created_at) values (?, ?, ?, ?)`,
      [bandId, user.name, slug, now],
    )
    db.run(
      `insert into member (id, organization_id, user_id, role, created_at)
       values (?, ?, ?, 'owner', ?)`,
      [crypto.randomUUID(), bandId, user.id, now],
    )
    console.log(`${user.email} → band "${slug}"`)
  }

  // Each user's first band takes their rows.
  for (const table of SONGBOOK_TABLES) {
    const { changes } = db.run(
      `update ${table} set band_id = (
         select organization_id from member
         where member.user_id = ${table}.user_id
         order by created_at limit 1
       ) where band_id is null`,
    )
    console.log(`${table}: ${changes} rows`)
  }

  // Suggestions and subscribers had no owner; with one band they're its.
  const bands = db.query<{ id: string }, []>(`select id from band`).all()
  if (bands.length === 1 && bands[0]) {
    for (const table of ['song_suggestion', 'subscriber']) {
      db.run(`update ${table} set band_id = ? where band_id is null`, [
        bands[0].id,
      ])
    }
  }
})()

db.close()
