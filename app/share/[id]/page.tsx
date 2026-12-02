'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { formatFileSize, getFileIcon, isTextMimeType } from '@/lib/file-helpers'
import { FileIcon } from '@/components/dashboard/file-icon'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  AlertCircle,
  Calendar,
  Copy,
  Download,
  FileType,
  HardDrive,
  Link2,
  Loader2,
  Music,
} from 'lucide-react'
import { toast } from 'sonner'

interface SharedFile {
  id: string
  file_name: string
  file_path: string
  file_size: number
  mime_type: string
  upload_date: string
  is_shared: boolean
  is_trashed: boolean
}

const MAX_INLINE_PREVIEW_BYTES = 50 * 1024 * 1024
const MAX_TEXT_PREVIEW_BYTES = 512 * 1024

function encodeStoragePath(filePath: string): string {
  return filePath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/')
}

async function fetchSharedBlob(filePath: string, signal?: AbortSignal): Promise<Blob> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Missing Supabase configuration')
  }

  const res = await fetch(
    `${supabaseUrl}/storage/v1/object/authenticated/files/${encodeStoragePath(filePath)}`,
    {
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
      },
      signal,
    }
  )

  if (!res.ok) {
    throw new Error('Unable to fetch shared file')
  }

  return res.blob()
}

