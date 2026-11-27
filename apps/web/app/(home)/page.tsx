import type { Metadata } from 'next'
import { headers } from 'next/headers'
import Link from 'next/link'

import { EventsMock } from '@/components/landing/events-mock'
import { FeatureRow } from '@/components/landing/feature-row'
import { LANDING_FONT_VARIABLES } from '@/components/landing/fonts'
import { HeroPanel } from '@/components/landing/hero-panel'
import { SocialMock } from '@/components/landing/social-mock'
import { SongbookMock } from '@/components/landing/songbook-mock'
import { WebsiteMock } from '@/components/landing/website-mock'
import { Wordmark } from '@/components/landing/wordmark'
import { ShareLinks } from '@/components/share/share-links'
import { getAuth } from '@/lib/auth'
import { PRIVACY_HREF, TERMS_HREF } from '@/lib/legal/links'
import { resourceUrl } from '@/lib/mcp-resources'

// Title, description and social cards come from the root layout.
export const metadata: Metadata = { alternates: { canonical: '/' } }

// Reads the session (D1) — never prerender at build time.
export const dynamic = 'force-dynamic'

const PRIMARY_CTA =
  'bg-primary text-primary-foreground hover:bg-primary-hover inline-flex min-h-13 items-center rounded-full px-7 text-[17px] font-bold'
const SECONDARY_CTA =
  'hover:border-foreground inline-flex min-h-13 items-center rounded-full border-[1.5px] border-gray-300 px-6 text-[17px] font-medium'

const NAV = [
  { href: '#songbook', label: 'Songbook' },
  { href: '#events', label: 'Events' },
  { href: '#website', label: 'Website' },
  { href: '#social', label: 'Social' },
]

/**
 * The public homepage, always in Temple Night. Identical for visitors and
 * signed-in users (who get "Open app" in place of the sign-up calls).
 */
export default async function HomePage() {
  const session = await getAuth().api.getSession({ headers: await headers() })
  const start = session
    ? { href: '/songs', label: 'Open app' }
    : { href: '/login', label: 'Start your book' }

  return (
    <div
      className={`dark ${LANDING_FONT_VARIABLES} bg-background text-foreground min-h-screen font-(family-name:--font-body)`}
    >
      <div className="mx-auto flex max-w-[1240px] flex-col px-4 sm:px-8 lg:px-12">
        <header className="flex flex-wrap items-center justify-between gap-4 py-6">
          <Link href="/" aria-label="ShrutiBook home">
            <Wordmark />
          </Link>
          <nav aria-label="Features" className="hidden gap-6 md:flex">
            {NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="hover:text-primary"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {!session && (
              <Link
                href="/login"
                className="hover:text-primary inline-flex min-h-11 items-center px-4 font-medium"
              >
                Sign in
              </Link>
            )}
            <Link
              href={start.href}
              className="bg-primary text-primary-foreground hover:bg-primary-hover inline-flex min-h-11 items-center rounded-full px-5 font-bold"
            >
              {start.label}
            </Link>
          </div>
        </header>

        <main>
          <section className="flex flex-col gap-12 py-14 lg:flex-row lg:items-center lg:py-24">
            <div className="flex flex-col gap-6 lg:w-[42%] lg:shrink-0">
              <p className="text-muted-foreground text-sm font-medium tracking-[0.14em] uppercase">
                For kirtan leaders &amp; song circles
              </p>
              <h1 className="font-(family-name:--font-display) text-[40px] leading-[1.05] font-bold sm:text-5xl lg:text-[64px]">
                Your songs, your gatherings, your sound —{' '}
                <span className="text-primary">in one book.</span>
              </h1>
              <p className="text-muted-foreground max-w-md text-[19px] leading-normal">
                Keep every chant with its chords, invite your circle, give
                yourself a home on the web, and let the posts write themselves.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link href={start.href} className={PRIMARY_CTA}>
                  {start.label}
                </Link>
                <a href="#songbook" className={SECONDARY_CTA}>
                  See how it works
                </a>
              </div>
            </div>
            <HeroPanel />
          </section>

          <FeatureRow
            id="songbook"
            number="01"
            eyebrow="Songbook"
            title="Build and share your music book"
            statements={[
              'Chords, lyrics, Devanagari and pronunciation on one page.',
              'Change key or capo in one tap.',
              'Share a link — your circle sings along on their phones.',
            ]}
          >
            <SongbookMock />
          </FeatureRow>

          <FeatureRow
            id="events"
            number="02"
            eyebrow="Events"
            title="Create events with RSVP"
            statements={[
              'Date, place, setlist and who leads each song.',
              'Fans RSVP in one tap. You see who’s coming.',
              'Reminders go out on their own.',
            ]}
          >
            <EventsMock />
          </FeatureRow>

          <FeatureRow
            id="website"
            number="03"
            eyebrow="Website"
            title="Your artist website"
            statements={[
              'Built from your songbook and events. No site builder.',
              'Bio, links, upcoming gatherings, the songs you sing.',
              'Always up to date — add an event, it’s live.',
            ]}
          >
            <WebsiteMock />
          </FeatureRow>

          <FeatureRow
            id="social"
            number="04"
            eyebrow="Social"
            title="Social posts that share your music for you"
            statements={[
              'Publish an event — posts are drafted for each channel.',
              'Approve once. They go out on schedule.',
              'New recordings and songs get shared too.',
            ]}
          >
            <SocialMock />
          </FeatureRow>

          <section className="bg-primary text-primary-foreground mt-12 flex flex-col gap-8 rounded-[28px] p-7 sm:p-14 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-2">
              <span className="font-(family-name:--font-deva) text-2xl">
                श्रुति
              </span>
              <h2 className="font-(family-name:--font-display) text-[32px] leading-[1.05] font-bold sm:text-5xl">
                Bring your songs. We’ll hold the book.
              </h2>
              {/* TODO: pricing line once plans are set. */}
              <p className="text-lg">Import your first songs in minutes.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href={start.href}
                className="bg-background text-foreground inline-flex min-h-13 items-center rounded-full px-7 text-[17px] font-bold hover:opacity-90"
              >
                {start.label}
              </Link>
              <Link
                href="/pricing"
                className="inline-flex min-h-13 items-center rounded-full border-[1.5px] border-current px-6 text-[17px] font-bold hover:opacity-80"
              >
                See pricing
              </Link>
            </div>
          </section>
        </main>

        <footer className="text-muted-foreground flex flex-col gap-6 py-10 text-[15px] md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-1">
            <Wordmark ticks={false} />
            <span>For kirtan and song circles.</span>
          </div>
          <ShareLinks url={resourceUrl('/')} />
          <nav aria-label="Legal" className="flex gap-5">
            <Link href="/pricing" className="hover:text-foreground">
              Pricing
            </Link>
            <Link href={PRIVACY_HREF} className="hover:text-foreground">
              Privacy
            </Link>
            <Link href={TERMS_HREF} className="hover:text-foreground">
              Terms
            </Link>
          </nav>
        </footer>
      </div>
    </div>
  )
}
