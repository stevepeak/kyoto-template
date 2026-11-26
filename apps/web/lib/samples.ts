import { defineR2Upload } from './r2-upload'

/**
 * Songbook samples live in the SAMPLES R2 bucket under `<userId>/<uuid>` and
 * are served back, to their owner only, by `/api/samples/<userId>/<uuid>`.
 * The browser trims and encodes every recording to WAV before uploading.
 */
export const samples = defineR2Upload({
  binding: 'SAMPLES',
  urlPrefix: '/api/samples/',
  // ~30s of 44.1 kHz mono 16-bit WAV.
  maxBytes: 5 * 1024 * 1024,
  contentTypes: ['audio/wav'],
  typesLabel: 'a WAV file',
})
