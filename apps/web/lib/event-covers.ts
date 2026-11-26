import { defineR2Upload } from './r2-upload'

/**
 * Event banner images live in the MEDIA R2 bucket under `<userId>/<uuid>`
 * (beside song files) and are served back, to their owner only, by
 * `/api/event-covers/<userId>/<uuid>`.
 */
export const eventCovers = defineR2Upload({
  binding: 'MEDIA',
  urlPrefix: '/api/event-covers/',
  maxBytes: 5 * 1024 * 1024,
  // No SVG: it's served from our origin, and SVG can carry script.
  contentTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
  typesLabel: 'a PNG, JPEG, WebP or GIF image',
})
