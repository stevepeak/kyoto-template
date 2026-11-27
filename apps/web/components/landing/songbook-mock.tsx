import { Link2, Search, Share } from 'lucide-react'

const TAGS = ['Shiva', 'Krishna', 'Devi', 'Call & response']

const SONGS = [
  { title: 'Om Namah Shivaya', deva: 'ॐ नमः शिवाय', tag: 'Shiva', key: 'D' },
  {
    title: 'Govinda Jaya Jaya',
    deva: 'गोविन्द जय जय',
    tag: 'Krishna',
    key: 'G',
  },
  { title: 'Jai Ma', deva: 'जय माँ', tag: 'Devi', key: 'Am' },
  { title: 'Sita Ram', deva: 'सीता राम', tag: 'Call & response', key: 'C' },
]

/** A songbook library with search, tags and a share link. */
export function SongbookMock() {
  return (
    <div className="flex flex-col gap-5 p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="font-(family-name:--font-display) text-[26px] font-bold">
          My songbook
        </span>
        <span className="border-primary text-primary inline-flex min-h-11 items-center gap-2 rounded-full border-[1.5px] px-4 text-[15px] font-bold">
          <Share className="size-4.5" />
          Share book
        </span>
      </div>
      <span className="bg-muted text-muted-foreground flex min-h-12 items-center gap-2.5 rounded-2xl px-4">
        <Search className="size-4.5" />
        Search songs, chords, tags
      </span>
      <div className="flex flex-wrap gap-2 text-sm">
        <span className="bg-primary text-primary-foreground rounded-full px-3.5 py-1.5 font-bold">
          All
        </span>
        {TAGS.map((tag) => (
          <span
            key={tag}
            className="bg-muted rounded-full px-3.5 py-1.5 font-medium"
          >
            {tag}
          </span>
        ))}
      </div>
      <div className="flex flex-col">
        {SONGS.map((song) => (
          <div
            key={song.title}
            className="border-border flex items-center gap-4 border-b px-1 py-3.5"
          >
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="font-(family-name:--font-display) text-xl leading-tight">
                {song.title}
              </span>
              <span className="text-muted-foreground font-(family-name:--font-deva) text-[15px]">
                {song.deva}
              </span>
            </div>
            <span className="text-muted-foreground hidden text-sm sm:inline">
              {song.tag}
            </span>
            <span className="bg-muted text-primary rounded-full px-3 py-1 text-sm font-bold whitespace-nowrap">
              Key {song.key}
            </span>
          </div>
        ))}
      </div>
      <div className="bg-muted flex flex-wrap items-center gap-3 rounded-2xl py-3 pr-3 pl-4">
        <Link2 className="text-primary size-4.5" />
        <span className="min-w-0 flex-1 font-mono text-sm break-all">
          shrutibook.com/your-name/book
        </span>
        <span className="bg-primary text-primary-foreground inline-flex min-h-11 items-center rounded-full px-4 text-[15px] font-bold">
          Copy link
        </span>
      </div>
    </div>
  )
}