export default function SharedFilePage() {
  const params = useParams<{ id: string }>()
  const shareId = useMemo(() => (params?.id || '').trim(), [params])
  const [loading, setLoading] = useState(true)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [downloadError, setDownloadError] = useState<string | null>(null)
  const [file, setFile] = useState<SharedFile | null>(null)
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null)
  const [textPreview, setTextPreview] = useState<string | null>(null)
  const [canDownload, setCanDownload] = useState(false)

  useEffect(() => {
    let mounted = true
    let createdObjectUrl: string | null = null
    const abortController = new AbortController()

    async function loadSharedFile() {
      if (!shareId) {
        if (!mounted) return
        setLoading(false)
        setError('Invalid share link.')
        return
      }

      setLoading(true)
      setError(null)
      setDownloadError(null)
      setPreviewBlobUrl(null)
      setTextPreview(null)
      setCanDownload(false)

      const { data, error: fileError } = await supabase
        .from('files')
        .select('id, file_name, file_path, file_size, mime_type, upload_date, is_shared, is_trashed')
        .eq('id', shareId)
        .eq('is_shared', true)
        .eq('is_trashed', false)
        .maybeSingle()

      if (fileError || !data) {
        if (!mounted) return
        setFile(null)
        setError('Shared file not found or no longer available.')
        setLoading(false)
        return
      }

      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
      const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      if (!supabaseUrl || !supabaseKey) {
        if (!mounted) return
        setFile(data as SharedFile)
        setError('Unable to configure download link. Please try again later.')
        setLoading(false)
        return
      }

      const sharedFile = data as SharedFile
      if (!mounted) return
      setFile(sharedFile)
      setCanDownload(true)
      setLoading(false)

      const isText =
        isTextMimeType(sharedFile.mime_type) && sharedFile.file_size <= MAX_TEXT_PREVIEW_BYTES
      const canInlineBlob =
        (sharedFile.mime_type.startsWith('image/') ||
          sharedFile.mime_type.startsWith('video/') ||
          sharedFile.mime_type.startsWith('audio/') ||
          sharedFile.mime_type === 'application/pdf') &&
        sharedFile.file_size <= MAX_INLINE_PREVIEW_BYTES

      if (!isText && !canInlineBlob) return

      setPreviewLoading(true)
      try {
        const blob = await fetchSharedBlob(sharedFile.file_path, abortController.signal)
        if (!mounted) return

        if (isText) {
          const text = await blob.text()
          if (mounted) {
            setTextPreview(text)
          }
        } else {
          const typedBlob =
            sharedFile.mime_type && blob.type !== sharedFile.mime_type
              ? new Blob([blob], { type: sharedFile.mime_type })
              : blob
          createdObjectUrl = URL.createObjectURL(typedBlob)
          if (mounted) {
            setPreviewBlobUrl(createdObjectUrl)
          } else {
            URL.revokeObjectURL(createdObjectUrl)
            createdObjectUrl = null
          }
        }
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          console.error('Shared preview load error:', err)
        }
      } finally {
        if (mounted) {
          setPreviewLoading(false)
        }
      }
    }

    void loadSharedFile()

    return () => {
      mounted = false
      abortController.abort()
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl)
      }
    }
  }, [shareId])

  const handleDownload = async () => {
    if (!file) return
    setDownloadError(null)
    setDownloading(true)

    try {
      const blob = await fetchSharedBlob(file.file_path)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = file.file_name
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast.success('Download started')
    } catch (err) {
      console.error('Download error:', err)
      setDownloadError('Download failed. This file may no longer be shared.')
      toast.error('Download failed')
    } finally {
      setDownloading(false)
    }
  }

  const handleCopyPageLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      toast.success('Share link copied')
    } catch {
      toast.error('Failed to copy link')
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      {/* Branded Top Bar */}
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <img src="/logo.svg" alt="SkyDrive Logo" className="h-8 w-8 object-contain" />
            <span className="text-lg font-bold tracking-tight text-foreground">SkyDrive</span>
          </Link>
          <Button asChild variant="outline" size="sm">
            <Link href="/">Open SkyDrive</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-8 sm:px-6 sm:py-12">
        {loading ? (
          <div className="rounded-2xl border border-border bg-card p-10 text-center shadow-xs">
            <Loader2 className="mx-auto mb-3 h-7 w-7 animate-spin text-primary" />
            <p className="text-sm font-medium text-muted-foreground">Loading shared file...</p>
          </div>
        ) : error || !file ? (
          <div className="mx-auto w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-xs space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertCircle className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h1 className="text-xl font-bold text-foreground">Unavailable</h1>
              <p className="text-sm text-muted-foreground">{error || 'File not found.'}</p>
            </div>
            <Button asChild className="w-full">
              <Link href="/">Go to SkyDrive</Link>
            </Button>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
            {/* Header */}
            <div className="flex flex-col gap-4 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-secondary/50">
                  <FileIcon mimeType={file.mime_type} size="sm" />
                </div>
                <div className="min-w-0">
                  <h1 className="truncate text-lg font-bold tracking-tight text-foreground sm:text-xl">
                    {file.file_name}
                  </h1>
                  <p className="text-xs text-muted-foreground">Shared securely via SkyDrive</p>
                </div>
              </div>
              <Badge variant="secondary" className="w-fit shrink-0 gap-1.5 text-primary">
                <Link2 className="h-3 w-3" />
                Public Link
              </Badge>
            </div>

            {/* Preview Stage */}
            <div className="border-b border-border bg-secondary/30 p-4 sm:p-6">
              <div className="flex min-h-64 items-center justify-center overflow-hidden rounded-xl border border-border bg-card">
                {previewLoading ? (
                  <div className="flex flex-col items-center gap-2 p-12 text-muted-foreground">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                    <p className="text-xs font-medium">Loading preview...</p>
                  </div>
                ) : file.mime_type.startsWith('image/') && previewBlobUrl ? (
                  <img
                    src={previewBlobUrl}
                    alt={file.file_name}
                    className="max-h-[520px] w-full object-contain"
                  />
                ) : file.mime_type.startsWith('video/') && previewBlobUrl ? (
                  <video
                    src={previewBlobUrl}
                    controls
                    playsInline
                    className="max-h-[520px] w-full bg-black"
                  />
                ) : file.mime_type.startsWith('audio/') && previewBlobUrl ? (
                  <div className="flex w-full max-w-md flex-col items-center gap-4 p-10">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                      <Music className="h-8 w-8" />
                    </div>
                    <p className="max-w-full truncate text-sm font-medium text-foreground">
                      {file.file_name}
                    </p>
                    <audio src={previewBlobUrl} controls className="w-full" />
                  </div>
                ) : file.mime_type === 'application/pdf' && previewBlobUrl ? (
                  <iframe
                    src={previewBlobUrl}
                    title={file.file_name}
                    className="h-[520px] w-full border-0 bg-white"
                  />
                ) : textPreview !== null ? (
                  <pre className="max-h-[460px] w-full overflow-auto p-5 font-mono text-xs leading-relaxed text-foreground">
                    {textPreview}
                  </pre>
                ) : (
                  <div className="flex flex-col items-center justify-center p-12 text-center">
                    <FileIcon mimeType={file.mime_type} size="lg" />
                    <p className="mt-4 text-sm font-semibold capitalize text-foreground">
                      {getFileIcon(file.mime_type)} file
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Download this file to view it on your device.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Metadata + Actions */}
            <div className="space-y-5 p-5 sm:p-6">
              {downloadError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{downloadError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="flex items-center gap-2.5 rounded-xl border border-border bg-secondary/30 p-3">
                  <HardDrive className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Size
                    </p>
                    <p className="text-sm font-medium tabular-nums text-foreground">
                      {formatFileSize(file.file_size)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl border border-border bg-secondary/30 p-3">
                  <FileType className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Type
                    </p>
                    <p className="truncate font-mono text-xs font-medium text-foreground">
                      {file.mime_type}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl border border-border bg-secondary/30 p-3">
                  <Calendar className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Uploaded
                    </p>
                    <p className="text-sm font-medium tabular-nums text-foreground">
                      {new Date(file.upload_date).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Button onClick={handleDownload} disabled={!canDownload || downloading}>
                  {downloading ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="mr-2 h-4 w-4" />
                  )}
                  Download file
                </Button>
                <Button variant="outline" onClick={handleCopyPageLink}>
                  <Copy className="mr-2 h-4 w-4" />
                  Copy share link
                </Button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
