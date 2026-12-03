import { schema } from '@app/db'
import { addBand, freshDb } from '@app/db/testing'
import type { WorkflowsRpc } from '@app/workflows-client'
import { describe, expect, test } from 'bun:test'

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
  await addBand(db, {
    id: 'b-1',
    slug: 'ada-band',
    members: [{ userId: ada.id }],
  })
  await addBand(db, {
    id: 'b-2',
    slug: 'bob-band',
    members: [{ userId: bob.id }],
  })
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
          chords: [{ id: 'c1', name: 'G', at: 0, step: 4 }],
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

    // "No capo" (0) and "never picked" (null) are kept apart.
    await asAda.songs.update({ ...songInput('Om Namah'), id, capo: null })
    expect((await asAda.songs.get({ id })).capo).toBeNull()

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
    await expect(asBob.songs.patch({ id, title: 'Stolen' })).rejects.toThrow(
      'NOT_FOUND',
    )
    await asBob.songs.delete({ id })
    expect((await asAda.songs.get({ id })).title).toBe('Mahamantra')
  })

  test('patch changes only the fields passed', async () => {
    const { asAda } = await setup()
    const { id } = await asAda.songs.create({
      ...songInput('Mahamantra'),
      bpm: 90,
      tags: ['slow'],
      pianoVoicings: { F: [57, 60, 65] },
    })
    await asAda.songs.patch({ id, title: 'Hare Krishna', tags: ['morning'] })
    expect(await asAda.songs.get({ id })).toMatchObject({
      title: 'Hare Krishna',
      key: 'G',
      capo: 2,
      bpm: 90,
      tags: ['morning'],
      pianoVoicings: { F: [57, 60, 65] },
    })
    expect((await asAda.tags.list()).map((t) => t.name)).toContain('morning')
  })
})

describe('tags', () => {
  test("retag adds and removes tags on many songs, only the owner's", async () => {
    const { asAda, asBob } = await setup()
    const a = await asAda.songs.create({ ...songInput('A'), tags: ['slow'] })
    const b = await asAda.songs.create({ ...songInput('B'), tags: ['fast'] })
    const bobs = await asBob.songs.create({ ...songInput('C'), tags: [] })

    expect(
      await asAda.songs.retag({
        ids: [a.id, b.id, bobs.id],
        add: ['morning'],
        remove: ['fast'],
      }),
    ).toEqual({ updated: 2 })
    const list = await asAda.songs.list()
    expect(list.map((song) => song.tags)).toEqual([
      ['slow', 'morning'],
      ['morning'],
    ])
    expect((await asBob.songs.get({ id: bobs.id })).tags).toEqual([])
    expect((await asAda.tags.list()).map((tag) => tag.name)).toContain(
      'morning',
    )
  })

  test('update keeps the look on rename and merges onto an existing tag', async () => {
    const { asAda } = await setup()
    const { id } = await asAda.songs.create({
      ...songInput('Mahamantra'),
      tags: ['slow', 'calm'],
    })
    const byName = async () => {
      return new Map((await asAda.tags.list()).map((t) => [t.name, t]))
    }

    const slow = (await byName()).get('slow')!
    await asAda.tags.update({ id: slow.id, color: 'teal', icon: 'moon' })
    await asAda.tags.update({ id: slow.id, name: 'gentle' })
    expect((await byName()).get('gentle')).toMatchObject({
      id: slow.id,
      color: 'teal',
      icon: 'moon',
    })
    expect((await asAda.songs.get({ id })).tags).toEqual(['gentle', 'calm'])

    const calm = (await byName()).get('calm')!
    await asAda.tags.update({ id: calm.id, name: 'gentle' })
    expect([...(await byName()).keys()]).toEqual(['gentle'])
    expect((await asAda.songs.get({ id })).tags).toEqual(['gentle'])
  })
})

