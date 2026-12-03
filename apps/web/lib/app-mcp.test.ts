import { createCaller } from '@app/api'
import { schema } from '@app/db'
import { addBand, freshDb } from '@app/db/testing'
import type { WorkflowsRpc } from '@app/workflows-client'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { describe, expect, test } from 'bun:test'

import {
  type AppToolCall,
  consentGrantsAppMcp,
  createAppMcpServer,
} from './app-mcp'
import { APP_MCP_SCOPE } from './mcp-resources'
import { signSampleUploadToken } from './sample-upload-token'
import { receiveSampleUpload } from './sample-uploads'
import { encodeWav } from './songbook/sample-audio'

const user = { id: 'u-1', email: 'u-1@test', name: 'Ada' }
const secret = 'test-secret'
// The upload route signs with the auth secret, read from the env.

process.env.BETTER_AUTH_SECRET = secret

async function connect(calls: AppToolCall[] = []) {
  const db = freshDb()
  await db.insert(schema.user).values({
    ...user,
    emailVerified: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  })
  await addBand(db, {
    id: 'b-1',
    slug: 'ada-band',
    members: [{ userId: user.id }],
  })
  const caller = createCaller({ db, user, workflows: {} as WorkflowsRpc })
  const deletedAudio: string[] = []
  const server = createAppMcpServer({
    caller,
    onToolCall: (call) => {
      calls.push(call)
      return Promise.resolve()
    },
    brandFiles: {
      downloadUrl: ({ url }) =>
        Promise.resolve(`http://localhost:3000${url}?token=signed`),
    },
    sampleAudio: {
      uploadUrl: async (upload) => {
        const token = await signSampleUploadToken({ upload, secret })
        return `http://localhost:3000/api/sample-uploads/${token}`
      },
      delete: (r2Key) => {
        deletedAudio.push(r2Key)
        return Promise.resolve()
      },
    },
  })
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
  await server.connect(serverSide)
  const client = new Client({ name: 'test', version: '0.0.0' })
  await client.connect(clientSide)

  /** Calls a tool and returns its parsed result, failing on a tool error. */
  async function call(name: string, args: Record<string, unknown> = {}) {
    const result = await client.callTool({
      name,
      arguments: { intent: 'Test the tool.', ...args },
    })
    const [content] = result.content as { type: string; text: string }[]
    if (result.isError) throw new Error(content?.text)
    return JSON.parse(content?.text ?? 'null') as unknown
  }
  return { client, call, db, deletedAudio }
}

