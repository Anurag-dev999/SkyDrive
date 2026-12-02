'use client'

import { useMemo, useState, useCallback, useEffect } from 'react'
import { useApp } from '@/context/app-context'
import type { FileItem } from '@/lib/types'
import { getFileCategory } from '@/lib/file-helpers'
import { FileToolbar } from './file-toolbar'
import { FileGrid } from './file-grid'
import { FileList } from './file-list'
import { FilePreview } from './file-preview'
import { ProfilePage } from './profile-page'
import { Button } from '@/components/ui/button'
import { Upload, SearchX, Share2, Clock, FolderOpen, Trash2 } from 'lucide-react'

const SEVEN_DAYS_MS = 86400000 * 7

export function FileArea() {
  const {
    files,
    viewMode,
    sortBy,
    sortOrder,
    searchQuery,
    setSearchQuery,
    activeSection,
    setActiveSection,
    uploadFiles,
  } = useApp()
  const [previewFile, setPreviewFile] = useState<FileItem | null>(null)
  const [recentCutoff, setRecentCutoff] = useState<number>(() => Date.now() - SEVEN_DAYS_MS)

  useEffect(() => {
    const timer = setTimeout(() => {
      setRecentCutoff(Date.now() - SEVEN_DAYS_MS)
    }, 0)
    return () => clearTimeout(timer)
  }, [activeSection, files])

  const openFilePicker = useCallback(() => {
    const input = document.createElement('input')
    input.type = 'file'
    input.multiple = true
    input.onchange = (e) => {
      const target = e.target as HTMLInputElement
      if (target.files && target.files.length > 0) {
        uploadFiles(target.files)
      }
    }
    input.click()
  }, [uploadFiles])

  const handleDropOnEmpty = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0 && e.dataTransfer.types.includes('Files')) {
        uploadFiles(e.dataTransfer.files)
      }
    },
    [uploadFiles]
  )

  const filteredFiles = useMemo(() => {
    let result = [...files]

    if (activeSection === 'trash') {
      result = result.filter((f) => f.is_trashed)
    } else {
      result = result.filter((f) => !f.is_trashed)
      if (activeSection === 'shared') {
        result = result.filter((f) => f.is_shared)
      } else if (activeSection === 'recent') {
        result = result.filter((f) => new Date(f.upload_date).getTime() > recentCutoff)
      } else if (
        activeSection === 'images' ||
        activeSection === 'documents' ||
        activeSection === 'videos' ||
        activeSection === 'others'
      ) {
        result = result.filter((f) => getFileCategory(f.mime_type) === activeSection)
      }
    }

    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      result = result.filter((f) => f.file_name.toLowerCase().includes(q))
    }

    result.sort((a, b) => {
      let cmp = 0
      switch (sortBy) {
        case 'name':
          cmp = a.file_name.localeCompare(b.file_name)
          break
        case 'date': {
          const dateA =
            activeSection === 'trash'
              ? new Date(a.trashed_date || a.upload_date).getTime()
              : new Date(a.upload_date).getTime()
          const dateB =
            activeSection === 'trash'
              ? new Date(b.trashed_date || b.upload_date).getTime()
              : new Date(b.upload_date).getTime()
          cmp = dateA - dateB
          break
        }
        case 'size':
          cmp = a.file_size - b.file_size
          break
      }
      return sortOrder === 'asc' ? cmp : -cmp
    })

    return result
  }, [files, sortBy, sortOrder, searchQuery, activeSection, recentCutoff])

  const renderEmptyState = () => {
    if (searchQuery.trim()) {
      return (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
            <SearchX className="h-7 w-7" />
          </div>
          <h3 className="mb-1 text-lg font-semibold text-foreground">No matching files</h3>
          <p className="mb-5 max-w-sm text-sm text-muted-foreground">
            No files in this view match &quot;{searchQuery.trim()}&quot;.
          </p>
          <Button variant="outline" onClick={() => setSearchQuery('')}>
            Clear search
          </Button>
        </div>
      )
    }

    if (activeSection === 'trash') {
      return (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
            <Trash2 className="h-7 w-7" />
          </div>
          <h3 className="mb-1 text-lg font-semibold text-foreground">Trash is empty</h3>
          <p className="max-w-sm text-sm text-muted-foreground">
            Files you move to trash appear here so you can restore or permanently delete them.
          </p>
        </div>
      )
    }

    if (activeSection === 'shared') {
      return (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Share2 className="h-7 w-7" />
          </div>
          <h3 className="mb-1 text-lg font-semibold text-foreground">No shared files yet</h3>
          <p className="mb-5 max-w-sm text-sm text-muted-foreground">
            Open the menu on any file in My Files and choose Share to create a public link.
          </p>
          <Button variant="outline" onClick={() => setActiveSection('my-files')}>
            Go to My Files
          </Button>
        </div>
      )
    }

    if (activeSection === 'recent') {
      return (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
            <Clock className="h-7 w-7" />
          </div>
          <h3 className="mb-1 text-lg font-semibold text-foreground">No recent uploads</h3>
          <p className="mb-5 max-w-sm text-sm text-muted-foreground">
            Files uploaded in the last 7 days will appear here automatically.
          </p>
          <Button onClick={openFilePicker}>
            <Upload className="mr-2 h-4 w-4" />
            Upload files
          </Button>
        </div>
      )
    }

    if (activeSection !== 'my-files') {
      return (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
            <FolderOpen className="h-7 w-7" />
          </div>
          <h3 className="mb-1 text-lg font-semibold capitalize text-foreground">
            No {activeSection} yet
          </h3>
          <p className="mb-5 max-w-sm text-sm text-muted-foreground">
            Upload files anytime or return to My Files to view your entire vault.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={openFilePicker}>
              <Upload className="mr-2 h-4 w-4" />
              Upload files
            </Button>
            <Button variant="outline" onClick={() => setActiveSection('my-files')}>
              View My Files
            </Button>
          </div>
        </div>
      )
    }

    return (
      <div
        className="flex min-h-[50vh] items-center justify-center"
        onDrop={handleDropOnEmpty}
        onDragOver={(e) => e.preventDefault()}
      >
        <button
          type="button"
          onClick={openFilePicker}
          className="group flex w-full max-w-lg flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-card px-8 py-14 text-center transition-all duration-150 hover:border-primary/50 hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary transition-transform duration-150 group-hover:scale-105">
            <Upload className="h-7 w-7" />
          </div>
          <h3 className="mb-1 text-base font-semibold text-foreground">Upload your first files</h3>
          <p className="max-w-xs text-sm text-muted-foreground">
            Drag and drop files anywhere here, or click to browse from your device.
          </p>
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      {activeSection !== 'profile' && <FileToolbar fileCount={filteredFiles.length} />}

      {activeSection === 'profile' ? (
        <ProfilePage />
      ) : filteredFiles.length === 0 ? (
        renderEmptyState()
      ) : viewMode === 'grid' ? (
        <FileGrid files={filteredFiles} onPreview={setPreviewFile} />
      ) : (
        <FileList files={filteredFiles} onPreview={setPreviewFile} />
      )}

      <FilePreview
        file={previewFile}
        open={previewFile !== null}
        onClose={() => setPreviewFile(null)}
      />
    </div>
  )
}
