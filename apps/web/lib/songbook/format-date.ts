/** `2026-11-25` → `November 25, 2026`, read as a local calendar day. */
export function formatEventDate(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
    dateStyle: 'long',
  })
}

/**
 * `2026-11-25` → `Wednesday, November 25, 2026` — the same on the server and
 * in every browser, for the public page and its link previews.
 */
export function formatLongEventDate(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}
