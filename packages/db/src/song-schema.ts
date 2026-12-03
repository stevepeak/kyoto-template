import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core'

import { sql } from 'drizzle-orm'

import { band } from './auth-schema'

export const SONG_TYPES = ['kirtan', 'song', 'native', 'mantra'] as const
export type SongType = (typeof SONG_TYPES)[number]

/**
 * A chord drawn over the lyric character at index `at` (the Chords view
 * places it there), and played at `step`, in 16ths from the start of the line
 * (the Beats view times it). The two are set apart: moving one leaves the
 * other.
 */
export type Chord = {
  id: string
  name: string
  at: number
  step: number
}

/** When the syllable starting at character `at` is sung, in 16ths from the
 * start of the line (see `apps/web/lib/songbook/rhythm.ts`). */
export type SyllableTime = { at: number; step: number }

export const STROKE_DIRECTIONS = ['down', 'up'] as const
export type StrokeDirection = (typeof STROKE_DIRECTIONS)[number]

/** A strum of the guitar at `step`, in 16ths from the start of the line. */
export type Stroke = { step: number; direction: StrokeDirection }

export type LyricLine = {
  id: string
  text: string
  chords: Chord[]
  /** The label of the section this line starts, or null. */
  section: string | null
  /** How to say the line, e.g. `shi-VAH-yah`; shown under it. */
  pronunciation: string | null
  /** Other words sung to this line (e.g. the next verse's), shown under it.
   * Markdown, one paragraph. */
  alt: string | null
  /** A performance direction shown to the right of the line, e.g.
   * `x2 w/ Em Am` or `hold / breath`. */
  note: string | null
  /** Where words break into syllables: the index of each later piece's first
   * letter. Spaces always break, so only breaks inside words are listed. */
  splits: number[]
  /** Syllables placed in time; the rest are spread between them. */
  timing: SyllableTime[]
  /** Strums, one per step at most, sorted by step. Not anchored to the text,
   * so they stay put as the words are edited. */
  strokes: Stroke[]
  /** How many bars the line lasts, each of the song's `beatsPerBar`. */
  bars: number
}

/** A song's lyrics with chords, stored as JSON on `song.lyrics`. */
export type LyricSheet = { lines: LyricLine[] }

/**
 * Where each chord is played on the piano, by chord name (as
 * `normalizeChord` spells it): the MIDI notes low to high, e.g.
 * `{ "F": [57, 60, 65] }` is A3 C4 F4. The notes say both where on the
 * keyboard and the inversion (the lowest note); a chord without one uses the
 * suggested voicing (`apps/web/lib/songbook/piano.ts`).
 */
export type PianoVoicings = Record<string, number[]>

