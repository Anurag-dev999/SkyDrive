'use client'

import { useState, useEffect } from 'react'
import { useApp } from '@/context/app-context'
import type { FileItem } from '@/lib/types'
import { formatFileSize, getFileIcon, isTextMimeType } from '@/lib/file-helpers'
import { supabase } from '@/lib/supabase'
import { FileIcon } from './file-icon'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  Calendar,
  HardDrive,
  FileType,
  Share2,
  Loader2,
  Download,
  Copy,
  Music,
} from 'lucide-react'
import { toast } from 'sonner'

interface FilePreviewProps {
  file: FileItem | null
  open: boolean
  onClose: () => void
}

const MAX_TEXT_PREVIEW_BYTES = 512 * 1024

export function FilePreview({ file, open, onClose }: FilePreviewProps) {
  const { getSignedUrl, toggleShare } = useApp()
  const [previewState, setPreviewState] = useState<{
    path: string
    url: string | null
    text: string | null
  } | null>(null)
  const [downloading, setDownloading] = useState(false)
  const [sharing, setSharing] = useState(false)

  const filePath = file?.file_path ?? null
  const mimeType = file?.mime_type ?? ''
  const isImage = Boolean(file && open && mimeType.startsWith('image/'))
  const isVideo = Boolean(file && open && mimeType.startsWith('video/'))
  const isAudio = Boolean(file && open && mimeType.startsWith('audio/'))
  const isPdf = Boolean(file && open && mimeType === 'application/pdf')
  const isText = Boolean(
    file && open && isTextMimeType(mimeType) && file.file_size <= MAX_TEXT_PREVIEW_BYTES
  )
  const needsSignedUrl = isImage || isVideo || isAudio || isPdf || isText

  useEffect(() => {
    let active = true

    if (!needsSignedUrl || !filePath) {
      return () => {
        active = false
      }
    }

    getSignedUrl(filePath).then(async (url) => {
      if (!active) return

      if (isText && url) {
        try {
          const res = await fetch(url)
          const text = res.ok ? await res.text() : null
          if (active) {
            setPreviewState({ path: filePath, url, text })
          }
          return
        } catch {
          if (active) {
            setPreviewState({ path: filePath, url, text: null })
          }
          return
        }
      }

      setPreviewState({ path: filePath, url, text: null })
    })

    return () => {
      active = false
    }
  }, [filePath, needsSignedUrl, isText, getSignedUrl])

  if (!file) return null

  const iconType = getFileIcon(file.mime_type)
  const loadingPreview = needsSignedUrl && previewState?.path !== file.file_path
  const signedUrl = needsSignedUrl && previewState?.path === file.file_path ? previewState.url : null
  const textContent = isText && previewState?.path === file.file_path ? previewState.text : null

  const handleDownload = async () => {
    setDownloading(true)
    try {
      const { data, error } = await supabase.storage.from('files').download(file.file_path)
      if (error) throw error

      const url = URL.createObjectURL(data)
      const a = document.createElement('a')
      a.href = url
      a.download = file.file_name
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast.success('Download started')
    } catch (err) {
      console.error('Preview download error:', err)
      toast.error('Failed to download file')
    } finally {
      setDownloading(false)
    }
  }

  const handleShareOrCopy = async () => {
    if (!file.is_shared) {
      setSharing(true)
      try {
        const ok = await toggleShare(file.id)
        if (!ok) return
      } finally {
        setSharing(false)
      }
    }
    const url =
      file.share_url ||
      (typeof window !== 'undefined' ? `${window.location.origin}/share/${file.id}` : '')
    if (url) {
      await navigator.clipboard.writeText(url).catch(() => undefined)
      toast.success('Share link copied to clipboard')
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-[95vw] sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5 pr-6 text-base text-foreground">
            <FileIcon mimeType={file.mime_type} size="sm" className="shrink-0" />
            <span className="truncate">{file.file_name}</span>
          </DialogTitle>
        </DialogHeader>

        <div className="flex min-h-64 max-h-[55vh] w-full items-center justify-center overflow-hidden rounded-xl border border-border bg-secondary/40">
          {loadingPreview ? (
            <div className="flex flex-col items-center justify-center gap-2 p-10 text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <p className="text-xs font-medium">Loading preview...</p>
            </div>
          ) : isImage && signedUrl ? (
            <img
              src={signedUrl}
              alt={file.file_name}
              className="max-h-[55vh] w-full object-contain"
              crossOrigin="anonymous"
            />
          ) : isVideo && signedUrl ? (
            <video
              src={signedUrl}
              controls
              playsInline
              className="max-h-[55vh] w-full bg-black"
            />
          ) : isAudio && signedUrl ? (
            <div className="flex w-full max-w-md flex-col items-center gap-4 p-8">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Music className="h-8 w-8" />
              </div>
              <p className="max-w-full truncate text-sm font-medium text-foreground">
                {file.file_name}
              </p>
              <audio src={signedUrl} controls className="w-full" />
            </div>
          ) : isPdf && signedUrl ? (
            <iframe
              src={signedUrl}
              title={file.file_name}
              className="h-[52vh] w-full border-0 bg-white"
            />
          ) : isText && textContent !== null ? (
            <pre className="h-[48vh] w-full overflow-auto bg-card p-4 font-mono text-xs leading-relaxed text-foreground">
              {textContent}
            </pre>
          ) : (
            <div className="flex flex-col items-center justify-center p-12 text-center">
              <FileIcon mimeType={file.mime_type} size="lg" />
              <p className="mt-4 text-sm font-semibold capitalize text-foreground">
                {iconType} File
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">{file.mime_type}</p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2">
            <Button onClick={handleDownload} disabled={downloading} size="sm">
              {downloading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              Download
            </Button>
            {!file.is_trashed && (
              <Button variant="outline" size="sm" onClick={handleShareOrCopy} disabled={sharing}>
                {sharing ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : file.is_shared ? (
                  <Copy className="mr-2 h-4 w-4" />
                ) : (
                  <Share2 className="mr-2 h-4 w-4" />
                )}
                {file.is_shared ? 'Copy link' : 'Share link'}
              </Button>
            )}
          </div>
          {file.is_shared ? (
            <Badge variant="secondary" className="gap-1 text-xs text-primary">
              <Share2 className="h-3 w-3" />
              Shared publicly
            </Badge>
          ) : (
            <span className="text-xs text-muted-foreground">Private</span>
          )}
        </div>

        <Separator />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-2.5">
            <HardDrive className="h-4 w-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Size</p>
              <p className="text-sm font-medium tabular-nums text-foreground">
                {formatFileSize(file.file_size)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <Calendar className="h-4 w-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Uploaded</p>
              <p className="truncate text-sm font-medium tabular-nums text-foreground">
                {new Date(file.upload_date).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                })}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <FileType className="h-4 w-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Type</p>
              <p className="truncate font-mono text-xs font-medium text-foreground">
                {file.mime_type}
              </p>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
