import { z } from 'zod'

const uploadResponse = z.union([
  z.object({ id: z.string(), url: z.string(), name: z.string() }),
  z.object({ error: z.string() }),
])

export const IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp'

/** An image kind in the brand kit; fonts are Google Fonts, not uploads. */
export type BrandImageKind = 'logo' | 'element'

/**
 * Adds an image to the band's brand kit (`POST /api/brand-assets`). Returns
 * the new asset, or the error to show.
 */
export async function uploadBrandAsset(args: {
  kind: BrandImageKind
  file: File
}): Promise<{ id: string; url: string; name: string } | { error: string }> {
  const body = new FormData()
  body.set('file', args.file)
  const res = await fetch(`/api/brand-assets?kind=${args.kind}`, {
    method: 'POST',
    body,
  }).catch(() => null)
  if (!res) return { error: 'Upload failed — check your connection' }
  const parsed = uploadResponse.safeParse(await res.json().catch(() => null))
  if (!parsed.success) return { error: 'Upload failed — try again' }
  return parsed.data
}

/** Removes an asset from the band's brand kit; whether it worked. */
export async function deleteBrandAsset(args: { id: string }): Promise<boolean> {
  const res = await fetch(`/api/brand-assets/${args.id}`, {
    method: 'DELETE',
  }).catch(() => null)
  return Boolean(res?.ok)
}

/** Opens the file picker; calls `onPick` with each chosen file. */
export function pickFiles(args: {
  accept: string
  onPick: (files: File[]) => void
}): void {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = args.accept
  input.multiple = true
  input.onchange = () => args.onPick(Array.from(input.files ?? []))
  input.click()
}
