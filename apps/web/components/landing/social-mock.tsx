import { Zap } from 'lucide-react'

import { ShrutiTicks } from './shruti-ticks'

const POSTS = [
  {
    channel: 'Instagram',
    format: 'Post',
    ratio: 'aspect-square',
    caption: 'Full moon, full voices. Join us Saturday — RSVP in bio.',
    status: 'Scheduled · Tue',
    tone: 'text-primary',
    dot: 'bg-primary',
    needsApproval: false,
  },
  {
    channel: 'Facebook',
    format: 'Event',
    ratio: 'aspect-video',
    caption: 'Kirtan under the full moon, Dec 14 at 7 pm. All voices welcome.',
    status: 'Needs your OK',
    tone: 'text-red-600',
    dot: 'bg-red-600',
    needsApproval: true,
  },
  {
    channel: 'Email & SMS',
    format: 'Reminder',
    ratio: 'aspect-video',
    caption: 'See you tomorrow at 7 — here’s the setlist.',
    status: 'Day before',
    tone: 'text-muted-foreground',
    dot: 'bg-gray-500',
    needsApproval: false,
  },
] as const

/** Publishing an event fans out into drafted, scheduled posts. */
export function SocialMock() {
  return (
    <div className="flex flex-col gap-4 p-5 sm:p-8">
      <div className="bg-muted flex max-w-full items-center gap-3 self-start rounded-2xl px-4 py-3">
        <span className="bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-[10px]">
          <Zap className="size-4.5" />
        </span>
        <span className="flex flex-col">
          <span className="text-muted-foreground text-[13px]">
            When you publish
          </span>
          <span className="font-bold">Full Moon Kirtan · Sat Dec 14</span>
        </span>
      </div>
      <span className="ml-[31px] h-5 w-0.5 bg-gray-300" />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-4">
        {POSTS.map((post) => (
          <div
            key={post.channel}
            className="bg-muted flex flex-col gap-3 rounded-[18px] p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold">{post.channel}</span>
              <span className="text-muted-foreground text-xs">
                {post.format}
              </span>
            </div>
            <div
              className={`${post.ratio} bg-background border-border flex flex-col justify-between rounded-xl border p-3.5`}
            >
              <span className="font-(family-name:--font-display) text-[13px] font-bold">
                Shruti<span className="text-primary font-normal">Book</span>
              </span>
              <span className="flex flex-col gap-1.5">
                <span className="font-(family-name:--font-display) text-xl leading-none font-bold">
                  Full Moon Kirtan
                </span>
                <ShrutiTicks />
              </span>
            </div>
            <p className="text-sm leading-snug">{post.caption}</p>
            <div className="mt-auto flex items-center justify-between gap-2">
              <span
                className={`flex items-center gap-1.5 text-[13px] font-bold ${post.tone}`}
              >
                <span className={`size-2 rounded-full ${post.dot}`} />
                {post.status}
              </span>
              {post.needsApproval && (
                <span className="bg-primary text-primary-foreground inline-flex min-h-9 items-center rounded-full px-3.5 text-[13px] font-bold">
                  Approve
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
