const UPCOMING = [
  { date: 'DEC 14', name: 'Full Moon Kirtan' },
  { date: 'JAN 4', name: 'New Year Song Circle' },
]

const SONGS = [
  { title: 'Om Namah Shivaya', key: 'D' },
  { title: 'Govinda Jaya Jaya', key: 'G' },
  { title: 'Jai Ma', key: 'Am' },
  { title: 'Sita Ram', key: 'C' },
]

const LABEL =
  'text-muted-foreground text-xs font-bold tracking-[0.12em] uppercase'

/** An artist's site in a browser window: bio, links, events, songs. */
export function WebsiteMock() {
  return (
    <div className="flex flex-col">
      <div className="border-border bg-muted flex items-center gap-3.5 border-b px-5 py-3.5">
        <span className="flex gap-1.5">
          {[0, 1, 2].map((dot) => (
            <span key={dot} className="size-2.5 rounded-full bg-gray-300" />
          ))}
        </span>
        <span className="bg-background text-muted-foreground min-w-0 flex-1 rounded-full px-3.5 py-1.5 font-mono text-[13px] break-all">
          your-name.shrutibook.com
        </span>
      </div>
      <div className="flex flex-col gap-7 p-5 sm:p-9">
        <div className="flex flex-wrap items-center gap-5">
          <span className="bg-border font-(family-name:--font-deva) text-primary flex size-22 shrink-0 items-center justify-center rounded-full pt-2 text-4xl">
            श्रु
          </span>
          <div className="flex min-w-60 flex-1 flex-col gap-1.5">
            <span className="font-(family-name:--font-display) text-[34px] leading-none font-bold">
              Your name
            </span>
            <span className="text-muted-foreground leading-snug">
              Who you are and what you sing, in a line.
            </span>
            <span className="mt-1 flex flex-wrap gap-2 text-sm">
              {['Instagram', 'YouTube', 'Spotify'].map((link) => (
                <span
                  key={link}
                  className="rounded-full border border-gray-300 px-3 py-1"
                >
                  {link}
                </span>
              ))}
            </span>
          </div>
        </div>
        <div className="flex flex-col gap-6 sm:flex-row">
          <div className="flex min-w-0 flex-[1.2] flex-col gap-2.5">
            <span className={LABEL}>Upcoming</span>
            {UPCOMING.map((event) => (
              <div
                key={event.name}
                className="bg-muted flex items-center gap-3 rounded-2xl p-3"
              >
                <span className="text-primary w-13 text-[13px] font-bold">
                  {event.date}
                </span>
                <span className="flex-1">{event.name}</span>
                <span className="text-primary text-sm font-bold">RSVP</span>
              </div>
            ))}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2.5">
            <span className={LABEL}>Songs we sing</span>
            {SONGS.map((song) => (
              <div
                key={song.title}
                className="border-border flex justify-between gap-2 border-b py-1.5"
              >
                <span className="font-(family-name:--font-display)">
                  {song.title}
                </span>
                <span className="text-muted-foreground text-[13px]">
                  {song.key}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
