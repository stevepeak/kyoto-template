'use client'

import { Printer, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import {
  primaryButtonClass,
  secondaryButtonClass,
} from '@/components/settings/styles'

import { PrintOptions } from './print-options'
import {
  DEFAULT_SONG_PARTS,
  type PrintableSong,
  PrintedSong,
  type PrintParts,
  SONG_PRINT_GROUPS,
  songPrintInfo,
} from './print-song'

/** The dialog's class; `globals.css` prints only it while it's open. */
const PRINT_DIALOG_CLASS = 'song-print-dialog'

interface PrintSongDialogProps {
  songId: string
  song: PrintableSong
  /** The capo the chart is viewed with; 0 uses the suggested one. */
  capo: number
  onClose: () => void
}

/** A preview of the song as printed, with each part switched on or off. */
export function PrintSongDialog({
  songId,
  song,
  capo,
  onClose,
}: PrintSongDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const [shown, setShown] = useState<PrintParts>(DEFAULT_SONG_PARTS)

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  // Parts the song has nothing for aren't offered.
  const { capoFret, isAvailable } = songPrintInfo({ song, capo })

  // Only rendered after a click, so `window` is always there.
  // TODO: a public song page, so the code works for people not signed in.
  const songUrl = `${window.location.origin}/songs/${songId}`

  const print = () => {
    // The browser names the PDF after the page title.
    const pageTitle = document.title
    if (song.title.trim()) document.title = song.title.trim()
    window.print()
    document.title = pageTitle
  }

  return createPortal(
    <dialog
      ref={ref}
      onClose={onClose}
      // A click on the backdrop lands on the <dialog> itself.
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close()
      }}
      className={`${PRINT_DIALOG_CLASS} m-auto h-[90vh] w-full max-w-5xl overflow-hidden rounded-xl border bg-background p-0 text-foreground shadow-xl`}
    >
      <div className="flex h-full flex-col md:flex-row print:block">
        <aside className="flex shrink-0 flex-col gap-4 border-b p-5 md:w-60 md:border-r md:border-b-0 print:hidden">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Print</h2>
            <button
              type="button"
              onClick={() => ref.current?.close()}
              aria-label="Close"
              className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-4 overflow-y-auto md:flex-col">
            <PrintOptions
              groups={SONG_PRINT_GROUPS}
              isOn={(part) => isAvailable[part] && shown[part]}
              isAvailable={(part) => isAvailable[part]}
              onChange={({ part, isOn }) => {
                setShown({ ...shown, [part]: isOn })
              }}
              labelFor={(part) => {
                return part === 'capo' && capoFret > 0
                  ? `Capo ${capoFret}`
                  : null
              }}
            />
          </div>
          <div className="mt-auto flex gap-2">
            <button
              type="button"
              onClick={() => ref.current?.close()}
              className={secondaryButtonClass}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={print}
              className={primaryButtonClass}
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print
            </button>
          </div>
        </aside>

        <div className="flex-1 overflow-y-auto bg-muted p-6 print:overflow-visible print:bg-transparent print:p-0">
          <article className="mx-auto max-w-[8.5in] bg-[#fff] p-12 text-[#111] shadow-sm print:max-w-none print:p-0 print:shadow-none">
            <PrintedSong
              song={song}
              capo={capo}
              shown={shown}
              songUrl={songUrl}
            />
          </article>
        </div>
      </div>
    </dialog>,
    document.body,
  )
}
