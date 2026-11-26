import { KEYBOARD, noteName, pitchName } from '@/lib/songbook/piano'

const BLACK_KEYS = new Set([1, 3, 6, 8, 10])
const MIDDLE_C = 60

const KEYS = Array.from(
  { length: KEYBOARD.high - KEYBOARD.low + 1 },
  (_, i) => KEYBOARD.low + i,
)
const WHITE_COUNT = KEYS.filter((note) => !BLACK_KEYS.has(note % 12)).length

/** A colour per finger (thumb = 1), on its key now and its dot for the next
 * chord, so each finger's move reads at a glance. All light enough for the
 * dark finger numbers. */
const FINGER_COLORS: Record<number, string> = {
  1: 'bg-amber-400',
  2: 'bg-lime-400',
  3: 'bg-sky-400',
  4: 'bg-violet-400',
  5: 'bg-rose-400',
}
/** For a key with no usual finger, e.g. a chord of six notes. */
const NO_FINGER_COLOR = 'bg-amber-400'

function fingerColor(finger: number | null): string {
  return finger === null
    ? NO_FINGER_COLOR
    : (FINGER_COLORS[finger] ?? NO_FINGER_COLOR)
}

interface PianoKeyboardProps {
  /** The chord to play now, low to high. */
  notes: number[]
  /** The finger for each of `notes`; null shows none. */
  fingers: (number | null)[]
  /** The chord coming up, marked with a dot per note. */
  nextNotes: number[]
  /** The finger for each of `nextNotes`, so its dot takes that colour. */
  nextFingers: (number | null)[]
  /** Spoken in place of the drawing. */
  label: string
  className?: string
}

/** Two octaves of piano (C3–C5) with a chord's keys lit and numbered with
 * fingers, each finger its own colour, and a dot in that colour where each
 * finger goes for the next chord. A picture, not an input. */
export function PianoKeyboard({
  notes,
  fingers,
  nextNotes,
  nextFingers,
  label,
  className = '',
}: PianoKeyboardProps) {
  let whiteIndex = 0
  const keys = KEYS.map((note) => {
    const isBlack = BLACK_KEYS.has(note % 12)
    // A black key sits on the line after the white keys before it.
    const left = (whiteIndex / WHITE_COUNT) * 100
    if (!isBlack) whiteIndex++
    const at = notes.indexOf(note)
    const nextAt = nextNotes.indexOf(note)
    const finger = at === -1 ? null : (fingers[at] ?? null)
    return {
      note,
      isBlack,
      left,
      isOn: at !== -1,
      finger,
      color: fingerColor(finger),
      isNext: nextAt !== -1,
      nextFinger: nextAt === -1 ? null : (nextFingers[nextAt] ?? null),
    }
  })

  return (
    <div
      role="img"
      aria-label={label}
      className={`relative select-none ${className}`}
    >
      {keys
        .filter((key) => !key.isBlack)
        .map((key) => (
          <div
            key={key.note}
            aria-hidden="true"
            style={{
              left: `${key.left}%`,
              width: `${100 / WHITE_COUNT}%`,
            }}
            className={`absolute inset-y-0 flex flex-col items-center justify-end gap-1.5 rounded-b-md border border-t-0 border-stone-900 pb-2 transition-colors ${
              key.isOn ? key.color : 'bg-stone-50'
            }`}
          >
            {key.isNext ? <NextDot finger={key.nextFinger} /> : null}
            {key.finger ? (
              <Finger finger={key.finger} className="size-6 text-sm" />
            ) : null}
            <span
              className={`text-[10px] font-semibold whitespace-nowrap sm:text-xs ${
                key.isOn ? 'text-stone-900' : 'text-stone-500'
              }`}
            >
              {key.isOn
                ? pitchName(key.note)
                : key.note % 12 === 0
                  ? noteName(key.note)
                  : ''}
              {key.note === MIDDLE_C && !key.isOn ? (
                <span className="block text-center font-normal">mid</span>
              ) : null}
            </span>
          </div>
        ))}
      {keys
        .filter((key) => key.isBlack)
        .map((key) => (
          <div
            key={key.note}
            aria-hidden="true"
            style={{
              left: `${key.left}%`,
              width: `${(100 / WHITE_COUNT) * 0.62}%`,
            }}
            className={`absolute top-0 z-10 flex h-[60%] -translate-x-1/2 flex-col items-center justify-end gap-1 rounded-b-md pb-1.5 transition-colors ${
              key.isOn
                ? `${key.color} ring-2 ring-stone-900`
                : 'bg-stone-900 shadow-[inset_0_-5px_0_#44403c]'
            }`}
          >
            {key.isNext ? <NextDot finger={key.nextFinger} /> : null}
            {key.finger ? (
              <Finger finger={key.finger} className="size-5 text-xs" />
            ) : null}
            {key.isOn ? (
              <span className="text-[10px] font-semibold text-stone-900">
                {pitchName(key.note)}
              </span>
            ) : null}
          </div>
        ))}
    </div>
  )
}

/** Where a finger goes for the next chord, in that finger's colour. */
function NextDot({ finger }: { finger: number | null }) {
  return (
    <span
      className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-stone-900 text-[10px] opacity-50 leading-none font-bold text-stone-900 ${fingerColor(finger)}`}
    >
      {finger}
    </span>
  )
}

function Finger({ finger, className }: { finger: number; className: string }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full bg-stone-900 font-semibold text-stone-50 ${className}`}
    >
      {finger}
    </span>
  )
}
