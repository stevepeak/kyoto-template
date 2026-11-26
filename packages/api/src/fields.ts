import { z } from 'zod'

/** Trimmed text where an empty box means "not set". */
export function optionalText(max: number) {
  return z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((value) => value || null)
}

/** An optional http(s) link — anything else could run script when clicked. */
export const optionalUrl = optionalText(500).refine(
  (value) => value === null || /^https?:\/\//i.test(value),
  { message: 'Must be an http(s) link' },
)
