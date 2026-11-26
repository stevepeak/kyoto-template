/** Hosts the in-app player may frame — mirrored in `security-headers.js`. */
const YOUTUBE_EMBED = 'https://www.youtube-nocookie.com/embed/'
const SPOTIFY_EMBED = 'https://open.spotify.com/embed/'

const YOUTUBE_ID = /^[\w-]{11}$/
const SPOTIFY_KINDS = new Set(['track', 'album', 'playlist', 'episode'])

function parseUrl(url: string): URL | null {
  try {
    return new URL(url)
  } catch {
    return null
  }
}

/** A YouTube watch/share/shorts link → its privacy-mode embed URL. */
export function youtubeEmbedUrl(args: { url: string }): string | null {
  const url = parseUrl(args.url)
  if (!url) return null
  const host = url.hostname.replace(/^(?:www|m|music)\./, '')
  let id: string | null = null
  if (host === 'youtu.be') {
    id = url.pathname.slice(1)
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const [first, second] = url.pathname.split('/').filter(Boolean)
    id =
      first === 'watch'
        ? url.searchParams.get('v')
        : first === 'shorts' || first === 'embed' || first === 'live'
          ? (second ?? null)
          : null
  }
  return id && YOUTUBE_ID.test(id) ? `${YOUTUBE_EMBED}${id}?autoplay=1` : null
}

/** An `open.spotify.com` track/album/playlist/episode link → its embed URL. */
export function spotifyEmbedUrl(args: { url: string }): string | null {
  const url = parseUrl(args.url)
  if (url?.hostname !== 'open.spotify.com') return null
  // Localised links look like `/intl-de/track/<id>`.
  const parts = url.pathname
    .split('/')
    .filter((part) => part && !part.startsWith('intl-'))
  const [kind, id] = parts
  if (!kind || !id || !SPOTIFY_KINDS.has(kind) || !/^\w+$/.test(id)) {
    return null
  }
  return `${SPOTIFY_EMBED}${kind}/${id}`
}
