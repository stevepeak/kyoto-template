import {
  artistFields,
  artistPatchFields,
  createCaller,
  eventFields,
  eventPatchFields,
  fanFields,
  fanPatchFields,
  MAX_EVENT_ARTISTS,
  MAX_EVENT_SONGS,
  sampleLabelSchema,
  type SessionUser,
  songFields,
  songPatchFields,
} from '@app/api'
import { and, eq, schema } from '@app/db'
import { requireMcpAuth } from '@better-auth/mcp'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import { z } from 'zod'

import { getAuth } from './auth'
import { bandOrigin } from './band-host'
import { PRODUCT_NAME } from './brand'
import { BRAND_FILE_TTL_MS, signBrandFileToken } from './brand-file-token'
import { brandImages } from './brand-files'
import { getDb } from './db'
import {
  APP_MCP_PATH,
  APP_MCP_SCOPE,
  grantedScopes,
  resourceUrl,
} from './mcp-resources'
import {
  type SampleUpload,
  SAMPLE_UPLOAD_TTL_MS,
  signSampleUploadToken,
} from './sample-upload-token'
import { samples } from './samples'
import { SKILLS } from './skills/skills'
import { captureServerEvent } from './server-analytics'
import { isCatalogChord, spellChord } from './songbook/chord-catalog'
import {
  chordProToSheet,
  type ChordProResult,
  sheetToChordPro,
} from './songbook/chordpro'
import { parseChord, sheetChords } from './songbook/chords'
import { detectKey } from './songbook/key'
import type { LyricSheet } from './songbook/lyrics'
import { DEFAULT_BEATS_PER_BAR } from './songbook/rhythm'
import { getWorkflowsClient } from './workflows'

type Caller = ReturnType<typeof createCaller>

type AccessTokenClaims = {
  sub?: unknown
  azp?: unknown
  scope?: unknown
  scp?: unknown
}

const INSTRUCTIONS = `Tools for ${PRODUCT_NAME}, a songbook for kirtan and song circles, acting as the signed-in user in their band — songs, events, artists and fans belong to the band, shared by its members. Call whoami first to learn who and which band that is. Every tool takes an "intent" argument: say in one sentence why you are calling it.

Songs: list_songs finds one, get_song reads it, update_song changes only the fields you pass. Lyrics are ChordPro-style text — "[G]Om namah [C]shivaya", "{section: Chorus}" on its own line before the line it starts, "{pron: ohm NAH-mah}" on its own line after the line it describes. "{alt: Hari om namah shivaya}" after a line is other words sung to it (e.g. the next verse's; Markdown), and "{comment: x2 w/ Em Am}" after a line is a performance direction for it — use these rather than writing alternate words or directions like "(x2)" or "hold / breath" as lyric lines. "[N.C.]" is "no chord". A chord is played when the letter after it is sung. A line of only chords places them by column, an 8th note each: "[D]   [G]" plays G two beats after D.

Rhythm is in the same text, counted as bar:beat — "2:3&" is the "and" of beat 3 in bar 2 (e for the 16th after a beat, a for the one before the next), beats per the song's beatsPerBar. "{bars: 4}" after a line is how many bars it lasts (2 when left out). "{sung: Wa|he@1:1 Gu|ru,@1:3 ...}" after a line is when it's sung: the line's words in order with punctuation, "|" between syllables of a word, "@bar:count" after a syllable to place it; syllables without a time are spread between the placed ones, and a line without {sung} is spread evenly over its bars. Bar 0 is a pickup in the line before. A chord written "[C@2:1]" is played at that count; without a time it's played when the letter after it is sung, so it follows the words when you re-time them. To change a line's rhythm, rewrite its {bars} and {sung} and drop or update its chords' times. Rewriting lyrics keeps the rhythm of lines whose words you didn't change, so change only the lines you mean to.

Chords and key are at concert pitch — what the song sounds like. capo is the fret the guitarist's capo goes on; the app shows the shapes to play (each chord moved down by the capo). So a chart that gives only capo shapes, e.g. "Capo 5: Am C F G", must be moved up by the capo before saving: Dm F Bb C, capo 5. The key is worked out from the chords whenever lyrics are saved, so set key only for a song without chords. Chords are stored as the standard catalog spells them (A# → Bb), and create_song and update_song report any they respelled.

Samples are recorded sounds on an instrument: a note (e.g. C4), a chord (e.g. Am) or a named riff. To add one, call create_sample, then upload a WAV file to the URL it returns, e.g. curl --fail -T sample.wav '<uploadUrl>'.

Artists are the musicians in your contacts: create_artist adds one with their bio and links, update_artist edits one and delete_artist removes one. Events are gatherings with an ordered song list and the artists playing; create_event adds one, update_event sets an event's details, its songs (with a note each, e.g. who leads) and its artists, and delete_event removes it.

Fans are the people to tell about new events — your distribution list, each with an email and/or phone and optional links. list_fans reads it; create_fan, update_fan and delete_fan maintain it.

The brand kit is how the band's flyers and posts should look and sound: get_brand_kit returns its style guide (Markdown: looks, voice, what every flyer includes, what to avoid), Google Fonts, colours, and logos and design elements with download links. Follow the style guide whenever you make anything for the band. For a flyer, use the flyer_director prompt — or call get_flyer_director for its instructions — which also uses get_event's publicUrl for the QR code.`