describe('events', () => {
  test('update replaces the song list and keeps the given order', async () => {
    const { asAda } = await setup()
    const a = await asAda.songs.create(songInput('A'))
    const b = await asAda.songs.create(songInput('B'))
    const c = await asAda.songs.create(songInput('C'))
    const event = await asAda.events.create({
      name: 'Full moon kirtan',
      date: '2026-12-04',
    })

    await asAda.events.update({
      id: event.id,
      songs: [
        { songId: c.id, note: null },
        { songId: a.id, note: null },
        { songId: b.id, note: null },
      ],
    })
    await asAda.events.update({
      id: event.id,
      songs: [
        { songId: b.id, note: null },
        { songId: c.id, note: null },
      ],
    })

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
        todoCount: 7,
        todoDoneCount: 0,
      },
    ])

    await asAda.events.update({ id: event.id, songs: [] })
    expect((await asAda.events.get({ id: event.id })).songs).toEqual([])
  })

  test('update saves fields and song notes, leaving the rest as is', async () => {
    const { asAda } = await setup()
    const a = await asAda.songs.create(songInput('A'))
    const b = await asAda.songs.create(songInput('B'))
    const event = await asAda.events.create({ name: 'Circle', date: null })

    await asAda.events.update({
      id: event.id,
      songs: [
        { songId: b.id, note: '  start slow  ' },
        { songId: a.id, note: '' },
        { songId: b.id, note: 'duplicate, dropped' },
      ],
    })
    await asAda.events.update({
      id: event.id,
      name: 'Full moon circle',
      date: '2026-12-04',
      mapsUrl: 'https://maps.google.com/?q=park',
    })

    const loaded = await asAda.events.get({ id: event.id })
    expect(loaded).toMatchObject({
      name: 'Full moon circle',
      date: '2026-12-04',
      mapsUrl: 'https://maps.google.com/?q=park',
      youtubeUrl: null,
    })
    expect(loaded.songs.map((s) => [s.title, s.note])).toEqual([
      ['B', 'start slow'],
      ['A', null],
    ])
    await expect(
      asAda.events.update({ id: event.id, youtubeUrl: 'javascript:alert(1)' }),
    ).rejects.toThrow()
  })

  test('addSongs appends new songs and keeps existing ones in place', async () => {
    const { asAda, asBob } = await setup()
    const a = await asAda.songs.create(songInput('A'))
    const b = await asAda.songs.create(songInput('B'))
    const c = await asAda.songs.create(songInput('C'))
    const event = await asAda.events.create({ name: 'Kirtan', date: null })
    await asAda.events.update({
      id: event.id,
      songs: [{ songId: b.id, note: 'slow' }],
    })

    expect(
      await asAda.events.addSongs({
        id: event.id,
        songIds: [c.id, b.id, a.id],
      }),
    ).toEqual({ added: 2 })
    const loaded = await asAda.events.get({ id: event.id })
    expect(loaded.songs.map((song) => [song.title, song.note])).toEqual([
      ['B', 'slow'],
      ['C', null],
      ['A', null],
    ])
    expect(
      asBob.events.addSongs({ id: event.id, songIds: [a.id] }),
    ).rejects.toThrow()
  })

  test('deleting a song drops it from its events', async () => {
    const { asAda } = await setup()
    const a = await asAda.songs.create(songInput('A'))
    const b = await asAda.songs.create(songInput('B'))
    const event = await asAda.events.create({ name: 'Circle', date: null })
    await asAda.events.update({
      id: event.id,
      songs: [
        { songId: a.id, note: null },
        { songId: b.id, note: null },
      ],
    })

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
      asBob.events.update({ id: adaEvent.id, songs: [] }),
    ).rejects.toThrow('NOT_FOUND')
    await expect(
      asBob.events.update({ id: adaEvent.id, name: 'Mine now' }),
    ).rejects.toThrow('NOT_FOUND')
    await expect(
      asBob.events.update({
        id: bobEvent.id,
        songs: [{ songId: adaSong.id, note: null }],
      }),
    ).rejects.toThrow('NOT_FOUND')
  })
})

