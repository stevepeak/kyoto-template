import type { SongMediaKind } from '@app/db'

import { defineR2Upload } from './r2-upload'

/** What the browser can play or show, by kind. No SVG or HTML: served from our origin. */
const CONTENT_TYPES: Record<SongMediaKind, readonly string[]> = {
  audio: [
    'audio/mpeg',
    'audio/mp4',
    'audio/x-m4a',
    'audio/aac',
    'audio/wav',
    'audio/x-wav',
    'audio/ogg',
    'audio/webm',
    'audio/flac',
  ],
  video: ['video/mp4', 'video/quicktime', 'video/webm'],
  image: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
}

/** The kind of an accepted content type, or null for one we don't take. */
export function mediaKind(contentType: string): SongMediaKind | null {
  for (const [kind, types] of Object.entries(CONTENT_TYPES)) {
    if (types.includes(contentType)) return kind as SongMediaKind
  }
  return null
}

/**
 * Files attached to songs live in the MEDIA R2 bucket under `<userId>/<uuid>`
 * and are served back, to their owner only, by `/api/media/<userId>/<uuid>`.
 */
export const songMedia = defineR2Upload({
  binding: 'MEDIA',
  urlPrefix: '/api/media/',
  // Workers cap request bodies at 100 MB (Free/Pro).
  // TODO: presigned multipart uploads straight to R2 for longer videos.
  maxBytes: 95 * 1024 * 1024,
  contentTypes: Object.values(CONTENT_TYPES).flat(),
  typesLabel:
    'an audio, video or image file (mp3, m4a, wav, mp4, mov, jpg, png…)',
})