/** The part of the app a tool works on; groups the list on Settings → MCP. */
export type McpToolDomain =
  'account' | 'songs' | 'instruments' | 'events' | 'artists' | 'fans' | 'brand'

type ToolMeta = {
  domain: McpToolDomain
  title: string
  description: string
  readOnly: boolean
  /** Removes something for good; clients may ask before calling it. */
  destructive?: boolean
}

const LYRICS_HELP =
  'Lyrics as ChordPro-style text (see the server instructions). An empty string clears them.'

const VOICINGS_HELP =
  'Piano voicings by chord name: MIDI notes low to high (A0 = 21 … C8 = 108), e.g. {"F": [57, 60, 65]} is A3 C4 F4; the lowest note sets the inversion.'

/**
 * What each tool is called and does. Shared with the MCP settings page, so the
 * list a user reads there is the list a client actually gets.
 */
export const APP_MCP_TOOLS = {
  whoami: {
    domain: 'account',
    title: 'Who am I',
    description:
      'The account this MCP connection is acting as, and the band it works in.',
    readOnly: true,
  },
  list_songs: {
    domain: 'songs',
    title: 'List songs',
    description:
      'Your songs, A–Z: id, title, artist, key, type, tags, whether each is public and whether it has lyrics yet.',
    readOnly: true,
  },
  get_song: {
    domain: 'songs',
    title: 'Read a song',
    description:
      'One song in full: its details, lyrics with chords and rhythm (bars per line, when each syllable is sung and each chord played) as ChordPro-style text, the chords it uses and its piano voicings.',
    readOnly: true,
  },
  create_song: {
    domain: 'songs',
    title: 'Create a song',
    description:
      'Adds a song. Only the title is required; key is e.g. "G" or "Am" and is worked out from the chords when there are any, capo 0–11, bpm 30–240, beatsPerBar 2–7 is the time signature (3 for 3/4; default 4), meaning is Markdown for "About this song", isPublic lists it on the public home page. Chords and key are at concert pitch; capo only changes the shapes shown (see the server instructions). Chord names not in the standard catalog are added to your custom chords. Returns the song as stored, with any chords it respelled, custom chords it added and warnings about lyrics it could not read as meant.',
    readOnly: false,
  },
  update_song: {
    domain: 'songs',
    title: 'Edit a song',
    description:
      'Changes only the fields passed; the rest stay as they are. lyrics replaces the whole sheet, rhythm included (lines with unchanged words keep whatever rhythm the text leaves out). pianoVoicings is merged by chord — null for a chord clears it. tags replaces the list. Chords and key are at concert pitch; capo only changes the shapes shown. Chord names not in the standard catalog are added to your custom chords. Returns the song as stored, with any chords it respelled, custom chords it added and warnings.',
    readOnly: false,
  },
  delete_song: {
    domain: 'songs',
    title: 'Delete a song',
    description:
      'Deletes a song for good and removes it from every event it was chosen for.',
    readOnly: false,
    destructive: true,
  },
  list_tags: {
    domain: 'songs',
    title: 'List tags',
    description: 'The tags you use on songs, with how many songs have each.',
    readOnly: true,
  },
  list_chords: {
    domain: 'songs',
    title: 'List custom chords',
    description:
      'Chords you added beyond the standard catalog (every root with the common qualities), e.g. "D/F#".',
    readOnly: true,
  },
  list_instruments: {
    domain: 'instruments',
    title: 'List instruments',
    description: 'Your instruments, which samples are grouped under.',
    readOnly: true,
  },
  create_instrument: {
    domain: 'instruments',
    title: 'Create an instrument',
    description:
      'Adds an instrument. key is what a fixed-pitch instrument is tuned to, e.g. "D minor" for a hang drum; leave it null for one that plays in any key.',
    readOnly: false,
  },
  update_instrument: {
    domain: 'instruments',
    title: 'Edit an instrument',
    description: "Renames an instrument or changes the key it's tuned to.",
    readOnly: false,
  },
  list_samples: {
    domain: 'instruments',
    title: 'List samples',
    description:
      'Your recorded samples: what each is (note, chord or riff), its instrument and its length.',
    readOnly: true,
  },
  create_sample: {
    domain: 'instruments',
    title: 'Add a sample',
    description:
      "Starts adding a sample to an instrument. Returns an upload URL, valid for 10 minutes and for one file: PUT a WAV file (up to 5 MB, up to 2 minutes) to it, e.g. curl --fail -T sample.wav '<uploadUrl>'. The sample exists once the upload succeeds.",
    readOnly: false,
  },
  update_sample: {
    domain: 'instruments',
    title: 'Relabel a sample',
    description:
      'Changes what a sample is: a note (pitch like "C4" or "F#3"), a chord (e.g. "Am") or a named riff. Its audio stays the same.',
    readOnly: false,
  },
  delete_sample: {
    domain: 'instruments',
    title: 'Delete a sample',
    description: 'Deletes a sample and its audio for good.',
    readOnly: false,
    destructive: true,
  },
  list_artists: {
    domain: 'artists',
    title: 'List artists',
    description:
      'The musicians in your contacts, A–Z: id, name, email, phone and how many events each has played.',
    readOnly: true,
  },
  get_artist: {
    domain: 'artists',
    title: 'Read an artist',
    description:
      'One artist in full: bio, contact details, links and the events they have played.',
    readOnly: true,
  },
  create_artist: {
    domain: 'artists',
    title: 'Add an artist',
    description:
      'Adds a musician to your contacts. Only the name is required; bio is Markdown (what they play, how they like to work); links must be http(s).',
    readOnly: false,
  },
  update_artist: {
    domain: 'artists',
    title: 'Edit an artist',
    description:
      'Changes only the fields passed; the rest stay as they are. null clears a field.',
    readOnly: false,
  },
  delete_artist: {
    domain: 'artists',
    title: 'Delete an artist',
    description:
      'Removes a musician from your contacts for good and from every event they were playing. The events themselves stay.',
    readOnly: false,
    destructive: true,
  },
  list_events: {
    domain: 'events',
    title: 'List events',
    description:
      'Your events, newest date first: id, name, date, time, location and how many songs each has.',
    readOnly: true,
  },
  get_event: {
    domain: 'events',
    title: 'Read an event',
    description:
      "One event: its details, its songs in playing order with each one's note, and the artists playing in billing order.",
    readOnly: true,
  },
  create_event: {
    domain: 'events',
    title: 'Create an event',
    description:
      'Adds an event. Only the name is required; date is YYYY-MM-DD; time is free text, e.g. "5–8pm"; description is Markdown. isLive puts its public page up (off by default), showSongs lists the songs there, isRsvpOpen takes RSVPs (on by default). songs and artistIds set the song list (playing order) and the artists playing (billing order). Returns its id.',
    readOnly: false,
  },
  update_event: {
    domain: 'events',
    title: 'Edit an event',
    description:
      'Changes only the fields passed. songs and artistIds each REPLACE the whole list when given, in order (read get_event first to keep what is there). date is YYYY-MM-DD; time is free text, e.g. "5–8pm".',
    readOnly: false,
  },
  delete_event: {
    domain: 'events',
    title: 'Delete an event',
    description:
      'Deletes an event for good, with its song list, artists and RSVPs. The songs, artists and fans themselves stay.',
    readOnly: false,
    destructive: true,
  },
  list_fans: {
    domain: 'fans',
    title: 'List fans',
    description:
      'Your distribution list, in the order added: id, name, email, phone, notes (Markdown), Instagram, Facebook and one custom link (with its title).',
    readOnly: true,
  },
  create_fan: {
    domain: 'fans',
    title: 'Add a fan',
    description:
      'Adds someone to your distribution list. A name, an email or a phone number is required; add the rest later with update_fan. notes is Markdown (where you met, what they like); links must be http(s).',
    readOnly: false,
  },
  update_fan: {
    domain: 'fans',
    title: 'Edit a fan',
    description:
      'Changes only the fields passed; the rest stay as they are. null clears a field.',
    readOnly: false,
  },
  delete_fan: {
    domain: 'fans',
    title: 'Delete a fan',
    description: 'Removes someone from your distribution list for good.',
    readOnly: false,
    destructive: true,
  },
  get_brand_kit: {
    domain: 'brand',
    title: 'Read the brand kit',
    description:
      "The band's style guide (Markdown, or null before it's written), its Google Fonts (family and stylesheet URL), colours (hex), and logos and design elements with download links valid for an hour. Read it before making a flyer, post or anything else for the band.",
    readOnly: true,
  },
  update_brand_guide: {
    domain: 'brand',
    title: 'Write the style guide',
    description:
      "Replaces the band's style guide — looks, voice, what every flyer includes, what to avoid — as Markdown. Read get_brand_kit first to keep what's there. Empty text removes it.",
    readOnly: false,
  },
  add_brand_font: {
    domain: 'brand',
    title: 'Add a Google Font',
    description:
      'Adds a font to the brand kit by its exact Google Fonts family name, e.g. "Cormorant Garamond" (letters, digits and spaces).',
    readOnly: false,
  },
  add_brand_color: {
    domain: 'brand',
    title: 'Add a brand colour',
    description: 'Adds a colour to the brand kit, as #rrggbb.',
    readOnly: false,
  },
  get_flyer_director: {
    domain: 'brand',
    title: 'Flyer Director instructions',
    description:
      "How to design the band's event flyers — every size, from the event's details and the brand kit — and write and send the posts. Call it before making a flyer, then follow it. (Clients with MCP prompts can use the flyer_director prompt instead.)",
    readOnly: true,
  },
} satisfies Record<string, ToolMeta>