describe('app MCP', () => {
  test('lists whoami as a read-only tool', async () => {
    const { client } = await connect()
    const { tools } = await client.listTools()
    const whoami = tools.find((t) => t.name === 'whoami')
    expect(whoami?.annotations?.readOnlyHint).toBe(true)
  })

  test('whoami returns the signed-in user', async () => {
    const { client } = await connect()
    const result = await client.callTool({
      name: 'whoami',
      arguments: { intent: 'Check which account is connected.' },
    })
    const [content] = result.content as { type: string; text: string }[]
    expect(JSON.parse(content.text)).toEqual({
      user,
      band: { id: 'b-1', slug: 'ada-band', name: 'ada-band', role: 'owner' },
      bands: [{ id: 'b-1', slug: 'ada-band', name: 'ada-band', role: 'owner' }],
    })
  })

  test('every tool requires an intent, listed first', async () => {
    const { client } = await connect()
    const { tools } = await client.listTools()
    for (const tool of tools) {
      expect(tool.inputSchema.required).toContain('intent')
      expect(Object.keys(tool.inputSchema.properties ?? {})[0]).toBe('intent')
    }
  })

  test('a call without an intent is refused and not recorded', async () => {
    const calls: AppToolCall[] = []
    const { client } = await connect(calls)
    const result = await client.callTool({ name: 'whoami', arguments: {} })
    expect(result.isError).toBe(true)
    expect(calls).toEqual([])
  })

  test('records the call with its intent, minus the intent in arguments', async () => {
    const calls: AppToolCall[] = []
    const { client } = await connect(calls)
    await client.callTool({
      name: 'whoami',
      arguments: { intent: '  Check which account is connected.  ' },
    })
    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatchObject({
      tool: 'whoami',
      intent: 'Check which account is connected.',
      arguments: {},
      ok: true,
      error: null,
    })
  })

  test('only the delete tools are marked destructive', async () => {
    const { client } = await connect()
    const { tools } = await client.listTools()
    const destructive = tools
      .filter((t) => t.annotations?.destructiveHint)
      .map((t) => t.name)
    expect(destructive.sort()).toEqual([
      'delete_artist',
      'delete_event',
      'delete_fan',
      'delete_sample',
      'delete_song',
    ])
  })

  test('creates, reads and edits a song with ChordPro lyrics', async () => {
    const { call } = await connect()
    const created = await call('create_song', {
      title: 'Om Namah Shivaya',
      key: 'G',
      lyrics: '{section: Verse}\n[G]Om namah [C]shivaya\n[D/F#]Shiva',
      pianoVoicings: { f: [57, 60, 65] },
    })
    // The result is the song as stored, so no read-back is needed.
    expect(created).toMatchObject({
      song: {
        title: 'Om Namah Shivaya',
        chords: ['G', 'C', 'D/F#'],
        pianoVoicings: { F: [57, 60, 65] },
      },
      addedCustomChords: ['D/F#'],
    })
    expect(created).not.toHaveProperty('warnings')
    const { id } = (created as { song: { id: string } }).song

    expect(await call('get_song', { id })).toMatchObject({
      title: 'Om Namah Shivaya',
      key: 'G',
      capo: null,
      lyrics: '{section: Verse}\n[G]Om namah [C]shivaya\n[D/F#]Shiva',
      chords: ['G', 'C', 'D/F#'],
      pianoVoicings: { F: [57, 60, 65] },
    })
    expect(await call('list_chords')).toEqual(['D/F#'])

    // Only what's passed changes.
    await call('update_song', { id, capo: 2 })
    expect(await call('get_song', { id })).toMatchObject({
      title: 'Om Namah Shivaya',
      capo: 2,
      chords: ['G', 'C', 'D/F#'],
    })

    await call('update_song', {
      id,
      lyrics: '[G]Om namah [Am]shivaya',
      pianoVoicings: { F: null, G: [55, 59, 62] },
    })
    expect(await call('get_song', { id })).toMatchObject({
      lyrics: '[G]Om namah [Am]shivaya',
      pianoVoicings: { G: [55, 59, 62] },
    })

    await call('delete_song', { id })
    expect(await call('list_songs')).toEqual([])
  })

  test('manages the distribution list', async () => {
    const { call } = await connect()
    await expect(call('create_fan', { name: '', phone: ' ' })).rejects.toThrow(
      'Add a name, an email or a phone number',
    )
    const { id } = (await call('create_fan', {
      name: 'Sita',
      email: 'sita@test.com',
    })) as { id: string }
    await call('update_fan', {
      id,
      instagramUrl: 'https://instagram.com/sita',
      linkUrl: 'https://sita.example',
      linkTitle: 'Blog',
    })
    expect(await call('list_fans')).toEqual([
      {
        id,
        name: 'Sita',
        email: 'sita@test.com',
        phone: null,
        notes: null,
        instagramUrl: 'https://instagram.com/sita',
        facebookUrl: null,
        linkUrl: 'https://sita.example',
        linkTitle: 'Blog',
      },
    ])
    await call('delete_fan', { id })
    expect(await call('list_fans')).toEqual([])
  })

  test('creates, edits and deletes an event with its songs and artists', async () => {
    const { call } = await connect()
    const song = (await call('create_song', { title: 'Sita Ram' })) as {
      song: { id: string }
    }
    const artist = (await call('create_artist', { name: 'Flora' })) as {
      id: string
    }

    // A bad id leaves no event behind.
    await expect(
      call('create_event', { name: 'Nope', artistIds: ['missing'] }),
    ).rejects.toThrow()
    expect(await call('list_events')).toEqual([])

    const { id } = (await call('create_event', {
      name: 'Mancos Kirtan',
      date: '2026-12-13',
      time: '5:30pm',
      songs: [{ songId: song.song.id, note: 'Flora leads' }],
      artistIds: [artist.id],
    })) as { id: string }
    expect(await call('get_event', { id })).toMatchObject({
      name: 'Mancos Kirtan',
      date: '2026-12-13',
      time: '5:30pm',
      isLive: false,
      isRsvpOpen: true,
      songs: [{ id: song.song.id, title: 'Sita Ram', note: 'Flora leads' }],
      artists: [{ id: artist.id, name: 'Flora' }],
    })

    await call('update_event', { id, isLive: true })
    expect(await call('get_event', { id })).toMatchObject({
      isLive: true,
      songs: [{ id: song.song.id }],
    })

    await call('delete_event', { id })
    expect(await call('list_events')).toEqual([])
    expect(await call('list_songs')).toHaveLength(1)
  })

  test('deletes an artist and takes them off the events they played', async () => {
    const { call } = await connect()
    const artist = (await call('create_artist', { name: 'Flora' })) as {
      id: string
    }
    await call('update_artist', { id: artist.id, bio: 'Harmonium' })
    expect(await call('get_artist', { id: artist.id })).toMatchObject({
      name: 'Flora',
      bio: 'Harmonium',
    })
    const { id } = (await call('create_event', {
      name: 'Mancos Kirtan',
      artistIds: [artist.id],
    })) as { id: string }

    await call('delete_artist', { id: artist.id })
    expect(await call('list_artists')).toEqual([])
    expect(await call('get_event', { id })).toMatchObject({ artists: [] })
  })

  test('reports respelled chords, chords it would not add and lyrics it could not read', async () => {
    const { call } = await connect()
    const created = await call('create_song', {
      title: 'Hei Ja',
      lyrics: '{pron: before any line}\n[D#m]Hei [nc]ja [Riff]\n{comment: x2}',
    })
    expect(created).toMatchObject({
      song: { lyrics: '[Ebm]Hei [N.C.]ja [Riff]\n{comment: x2}' },
      respelledChords: [
        { from: 'D#m', to: 'Ebm' },
        { from: 'nc', to: 'N.C.' },
      ],
    })
    expect(created).not.toHaveProperty('addedCustomChords')
    // {pron} with no line above, and "Riff"; N.C. and {comment} are fine.
    expect((created as { warnings: string[] }).warnings).toHaveLength(2)
    expect(await call('list_chords')).toEqual([])
    expect(await call('list_songs')).toMatchObject([
      { title: 'Hei Ja', hasLyrics: true },
    ])
  })

  test('piano voicings outside the keyboard are refused', async () => {
    const { client } = await connect()
    const result = await client.callTool({
      name: 'create_song',
      arguments: { intent: 'Test.', title: 'X', pianoVoicings: { F: [200] } },
    })
    expect(result.isError).toBe(true)
  })

  test('an unknown song id is an error the model can read', async () => {
    const { client } = await connect()
    const result = await client.callTool({
      name: 'update_song',
      arguments: { intent: 'Test.', id: 'nope', title: 'X' },
    })
    expect(result.isError).toBe(true)
  })

  test('creates a sample through an upload link, then deletes it', async () => {
    const { call, db, deletedAudio } = await connect()
    const { id: instrumentId } = (await call('create_instrument', {
      name: 'Harmonium',
    })) as { id: string }
    const created = (await call('create_sample', {
      instrumentId,
      label: { kind: 'chord', chord: 'Am' },
    })) as { sampleId: string; uploadUrl: string }
    const token = created.uploadUrl.split('/').at(-1) ?? ''

    const wav = encodeWav({
      samples: new Float32Array(4_410),
      sampleRate: 44_100,
    })
    const upload = () => {
      return receiveSampleUpload({
        req: new Request(created.uploadUrl, { method: 'PUT', body: wav }),
        token,
        db,
        store: ({ bandId }) => Promise.resolve(`${bandId}/audio-1`),
      })
    }
    expect((await upload()).status).toBe(201)
    // One link, one sample.
    expect((await upload()).status).toBe(409)

    expect(await call('list_samples')).toMatchObject([
      {
        id: created.sampleId,
        instrumentId,
        kind: 'chord',
        chord: 'Am',
        durationMs: 100,
      },
    ])

    await call('delete_sample', { id: created.sampleId })
    expect(deletedAudio).toEqual(['b-1/audio-1'])
    expect(await call('list_samples')).toEqual([])
  })

  test('an upload that is not a WAV file is refused', async () => {
    const { call, db } = await connect()
    const { id: instrumentId } = (await call('create_instrument', {
      name: 'Flute',
      key: 'D minor',
    })) as { id: string }
    const { uploadUrl } = (await call('create_sample', {
      instrumentId,
      label: { kind: 'riff', name: 'Intro' },
    })) as { uploadUrl: string }
    const res = await receiveSampleUpload({
      req: new Request(uploadUrl, { method: 'PUT', body: 'not audio' }),
      token: uploadUrl.split('/').at(-1) ?? '',
      db,
      store: () => Promise.resolve('never'),
    })
    expect(res.status).toBe(415)
    expect(await call('list_samples')).toEqual([])
  })

  test("can't start a sample on an instrument that isn't yours", async () => {
    const { call } = await connect()
    await expect(
      call('create_sample', {
        instrumentId: 'someone-elses',
        label: { kind: 'note', note: 'C4' },
      }),
    ).rejects.toThrow('No such instrument')
  })

  test('a revoked consent no longer grants the app MCP', () => {
    expect(consentGrantsAppMcp([APP_MCP_SCOPE, 'openid'])).toBe(true)
    // What the plugin actually stores: a JSON string inside the json column.
    expect(consentGrantsAppMcp(JSON.stringify(['openid', APP_MCP_SCOPE]))).toBe(
      true,
    )
    expect(consentGrantsAppMcp(['wf:read'])).toBe(false)
    expect(consentGrantsAppMcp(null)).toBe(false)
  })

  test('get_brand_kit returns the guide, fonts, colours and image links', async () => {
    const { call, db } = await connect()
    await call('update_brand_guide', { markdown: '# Looks\n\nTemple Night' })
    await call('add_brand_font', { family: 'Cinzel' })
    await call('add_brand_color', { hex: '#C89B3C' })
    // Images come from `POST /api/brand-assets`, which writes the row itself.
    await db.insert(schema.brandAsset).values({
      id: 'a-1',
      bandId: 'b-1',
      kind: 'logo',
      name: 'Logo',
      url: '/api/brand-files/b-1/abc',
      createdAt: new Date(),
    })
    expect(await call('get_brand_kit')).toMatchObject({
      styleGuide: '# Looks\n\nTemple Night',
      fonts: [
        {
          family: 'Cinzel',
          stylesheetUrl:
            'https://fonts.googleapis.com/css2?family=Cinzel&display=swap',
        },
      ],
      colors: ['#c89b3c'],
      logos: [
        {
          name: 'Logo',
          downloadUrl:
            'http://localhost:3000/api/brand-files/b-1/abc?token=signed',
        },
      ],
      elements: [],
    })
  })

  test('get_event gives the public page a flyer links to', async () => {
    const { call } = await connect()
    const { id } = (await call('create_event', { name: 'Kirtan' })) as {
      id: string
    }
    const event = (await call('get_event', { id })) as { publicUrl: string }
    expect(event.publicUrl).toEndWith(`/e/${id}`)
    expect(event.publicUrl).toContain('ada-band.')
  })

  test('serves the Flyer Director as a prompt and a tool', async () => {
    const { call, client } = await connect()
    const { prompts } = await client.listPrompts()
    expect(prompts.map((p) => p.name)).toContain('flyer_director')
    const prompt = await client.getPrompt({
      name: 'flyer_director',
      arguments: { event: 'Kirtan under the stars' },
    })
    const [message] = prompt.messages
    expect(message?.content).toMatchObject({ type: 'text' })
    const text = message?.content.type === 'text' ? message.content.text : ''
    expect(text).toContain('# Flyer Director')
    expect(text).toContain('"Kirtan under the stars"')
    const tool = (await call('get_flyer_director')) as { instructions: string }
    expect(tool.instructions).toStartWith('# Flyer Director')
  })
})
