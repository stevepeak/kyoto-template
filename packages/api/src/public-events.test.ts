import { schema } from '@app/db'
import { addBand, freshDb } from '@app/db/testing'
import type { WorkflowsRpc } from '@app/workflows-client'
import { describe, expect, test } from 'bun:test'

import { createCaller } from './index'

const workflows = {} as WorkflowsRpc
const ada = { id: 'u-1', email: 'ada@test', name: 'Ada' }

async function setup() {
  const db = freshDb()
  await db.insert(schema.user).values({
    ...ada,
    emailVerified: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  })
  await addBand(db, {
    id: 'b-1',
    slug: 'ada-band',
    members: [{ userId: ada.id }],
  })
  const asAda = createCaller({ db, user: ada, workflows })
  const asVisitor = createCaller({ db, user: null, workflows })
  const { id: eventId } = await asAda.events.create({
    name: 'Full moon kirtan',
    date: '2026-12-24',
  })
  const { id: songId } = await asAda.songs.create({
    title: 'Om Namah Shivaya',
    artist: null,
    key: 'G',
    capo: 0,
    meaning: null,
  })
  const { id: artistId } = await asAda.artists.create({
    name: 'Ravi',
    email: 'ravi@test.com',
    phone: '555-0100',
    bio: 'Plays harmonium.',
  })
  await asAda.events.update({
    id: eventId,
    songs: [{ songId, note: 'Ravi leads' }],
    artistIds: [artistId],
  })
  return { asAda, asVisitor, eventId }
}

