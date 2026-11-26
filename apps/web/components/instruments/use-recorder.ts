'use client'

import { useEffect, useRef, useState } from 'react'
import * as Tone from 'tone'

import { decodeToMono, type Recording, startAudio } from './tone-audio'

/** Long enough for a phrase; the WAV stays under the upload limit. */
export const MAX_RECORDING_S = 30

export type RecorderState =
  | { status: 'idle' }
  | { status: 'recording'; startedAt: number }
  | { status: 'decoding' }
  | { status: 'ready'; recording: Recording }
  | { status: 'error'; message: string }

type Rig = {
  mic: Tone.UserMedia
  meter: Tone.Meter
  recorder: Tone.Recorder
  /** Stops the recording at `MAX_RECORDING_S`. */
  limit: ReturnType<typeof setTimeout>
}

/**
 * Records from the microphone (or reads a file) into a mono `Recording`.
 * `level` is the input's loudness while recording, 0–1, for a meter.
 */
export function useRecorder() {
  const [state, setState] = useState<RecorderState>({ status: 'idle' })
  const [level, setLevel] = useState(0)
  const rigRef = useRef<Rig | null>(null)

  const close = () => {
    const current = rigRef.current
    rigRef.current = null
    if (!current) return
    clearTimeout(current.limit)
    current.mic.close()
    current.mic.dispose()
    current.meter.dispose()
    current.recorder.dispose()
    setLevel(0)
  }

  useEffect(() => close, [])

  const stop = async () => {
    const current = rigRef.current
    if (!current) return
    setState({ status: 'decoding' })
    const blob = await current.recorder.stop()
    close()
    try {
      const recording = await decodeToMono(await blob.arrayBuffer())
      setState({ status: 'ready', recording })
    } catch {
      setState({ status: 'error', message: "Couldn't read that recording" })
    }
  }

  const record = async () => {
    await startAudio()
    const mic = new Tone.UserMedia()
    try {
      await mic.open()
    } catch {
      mic.dispose()
      setState({
        status: 'error',
        message: 'Microphone blocked — allow it in your browser to record',
      })
      return
    }
    const meter = new Tone.Meter({ normalRange: true, smoothing: 0.6 })
    const recorder = new Tone.Recorder()
    mic.fan(meter, recorder)
    const limit = setTimeout(() => void stop(), MAX_RECORDING_S * 1000)
    rigRef.current = { mic, meter, recorder, limit }
    void recorder.start()
    setState({ status: 'recording', startedAt: Date.now() })
  }

  // The meter, while recording.
  const isRecording = state.status === 'recording'
  useEffect(() => {
    if (!isRecording) return
    let frame = 0
    const tick = () => {
      const value = rigRef.current?.meter.getValue()
      // Speech and strums sit well under full scale; boost so the bar moves.
      setLevel(typeof value === 'number' ? Math.min(1, value * 3) : 0)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [isRecording])

  const loadFile = async (file: File) => {
    await startAudio()
    setState({ status: 'decoding' })
    try {
      const recording = await decodeToMono(await file.arrayBuffer())
      setState({ status: 'ready', recording })
    } catch {
      setState({
        status: 'error',
        message: "That file isn't audio we can read",
      })
    }
  }

  const reset = () => {
    close()
    setState({ status: 'idle' })
  }

  return { state, level, record, stop, loadFile, reset }
}