/**
 * Why a call was made, required on every app tool.
 *
 * The point is twofold: the user can read on Settings → MCP what their
 * assistant did and why, and every call lands in PostHog with its purpose
 * beside it, so we learn what assistants are used for rather than guessing
 * from tool names. It deliberately doesn't ask for the user's message: a
 * verbatim quote can hold anything they typed.
 *
 * Worded for the user because clients often show tool arguments in their
 * approval prompt.
 */
const intentInput = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .describe(
    'Why you are making this call: one sentence on what it is for in the task you are doing, written so the user could read it. Do not include anyone\'s name or contact details. E.g. "Check which account I am connected as before updating its settings."',
  )

/** One finished tool call, as the audit trail and PostHog record it. */
export type AppToolCall = {
  tool: string
  intent: string
  /** The tool's own arguments, `intent` removed. */
  arguments: Record<string, unknown>
  ok: boolean
  error: string | null
  durationMs: number
}

export type OnAppToolCall = (call: AppToolCall) => Promise<void>

type ToolName = keyof typeof APP_MCP_TOOLS

/**
 * Register one tool with the shared `intent` argument and call recording.
 *
 * `intent` is listed FIRST: models tend to fill arguments in order, so the
 * call states its purpose before it picks ids. It is split off before `run`
 * sees the arguments, so a reason can never leak into what a tool acts on.
 */
