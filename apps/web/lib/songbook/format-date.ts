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

/** Today as `YYYY-MM-DD` in the viewer's own time zone. */
function localToday(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/**
 * Events in the order to show them: upcoming (today included) soonest first,
 * then undated ones, then past ones most recent first.
 */
export function sortEventsBySoonest<T extends { date: string | null }>(
  events: readonly T[],
): { upcoming: T[]; past: T[] } {
  const today = localToday()
  const upcoming = events
    .filter((e) => !e.date || e.date >= today)
    // Undated sort last: '~' is after every digit.
    .sort((a, b) => (a.date ?? '~').localeCompare(b.date ?? '~'))
  const past = events
    .filter((e) => e.date && e.date < today)
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
  return { upcoming, past }
}
