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
  // Assets are created by `POST /api/brand-assets`, which writes the row itself.
  await db.insert(schema.brandAsset).values({
    id: 'a-1',
    bandId: 'b-1',
    kind: 'logo',
    name: 'logo-final-v2',
    url: '/api/brand-files/b-1/abc',
    createdAt: new Date(),
  })
  return {
    asAda: createCaller({ db, user: ada, workflows }),
    asBob: createCaller({ db, user: bob, workflows }),
  }
}

describe('brand kit', () => {
  test('colours are stored lowercase, in the order added', async () => {
    const { asAda } = await setup()
    await asAda.brand.addColor({ hex: '#C89B3C' })
    await asAda.brand.addColor({ hex: '#1a1033' })
    const kit = await asAda.brand.get()
    expect(kit.colors.map((c) => c.hex)).toEqual(['#c89b3c', '#1a1033'])
  })

  test('a colour must be #rrggbb', async () => {
    const { asAda } = await setup()
    await expect(asAda.brand.addColor({ hex: 'gold' })).rejects.toThrow()
  })

  test('a logo is renamed for its band only', async () => {
    const { asAda, asBob } = await setup()
    await asAda.brand.renameAsset({ id: 'a-1', name: 'Logo' })
    expect((await asAda.brand.get()).assets[0]?.name).toBe('Logo')
    expect(
      asBob.brand.renameAsset({ id: 'a-1', name: 'Mine' }),
    ).rejects.toThrow()
    expect((await asBob.brand.get()).assets).toEqual([])
  })

  test('a Google Font is linked by family, and keeps its name', async () => {
    const { asAda } = await setup()
    const { id } = await asAda.brand.addGoogleFont({
      family: 'Cormorant Garamond',
    })
    await expect(
      asAda.brand.renameAsset({ id, name: 'Fancy' }),
    ).rejects.toThrow()
    const font = (await asAda.brand.get()).assets.find((a) => a.id === id)
    expect(font).toMatchObject({
      kind: 'font',
      name: 'Cormorant Garamond',
      url: 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond&display=swap',
    })
  })

  test('a Google Font family is only letters, digits and spaces', async () => {
    const { asAda } = await setup()
    await expect(
      asAda.brand.addGoogleFont({ family: 'Roboto&family=Evil' }),
    ).rejects.toThrow()
  })

  test('the style guide is written, replaced and cleared per band', async () => {
    const { asAda, asBob } = await setup()
    expect((await asAda.brand.get()).guide).toBeNull()
    await asAda.brand.setGuide({ markdown: '# Looks\n\nTemple Night' })
    await asAda.brand.setGuide({ markdown: '# Looks\n\nMorning Mala' })
    expect((await asAda.brand.get()).guide).toBe('# Looks\n\nMorning Mala')
    expect((await asBob.brand.get()).guide).toBeNull()
    await asAda.brand.setGuide({ markdown: '  ' })
    expect((await asAda.brand.get()).guide).toBeNull()
  })
})
