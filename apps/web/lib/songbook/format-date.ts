/** `2026-11-25` → `November 25, 2026`, read as a local calendar day. */
export function formatEventDate(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
    dateStyle: 'long',
  })
}