/** A song in a band's songbook; private unless `isPublic`. */
export const song = sqliteTable(
  'song',
  {
    id: text('id').primaryKey(),
    bandId: text('band_id')
      .notNull()
      .references(() => band.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    artist: text('artist'),
    /** The key the song is played in, e.g. `G` or `Am`. */
    key: text('key'),
    /** The capo fret; 0 when the user chose none, `null` when never picked
     * (the app then suggests one from the chords). */
    capo: integer('capo'),
    /** Tempo in beats per minute, for the metronome; `null` until set. */
    bpm: integer('bpm'),
    /** The time signature: quarter-note beats in a bar, e.g. 3 for 3/4. */
    beatsPerBar: integer('beats_per_bar').notNull().default(4),
    /** How many bars each row of the Beats view shows. */
    barsPerRow: integer('bars_per_row').notNull().default(2),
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
    /** Piano voicings the user chose; the rest are suggested. */
    pianoVoicings: text('piano_voicings', { mode: 'json' })
      .$type<PianoVoicings>()
      .notNull()
      .default(sql`'{}'`),
    /** Markdown: "About this song". */
    meaning: text('meaning'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [index('song_band_title_idx').on(t.bandId, t.title)],
)

export const SHARE_IMAGES = ['cover', 'card'] as const
export type ShareImage = (typeof SHARE_IMAGES)[number]

/**
 * The event's images besides its banner (the cover): the link preview, the
 * printed sheet's header, and posts to download for Instagram.
 */
export const EVENT_ASSET_KINDS = [
  'preview',
  'print',
  'square',
  'story',
] as const
export type EventAssetKind = (typeof EVENT_ASSET_KINDS)[number]

/** Which part of an image shows when cropped: % from its left and top. */
export type AssetCrop = { x: number; y: number }
export type AssetCrops = Partial<Record<EventAssetKind, AssetCrop>>

/** A gathering (kirtan, circle, class) with an ordered list of songs. */
export const event = sqliteTable(
  'event',
  {
    id: text('id').primaryKey(),
    bandId: text('band_id')
      .notNull()
      .references(() => band.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** An emoji shown before the name, as on a Notion page. */
    icon: text('icon'),
    /** The banner image's URL (`/api/event-covers/…`), set by its upload route. */
    coverUrl: text('cover_url'),
    /** Which part of the cover shows when cropped: % from its top (0–100). */
    coverPosition: integer('cover_position').notNull().default(50),
    /** Each asset's crop of its image; a missing one follows the cover's. */
    assetCrops: text('asset_crops', { mode: 'json' })
      .$type<AssetCrops>()
      .notNull()
      .default(sql`'{}'`),
    /** What the event is about, as Markdown. */
    description: text('description'),
    /** Calendar day as `YYYY-MM-DD`; `null` when not scheduled yet. */
    date: text('date'),
    /** Free text, e.g. `7pm`. */
    time: text('time'),
    location: text('location'),
    /** Where to sign up or read more. */
    link: text('link'),
    /** Directions to the venue. */
    mapsUrl: text('maps_url'),
    /** A recording or livestream. */
    youtubeUrl: text('youtube_url'),
    /** Where to send a donation, e.g. `https://venmo.com/u/…`. */
    venmoUrl: text('venmo_url'),
    // Shown on each link's pill instead of the bare logo; `null` shows none.
    linkTitle: text('link_title'),
    mapsTitle: text('maps_title'),
    youtubeTitle: text('youtube_title'),
    venmoTitle: text('venmo_title'),
    /** Anyone with the link can see the public page (`/e/<id>`). */
    isLive: integer('is_live', { mode: 'boolean' }).notNull().default(false),
    /** The public page lists the songs, in playing order. */
    showSongs: integer('show_songs', { mode: 'boolean' })
      .notNull()
      .default(false),
    /** Visitors can RSVP from the public page, joining the band's fans. */
    isRsvpOpen: integer('is_rsvp_open', { mode: 'boolean' })
      .notNull()
      .default(true),
    /** The public page says how many have RSVP'd. */
    showRsvpCount: integer('show_rsvp_count', { mode: 'boolean' })
      .notNull()
      .default(false),
    // Link previews (og/twitter tags); `null` falls back to the name and
    // description.
    shareTitle: text('share_title'),
    shareDescription: text('share_description'),
    /** The link-preview image: the cover, or a card drawn from the details. */
    shareImage: text('share_image', { enum: SHARE_IMAGES })
      .notNull()
      .default('cover'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [index('event_band_idx').on(t.bandId)],
)

/** A fan who said they're coming to an event, from its public page. */
export const eventRsvp = sqliteTable(
  'event_rsvp',
  {
    eventId: text('event_id')
      .notNull()
      .references(() => event.id, { onDelete: 'cascade' }),
    fanId: text('fan_id')
      .notNull()
      .references(() => fan.id, { onDelete: 'cascade' }),
    /** How many are coming, counting the fan. */
    guests: integer('guests').notNull().default(1),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.eventId, t.fanId] }),
    index('event_rsvp_fan_idx').on(t.fanId),
  ],
)

/** An asset's own image, uploaded in place of a crop of the event's cover. */
export const eventAssetImage = sqliteTable(
  'event_asset_image',
  {
    eventId: text('event_id')
      .notNull()
      .references(() => event.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: EVENT_ASSET_KINDS }).notNull(),
    /** `/api/event-covers/…`, set by `/api/events/<id>/assets/<kind>`. */
    url: text('url').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.eventId, t.kind] }),
    index('event_asset_image_url_idx').on(t.url),
  ],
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
    /** Reminder for this song at this event, e.g. "start slow, Ada leads". */
    note: text('note'),
  },
  (t) => [primaryKey({ columns: [t.eventId, t.songId] })],
)