function registerAppTool<Shape extends z.ZodRawShape>(args: {
  server: McpServer
  onToolCall: OnAppToolCall
  name: ToolName
  input: Shape
  run: (input: z.infer<z.ZodObject<Shape>>) => Promise<unknown>
}) {
  const meta: ToolMeta = APP_MCP_TOOLS[args.name]
  // Widened to the base shape: the SDK can't infer a callback type through
  // the generic `Shape`, and `run` is what carries the precise input type.
  const inputSchema: z.ZodRawShape = { intent: intentInput, ...args.input }
  args.server.registerTool(
    args.name,
    {
      title: meta.title,
      description: meta.description,
      inputSchema,
      annotations: {
        readOnlyHint: meta.readOnly,
        // MCP assumes a write is destructive unless told otherwise.
        ...(!meta.readOnly && { destructiveHint: meta.destructive ?? false }),
      },
    },
    async (raw): Promise<CallToolResult> => {
      const { intent, ...rest } = raw as { intent: string } & Record<
        string,
        unknown
      >
      const started = Date.now()
      let result: CallToolResult
      let error: string | null = null
      try {
        const value = await args.run(rest as z.infer<z.ZodObject<Shape>>)
        result = {
          content: [{ type: 'text', text: JSON.stringify(value, null, 2) }],
        }
      } catch (err) {
        // Returned as content rather than thrown, so the model can read it.
        error = err instanceof Error ? err.message : String(err)
        result = { isError: true, content: [{ type: 'text', text: error }] }
      }
      await args.onToolCall({
        tool: args.name,
        intent,
        arguments: rest,
        ok: error === null,
        error,
        durationMs: Date.now() - started,
      })
      return result
    },
  )
}

/**
 * Sample audio lives in R2, which tRPC can't reach: the MCP signs upload links
 * and deletes audio itself. Swapped out in tests.
 */
export type SampleAudio = {
  /** Where to PUT the WAV for `upload`. */
  uploadUrl: (upload: SampleUpload) => Promise<string>
  delete: (r2Key: string) => Promise<void>
}

const r2SampleAudio: SampleAudio = {
  uploadUrl: async (upload) => {
    const token = await signSampleUploadToken({ upload })
    return resourceUrl(`/api/sample-uploads/${token}`)
  },
  delete: async (r2Key) => {
    await samples.bucket().delete(r2Key)
  },
}

/** A lyric field from the MCP read as a sheet: `undefined` leaves the
 * lyrics as they are, empty text clears them. */
function lyricsFromText(args: {
  text: string | undefined
  previous: LyricSheet | null
  beatsPerBar: number
}): ChordProResult | undefined {
  if (args.text === undefined) return undefined
  return chordProToSheet({
    text: args.text,
    previous: args.previous,
    beatsPerBar: args.beatsPerBar,
  })
}

/**
 * Adds the sheet's chords that are neither standard nor already custom to the
 * user's custom chords, as the editor's chord picker would. Names that don't
 * read as a chord (e.g. a riff's name, or a misread chart) stay on the sheet but
 * aren't added, so they don't clutter the picker.
 */
async function addCustomChords(args: {
  caller: Caller
  sheet: LyricSheet | null | undefined
}): Promise<{ added: string[]; notChords: string[] }> {
  if (!args.sheet) return { added: [], notChords: [] }
  const custom = await args.caller.chords.list()
  const unknown = sheetChords(args.sheet).filter((name) => {
    return !isCatalogChord(name) && !custom.includes(name)
  })
  const added = unknown.filter((name) => parseChord(name) !== null)
  for (const name of added) await args.caller.chords.create({ name })
  return { added, notChords: unknown.filter((name) => !added.includes(name)) }
}