describe('publicEvents', () => {
  test('a draft is hidden from visitors but previewable by its owner', async () => {
    const { asAda, asVisitor, eventId } = await setup()
    await expect(
      asVisitor.publicEvents.get({ id: eventId, handle: 'ada-band' }),
    ).rejects.toThrow()
    expect(
      await asAda.publicEvents.get({ id: eventId, handle: 'ada-band' }),
    ).toMatchObject({
      isOwner: true,
      isLive: false,
    })
  })

  test('a live page hides contact details, and songs unless shown', async () => {
    const { asAda, asVisitor, eventId } = await setup()
    await asAda.events.update({ id: eventId, isLive: true })
    const page = await asVisitor.publicEvents.get({
      id: eventId,
      handle: 'ada-band',
    })
    expect(page.isOwner).toBe(false)
    expect(page.songs).toEqual([])
    expect(page.rsvpCount).toBeNull()
    expect(page.artists[0]).toMatchObject({
      name: 'Ravi',
      bio: 'Plays harmonium.',
    })
    expect(JSON.stringify(page)).not.toContain('ravi@test.com')
    expect(JSON.stringify(page)).not.toContain('555-0100')

    await asAda.events.update({ id: eventId, showSongs: true })
    const shown = await asVisitor.publicEvents.get({
      id: eventId,
      handle: 'ada-band',
    })
    expect(shown.songs.map((song) => song.title)).toEqual(['Om Namah Shivaya'])
    expect(JSON.stringify(shown)).not.toContain('Ravi leads')
  })

  test('RSVPs add fans once, by email, and count guests', async () => {
    const { asAda, asVisitor, eventId } = await setup()
    await expect(
      asVisitor.publicEvents.rsvp({
        eventId,
        handle: 'ada-band',
        name: 'Sam',
        email: 'sam@test.com',
      }),
    ).rejects.toThrow()

    await asAda.events.update({
      id: eventId,
      isLive: true,
      showRsvpCount: true,
    })
    await asAda.fans.create({ name: null, email: 'sam@test.com' })
    await asVisitor.publicEvents.rsvp({
      eventId,
      handle: 'ada-band',
      name: 'Sam',
      email: 'SAM@test.com',
      guests: 2,
    })
    await asVisitor.publicEvents.rsvp({
      eventId,
      handle: 'ada-band',
      name: 'Sam again',
      email: 'sam@test.com',
      guests: 3,
    })
    await asVisitor.publicEvents.rsvp({
      eventId,
      handle: 'ada-band',
      name: 'Kim',
      email: '',
      phone: '555-0199',
    })

    const fans = await asAda.fans.list()
    expect(fans.map((fan) => fan.name)).toEqual(['Sam', 'Kim'])
    expect(
      (await asVisitor.publicEvents.get({ id: eventId, handle: 'ada-band' }))
        .rsvpCount,
    ).toBe(4)
    const rsvps = (await asAda.events.get({ id: eventId })).rsvps
    // Made in the same millisecond, so in no set order.
    expect(
      rsvps
        .map((rsvp) => ({ name: rsvp.name, guests: rsvp.guests }))
        .toSorted((a, b) => (a.name ?? '').localeCompare(b.name ?? '')),
    ).toEqual([
      { name: 'Kim', guests: 1 },
      { name: 'Sam', guests: 3 },
    ])

    await asAda.events.update({ id: eventId, isRsvpOpen: false })
    await expect(
      asVisitor.publicEvents.rsvp({
        eventId,
        handle: 'ada-band',
        name: 'Lee',
        phone: '1',
      }),
    ).rejects.toThrow('closed')
  })

  test('RSVP needs an email or a phone', async () => {
    const { asAda, asVisitor, eventId } = await setup()
    await asAda.events.update({ id: eventId, isLive: true })
    await expect(
      asVisitor.publicEvents.rsvp({ eventId, handle: 'ada-band', name: 'Sam' }),
    ).rejects.toThrow()
  })

  test('joining as a fan dedupes by email, phone, then name', async () => {
    const { asAda, asVisitor, eventId } = await setup()
    const join = (fan: { name: string; email?: string; phone?: string }) =>
      asVisitor.publicEvents.joinFans({ eventId, handle: 'ada-band', ...fan })
    await expect(join({ name: 'Sam' })).rejects.toThrow()

    await asAda.events.update({ id: eventId, isLive: true })
    await asAda.fans.create({ name: null, email: 'sam@test.com' })
    await join({ name: 'Sam', email: 'SAM@test.com', phone: '(555) 010-0199' })
    // Same phone, other punctuation; adds the email it didn't know.
    await join({ name: 'Kim', phone: '555-010-0199' })
    // Name only, then the same name with an email: one fan.
    await join({ name: 'Lee' })
    await join({ name: 'lee' })
    await join({ name: 'Lee', email: 'lee@test.com' })
    // A different person who shares a name, both with emails: two fans.
    await join({ name: 'Ana', email: 'ana1@test.com' })
    await join({ name: 'Ana', email: 'ana2@test.com' })

    const fans = await asAda.fans.list()
    expect(
      fans.map(({ name, email, phone }) => ({ name, email, phone })),
    ).toEqual([
      { name: 'Sam', email: 'sam@test.com', phone: '(555) 010-0199' },
      { name: 'Lee', email: 'lee@test.com', phone: null },
      { name: 'Ana', email: 'ana1@test.com', phone: null },
      { name: 'Ana', email: 'ana2@test.com', phone: null },
    ])
  })

  test('a song page shows only while the song list does', async () => {
    const { asAda, asVisitor, eventId } = await setup()
    const [song] = (await asAda.events.get({ id: eventId })).songs
    const songId = song?.id ?? ''
    await asAda.events.update({ id: eventId, isLive: true })
    await expect(
      asVisitor.publicEvents.song({ eventId, handle: 'ada-band', songId }),
    ).rejects.toThrow()

    await asAda.events.update({ id: eventId, showSongs: true })
    const page = await asVisitor.publicEvents.song({
      eventId,
      handle: 'ada-band',
      songId,
    })
    expect(page).toMatchObject({
      title: 'Om Namah Shivaya',
      position: 1,
      songCount: 1,
      previous: null,
      next: null,
    })
    expect(JSON.stringify(page)).not.toContain('Ravi leads')

    const { id: otherId } = await asAda.songs.create({
      title: 'Not on the list',
      artist: null,
      key: null,
      capo: null,
      meaning: null,
    })
    await expect(
      asVisitor.publicEvents.song({
        eventId,
        handle: 'ada-band',
        songId: otherId,
      }),
    ).rejects.toThrow()
  })
})
