'use client'

import type { FileItem } from '@/lib/types'
import { formatFileSize } from '@/lib/file-helpers'
import { FileActions } from './file-actions'
import { Badge } from '@/components/ui/badge'
import { Share2 } from 'lucide-react'
import { FileThumbnail } from './file-thumbnail'

interface FileGridProps {
  files: FileItem[]
  onPreview: (file: FileItem) => void
}

export function FileGrid({ files, onPreview }: FileGridProps) {
  return (
    <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {files.map((file) => (
        <div
          key={file.id}
          role="button"
          tabIndex={0}
          onClick={() => onPreview(file)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              onPreview(file)
            }
          }}
          draggable={false}
          onDragStart={(e) => e.preventDefault()}
          className="group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border border-border bg-card transition-all duration-150 hover:border-primary/40 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {/* Thumbnail / Icon area */}
          <div className="relative aspect-[4/3] w-full overflow-hidden bg-secondary/40">
            <FileThumbnail
              path={file.file_path}
              mimeType={file.mime_type}
              name={file.file_name}
              className="transition-transform duration-200 group-hover:scale-[1.03]"
              iconSize="lg"
            />
            {/* Actions overlay — visible on mobile/touch & keyboard focus, hover-revealed on desktop */}
            <div
              className="absolute top-2 right-2 rounded-lg border border-border/70 bg-card/90 backdrop-blur-xs shadow-xs transition-opacity duration-150 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
            >
              <FileActions file={file} onPreview={onPreview} />
            </div>
          </div>

          {/* File info */}
          <div className="flex flex-col gap-1.5 p-3">
            <h3
              className="truncate text-sm font-medium leading-tight text-card-foreground"
              title={file.file_name}
            >
              {file.file_name}
            </h3>
            <div className="flex items-center gap-1.5 text-xs tabular-nums text-muted-foreground">
              <span>{formatFileSize(file.file_size)}</span>
              <span aria-hidden="true">&middot;</span>
              <span className="truncate">{new Date(file.upload_date).toLocaleDateString()}</span>
              {file.is_shared && (
                <Badge
                  variant="secondary"
                  className="ml-auto gap-1 px-1.5 py-0 text-[10px] text-primary"
                  title="Shared publicly"
                >
                  <Share2 className="h-2.5 w-2.5" />
                </Badge>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
