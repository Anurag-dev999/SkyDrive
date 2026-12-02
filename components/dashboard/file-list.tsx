'use client'

import type { FileItem } from '@/lib/types'
import { formatFileSize } from '@/lib/file-helpers'
import { FileActions } from './file-actions'
import { Badge } from '@/components/ui/badge'
import { Share2 } from 'lucide-react'
import { FileThumbnail } from './file-thumbnail'

interface FileListProps {
  files: FileItem[]
  onPreview: (file: FileItem) => void
}

export function FileList({ files, onPreview }: FileListProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-border bg-secondary/35">
            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Name
            </th>
            <th className="hidden px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground sm:table-cell">
              Size
            </th>
            <th className="hidden px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground md:table-cell">
              Modified
            </th>
            <th className="hidden px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground md:table-cell">
              Status
            </th>
            <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {files.map((file) => (
            <tr
              key={file.id}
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
              className="group cursor-pointer transition-colors duration-150 hover:bg-secondary/45 focus-visible:bg-secondary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <td className="px-4 py-2.5">
                <div className="flex items-center gap-3">
                  <FileThumbnail
                    path={file.file_path}
                    mimeType={file.mime_type}
                    name={file.file_name}
                    className="h-9 w-9 shrink-0 rounded-lg border border-border/60"
                    iconSize="sm"
                  />
                  <div className="min-w-0">
                    <p
                      className="max-w-[200px] truncate text-sm font-medium text-card-foreground sm:max-w-[340px]"
                      title={file.file_name}
                    >
                      {file.file_name}
                    </p>
                    <p className="text-xs tabular-nums text-muted-foreground sm:hidden">
                      {formatFileSize(file.file_size)}
                    </p>
                  </div>
                </div>
              </td>
              <td className="hidden px-4 py-2.5 text-sm tabular-nums text-muted-foreground sm:table-cell">
                {formatFileSize(file.file_size)}
              </td>
              <td className="hidden px-4 py-2.5 text-sm tabular-nums text-muted-foreground md:table-cell">
                {new Date(file.upload_date).toLocaleDateString()}
              </td>
              <td className="hidden px-4 py-2.5 md:table-cell">
                {file.is_shared ? (
                  <Badge variant="secondary" className="gap-1 text-xs text-primary">
                    <Share2 className="h-3 w-3" />
                    Shared
                  </Badge>
                ) : (
                  <span className="text-xs text-muted-foreground">Private</span>
                )}
              </td>
              <td
                className="px-4 py-2.5 text-right"
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
              >
                <FileActions file={file} onPreview={onPreview} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
