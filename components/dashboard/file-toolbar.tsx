'use client'

import { useState } from 'react'
import { useApp } from '@/context/app-context'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { LayoutGrid, List, ArrowUp, ArrowDown, Trash2 } from 'lucide-react'
import type { SortBy } from '@/lib/types'

const sectionLabels: Record<string, string> = {
  'my-files': 'My Files',
  shared: 'Shared Files',
  recent: 'Recent Uploads',
  images: 'Images',
  documents: 'Documents',
  videos: 'Videos',
  others: 'Others',
  trash: 'Trash',
  profile: 'Profile',
}

interface FileToolbarProps {
  fileCount: number
}

export function FileToolbar({ fileCount }: FileToolbarProps) {
  const {
    viewMode,
    setViewMode,
    sortBy,
    setSortBy,
    sortOrder,
    setSortOrder,
    activeSection,
    emptyTrash,
    files,
  } = useApp()
  const [showEmptyConfirm, setShowEmptyConfirm] = useState(false)

  const trashedCount = files.filter((f) => f.is_trashed).length

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            {sectionLabels[activeSection]}
          </h1>
          <p className="text-sm tabular-nums text-muted-foreground">
            {fileCount} {fileCount === 1 ? 'file' : 'files'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {activeSection === 'trash' && trashedCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowEmptyConfirm(true)}
              className="gap-2 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Empty trash
            </Button>
          )}
          <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortBy)}>
            <SelectTrigger className="h-9 w-32 bg-card text-foreground" aria-label="Sort files by">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name">Name</SelectItem>
              <SelectItem value="date">Date</SelectItem>
              <SelectItem value="size">Size</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
            className="h-9 w-9 bg-card text-foreground"
            aria-label={sortOrder === 'asc' ? 'Sort ascending (switch to descending)' : 'Sort descending (switch to ascending)'}
            title={sortOrder === 'asc' ? 'Ascending' : 'Descending'}
          >
            {sortOrder === 'asc' ? (
              <ArrowUp className="h-4 w-4" />
            ) : (
              <ArrowDown className="h-4 w-4" />
            )}
          </Button>
          <div className="flex items-center rounded-lg border border-border bg-card p-0.5">
            <Button
              variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
              size="icon"
              className="h-8 w-8 rounded-md"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              aria-pressed={viewMode === 'grid'}
            >
              <LayoutGrid className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === 'list' ? 'secondary' : 'ghost'}
              size="icon"
              className="h-8 w-8 rounded-md"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              aria-pressed={viewMode === 'list'}
            >
              <List className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      <AlertDialog open={showEmptyConfirm} onOpenChange={setShowEmptyConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Empty trash?</AlertDialogTitle>
            <AlertDialogDescription>
              {trashedCount} {trashedCount === 1 ? 'file' : 'files'} will be permanently deleted. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                await emptyTrash()
                setShowEmptyConfirm(false)
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
