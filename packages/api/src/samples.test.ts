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
  const asAda = createCaller({ db, user: ada, workflows })
  const { id: instrumentId } = await asAda.instruments.create({
    name: 'Guitar',
  })
  // Samples are created by `POST /api/samples`, which writes the row itself.
  await db.insert(schema.sample).values({
    id: 's-1',
    bandId: 'b-1',
    instrumentId,
    kind: 'riff',
    name: 'Intro',
    r2Key: `${ada.id}/abc`,
    durationMs: 1200,
    note: null,
    chord: null,
    createdAt: new Date(),
  })
  return {
    db,
    instrumentId,
    asAda,
    asBob: createCaller({ db, user: bob, workflows }),
  }
}

describe('samples', () => {
  test('a note or a chord is named by its label', async () => {
    const { asAda } = await setup()
    await asAda.samples.update({
      id: 's-1',
      label: { kind: 'chord', chord: ' Am ' },
    })
    expect(await asAda.samples.list()).toMatchObject([
      { id: 's-1', kind: 'chord', name: 'Am', chord: 'Am', note: null },
    ])
    await asAda.samples.update({
      id: 's-1',
      label: { kind: 'note', note: 'C4' },
    })
    expect(await asAda.samples.list()).toMatchObject([
      { kind: 'note', name: 'C4', note: 'C4', chord: null },
    ])
  })

  test('delete removes the row and hands back the R2 key', async () => {
    const { asAda, asBob } = await setup()
    await expect(asBob.samples.delete({ id: 's-1' })).rejects.toThrow(
      'NOT_FOUND',
    )
    expect(await asAda.samples.delete({ id: 's-1' })).toEqual({
      r2Key: `${ada.id}/abc`,
    })
    expect(await asAda.samples.list()).toEqual([])
  })

  test("can't touch another user's samples", async () => {
    const { asBob } = await setup()
    expect(await asBob.samples.list()).toEqual([])
    await expect(
      asBob.samples.update({
        id: 's-1',
        label: { kind: 'riff', name: 'Mine' },
      }),
    ).rejects.toThrow()
  })

  test('rejects a pitch Tone.Sampler cannot read', async () => {
    const { asAda } = await setup()
    await expect(
      asAda.samples.update({ id: 's-1', label: { kind: 'note', note: 'H9' } }),
    ).rejects.toThrow()
  })
})

describe('instruments', () => {
  test('may be tuned to a key', async () => {
    const { asAda, instrumentId } = await setup()
    await asAda.instruments.update({
      id: instrumentId,
      name: 'Hang drum',
      key: 'D minor',
    })
    await asAda.instruments.update({ id: instrumentId, name: 'Hang', key: ' ' })
    expect(await asAda.instruments.list()).toEqual([
      { id: instrumentId, name: 'Hang', key: null },
    ])
  })

  test("deleting one deletes its samples' rows", async () => {
    const { db, asAda } = await setup()
    // What `DELETE /api/instruments/<id>` does after reading the R2 keys.
    await db.delete(schema.instrument)
    expect(await asAda.samples.list()).toEqual([])
  })
})

describe('chords', () => {
  test('custom chords are per user and added once', async () => {
    const { asAda, asBob } = await setup()
    await asAda.chords.create({ name: 'D/F#' })
    await asAda.chords.create({ name: 'D/F#' })
    expect(await asAda.chords.list()).toEqual(['D/F#'])
    expect(await asBob.chords.list()).toEqual([])
    await asAda.chords.delete({ name: 'D/F#' })
    expect(await asAda.chords.list()).toEqual([])
  })
})
