import type { schema } from '@app/db'
import { z } from 'zod'

import type { SongFormValues } from '@/components/songbook/song-form'

// The unsaved new-song form, kept in this browser so leaving the page doesn't
// lose it. Cancel or a successful save clears it.

const STORAGE_KEY = 'songbook:new-song-draft'

const draftSchema: z.ZodType<SongFormValues> = z.object({
  title: z.string(),
  artist: z.string().nullable(),
  key: z.string().nullable(),
  capo: z.number(),
  // Drafts kept before tempo was saved have none.
  bpm: z.number().nullable().default(null),
  // Drafts kept before time signatures were saved are in 4/4.
  beatsPerBar: z.number().default(4),
  // Drafts kept before the Beats view's rows were set have two bars a row.
  barsPerRow: z.number().default(2),
  // The server checks the enum on save.
  type: z
    .custom<schema.SongType>((value) => typeof value === 'string')
    .nullable(),
  youtubeUrl: z.string().nullable(),
  spotifyUrl: z.string().nullable(),
  recordingUrl: z.string().nullable(),
  isPublic: z.boolean(),
  meaning: z.string().nullable(),
  tags: z.array(z.string()),
  lyrics: z
    .object({
      lines: z.array(
        z.object({
          id: z.string(),
          text: z.string(),
          chords: z.array(
            z.object({
              id: z.string(),
              name: z.string(),
              at: z.number(),
              step: z.number().nullable().default(null),
            }),
          ),
          section: z.string().nullable(),
          pronunciation: z.string().nullable().default(null),
          splits: z.array(z.number()).default([]),
          timing: z
            .array(z.object({ at: z.number(), step: z.number() }))
            .default([]),
          strokes: z
            .array(
              z.object({
                step: z.number(),
                direction: z.enum(['down', 'up']),
              }),
            )
            .default([]),
          // Drafts kept before per-line bars were all two bars long.
          bars: z.number().default(2),
        }),
      ),
    })
    .nullable(),
  // Drafts kept before piano voicings have none.
  pianoVoicings: z.record(z.string(), z.array(z.number())).default({}),
})

/** The raw stored draft, or `null`. Read only in the browser. */
export function readSongDraftRaw(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

/** Parses a stored draft; anything unreadable counts as no draft. */
export function parseSongDraft(args: {
  raw: string | null
}): SongFormValues | null {
  if (!args.raw) return null
  try {
    const parsed = draftSchema.safeParse(JSON.parse(args.raw))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export function saveSongDraft(args: { values: SongFormValues }) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(args.values))
  } catch {
    // Storage blocked or full: the form still works, just without a draft.
  }
}

export function clearSongDraft() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing stored to clear.
  }
}
