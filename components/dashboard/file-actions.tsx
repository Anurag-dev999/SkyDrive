'use client'

import { useState } from 'react'
import { useApp } from '@/context/app-context'
import type { FileItem } from '@/lib/types'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  MoreHorizontal,
  Download,
  Pencil,
  Trash2,
  Share2,
  Copy,
  Link2,
  Eye,
  RotateCcw,
  X,
  Loader2,
} from 'lucide-react'
import { toast } from 'sonner'

interface FileActionsProps {
  file: FileItem
  onPreview: (file: FileItem) => void
}

export function FileActions({ file, onPreview }: FileActionsProps) {
  const { trashFile, restoreFile, permanentDeleteFile, renameFile, toggleShare, activeSection } =
    useApp()
  const [renameOpen, setRenameOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [newName, setNewName] = useState(file.file_name)
  const [busy, setBusy] = useState(false)

  const isTrash = activeSection === 'trash'
  const fallbackShareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/share/${file.id}`
      : `/share/${file.id}`
  const shareUrl = file.share_url || fallbackShareUrl

  const handleRename = async (e?: React.FormEvent) => {
    e?.preventDefault()
    const trimmed = newName.trim()
    if (!trimmed || trimmed === file.file_name) {
      setRenameOpen(false)
      return
    }
    setBusy(true)
    try {
      const ok = await renameFile(file.id, trimmed)
      if (ok) {
        toast.success('File renamed')
        setRenameOpen(false)
      }
    } finally {
      setBusy(false)
    }
  }

  const handleTrash = async () => {
    const ok = await trashFile(file.id)
    if (ok) {
      toast.success('Moved to trash', {
        action: {
          label: 'Undo',
          onClick: async () => {
            const restored = await restoreFile(file.id)
            if (restored) {
              toast.success('File restored')
            }
          },
        },
      })
    }
  }

  const handleRestore = async () => {
    const ok = await restoreFile(file.id)
    if (ok) {
      toast.success('File restored')
    }
  }

  const handlePermanentDelete = async () => {
    setBusy(true)
    try {
      const ok = await permanentDeleteFile(file.id)
      if (ok) {
        toast.success('File permanently deleted')
        setDeleteOpen(false)
      }
    } finally {
      setBusy(false)
    }
  }

  const handleDownload = async () => {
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
    } catch (err: unknown) {
      toast.error('Failed to download file')
      console.error(err)
    }
  }

  const handleShare = async () => {
    if (!file.is_shared) {
      const ok = await toggleShare(file.id)
      if (!ok) return
    }
    setShareOpen(true)
  }

  const handleDisableShare = async () => {
    setBusy(true)
    try {
      const ok = await toggleShare(file.id)
      if (ok) {
        setShareOpen(false)
      }
    } finally {
      setBusy(false)
    }
  }

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl)
      toast.success('Link copied to clipboard')
    } catch {
      toast.error('Failed to copy link')
    }
  }

  if (isTrash) {
    return (
      <>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
            >
              <MoreHorizontal className="h-4 w-4" />
              <span className="sr-only">File actions for {file.file_name}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem onClick={handleRestore}>
              <RotateCcw className="mr-2 h-4 w-4" />
              Restore
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setDeleteOpen(true)} variant="destructive">
              <X className="mr-2 h-4 w-4" />
              Delete permanently
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="text-foreground">Delete permanently</DialogTitle>
              <DialogDescription>
                Are you sure you want to permanently delete &quot;{file.file_name}&quot;? This action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDeleteOpen(false)} disabled={busy}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={handlePermanentDelete} disabled={busy}>
                {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Delete forever
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
    )
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground hover:text-foreground"
          >
            <MoreHorizontal className="h-4 w-4" />
            <span className="sr-only">File actions for {file.file_name}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onClick={() => onPreview(file)}>
            <Eye className="mr-2 h-4 w-4" />
            Preview
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleDownload}>
            <Download className="mr-2 h-4 w-4" />
            Download
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => {
              setNewName(file.file_name)
              setRenameOpen(true)
            }}
          >
            <Pencil className="mr-2 h-4 w-4" />
            Rename
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleShare}>
            <Share2 className="mr-2 h-4 w-4" />
            {file.is_shared ? 'Manage sharing' : 'Share'}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleTrash} variant="destructive">
            <Trash2 className="mr-2 h-4 w-4" />
            Move to trash
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Rename Dialog */}
      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-foreground">Rename file</DialogTitle>
            <DialogDescription>Enter a new name for this file.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRename}>
            <div className="flex flex-col gap-2 py-2">
              <Label htmlFor={`rename-${file.id}`} className="text-foreground">
                File name
              </Label>
              <Input
                id={`rename-${file.id}`}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && e.nativeEvent.isComposing) {
                    e.preventDefault()
                  }
                }}
                autoFocus
                className="bg-background"
              />
            </div>
            <DialogFooter className="mt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRenameOpen(false)}
                disabled={busy}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busy || !newName.trim()}>
                {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Rename
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Share Dialog */}
      <Dialog open={shareOpen} onOpenChange={setShareOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-foreground">Share file</DialogTitle>
            <DialogDescription>Anyone with this link can view and download this file.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 py-2">
            <div className="flex items-center gap-2">
              <Link2 className="h-4 w-4 shrink-0 text-muted-foreground" />
              <Input
                readOnly
                value={shareUrl}
                aria-label="Share URL"
                onClick={(e) => e.currentTarget.select()}
                className="bg-secondary font-mono text-xs text-foreground"
              />
              <Button size="sm" variant="outline" onClick={handleCopyLink} aria-label="Copy link">
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            {file.is_shared && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleDisableShare}
                disabled={busy}
                className="w-fit text-destructive hover:text-destructive"
              >
                {busy && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
                Disable sharing
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
