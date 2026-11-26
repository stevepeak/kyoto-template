'use client'

import { Play, Save, Scissors, Square, Trash2 } from 'lucide-react'
import { type KeyboardEvent, type PointerEvent, useRef, useState } from 'react'
import { toast } from 'sonner'

import { findSoundBounds, trim } from '@/lib/songbook/sample-audio'
import { trpc } from '@/lib/trpc'

import {
  draftLabel,
  type LabelDraft,
  SampleLabelPicker,
} from './sample-label-picker'
import { saveSample } from './save-sample'
import { playRecording, type Recording } from './tone-audio'
import { Waveform } from './waveform'

/** The shortest a sample can be trimmed to, as a fraction of the recording. */
const MIN_GAP = 0.01
const buttonClass =
  'inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50'

interface TrimEditorProps {
  recording: Recording
  /** The instrument the sample is saved onto. */
  instrumentId: string
  /** Called once the sample is saved or thrown away. */
  onDone: () => void
}

type Edge = 'start' | 'end'

/** Trims a fresh recording down to the sound, previews it, and saves it. */
export function TrimEditor({
  recording,
  instrumentId,
  onDone,
}: TrimEditorProps) {
  const { samples, sampleRate } = recording
  const [bounds, setBounds] = useState(() => {
    return findSoundBounds({ samples, sampleRate })
  })
  const [draft, setDraft] = useState<LabelDraft>({
    kind: 'note',
    note: 'C4',
    chord: '',
    name: '',
  })
  const label = draftLabel(draft)
  const [isSaving, setIsSaving] = useState(false)
  const [stopPreview, setStopPreview] = useState<(() => void) | null>(null)
  const utils = trpc.useUtils()
  const draggingRef = useRef<Edge | null>(null)
  const boxRef = useRef<HTMLDivElement>(null)

  const totalS = samples.length / sampleRate
  const lengthS = (bounds.end - bounds.start) * totalS
  const cut = () => trim({ samples, sampleRate, ...bounds })

  const moveEdge = (edge: Edge, value: number) => {
    setBounds((b) => {
      return edge === 'start'
        ? { ...b, start: Math.max(0, Math.min(value, b.end - MIN_GAP)) }
        : { ...b, end: Math.min(1, Math.max(value, b.start + MIN_GAP)) }
    })
  }

  const fractionAt = (event: PointerEvent) => {
    const rect = boxRef.current?.getBoundingClientRect()
    if (!rect) return 0
    return (event.clientX - rect.left) / rect.width
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const at = fractionAt(event)
    const edge =
      Math.abs(at - bounds.start) < Math.abs(at - bounds.end) ? 'start' : 'end'
    draggingRef.current = edge
    event.currentTarget.setPointerCapture(event.pointerId)
    moveEdge(edge, at)
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (draggingRef.current) moveEdge(draggingRef.current, fractionAt(event))
  }

  const onHandleKey = (edge: Edge) => (event: KeyboardEvent) => {
    const step = event.shiftKey ? 0.05 : 0.005
    const delta =
      event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0
    if (delta === 0) return
    event.preventDefault()
    moveEdge(edge, bounds[edge] + delta)
  }

  const togglePreview = () => {
    if (stopPreview) {
      stopPreview()
      return
    }
    const stop = playRecording({
      samples: cut(),
      onEnd: () => setStopPreview(null),
    })
    setStopPreview(() => stop)
  }

  const save = async () => {
    if (!label) return
    setIsSaving(true)
    const result = await saveSample({
      samples: cut(),
      sampleRate,
      label,
      instrumentId,
    })
    setIsSaving(false)
    if ('error' in result) {
      toast.error(result.error)
      return
    }
    toast.success('Sample saved')
    await utils.samples.list.invalidate()
    onDone()
  }

  return (
    <div className="flex flex-col gap-4">
      <div
        ref={boxRef}
        className="relative h-32 cursor-ew-resize touch-none rounded-md border border-border bg-muted/40 select-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => (draggingRef.current = null)}
      >
        <Waveform samples={samples} {...bounds} />
        {(['start', 'end'] as const).map((edge) => (
          <div
            key={edge}
            role="slider"
            tabIndex={0}
            aria-label={edge === 'start' ? 'Trim start' : 'Trim end'}
            aria-valuemin={0}
            aria-valuemax={Math.round(totalS * 100) / 100}
            aria-valuenow={Math.round(bounds[edge] * totalS * 100) / 100}
            onKeyDown={onHandleKey(edge)}
            className="absolute inset-y-0 w-1 -translate-x-1/2 rounded bg-foreground focus:ring-2 focus:ring-ring focus:outline-none"
            style={{ left: `${bounds[edge] * 100}%` }}
          />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Drag the edges to trim (or focus one and use the arrow keys).{' '}
        <span className="font-mono">{lengthS.toFixed(2)}s</span> of{' '}
        <span className="font-mono">{totalS.toFixed(2)}s</span> kept.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={togglePreview} className={buttonClass}>
          {stopPreview ? (
            <Square className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Play className="h-4 w-4" aria-hidden="true" />
          )}
          {stopPreview ? 'Stop' : 'Preview'}
        </button>
        <button
          type="button"
          onClick={() => setBounds(findSoundBounds({ samples, sampleRate }))}
          className={buttonClass}
        >
          <Scissors className="h-4 w-4" aria-hidden="true" />
          Auto-trim
        </button>
        <button
          type="button"
          onClick={() => setBounds({ start: 0, end: 1 })}
          className={buttonClass}
        >
          Keep all
        </button>
      </div>

      <form
        className="flex flex-wrap items-center gap-2 border-t border-border pt-4"
        onSubmit={(event) => {
          event.preventDefault()
          void save()
        }}
      >
        <SampleLabelPicker draft={draft} onChange={setDraft} />
        <div className="ml-auto flex gap-2">
          <button
            type="submit"
            disabled={isSaving || !label}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            {isSaving ? 'Saving…' : 'Save sample'}
          </button>
          <button type="button" onClick={onDone} className={buttonClass}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Discard
          </button>
        </div>
      </form>
    </div>
  )
}