describe('event todos', () => {
  test('a new event starts with the suggested checklist; you add your own', async () => {
    const { asAda } = await setup()
    const { id: eventId } = await asAda.events.create({
      name: 'Circle',
      date: null,
    })
    const suggested = await asAda.eventTodos.list({ eventId })
    expect(suggested.map((todo) => todo.title)).toEqual([
      'Pick artists',
      'Pick songs',
      'Set the date, time and location',
      'Create a cover image',
      'Distribute flyers',
      'Post on social media',
      'Make the event public',
    ])

    await asAda.eventTodos.update({ id: suggested[0].id, isDone: true })
    await asAda.eventTodos.delete({ id: suggested[1].id })
    await asAda.eventTodos.add({ eventId, title: 'Book the hall' })

    const todos = await asAda.eventTodos.list({ eventId })
    expect(todos).toHaveLength(7)
    expect(todos.at(-1)).toMatchObject({
      title: 'Book the hall',
      isDone: false,
    })
    expect((await asAda.events.list())[0]).toMatchObject({
      todoCount: 7,
      todoDoneCount: 1,
    })
  })

  test("can't read or change another band's checklist", async () => {
    const { asAda, asBob } = await setup()
    const { id: eventId } = await asAda.events.create({
      name: 'Circle',
      date: null,
    })
    const [todo] = await asAda.eventTodos.list({ eventId })

    await expect(asBob.eventTodos.list({ eventId })).rejects.toThrow(
      'NOT_FOUND',
    )
    await expect(
      asBob.eventTodos.add({ eventId, title: 'Mine now' }),
    ).rejects.toThrow('NOT_FOUND')
    await expect(
      asBob.eventTodos.update({ id: todo.id, isDone: true }),
    ).rejects.toThrow('NOT_FOUND')
    await expect(asBob.eventTodos.delete({ id: todo.id })).rejects.toThrow(
      'NOT_FOUND',
    )
  })
})