/** A song as the tools show it: lyrics as ChordPro, plus the chords used. */
function songView(song: Awaited<ReturnType<Caller['songs']['get']>>) {
  const { bandId: _bandId, ...rest } = song
  return {
    ...rest,
    lyrics: sheetToChordPro({
      sheet: song.lyrics,
      beatsPerBar: song.beatsPerBar,
    }),
    chords: song.lyrics ? sheetChords(song.lyrics) : [],
  }
}

/**
 * What a create or update stored, and what it changed on the way, so the
 * assistant can check its work without another call. Empty lists are left
 * out.
 */
async function savedSong(args: {
  caller: Caller
  id: string
  parsed: ChordProResult | undefined
}) {
  const { added, notChords } = await addCustomChords({
    caller: args.caller,
    sheet: args.parsed?.sheet,
  })
  const warnings = [
    ...(args.parsed?.warnings ?? []),
    ...notChords.map((name) => {
      return `"${name}" isn't a chord name, so it stays on the sheet but wasn't added to your custom chords.`
    }),
  ]
  const respelled = args.parsed?.respelled ?? []
  return {
    song: songView(await args.caller.songs.get({ id: args.id })),
    ...(respelled.length > 0 && { respelledChords: respelled }),
    ...(added.length > 0 && { addedCustomChords: added }),
    ...(warnings.length > 0 && { warnings }),
  }
}

/** One voicing: MIDI notes low to high, as `songs` accepts them. */
const voicingNotes = z.array(z.number().int().min(21).max(108)).min(1).max(8)

/** Voicings keyed by chord name as the catalog spells it. */
function spellVoicings<T>(voicings: Record<string, T>): Record<string, T> {
  return Object.fromEntries(
    Object.entries(voicings).map(([name, notes]) => [spellChord(name), notes]),
  )
}

const songIdInput = { id: z.string().describe('The song id, from list_songs.') }

/** Song fields as a tool takes them: lyrics as text, every field optional. */
const songToolFields = {
  ...songPatchFields.omit({ lyrics: true, pianoVoicings: true }).shape,
  lyrics: z.string().max(200_000).optional().describe(LYRICS_HELP),
}

/**
 * The app's MCP tools. Each goes through the tRPC caller, so a tool can do
 * exactly what the signed-in user could do in the web app — same
 * authorization, no second permission model.
 */
/**
 * Brand-kit images are served to band members only; the MCP hands out
 * expiring links an assistant can download them from. Swapped out in tests.
 */
export type BrandFiles = {
  /** A download link for a brand image's `/api/brand-files/…` URL. */
  downloadUrl: (args: { url: string; expiresAt: number }) => Promise<string>
}

const r2BrandFiles: BrandFiles = {
  downloadUrl: async ({ url, expiresAt }) => {
    const key = brandImages.keyFromUrl(url)
    if (!key) return resourceUrl(url)
    const token = await signBrandFileToken({ key, expiresAt })
    return resourceUrl(`${url}?token=${encodeURIComponent(token)}`)
  },
}

const flyerDirector = SKILLS.find((skill) => skill.name === 'flyer-director')

