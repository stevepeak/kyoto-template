import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
} from 'drizzle-orm/sqlite-core'

import { sql } from 'drizzle-orm'

import { user } from './auth-schema'

export const SONG_TYPES = ['kirtan', 'song', 'native', 'mantra'] as const
export type SongType = (typeof SONG_TYPES)[number]

/**
 * A chord over the lyric character at index `at` (see
 * `apps/web/lib/songbook/lyrics.ts`). `step` is when it's played, in 16ths
 * from the start of the line; `null` plays it with the syllable under it.
 */
export type Chord = {
  id: string
  name: string
  at: number
  step: number | null
}

/** When the syllable starting at character `at` is sung, in 16ths from the
 * start of the line (see `apps/web/lib/songbook/rhythm.ts`). */
export type SyllableTime = { at: number; step: number }

export type LyricLine = {
  id: string
  text: string
  chords: Chord[]
  /** The label of the section this line starts, or null. */
  section: string | null
  /** How to say the line, e.g. `shi-VAH-yah`; shown under it. */
  pronunciation: string | null
  /** Where words break into syllables: the index of each later piece's first
   * letter. Spaces always break, so only breaks inside words are listed. */
  splits: number[]
  /** Syllables placed in time; the rest are spread between them. */
  timing: SyllableTime[]
}

/** A song's lyrics with chords, stored as JSON on `song.lyrics`. */
export type LyricSheet = { lines: LyricLine[] }

/** A song in a user's songbook; private unless `isPublic`. */
export const song = sqliteTable(
  'song',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    artist: text('artist'),
    /** The key the song is played in, e.g. `G` or `Am`. */
    key: text('key'),
    capo: integer('capo').notNull().default(0),
    type: text('type', { enum: SONG_TYPES }),
    youtubeUrl: text('youtube_url'),
    spotifyUrl: text('spotify_url'),
    recordingUrl: text('recording_url'),
    /** Listed on the public home page. */
    isPublic: integer('is_public', { mode: 'boolean' })
      .notNull()
      .default(false),
    /** Free-form labels, e.g. `["morning", "slow"]`. */
    tags: text('tags', { mode: 'json' })
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'`),
    /** Lyrics with chords; `null` until any are written. */
    lyrics: text('lyrics', { mode: 'json' }).$type<LyricSheet>(),
    /** Markdown: "About this song". */
    meaning: text('meaning'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [index('song_user_title_idx').on(t.userId, t.title)],
)

/** A gathering (kirtan, circle, class) with an ordered list of songs. */
export const event = sqliteTable(
  'event',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** Calendar day as `YYYY-MM-DD`; `null` when not scheduled yet. */
    date: text('date'),
    /** Free text, e.g. `7pm`. */
    time: text('time'),
    location: text('location'),
    /** Where to sign up or read more. */
    link: text('link'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [index('event_user_idx').on(t.userId)],
)

/** The songs chosen for an event, in playing order. */
export const eventSong = sqliteTable(
  'event_song',
  {
    eventId: text('event_id')
      .notNull()
      .references(() => event.id, { onDelete: 'cascade' }),
    songId: text('song_id')
      .notNull()
      .references(() => song.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
  },
  (t) => [primaryKey({ columns: [t.eventId, t.songId] })],
)

/** A standing weekly gathering shown on the public home page. */
export const regularEvent = sqliteTable(
  'regular_event',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** Free text, e.g. `Wed 7pm`. */
    schedule: text('schedule').notNull(),
    location: text('location'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [index('regular_event_user_idx').on(t.userId)],
)

/** A visitor's song idea, sent from the public home page. */
export const songSuggestion = sqliteTable('song_suggestion', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  /** YouTube or Spotify. */
  link: text('link'),
  notes: text('notes'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
})

/** Someone who joined the mailing list from the public home page. */
export const subscriber = sqliteTable('subscriber', {
  id: text('id').primaryKey(),
  name: text('name'),
  email: text('email').notNull().unique(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
})
