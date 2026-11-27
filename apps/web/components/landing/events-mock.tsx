const PLAYING = [
  { initials: 'AR', role: 'Lead' },
  { initials: 'KM', role: 'Harmonium' },
  { initials: 'DT', role: 'Tabla' },
]

const SETLIST = [
  { title: 'Om Namah Shivaya', note: 'Opening · slow' },
  { title: 'Govinda Jaya Jaya', note: 'Call & response' },
  { title: 'Jai Ma', note: 'Capo 5' },
  { title: 'Sita Ram', note: 'Closing · x3' },
]

const LABEL =
  'text-muted-foreground text-xs font-bold tracking-[0.12em] uppercase'

/** An event card with who's playing, the setlist and RSVP. */
export function EventsMock() {
  return (
    <div className="flex flex-col gap-6 p-5 sm:flex-row sm:p-8">
      <div className="flex min-w-0 flex-1 flex-col gap-5">
        <div className="flex items-center gap-4">
          <div className="bg-primary text-primary-foreground flex h-20 w-18 shrink-0 flex-col items-center justify-center rounded-2xl text-xs font-bold tracking-widest">
            SAT
            <span className="font-(family-name:--font-display) text-[32px] leading-none tracking-normal">
              14
            </span>
            DEC
          </div>
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="font-(family-name:--font-display) text-[26px] leading-tight font-bold">
              Full Moon Kirtan
            </span>
            <span className="text-muted-foreground text-[15px]">
              7:00 pm · Community hall
            </span>
          </div>
        </div>
        <div className="flex flex-col gap-2.5">
          <span className={LABEL}>Playing</span>
          <div className="flex flex-wrap gap-2">
            {PLAYING.map((artist) => (
              <span
                key={artist.initials}
                className="bg-muted flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-sm"
              >
                <span className="bg-border text-primary flex size-7 items-center justify-center rounded-full text-xs font-bold">
                  {artist.initials}
                </span>
                {artist.role}
              </span>
            ))}
          </div>
        </div>
        <div className="bg-muted flex flex-col gap-3 rounded-[18px] p-4">
          <span className="font-bold">Will you be there?</span>
          <div className="flex gap-2 text-[15px]">
            <span className="bg-primary text-primary-foreground flex min-h-11 flex-1 items-center justify-center rounded-full font-bold">
              Going
            </span>
            <span className="flex min-h-11 flex-1 items-center justify-center rounded-full border-[1.5px] border-gray-300 font-medium">
              Maybe
            </span>
          </div>
          <span className="text-muted-foreground text-sm">
            18 going · 6 maybe
          </span>
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <span className={LABEL}>Setlist</span>
        {SETLIST.map((song, i) => (
          <div
            key={song.title}
            className="bg-muted flex items-center gap-3 rounded-xl px-3 py-2.5"
          >
            <span className="text-primary w-4.5 text-sm font-bold">
              {i + 1}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="font-(family-name:--font-display) text-[17px] leading-tight">
                {song.title}
              </span>
              <span className="text-muted-foreground text-[13px]">
                {song.note}
              </span>
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
