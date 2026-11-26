'use client'

import { Loader2, Mic, Square, Upload, X } from 'lucide-react'

import { RecordingMeter } from './recording-meter'
import { TrimEditor } from './trim-editor'
import { useRecorder } from './use-recorder'

interface RecorderPanelProps {
  /** The instrument new samples are saved onto. */
  instrumentId: string
  /** Closes the panel: after a save, a discard, or from its close button. */
  onClose: () => void
}

/** Record from the mic or open a file, then trim and save it as a sample. */
export function RecorderPanel({ instrumentId, onClose }: RecorderPanelProps) {
  const { state, level, record, stop, loadFile, reset } = useRecorder()

  return (
    <div className="flex flex-col gap-3 rounded-md border border-dashed border-border bg-muted/30 p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Record a note, a chord or a riff (or open a file), trim it to the
          sound, then say what it is.
        </p>
        <button
          type="button"
          onClick={() => {
            reset()
            onClose()
          }}
          aria-label="Close recorder"
          className="rounded-md p-1 text-muted-foreground hover:bg-muted"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {state.status === 'ready' ? (
        <TrimEditor
          recording={state.recording}
          instrumentId={instrumentId}
          onDone={() => {
            reset()
            onClose()
          }}
        />
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {state.status === 'recording' ? (
              <button
                type="button"
                onClick={() => void stop()}
                className="inline-flex items-center gap-2 rounded-full bg-destructive px-4 py-2 text-sm font-medium text-white hover:opacity-90"
              >
                <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                Stop
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void record()}
                disabled={state.status === 'decoding'}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
              >
                {state.status === 'decoding' ? (
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Mic className="h-4 w-4" aria-hidden="true" />
                )}
                Record
              </button>
            )}
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium text-foreground hover:bg-muted">
              <Upload className="h-4 w-4" aria-hidden="true" />
              Open a file
              <input
                type="file"
                accept="audio/*"
                className="sr-only"
                disabled={state.status !== 'idle' && state.status !== 'error'}
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ''
                  if (file) void loadFile(file)
                }}
              />
            </label>
          </div>

          {state.status === 'recording' ? (
            <RecordingMeter startedAt={state.startedAt} level={level} />
          ) : null}
          {state.status === 'error' ? (
            <p className="text-sm text-destructive">{state.message}</p>
          ) : null}
        </div>
      )}
    </div>
  )
}
