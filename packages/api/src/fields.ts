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

/** The fields of `shape`, every one optional and without its default — the
 * input for a patch, where a field left out must stay as it is. (`.partial()`
 * alone would still fill in the defaults.) */
export function patchShape<Shape extends z.ZodRawShape>(
  shape: Shape,
): {
  [K in keyof Shape]: z.ZodOptional<
    Shape[K] extends z.ZodDefault<infer Inner> ? Inner : Shape[K]
  >
} {
  const entries = Object.entries(shape).map(([key, field]) => {
    const inner = field instanceof z.ZodDefault ? field.unwrap() : field
    return [key, z.optional(inner)]
  })
  // Object.fromEntries can't carry the per-key types; the map above does.
  return Object.fromEntries(entries) as {
    [K in keyof Shape]: z.ZodOptional<
      Shape[K] extends z.ZodDefault<infer Inner> ? Inner : Shape[K]
    >
  }
}
