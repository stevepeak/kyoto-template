/** The fan's one-line text columns, in table order; the note and links
 * get their own columns. */
export const FAN_TEXT_FIELDS = [
  { key: 'name', label: 'Name', type: 'text', maxLength: 200 },
  { key: 'email', label: 'Email', type: 'email', maxLength: 320 },
  { key: 'phone', label: 'Phone', type: 'tel', maxLength: 50 },
] as const

export type FanTextKey = (typeof FAN_TEXT_FIELDS)[number]['key']

export type FanLinkValues = {
  instagramUrl: string | null
  facebookUrl: string | null
  linkUrl: string | null
  linkTitle: string | null
}

export type Fan = { id: string; notes: string | null } & Record<
  FanTextKey,
  string | null
> &
  FanLinkValues

/** Same height and padding as an input cell, wider so the note has room. */
export const fanNoteCellClass = 'min-w-48 px-3.5 py-2.5 align-top'

export const fanCellInputClass =
  'w-full min-w-32 rounded-md border border-transparent bg-transparent px-2 py-1.5 text-sm text-foreground outline-none placeholder:text-muted-foreground hover:border-input focus:border-input focus:bg-background focus:ring-2 focus:ring-ring/20'