function registerTools(args: {
  server: McpServer
  caller: Caller
  onToolCall: OnAppToolCall
  sampleAudio: SampleAudio
  brandFiles: BrandFiles
}) {
  const { server, caller, onToolCall, sampleAudio, brandFiles } = args
  const tool = <Shape extends z.ZodRawShape>(
    name: ToolName,
    input: Shape,
    run: (input: z.infer<z.ZodObject<Shape>>) => Promise<unknown>,
  ) => registerAppTool({ server, onToolCall, name, input, run })

  tool('whoami', {}, () => caller.me.whoami())

  // Songs

  tool('list_songs', {}, () => caller.songs.list())

  tool('get_song', songIdInput, async ({ id }) => {
    return songView(await caller.songs.get({ id }))
  })

  tool(
    'create_song',
    {
      ...songToolFields,
      title: songFields.shape.title,
      pianoVoicings: z
        .record(z.string(), voicingNotes)
        .optional()
        .describe(VOICINGS_HELP),
    },
    async ({ lyrics, pianoVoicings, ...fields }) => {
      const parsed = lyricsFromText({
        text: lyrics,
        previous: null,
        beatsPerBar: fields.beatsPerBar ?? DEFAULT_BEATS_PER_BAR,
      })
      const { id } = await caller.songs.create({
        artist: null,
        capo: null,
        meaning: null,
        ...fields,
        // The key follows the chords, when there are any.
        key:
          (parsed?.sheet && detectKey({ sheet: parsed.sheet })) ??
          fields.key ??
          null,
        lyrics: parsed?.sheet ?? null,
        pianoVoicings: spellVoicings(pianoVoicings ?? {}),
      })
      return await savedSong({ caller, id, parsed })
    },
  )

  tool(
    'update_song',
    {
      ...songIdInput,
      ...songToolFields,
      pianoVoicings: z
        .record(z.string(), voicingNotes.nullable())
        .optional()
        .describe(
          `${VOICINGS_HELP} Merged into the saved ones; null clears a chord's.`,
        ),
    },
    async ({ id, lyrics, pianoVoicings, ...fields }) => {
      const current =
        lyrics === undefined && pianoVoicings === undefined
          ? null
          : await caller.songs.get({ id })
      const parsed = lyricsFromText({
        text: lyrics,
        previous: current?.lyrics ?? null,
        beatsPerBar:
          fields.beatsPerBar ?? current?.beatsPerBar ?? DEFAULT_BEATS_PER_BAR,
      })
      let voicings: Record<string, number[]> | undefined
      if (pianoVoicings && current) {
        voicings = { ...current.pianoVoicings }
        for (const [name, notes] of Object.entries(
          spellVoicings(pianoVoicings),
        )) {
          if (notes) voicings[name] = notes
          else delete voicings[name]
        }
      }
      await caller.songs.patch({
        id,
        ...fields,
        ...(parsed && {
          lyrics: parsed.sheet,
          // The key follows the chords, when there are any.
          key:
            (parsed.sheet && detectKey({ sheet: parsed.sheet })) ?? fields.key,
        }),
        ...(voicings && { pianoVoicings: voicings }),
      })
      return await savedSong({ caller, id, parsed })
    },
  )

  // TODO: delete the song's media from R2 too (see `songs.delete`).
  tool('delete_song', songIdInput, ({ id }) => caller.songs.delete({ id }))

  tool('list_tags', {}, () => caller.tags.list())

  tool('list_chords', {}, () => caller.chords.list())

  // Instruments and samples

  const instrumentFields = {
    name: z.string().trim().min(1).max(100),
    key: z
      .string()
      .max(30)
      .nullable()
      .default(null)
      .describe('e.g. "D minor"; null when it plays in any key.'),
  }

  tool('list_instruments', {}, () => caller.instruments.list())

  tool('create_instrument', instrumentFields, (input) => {
    return caller.instruments.create(input)
  })

  tool(
    'update_instrument',
    {
      id: z.string().describe('The instrument id, from list_instruments.'),
      ...instrumentFields,
    },
    (input) => caller.instruments.update(input),
  )

  tool('list_samples', {}, () => caller.samples.list())

  const sampleIdInput = {
    id: z.string().describe('The sample id, from list_samples.'),
  }

  tool(
    'create_sample',
    {
      instrumentId: z
        .string()
        .describe('The instrument id, from list_instruments.'),
      label: sampleLabelSchema,
    },
    async ({ instrumentId, label }) => {
      const instruments = await caller.instruments.list()
      if (!instruments.some((i) => i.id === instrumentId)) {
        throw new Error('No such instrument')
      }
      const { band } = await caller.me.whoami()
      if (!band) throw new Error('Create a band first')
      const upload: SampleUpload = {
        bandId: band.id,
        instrumentId,
        sampleId: crypto.randomUUID(),
        label,
        expiresAt: Date.now() + SAMPLE_UPLOAD_TTL_MS,
      }
      const uploadUrl = await sampleAudio.uploadUrl(upload)
      return {
        sampleId: upload.sampleId,
        uploadUrl,
        expiresAt: new Date(upload.expiresAt).toISOString(),
        howToUpload: `curl --fail -T sample.wav '${uploadUrl}'`,
        accepts: 'One WAV file, up to 5 MB and 2 minutes long.',
      }
    },
  )

  tool(
    'update_sample',
    { ...sampleIdInput, label: sampleLabelSchema },
    (input) => caller.samples.update(input),
  )

  tool('delete_sample', sampleIdInput, async ({ id }) => {
    const { r2Key } = await caller.samples.delete({ id })
    await sampleAudio.delete(r2Key)
    return { ok: true }
  })

  // Artists

  const artistIdInput = {
    id: z.string().describe('The artist id, from list_artists.'),
  }

  tool('list_artists', {}, () => caller.artists.list())

  tool('get_artist', artistIdInput, ({ id }) => caller.artists.get({ id }))

  tool('create_artist', artistFields.shape, (input) => {
    return caller.artists.create(input)
  })

  tool(
    'update_artist',
    { ...artistIdInput, ...artistPatchFields.shape },
    (input) => caller.artists.update(input),
  )

  tool('delete_artist', artistIdInput, ({ id }) => {
    return caller.artists.delete({ id })
  })

  // Fans

  const fanIdInput = {
    id: z.string().describe('The fan id, from list_fans.'),
  }

  tool('list_fans', {}, () => caller.fans.list())

  tool('create_fan', fanFields.shape, (input) => caller.fans.create(input))

  tool('update_fan', { ...fanIdInput, ...fanPatchFields.shape }, (input) => {
    return caller.fans.update(input)
  })

  tool('delete_fan', fanIdInput, ({ id }) => caller.fans.delete({ id }))

  // Events

  const eventIdInput = {
    id: z.string().describe('The event id, from list_events.'),
  }

  tool('list_events', {}, () => caller.events.list())

  tool('get_event', eventIdInput, async ({ id }) => {
    const [event, { band }] = await Promise.all([
      caller.events.get({ id }),
      caller.me.whoami(),
    ])
    // Lyrics are get_song's job; keep the event readable.
    return {
      ...event,
      // The public page (what a flyer's QR code opens); up only when isLive.
      publicUrl: band
        ? `${bandOrigin({ handle: band.slug, appUrl: resourceUrl('/') })}/e/${event.id}`
        : null,
      songs: event.songs.map(({ lyrics: _lyrics, ...song }) => song),
    }
  })

  const eventLineupInput = {
    songs: z
      .array(
        z.object({
          songId: z.string().describe('The song id, from list_songs.'),
          note: z
            .string()
            .max(4000)
            .nullable()
            .default(null)
            .describe('A reminder for this song here, e.g. who leads.'),
        }),
      )
      .max(MAX_EVENT_SONGS)
      .optional()
      .describe('The whole song list in playing order; replaces it.'),
    artistIds: z
      .array(z.string())
      .max(MAX_EVENT_ARTISTS)
      .optional()
      .describe(
        'The whole list of artists playing, ids from list_artists, in billing order; replaces it.',
      ),
  }

  tool(
    'create_event',
    {
      ...eventFields.shape,
      date: eventFields.shape.date
        .default(null)
        .describe('YYYY-MM-DD; null when not scheduled yet.'),
      ...eventLineupInput,
    },
    async ({ songs, artistIds, ...fields }) => {
      const { id } = await caller.events.create(fields)
      if (songs || artistIds) {
        try {
          await caller.events.update({ id, songs, artistIds })
        } catch (error) {
          // An unknown song or artist id: don't leave a half-made event.
          await caller.events.delete({ id })
          throw error
        }
      }
      return { id }
    },
  )

  tool(
    'update_event',
    { ...eventIdInput, ...eventPatchFields.shape, ...eventLineupInput },
    (input) => caller.events.update(input),
  )

  // TODO: delete the event's cover image from R2 too (see `events.delete`).
  tool('delete_event', eventIdInput, ({ id }) => caller.events.delete({ id }))

  // Brand kit

  tool('get_brand_kit', {}, async () => {
    const kit = await caller.brand.get()
    const expiresAt = Date.now() + BRAND_FILE_TTL_MS
    const images = await Promise.all(
      kit.assets
        .filter((asset) => asset.kind !== 'font')
        .map(async (asset) => ({
          kind: asset.kind,
          name: asset.name,
          downloadUrl: await brandFiles.downloadUrl({
            url: asset.url,
            expiresAt,
          }),
        })),
    )
    return {
      styleGuide: kit.guide,
      fonts: kit.assets
        .filter((asset) => asset.kind === 'font')
        .map((font) => ({ family: font.name, stylesheetUrl: font.url })),
      colors: kit.colors.map((color) => color.hex),
      logos: images.filter((image) => image.kind === 'logo'),
      elements: images.filter((image) => image.kind === 'element'),
      downloadLinksExpireAt: new Date(expiresAt).toISOString(),
    }
  })

  tool(
    'update_brand_guide',
    {
      markdown: z
        .string()
        .max(20_000)
        .describe('The whole style guide, as Markdown.'),
    },
    async ({ markdown }) => {
      await caller.brand.setGuide({ markdown })
      return { saved: markdown.trim() !== '' }
    },
  )

  tool(
    'add_brand_font',
    {
      family: z
        .string()
        .describe('The exact Google Fonts family name, e.g. "Cinzel".'),
    },
    ({ family }) => caller.brand.addGoogleFont({ family }),
  )

  tool(
    'add_brand_color',
    { hex: z.string().describe('The colour as #rrggbb.') },
    ({ hex }) => caller.brand.addColor({ hex }),
  )

  tool('get_flyer_director', {}, () => {
    return Promise.resolve({ instructions: flyerDirector?.body ?? null })
  })
}

