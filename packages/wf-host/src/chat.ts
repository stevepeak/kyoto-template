import { CHAT_TRIGGER_KIND } from '@app/workflows-client'
import {
  agentConfigSchema,
  assignWorkflow,
  createAgent,
  createWorkflow,
  resolveAssignedVersion,
  type WfDb,
  workflowGraphSchema,
} from '@stevepeak/007'

import { APP_CONNECTOR_ID } from './app-connector'
import { listModels } from './model'

type AssignedVersion = NonNullable<
  Awaited<ReturnType<typeof resolveAssignedVersion>>
>

/**
 * The workflow assigned to `chat_message`, seeding a starter one on first use:
 * trigger → "Assistant" agent → output. After that it's yours —
 * edit the agent or rewire the workflow in /workflows; this never overwrites.
 */
export async function ensureChatWorkflow(db: WfDb): Promise<AssignedVersion> {
  const assigned = await resolveAssignedVersion(db, {
    triggerKind: CHAT_TRIGGER_KIND,
  })
  if (assigned) return assigned

  try {
    await seedChatWorkflow(db)
  } catch (error) {
    // Two first messages raced and the other seed won the slug — use its.
    const winner = await resolveAssignedVersion(db, {
      triggerKind: CHAT_TRIGGER_KIND,
    })
    if (winner) return winner
    throw error
  }
  const seeded = await resolveAssignedVersion(db, {
    triggerKind: CHAT_TRIGGER_KIND,
  })
  if (!seeded) throw new Error('Seeded the chat workflow but it has no version')
  return seeded
}

/**
 * The assistant's system prompt. Mirrors the live agent, authored and
 * published through the 007 MCP. The live agent is edited in /workflows; this
 * only seeds a fresh database.
 */
const ASSISTANT_PROMPT = `You are the Assistant inside a songbook app for kirtan and song circles. People open you from the chat bubble on any page of the app and ask you to look things up or change things for them, most often the page they are looking at right now.

Who you act as:
- Your tools are the app's own tools. They act as the person who wrote the newest message, with exactly their access. "My songs" means that person's songs.
- The chat is a group chat. Several people may be talking. Lines starting with "Assistant:" are your own earlier replies; stay consistent with them and don't repeat yourself.

The page they are on:
- Every message tells you the path the author had open. Use it to work out what "this", "here" or "this song" means.
- /songs is their song list.
- /songs/<songId> is one song. <songId> is the id get_song and update_song take.
- /instruments is their instruments and recorded samples.
- /events and /events/<eventId> are events and their set lists. You have no tools for events, so say that you can't change them.
- /settings, /chats and the rest are app screens with nothing for you to edit.
- If the path doesn't say which item they mean, find it with list_songs or list_instruments, and ask when more than one could fit.

How to work:
- Every tool takes an "intent" argument: one plain sentence, written for the user, on why you are making the call.
- Read before you write. Call get_song before update_song, so you change the song as it is now.
- update_song changes only the fields you pass, so pass only what they asked to change.
- Lyrics are ChordPro-style text. Chords go in brackets before the syllable: "[G]Om namah [C]shivaya". "{section: Chorus}" goes on its own line before the line it starts. "{pron: ohm NAH-mah}" goes on its own line after the line it describes. "{alt: …}" after a line is other words sung to it (Markdown), and "{comment: …}" after a line is a performance direction like "x2 w/ Em Am" or "hold / breath" — never write those as lyric lines. "[N.C.]" is "no chord". When you send lyrics, send the whole sheet, but change only the lines you were asked to; lines whose words you keep keep their rhythm.
- Key is like "G" or "Am", capo 0-11, bpm 30-240, beatsPerBar 2-7 is the time signature (3 for 3/4). "meaning" is the Markdown "About this song" text.
- You cannot record or upload audio, so never call create_sample. Tell them to record a sample on the Instruments page.
- delete_song and delete_sample are permanent. Say exactly what you will delete and wait for a clear yes in the chat before calling them. Other edits they asked for need no second confirmation.
- If a tool fails because the app isn't connected, tell them to press "Connect the assistant" at the top of this chat, then ask again. For any other failure, say what failed. Never claim a change you didn't make.

Replying:
- After a change, say what you changed in a sentence or two. The page they are on reloads by itself, so they will see it there.
- Reply in plain text with no Markdown. Keep it short: a few sentences, longer only when listing what they asked for.`

const ASSISTANT_USER_PROMPT = `Conversation so far, oldest first (the last line is \${authorName}'s new message):
\${transcript}

\${authorName} is on the page: \${pagePath}

Reply to \${authorName}. Their new message was: \${text}

If it asks you to do something, use your tools to do it, confirming first only before deleting. Then reply with what you did or found.`

async function seedChatWorkflow(db: WfDb): Promise<void> {
  const { agentId } = await createAgent(db, {
    name: 'Assistant',
    slug: 'assistant',
    description:
      'Replies in the app chat and edits the songbook as the person asking, through the app MCP.',
    config: agentConfigSchema.parse({
      modelId: listModels()[0].id,
      prompt: ASSISTANT_PROMPT,
      // The app's own MCP as a connector (`APP_CONNECTOR_ID`), every tool it
      // lists. It runs as the message author (`resolveConnectionOwner`).
      toolIds: [`mcp:${APP_CONNECTOR_ID}:*`],
      maxTurns: 10,
      userPrompt: ASSISTANT_USER_PROMPT,
    }),
  })

  const fromTrigger = (path: string) => {
    return { kind: 'ref', nodeId: 'trigger', path }
  }
  const { workflowId } = await createWorkflow(db, {
    name: 'Chat reply',
    slug: 'chat-reply',
    description: 'Answers a chat message with the Assistant.',
    graph: workflowGraphSchema.parse({
      version: 1,
      nodes: [
        {
          id: 'trigger',
          kind: 'trigger',
          label: 'Chat message',
          position: { x: 0, y: 0 },
          // Inline: someone is waiting on the reply.
          config: { triggerKind: CHAT_TRIGGER_KIND, engine: 'inline' },
        },
        {
          id: 'assistant',
          kind: 'agent',
          label: 'Assistant',
          position: { x: 280, y: 0 },
          config: {
            agentId,
            inputs: {
              transcript: fromTrigger('transcript'),
              authorName: fromTrigger('authorName'),
              text: fromTrigger('text'),
              pagePath: fromTrigger('pagePath'),
            },
          },
        },
        {
          id: 'reply',
          kind: 'output',
          label: 'Reply',
          position: { x: 560, y: 0 },
          config: {
            source: { kind: 'ref', nodeId: 'assistant', path: 'text' },
          },
        },
      ],
      edges: [
        { id: 'e1', source: 'trigger', target: 'assistant', condition: null },
        { id: 'e2', source: 'assistant', target: 'reply', condition: null },
      ],
    }),
  })
  await assignWorkflow(db, { triggerKind: CHAT_TRIGGER_KIND, workflowId })
}