/** The band's internal checklist for getting an event ready, in order. */
export const eventTodo = sqliteTable(
  'event_todo',
  {
    id: text('id').primaryKey(),
    eventId: text('event_id')
      .notNull()
      .references(() => event.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    isDone: integer('is_done', { mode: 'boolean' }).notNull().default(false),
    position: integer('position').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [index('event_todo_event_idx').on(t.eventId, t.position)],
)

/** A standing weekly gathering shown on the public home page. */
export const regularEvent = sqliteTable(
  'regular_event',
  {
    id: text('id').primaryKey(),
    bandId: text('band_id')
      .notNull()
      .references(() => band.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** Free text, e.g. `Wed 7pm`. */
    schedule: text('schedule').notNull(),
    location: text('location'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [index('regular_event_band_idx').on(t.bandId)],
)

/** A visitor's song idea, sent from a band's public home page. */
export const songSuggestion = sqliteTable('song_suggestion', {
  id: text('id').primaryKey(),
  bandId: text('band_id')
    .notNull()
    .references(() => band.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  /** YouTube or Spotify. */
  link: text('link'),
  notes: text('notes'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
})

/** Someone who joined a band's mailing list from its public home page. */
export const subscriber = sqliteTable(
  'subscriber',
  {
    id: text('id').primaryKey(),
    bandId: text('band_id')
      .notNull()
      .references(() => band.id, { onDelete: 'cascade' }),
    name: text('name'),
    email: text('email').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [uniqueIndex('subscriber_band_email_uniq').on(t.bandId, t.email)],
)

/** A sound source samples are grouped under, e.g. "Harmonium" or "Guitar". */
export const instrument = sqliteTable(
  'instrument',
  {
    id: text('id').primaryKey(),
    bandId: text('band_id')
      .notNull()
      .references(() => band.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** The key it's tuned to, for fixed-pitch instruments like a flute or
     * hang drum, e.g. `D minor`; `null` when it plays in any key. */
    key: text('key'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [index('instrument_band_idx').on(t.bandId)],
)

export const SAMPLE_KINDS = ['note', 'chord', 'riff'] as const
export type SampleKind = (typeof SAMPLE_KINDS)[number]

/**
 * A recorded sound on an instrument, stored as WAV in the SAMPLES R2 bucket
 * under `<bandId>/<uuid>` (`r2Key`; older rows: `<userId>/…`). Its `kind` says what it is:
 * - `note`: one pitch (`note`, e.g. `C4`), repitched across the keyboard by
 *   `Tone.Sampler`; `name` is the pitch.
 * - `chord`: one chord (`chord`, e.g. `Am`); `name` is the chord.
 * - `riff`: a phrase, known by its `name`.
 */
export const sample = sqliteTable(
  'sample',
  {
    id: text('id').primaryKey(),
    bandId: text('band_id')
      .notNull()
      .references(() => band.id, { onDelete: 'cascade' }),
    instrumentId: text('instrument_id')
      .notNull()
      .references(() => instrument.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: SAMPLE_KINDS }).notNull().default('riff'),
    name: text('name').notNull(),
    r2Key: text('r2_key').notNull(),
    durationMs: integer('duration_ms').notNull(),
    /** Set only for a `note`. */
    note: text('note'),
    /** Set only for a `chord`. */
    chord: text('chord'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [
    index('sample_band_idx').on(t.bandId),
    index('sample_instrument_idx').on(t.instrumentId),
  ],
)

/**
 * A chord a band added beyond the standard catalog
 * (`apps/web/lib/songbook/chord-catalog.ts`), e.g. `D/F#` or `Gsus2/B`.
 * Names are stored as `normalizeChord` spells them, so lookups match.
 */
export const customChord = sqliteTable(
  'custom_chord',
  {
    id: text('id').primaryKey(),
    bandId: text('band_id')
      .notNull()
      .references(() => band.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [uniqueIndex('custom_chord_band_name_idx').on(t.bandId, t.name)],
)

export const TAG_COLORS = [
  'gray',
  'red',
  'orange',
  'amber',
  'green',
  'teal',
  'blue',
  'indigo',
  'purple',
  'pink',
] as const
export type TagColor = (typeof TAG_COLORS)[number]

export const TAG_ICONS = [
  'tag',
  'music',
  'heart',
  'star',
  'sun',
  'moon',
  'sunrise',
  'sunset',
  'flame',
  'leaf',
  'flower',
  'mountain',
  'waves',
  'bird',
  'feather',
  'sparkles',
  'drum',
  'guitar',
  'mic',
  'bell',
  'users',
  'baby',
  'infinity',
  'zap',
] as const
export type TagIcon = (typeof TAG_ICONS)[number]

/**
 * A tag a band has saved, applied to songs by name (`song.tags`). Songs
 * saved with a new tag add it here; renaming or deleting one updates songs.
 */
export const songTag = sqliteTable(
  'song_tag',
  {
    id: text('id').primaryKey(),
    bandId: text('band_id')
      .notNull()
      .references(() => band.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    color: text('color', { enum: TAG_COLORS }).notNull().default('gray'),
    icon: text('icon', { enum: TAG_ICONS }).notNull().default('tag'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [uniqueIndex('song_tag_band_name_idx').on(t.bandId, t.name)],
)

export const SONG_MEDIA_KINDS = ['audio', 'video', 'image'] as const
export type SongMediaKind = (typeof SONG_MEDIA_KINDS)[number]

/**
 * A file attached to a song — a recording, a video, a photo of a chord
 * sheet. Stored in the MEDIA R2 bucket under `<bandId>/<uuid>` (`r2Key`; older rows `<userId>/…`) and
 * served to its owner by `/api/media/<r2Key>`. `name` starts as the uploaded
 * file's name and can be renamed.
 */
export const songMedia = sqliteTable(
  'song_media',
  {
    id: text('id').primaryKey(),
    bandId: text('band_id')
      .notNull()
      .references(() => band.id, { onDelete: 'cascade' }),
    songId: text('song_id')
      .notNull()
      .references(() => song.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: SONG_MEDIA_KINDS }).notNull(),
    name: text('name').notNull(),
    r2Key: text('r2_key').notNull(),
    contentType: text('content_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [index('song_media_song_idx').on(t.songId, t.createdAt)],
)

/** A musician in the band's contacts, who can be booked for events. */
export const artist = sqliteTable(
  'artist',
  {
    id: text('id').primaryKey(),
    bandId: text('band_id')
      .notNull()
      .references(() => band.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** The avatar's URL (`/api/artist-photos/…`), set by its upload route. */
    photoUrl: text('photo_url'),
    /** About them, as Markdown — what they play, how they like to work. */
    bio: text('bio'),
    email: text('email'),
    phone: text('phone'),
    instagramUrl: text('instagram_url'),
    facebookUrl: text('facebook_url'),
    youtubeUrl: text('youtube_url'),
    spotifyUrl: text('spotify_url'),
    websiteUrl: text('website_url'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [index('artist_band_name_idx').on(t.bandId, t.name)],
)

/** The artists playing an event, in billing order; also their past events. */
export const eventArtist = sqliteTable(
  'event_artist',
  {
    eventId: text('event_id')
      .notNull()
      .references(() => event.id, { onDelete: 'cascade' }),
    artistId: text('artist_id')
      .notNull()
      .references(() => artist.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.eventId, t.artistId] }),
    index('event_artist_artist_idx').on(t.artistId),
  ],
)

/** Someone to tell about new events — the band's distribution list. */
export const fan = sqliteTable(
  'fan',
  {
    id: text('id').primaryKey(),
    bandId: text('band_id')
      .notNull()
      .references(() => band.id, { onDelete: 'cascade' }),
    name: text('name'),
    email: text('email'),
    phone: text('phone'),
    /** About them, as Markdown — where you met, what they like. */
    notes: text('notes'),
    instagramUrl: text('instagram_url'),
    facebookUrl: text('facebook_url'),
    /** Any other link, e.g. their website, with an optional title. */
    linkUrl: text('link_url'),
    linkTitle: text('link_title'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [index('fan_band_created_idx').on(t.bandId, t.createdAt)],
)
