import { describe, expect, test } from 'bun:test'

import { spotifyEmbedUrl, youtubeEmbedUrl } from './embed'

const EMBED = 'https://www.youtube-nocookie.com/embed/mrbqpveS5mg?autoplay=1'

describe('youtubeEmbedUrl', () => {
  test('handles watch, share, shorts and music links', () => {
    for (const url of [
      'https://www.youtube.com/watch?v=mrbqpveS5mg',
      'https://youtube.com/watch?v=mrbqpveS5mg&t=42s',
      'https://youtu.be/mrbqpveS5mg?si=abc',
      'https://www.youtube.com/shorts/mrbqpveS5mg',
      'https://music.youtube.com/watch?v=mrbqpveS5mg',
    ]) {
      expect(youtubeEmbedUrl({ url })).toBe(EMBED)
    }
  })

  test('rejects other links', () => {
    expect(youtubeEmbedUrl({ url: 'https://youtube.com/@channel' })).toBeNull()
    expect(
      youtubeEmbedUrl({ url: 'https://evil.com/watch?v=mrbqpveS5mg' }),
    ).toBeNull()
    expect(youtubeEmbedUrl({ url: 'not a url' })).toBeNull()
  })
})

describe('spotifyEmbedUrl', () => {
  test('handles track, album and localised links', () => {
    expect(
      spotifyEmbedUrl({
        url: 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC?si=x',
      }),
    ).toBe('https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC')
    expect(
      spotifyEmbedUrl({ url: 'https://open.spotify.com/intl-de/album/abc123' }),
    ).toBe('https://open.spotify.com/embed/album/abc123')
  })

  test('rejects other links', () => {
    expect(
      spotifyEmbedUrl({ url: 'https://open.spotify.com/user/x' }),
    ).toBeNull()
    expect(spotifyEmbedUrl({ url: 'https://spotify.com/track/abc' })).toBeNull()
  })
})
