'use client'

import { useEffect, useState } from 'react'

import { MAX_RECORDING_S } from './use-recorder'

interface RecordingMeterProps {
  startedAt: number
  /** The input's loudness, 0–1. */
  level: number
}

/** The input level and time, while recording. */
export function RecordingMeter(props: RecordingMeterProps) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(timer)
  }, [])
  const elapsedS = Math.max(0, (now - props.startedAt) / 1000)

  return (
    <div className="flex items-center gap-3" aria-live="off">
      <span className="h-2 w-2 animate-pulse rounded-full bg-destructive" />
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-75"
          style={{ width: `${props.level * 100}%` }}
        />
      </div>
      <span className="font-mono text-xs text-muted-foreground tabular-nums">
        {elapsedS.toFixed(1)}s / {MAX_RECORDING_S}s
      </span>
    </div>
  )
}
