import { addBand, addUser, freshDb } from '@app/db/testing'
import type { WorkflowsRpc } from '@app/workflows-client'
import { describe, expect, test } from 'bun:test'

import { bandHandleSchema } from './band-handle'
import { createCaller } from './index'

const workflows = {} as WorkflowsRpc
const ada = { id: 'u-1', email: 'u-1@test', name: 'u-1' }
const bob = { id: 'u-2', email: 'u-2@test', name: 'u-2' }
const cy = { id: 'u-3', email: 'u-3@test', name: 'u-3' }

/** Ada and Bob share "the-circle"; Cy has a band of their own. */
async function setup() {
  const db = freshDb()
  for (const user of [ada, bob, cy]) await addUser(db, { id: user.id })
  await addBand(db, {
    id: 'b-1',
    slug: 'the-circle',
    members: [{ userId: ada.id }, { userId: bob.id }],
  })
  await addBand(db, {
    id: 'b-2',
    slug: 'cy-sings',
    members: [{ userId: cy.id }],
  })
  return {
    db,
    asAda: createCaller({ db, user: ada, workflows }),
    asBob: createCaller({ db, user: bob, workflows }),
    asCy: createCaller({ db, user: cy, workflows }),
    anon: createCaller({ db, user: null, workflows }),
  }
}

const song = {
  title: 'Govinda',
  artist: null,
  key: 'G',
  capo: 0,
  meaning: null,
}

describe('bands', () => {
  test("members share the band's songbook", async () => {
    const { asAda, asBob } = await setup()
    const { id } = await asAda.songs.create(song)
    await asBob.songs.patch({ id, key: 'A' })
    expect(await asAda.songs.get({ id })).toMatchObject({ key: 'A' })
  })

  test("another band can't see or change it", async () => {
    const { asAda, asCy } = await setup()
    const { id } = await asAda.songs.create(song)
    expect(await asCy.songs.list()).toEqual([])
    await expect(asCy.songs.get({ id })).rejects.toThrow()
    await asCy.songs.patch({ id, key: 'A' }).catch(() => null)
    expect(await asAda.songs.get({ id })).toMatchObject({ key: 'G' })
  })

  test('a user with no band is sent to make one', async () => {
    const { db } = await setup()
    await addUser(db, { id: 'u-4' })
    const loner = { id: 'u-4', email: 'u-4@test', name: 'u-4' }
    const asLoner = createCaller({ db, user: loner, workflows })
    await expect(asLoner.songs.list()).rejects.toThrow('Create a band first')
  })

  test("the session's active band wins, if still a member", async () => {
    const { db } = await setup()
    await addBand(db, {
      id: 'b-3',
      slug: 'side-project',
      members: [{ userId: ada.id }],
    })
    const asAdaB3 = createCaller({
      db,
      user: { ...ada, activeBandId: 'b-3' },
      workflows,
    })
    await asAdaB3.songs.create(song)
    const asAdaElsewhere = createCaller({
      db,
      user: { ...ada, activeBandId: 'b-2' },
      workflows,
    })
    // Not a member of b-2, so it falls back to the first band (b-1).
    expect(await asAdaElsewhere.songs.list()).toEqual([])
    expect(await asAdaB3.songs.list()).toHaveLength(1)
  })
})

describe('public site', () => {
  test("home shows only that band's public songs", async () => {
    const { asAda, asCy, anon } = await setup()
    await asAda.songs.create({ ...song, title: 'Circle song', isPublic: true })
    await asCy.songs.create({ ...song, title: 'Cy song', isPublic: true })
    const home = await anon.site.home({ handle: 'the-circle' })
    expect(home.band).toEqual({ slug: 'the-circle', name: 'the-circle' })
    expect(home.songs.map((s) => s.title)).toEqual(['Circle song'])
    await expect(anon.site.home({ handle: 'nobody' })).rejects.toThrow(
      'NOT_FOUND',
    )
  })

  test('suggestions and subscribers go to the band whose site they came from', async () => {
    const { asAda, asCy, anon } = await setup()
    await anon.site.suggestSong({
      handle: 'cy-sings',
      name: 'Hare Krishna',
      link: '',
      notes: null,
    })
    await anon.site.subscribe({
      handle: 'cy-sings',
      name: null,
      email: 'fan@test.com',
    })
    // The same fan can join a second band's list.
    await anon.site.subscribe({
      handle: 'the-circle',
      name: null,
      email: 'fan@test.com',
    })
    expect(await asAda.site.suggestions()).toEqual([])
    expect((await asCy.site.suggestions()).map((s) => s.name)).toEqual([
      'Hare Krishna',
    ])
    expect(await asAda.site.subscribers()).toHaveLength(1)
    expect(await asCy.site.subscribers()).toHaveLength(1)
  })

  test("an event is only found under its own band's handle", async () => {
    const { asAda, asBob, anon } = await setup()
    const { id } = await asAda.events.create({ name: 'Kirtan', date: null })
    // A draft: members preview it, visitors don't see it.
    expect(
      await asBob.publicEvents.get({ id, handle: 'the-circle' }),
    ).toMatchObject({
      isOwner: true,
      band: { slug: 'the-circle' },
    })
    await expect(
      anon.publicEvents.get({ id, handle: 'the-circle' }),
    ).rejects.toThrow()
    await asAda.events.update({ id, isLive: true })
    expect(
      await anon.publicEvents.get({ id, handle: 'the-circle' }),
    ).toMatchObject({
      isOwner: false,
    })
    await expect(
      anon.publicEvents.get({ id, handle: 'cy-sings' }),
    ).rejects.toThrow('NOT_FOUND')
  })
})

describe('band handles', () => {
  test('are one lowercase DNS label', () => {
    expect(bandHandleSchema.parse(' Jai-Achala ')).toBe('jai-achala')
    for (const bad of [
      'jai.achala',
      'ab',
      '-jai',
      'jai-',
      'jai--achala',
      'jai_achala',
      'x'.repeat(31),
    ]) {
      expect(bandHandleSchema.safeParse(bad).success).toBe(false)
    }
  })

  test('reserved ones are refused', () => {
    expect(bandHandleSchema.safeParse('www').success).toBe(false)
    expect(bandHandleSchema.safeParse('api').success).toBe(false)
  })

  test('availability says why not', async () => {
    const { anon } = await setup()
    expect(await anon.site.handleAvailable({ handle: 'The-Circle' })).toEqual({
      handle: 'the-circle',
      isAvailable: false,
      reason: 'That handle is taken',
    })
    expect(
      await anon.site.handleAvailable({ handle: 'new-band' }),
    ).toMatchObject({
      isAvailable: true,
    })
    expect(await anon.site.handleAvailable({ handle: 'www' })).toMatchObject({
      isAvailable: false,
      reason: 'That handle is reserved',
    })
  })
})
