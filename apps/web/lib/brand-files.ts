import { defineR2Upload } from './r2-upload'

/**
 * Brand-kit images (logos, design elements) live in the MEDIA R2 bucket under
 * `<bandId>/<uuid>` and are served back, to the band's members only, by
 * `/api/brand-files/<bandId>/<uuid>`.
 */
export const brandImages = defineR2Upload({
  binding: 'MEDIA',
  urlPrefix: '/api/brand-files/',
  maxBytes: 10 * 1024 * 1024,
  // No SVG: it's served from our origin, and SVG can carry script.
  contentTypes: ['image/png', 'image/jpeg', 'image/webp'],
  typesLabel: 'a PNG, JPEG or WebP image',
})
