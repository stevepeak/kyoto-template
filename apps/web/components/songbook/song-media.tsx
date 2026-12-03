'use client'

import type { SongMediaKind } from '@app/db'
import {
  Download,
  Image as ImageIcon,
  Loader2,
  Music,
  Pencil,
  Trash2,
  Upload,
  Video,
} from 'lucide-react'
import { type DragEvent, useRef, useState } from 'react'
import { toast } from 'sonner'

import { secondaryButtonClass } from '@/components/settings/styles'
import { trpc } from '@/lib/trpc'
import { uploadFile } from '@/lib/upload-client'

const ACCEPT =
  'audio/*,video/mp4,video/quicktime,video/webm,image/jpeg,image/png,image/webp,image/gif'

const KIND_ICON = {
  audio: Music,
  video: Video,
  image: ImageIcon,
} satisfies Record<SongMediaKind, unknown>

interface SongMediaProps {
  songId: string
}

/**
 * A song's attached files: upload (button or drop), open one to play or view
 * it in place, rename, download or delete.
 */
export function SongMedia({ songId }: SongMediaProps) {
  const utils = trpc.useUtils()
  const media = trpc.songMedia.list.useQuery({ songId })
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)

  async function upload(files: FileList | File[]) {
    const list = Array.from(files)
    if (list.length === 0) return
    setUploading((n) => n + list.length)
    await Promise.all(
      list.map(async (file) => {
        const result = await uploadFile(`/api/songs/${songId}/media`, file)
        if ('error' in result) toast.error(`${file.name}: ${result.error}`)
        setUploading((n) => n - 1)
      }),
    )
    await utils.songMedia.list.invalidate({ songId })
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    setIsDragging(false)
    void upload(e.dataTransfer.files)
  }

  const items = media.data ?? []

  return (
    <section
      aria-labelledby="song-media-heading"
      onDragOver={(e) => {
        e.preventDefault()
        setIsDragging(true)
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={onDrop}
      className={`flex flex-col gap-3 rounded-lg ${isDragging ? 'outline-2 outline-offset-4 outline-dashed outline-muted-foreground/40' : ''}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <h2 id="song-media-heading" className="text-sm font-semibold">
            Media
          </h2>
          <span className="text-xs text-muted-foreground">
            {items.length > 0 ? `${items.length} · ` : ''}drop files to upload
          </span>
        </div>
        <button
          type="button"
          className={secondaryButtonClass}
          onClick={() => inputRef.current?.click()}
          disabled={uploading > 0}
        >
          {uploading > 0 ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Upload className="h-4 w-4" aria-hidden="true" />
          )}
          {uploading > 0 ? `Uploading ${uploading}…` : 'Upload'}
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => {
            if (e.target.files) void upload(e.target.files)
            e.target.value = ''
          }}
        />
      </div>

      {items.length > 0 ? (
        <ul className="flex flex-col divide-y rounded-lg border bg-card">
          {items.map((item) => (
            <MediaRow
              key={item.id}
              songId={songId}
              item={item}
              isOpen={openId === item.id}
              onToggle={() => setOpenId(openId === item.id ? null : item.id)}
            />
          ))}
        </ul>
      ) : null}
    </section>
  )
}

interface MediaItem {
  id: string
  kind: SongMediaKind
  name: string
  r2Key: string
  sizeBytes: number
  /** ISO date, as tRPC sends it. */
  createdAt: string
}

interface MediaRowProps {
  songId: string
  item: MediaItem
  isOpen: boolean
  onToggle: () => void
}

function MediaRow({ songId, item, isOpen, onToggle }: MediaRowProps) {
  const utils = trpc.useUtils()
  const [isRenaming, setIsRenaming] = useState(false)
  const [isArmed, setIsArmed] = useState(false)
  const url = `/api/media/${item.r2Key}`
  const Icon = KIND_ICON[item.kind]
  const rename = trpc.songMedia.rename.useMutation({
    onSuccess: () => utils.songMedia.list.invalidate({ songId }),
    onError: () => toast.error('Could not rename — try again.'),
  })

  async function remove() {
    const res = await fetch(url, { method: 'DELETE' }).catch(() => null)
    if (!res?.ok) {
      toast.error('Could not delete — try again.')
      return
    }
    await utils.songMedia.list.invalidate({ songId })
  }

  return (
    <li className="flex flex-col">
      <div className="flex items-center gap-3 px-3 py-2">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isOpen}
          aria-label={`${isOpen ? 'Close' : 'Open'} ${item.name}`}
          className="flex h-10 w-10 flex-none items-center justify-center rounded-md bg-muted text-muted-foreground hover:text-foreground"
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </button>
        <div className="flex min-w-0 flex-1 flex-col">
          {isRenaming ? (
            <input
              autoFocus
              defaultValue={item.name}
              aria-label="File name"
              className="rounded border bg-background px-1.5 py-0.5 text-sm"
              onBlur={(e) => {
                setIsRenaming(false)
                const name = e.target.value.trim()
                if (name && name !== item.name) {
                  rename.mutate({ id: item.id, name })
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  e.currentTarget.blur()
                }
                if (e.key === 'Escape') setIsRenaming(false)
              }}
            />
          ) : (
            <button
              type="button"
              onClick={onToggle}
              className="truncate text-left text-sm font-medium"
            >
              {item.name}
            </button>
          )}
          <span className="text-xs text-muted-foreground">
            {formatBytes(item.sizeBytes)} ·{' '}
            {new Date(item.createdAt).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
            })}
          </span>
        </div>
        <div className="flex flex-none items-center gap-0.5 text-muted-foreground">
          <button
            type="button"
            aria-label={`Rename ${item.name}`}
            onClick={() => setIsRenaming(true)}
            className="rounded p-2 hover:bg-muted hover:text-foreground"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>
          <a
            href={url}
            download={item.name}
            aria-label={`Download ${item.name}`}
            className="rounded p-2 hover:bg-muted hover:text-foreground"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
          </a>
          {/* Two clicks: the first arms it, the second deletes. */}
          <button
            type="button"
            aria-label={
              isArmed ? `Confirm delete ${item.name}` : `Delete ${item.name}`
            }
            onClick={() => (isArmed ? void remove() : setIsArmed(true))}
            onBlur={() => setIsArmed(false)}
            className={`rounded p-2 hover:bg-muted ${isArmed ? 'text-destructive' : 'hover:text-foreground'}`}
          >
            {isArmed ? (
              <span className="px-1 text-xs font-medium">Delete?</span>
            ) : (
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
      {isOpen ? (
        <div className="px-3 pb-3 pl-16">
          {item.kind === 'audio' ? (
            <audio controls autoPlay src={url} className="w-full">
              <track kind="captions" />
            </audio>
          ) : item.kind === 'video' ? (
            <video
              controls
              autoPlay
              src={url}
              className="max-h-96 w-full rounded-md bg-black"
            >
              <track kind="captions" />
            </video>
          ) : (
            <img src={url} alt={item.name} className="max-h-96 rounded-md" />
          )}
        </div>
      ) : null}
    </li>
  )
}

function formatBytes(bytes: number): string {
  const mb = bytes / (1024 * 1024)
  return mb >= 1
    ? `${mb.toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`
}