describe('site', () => {
  test('home shows only public songs and live upcoming events', async () => {
    const { db, asAda } = await setup()
    const anon = createCaller({ db, user: null, workflows })
    await asAda.songs.create(songInput('Private'))
    await asAda.songs.create({ ...songInput('Shared'), isPublic: true })
    await asAda.events.create({ name: 'Past', date: '2000-01-01' })
    await asAda.events.create({ name: 'Undated', date: null })
    const next = await asAda.events.create({ name: 'Next', date: '2999-01-01' })
    await asAda.events.create({ name: 'Draft', date: '2999-01-02' })
    await asAda.events.update({ id: next.id, isLive: true })
    await asAda.site.createRegularEvent({
      name: 'Open Jam',
      schedule: 'Wed 7pm',
      location: null,
    })

    const home = await anon.site.home({ handle: 'ada-band' })
    expect(home.songs.map((song) => song.title)).toEqual(['Shared'])
    expect(home.upcomingEvents.map((event) => event.name)).toEqual(['Next'])
    expect(home.regularEvents.map((event) => event.name)).toEqual(['Open Jam'])
  })

  test('visitors can suggest a song and join the list once', async () => {
    const { db, asAda } = await setup()
    const anon = createCaller({ db, user: null, workflows })
    await anon.site.suggestSong({
      handle: 'ada-band',
      name: 'Govinda',
      link: '',
      notes: null,
    })
    await expect(
      anon.site.suggestSong({
        handle: 'ada-band',
        name: 'x',
        link: 'javascript:1',
        notes: null,
      }),
    ).rejects.toThrow()
    await anon.site.subscribe({
      handle: 'ada-band',
      name: null,
      email: 'Fan@Test.com',
    })
    await anon.site.subscribe({
      handle: 'ada-band',
      name: 'Fan',
      email: 'fan@test.com',
    })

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
      bandId: 'b-1',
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

describe('artists', () => {
  test('books artists for events and lists their past events', async () => {
    const { asAda } = await setup()
    const ravi = await asAda.artists.create({
      name: 'Ravi',
      email: 'ravi@example.com',
      instagramUrl: 'https://instagram.com/ravi',
    })
    const mira = await asAda.artists.create({ name: 'Mira' })
    const older = await asAda.events.create({
      name: 'Spring',
      date: '2026-03-01',
    })
    const newer = await asAda.events.create({
      name: 'Summer',
      date: '2026-07-01',
    })
    await asAda.events.update({ id: older.id, artistIds: [ravi.id] })
    await asAda.events.update({
      id: newer.id,
      artistIds: [mira.id, ravi.id, mira.id],
    })

    const event = await asAda.events.get({ id: newer.id })
    expect(event.artists.map((a) => a.name)).toEqual(['Mira', 'Ravi'])

    const loaded = await asAda.artists.get({ id: ravi.id })
    expect(loaded.email).toBe('ravi@example.com')
    expect(loaded.instagramUrl).toBe('https://instagram.com/ravi')
    expect(loaded.events.map((e) => e.name)).toEqual(['Summer', 'Spring'])

    const list = await asAda.artists.list()
    expect(list.map((a) => [a.name, a.eventCount])).toEqual([
      ['Mira', 1],
      ['Ravi', 2],
    ])

    await asAda.artists.delete({ id: mira.id })
    expect(
      (await asAda.events.get({ id: newer.id })).artists.map((a) => a.name),
    ).toEqual(['Ravi'])
  })

  test('rejects bad links and emails', async () => {
    const { asAda } = await setup()
    const artist = await asAda.artists.create({ name: 'Ravi' })
    await expect(
      asAda.artists.update({ id: artist.id, websiteUrl: 'javascript:1' }),
    ).rejects.toThrow()
    await expect(
      asAda.artists.update({ id: artist.id, email: 'not an email' }),
    ).rejects.toThrow()
  })

  test("rejects another user's artist", async () => {
    const { asAda, asBob } = await setup()
    const ravi = await asAda.artists.create({ name: 'Ravi' })
    const bobEvent = await asBob.events.create({ name: 'Bob', date: null })

    await expect(asBob.artists.get({ id: ravi.id })).rejects.toThrow(
      'NOT_FOUND',
    )
    await expect(
      asBob.artists.update({ id: ravi.id, name: 'Mine now' }),
    ).rejects.toThrow('NOT_FOUND')
    await expect(
      asBob.events.update({ id: bobEvent.id, artistIds: [ravi.id] }),
    ).rejects.toThrow('NOT_FOUND')
  })
})

describe('fans', () => {
  test('each user sees and edits only their own fans', async () => {
    const { asAda, asBob } = await setup()
    await expect(
      asAda.fans.create({ name: ' ', email: '', phone: ' ' }),
    ).rejects.toThrow('Add a name, an email or a phone number')
    await expect(asAda.fans.create({ email: 'not-an-email' })).rejects.toThrow()

    const { id } = await asAda.fans.create({
      name: 'Sita',
      email: 'Sita@Test.com',
    })
    await asAda.fans.update({
      id,
      phone: '555-0100',
      notes: 'Met at jam',
      instagramUrl: 'https://instagram.com/sita',
      linkUrl: 'https://sita.example',
      linkTitle: 'Blog',
    })
    await expect(
      asAda.fans.update({ id, facebookUrl: 'javascript:alert(1)' }),
    ).rejects.toThrow()
    expect(await asAda.fans.list()).toEqual([
      {
        id,
        name: 'Sita',
        email: 'sita@test.com',
        phone: '555-0100',
        notes: 'Met at jam',
        instagramUrl: 'https://instagram.com/sita',
        facebookUrl: null,
        linkUrl: 'https://sita.example',
        linkTitle: 'Blog',
      },
    ])

    expect(await asBob.fans.list()).toEqual([])
    await expect(asBob.fans.update({ id, name: 'x' })).rejects.toThrow(
      'NOT_FOUND',
    )
    await asBob.fans.delete({ id })
    expect(await asAda.fans.list()).toHaveLength(1)

    await asAda.fans.delete({ id })
    expect(await asAda.fans.list()).toEqual([])
  })
})