/**
 * The repo's skills as MCP prompts — in clients that list prompts (e.g. as
 * slash commands), picking one starts a conversation with its instructions.
 */
function registerPrompts(server: McpServer): void {
  if (!flyerDirector) return
  server.registerPrompt(
    'flyer_director',
    {
      title: 'Flyer Director',
      description: flyerDirector.description,
      argsSchema: {
        event: z
          .string()
          .optional()
          .describe('Which event, by name or id. Leave out to choose one.'),
      },
    },
    ({ event }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `${flyerDirector.body}\n\n---\n\nFollow the instructions above to make flyers for ${event ? `the event "${event}"` : 'one of our upcoming events — list them and ask which'}.`,
          },
        },
      ],
    }),
  )
}

/** Build the MCP server for one caller. Exported for tests. */
export function createAppMcpServer(args: {
  caller: Caller
  onToolCall?: OnAppToolCall
  sampleAudio?: SampleAudio
  brandFiles?: BrandFiles
}): McpServer {
  const server = new McpServer(
    { name: 'app', title: PRODUCT_NAME, version: '0.1.0' },
    { instructions: INSTRUCTIONS },
  )
  registerTools({
    server,
    caller: args.caller,
    onToolCall: args.onToolCall ?? (async () => {}),
    sampleAudio: args.sampleAudio ?? r2SampleAudio,
    brandFiles: args.brandFiles ?? r2BrandFiles,
  })
  registerPrompts(server)
  return server
}

