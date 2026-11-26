import { describe, expect, test } from 'bun:test'

import { schema } from '@app/db'
import { freshDb } from '@app/db/testing'
import type { WorkflowsRpc } from '@app/workflows-client'

import { createCaller } from './index'

const workflows = {} as WorkflowsRpc
const ada = { id: 'u-1', email: 'ada@test', name: 'Ada' }
const bob = { id: 'u-2', email: 'bob@test', name: 'Bob' }

async function setup() {
  const db = freshDb()
  for (const user of [ada, bob]) {
    await db.insert(schema.user).values({
      ...user,
      emailVerified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
  }
  return {
    db,
    asAda: createCaller({ db, user: ada, workflows }),
    asBob: createCaller({ db, user: bob, workflows }),
  }
}

function songInput(title: string) {
  return {
    title,
    artist: '',
    key: 'G',
    capo: 2,
    meaning: null,
  }
}

describe('songs', () => {
  test('stores tags, links and lyrics', async () => {
    const { asAda } = await setup()
    const lyrics = {
      lines: [
        {
          id: 'l1',
          text: 'Om namah shivaya',
          chords: [{ id: 'c1', name: 'G', at: 3 }],
          section: 'Chorus',
        },
      ],
    }
    const { id } = await asAda.songs.create({
      ...songInput('Om Namah Shivaya'),
      spotifyUrl: 'https://open.spotify.com/track/1',
      tags: ['slow', 'slow', 'morning'],
      lyrics,
    })
    expect(await asAda.songs.get({ id })).toMatchObject({
      spotifyUrl: 'https://open.spotify.com/track/1',
      tags: ['slow', 'morning'],
      lyrics,
    })

    await asAda.songs.update({ ...songInput('Om Namah Shivaya'), id })
    expect(await asAda.songs.get({ id })).toMatchObject({
      tags: [],
      lyrics: null,
    })
  })

  test('stores piano voicings, none by default', async () => {
    const { asAda } = await setup()
    const { id } = await asAda.songs.create(songInput('Mahamantra'))
    expect((await asAda.songs.get({ id })).pianoVoicings).toEqual({})

    const pianoVoicings = { F: [57, 60, 65] }
    await asAda.songs.update({ ...songInput('Mahamantra'), id, pianoVoicings })
    expect((await asAda.songs.get({ id })).pianoVoicings).toEqual(pianoVoicings)

    await expect(
      asAda.songs.update({
        ...songInput('Mahamantra'),
        id,
        pianoVoicings: { F: [200] },
      }),
    ).rejects.toThrow()
  })

  test('create, list A–Z, update and delete', async () => {
    const { asAda } = await setup()
    const { id } = await asAda.songs.create(songInput('Om Namah Shivaya'))
    await asAda.songs.create(songInput('Mahamantra'))

    const list = await asAda.songs.list()
    expect(list.map((song) => song.title)).toEqual([
      'Mahamantra',
      'Om Namah Shivaya',
    ])

    // An empty box is stored as "not set".
    expect((await asAda.songs.get({ id })).artist).toBeNull()

    await asAda.songs.update({ ...songInput('Om Namah'), id, capo: 0 })
    const updated = await asAda.songs.get({ id })
    expect(updated).toMatchObject({ title: 'Om Namah', capo: 0 })

    await asAda.songs.delete({ id })
    await expect(asAda.songs.get({ id })).rejects.toThrow('NOT_FOUND')
  })

  test("another user's song is invisible and untouchable", async () => {
    const { asAda, asBob } = await setup()
    const { id } = await asAda.songs.create(songInput('Mahamantra'))

    expect(await asBob.songs.list()).toEqual([])
    await expect(asBob.songs.get({ id })).rejects.toThrow('NOT_FOUND')
    await expect(
      asBob.songs.update({ ...songInput('Stolen'), id }),
    ).rejects.toThrow('NOT_FOUND')
    await asBob.songs.delete({ id })
    expect((await asAda.songs.get({ id })).title).toBe('Mahamantra')
  })
})

describe('events', () => {
  test('setSongs replaces the list and keeps the given order', async () => {
    const { asAda } = await setup()
    const a = await asAda.songs.create(songInput('A'))
    const b = await asAda.songs.create(songInput('B'))
    const c = await asAda.songs.create(songInput('C'))
    const event = await asAda.events.create({
      name: 'Full moon kirtan',
      date: '2026-12-04',
    })

    await asAda.events.setSongs({ id: event.id, songIds: [c.id, a.id, b.id] })
    await asAda.events.setSongs({ id: event.id, songIds: [b.id, c.id] })

    const loaded = await asAda.events.get({ id: event.id })
    expect(loaded.songs.map((song) => song.title)).toEqual(['B', 'C'])
    expect(await asAda.events.list()).toEqual([
      {
        id: event.id,
        name: 'Full moon kirtan',
        date: '2026-12-04',
        time: null,
        location: null,
        link: null,
        songCount: 2,
      },
    ])

    await asAda.events.setSongs({ id: event.id, songIds: [] })
    expect((await asAda.events.get({ id: event.id })).songs).toEqual([])
  })

  test('deleting a song drops it from its events', async () => {
    const { asAda } = await setup()
    const a = await asAda.songs.create(songInput('A'))
    const b = await asAda.songs.create(songInput('B'))
    const event = await asAda.events.create({ name: 'Circle', date: null })
    await asAda.events.setSongs({ id: event.id, songIds: [a.id, b.id] })

    await asAda.songs.delete({ id: a.id })

    const loaded = await asAda.events.get({ id: event.id })
    expect(loaded.songs.map((song) => song.title)).toEqual(['B'])
  })

  test("rejects another user's event and another user's songs", async () => {
    const { asAda, asBob } = await setup()
    const adaSong = await asAda.songs.create(songInput('A'))
    const adaEvent = await asAda.events.create({ name: 'Circle', date: null })
    const bobEvent = await asBob.events.create({ name: 'Bob', date: null })

    await expect(asBob.events.get({ id: adaEvent.id })).rejects.toThrow(
      'NOT_FOUND',
    )
    await expect(
      asBob.events.setSongs({ id: adaEvent.id, songIds: [] }),
    ).rejects.toThrow('NOT_FOUND')
    await expect(
      asBob.events.setSongs({ id: bobEvent.id, songIds: [adaSong.id] }),
    ).rejects.toThrow('NOT_FOUND')
  })
})

describe('site', () => {
  test('home shows only public songs and upcoming events', async () => {
    const { db, asAda } = await setup()
    const anon = createCaller({ db, user: null, workflows })
    await asAda.songs.create(songInput('Private'))
    await asAda.songs.create({ ...songInput('Shared'), isPublic: true })
    await asAda.events.create({ name: 'Past', date: '2000-01-01' })
    await asAda.events.create({ name: 'Undated', date: null })
    await asAda.events.create({ name: 'Next', date: '2999-01-01' })
    await asAda.site.createRegularEvent({
      name: 'Open Jam',
      schedule: 'Wed 7pm',
      location: null,
    })

    const home = await anon.site.home()
    expect(home.songs.map((song) => song.title)).toEqual(['Shared'])
    expect(home.upcomingEvents.map((event) => event.name)).toEqual(['Next'])
    expect(home.regularEvents.map((event) => event.name)).toEqual(['Open Jam'])
  })

  test('visitors can suggest a song and join the list once', async () => {
    const { db, asAda } = await setup()
    const anon = createCaller({ db, user: null, workflows })
    await anon.site.suggestSong({ name: 'Govinda', link: '', notes: null })
    await expect(
      anon.site.suggestSong({ name: 'x', link: 'javascript:1', notes: null }),
    ).rejects.toThrow()
    await anon.site.subscribe({ name: null, email: 'Fan@Test.com' })
    await anon.site.subscribe({ name: 'Fan', email: 'fan@test.com' })

    expect((await asAda.site.suggestions()).map((s) => s.name)).toEqual([
      'Govinda',
    ])
    expect((await asAda.site.subscribers()).map((s) => s.email)).toEqual([
      'fan@test.com',
    ])
    await expect(anon.site.subscribers()).rejects.toThrow('UNAUTHORIZED')
  })
})

describe('songMedia', () => {
  test('lists and renames only the owner’s files', async () => {
    const { db, asAda, asBob } = await setup()
    const { id: songId } = await asAda.songs.create(songInput('Jaya Ma'))
    await db.insert(schema.songMedia).values({
      id: 'm1',
      userId: ada.id,
      songId,
      kind: 'audio',
      name: 'Take 1.m4a',
      r2Key: `${ada.id}/k1`,
      contentType: 'audio/mp4',
      sizeBytes: 1234,
      createdAt: new Date(),
    })

    expect(await asAda.songMedia.list({ songId })).toMatchObject([
      { id: 'm1', kind: 'audio', name: 'Take 1.m4a' },
    ])
    expect(await asBob.songMedia.list({ songId })).toEqual([])
    await expect(
      asBob.songMedia.rename({ id: 'm1', name: 'Mine' }),
    ).rejects.toThrow('NOT_FOUND')

    await asAda.songMedia.rename({ id: 'm1', name: 'Best take' })
    expect(await asAda.songMedia.list({ songId })).toMatchObject([
      { name: 'Best take' },
    ])
  })
})