/**
 * Does a stored consent still grant the app MCP? The plugin JSON-encodes the
 * scope list before writing it into a Drizzle `json` column, so it reads back
 * as a JSON *string* — parse it once more.
 */
export function consentGrantsAppMcp(stored: unknown): boolean {
  let scopes = stored
  if (typeof scopes === 'string') {
    try {
      scopes = JSON.parse(scopes)
    } catch {
      return false
    }
  }
  return Array.isArray(scopes) && scopes.includes(APP_MCP_SCOPE)
}

/** A JSON-RPC error body, for a verified token that may not use the MCP. */
function rpcError(status: number, message: string): Response {
  return Response.json(
    { jsonrpc: '2.0', error: { code: -32001, message }, id: null },
    { status },
  )
}

/** The POST handler for /api/mcp. */
export async function handleAppMcpRequest(req: Request): Promise<Response> {
  return await requireMcpAuth(
    getAuth(),
    async (request, claims: AccessTokenClaims) => {
      const userId = typeof claims.sub === 'string' ? claims.sub : null
      if (!userId) return rpcError(401, 'Access token carries no subject')
      if (!grantedScopes(claims).has(APP_MCP_SCOPE)) {
        return rpcError(403, `Missing the "${APP_MCP_SCOPE}" scope`)
      }

      const db = getDb()
      const [row] = await db
        .select({
          id: schema.user.id,
          email: schema.user.email,
          name: schema.user.name,
        })
        .from(schema.user)
        .where(eq(schema.user.id, userId))
        .limit(1)
      if (!row) return rpcError(401, 'Unknown account')

      // The JWT verifies offline, so a client whose consent was revoked would
      // keep working until its token expired. Re-check the consent row.
      const clientId = typeof claims.azp === 'string' ? claims.azp : null
      if (!clientId) return rpcError(401, 'Access token carries no client')
      const consents = await db
        .select({ scopes: schema.oauthConsent.scopes })
        .from(schema.oauthConsent)
        .where(
          and(
            eq(schema.oauthConsent.userId, userId),
            eq(schema.oauthConsent.clientId, clientId),
          ),
        )
      if (!consents.some((c) => consentGrantsAppMcp(c.scopes))) {
        return rpcError(401, 'This client has been disconnected')
      }

      const user: SessionUser = { ...row, name: row.name ?? null }
      const caller = createCaller({
        db,
        user,
        workflows: getWorkflowsClient(),
      })
      // Stateless with a JSON response: a Worker isolate cannot hold an MCP
      // session between requests.
      const onToolCall: OnAppToolCall = async (call) => {
        // Awaited, so the audit row exists by the time the client sees the
        // result. Never throws: a failed write must not fail the call.
        try {
          await db.insert(schema.auditEvent).values({
            id: crypto.randomUUID(),
            userId,
            type: 'mcp_tool_call',
            clientId,
            ...call,
            createdAt: new Date(),
          })
        } catch (err) {
          console.error('[mcp] audit write failed', err)
        }
        captureServerEvent({
          name: 'mcp_tool_called',
          props: {
            tool: call.tool,
            intent: call.intent,
            clientId,
            ok: call.ok,
            durationMs: call.durationMs,
          },
        })
      }
      const server = createAppMcpServer({ caller, onToolCall })
      const transport = new WebStandardStreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableJsonResponse: true,
      })
      await server.connect(transport)
      try {
        return await transport.handleRequest(request)
      } finally {
        await transport.close()
      }
    },
    { resource: resourceUrl(APP_MCP_PATH), requiredScopes: [APP_MCP_SCOPE] },
  )(req)
}

/**
 * RFC 9728 protected resource metadata for /api/mcp. Better Auth's `mcp()`
 * plugin publishes this document for its primary resource (the 007 MCP) only,
 * so the app MCP serves its own — next.config.js rewrites
 * `/.well-known/oauth-protected-resource/api/mcp` here.
 */
export function appMcpResourceMetadata() {
  const resource = resourceUrl(APP_MCP_PATH)
  return {
    resource,
    resource_name: PRODUCT_NAME,
    authorization_servers: [`${new URL(resource).origin}/api/auth`],
    bearer_methods_supported: ['header'],
    // `offline_access` so a client that requests everything listed here (007's
    // connectors do) gets a refresh token, and stays connected past the
    // access token's expiry.
    scopes_supported: [APP_MCP_SCOPE, 'offline_access'],
  }
}
