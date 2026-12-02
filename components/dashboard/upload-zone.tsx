'use client'

import { useState, useCallback, useRef } from 'react'
import { useApp } from '@/context/app-context'
import { Upload } from 'lucide-react'

export function UploadZone({ children }: { children: React.ReactNode }) {
  const { uploadFiles, activeSection } = useApp()
  const [isDragging, setIsDragging] = useState(false)
  const dragCounterRef = useRef(0)

  const allowDrop = activeSection !== 'profile' && activeSection !== 'trash'

  const handleDragEnter = useCallback(
    (e: React.DragEvent) => {
      if (!allowDrop) return
      e.preventDefault()
      e.stopPropagation()

      if (e.dataTransfer.types.includes('Files')) {
        dragCounterRef.current += 1
        setIsDragging(true)
      }
    },
    [allowDrop]
  )

  const handleDragLeave = useCallback(
    (e: React.DragEvent) => {
      if (!allowDrop) return
      e.preventDefault()
      e.stopPropagation()
      dragCounterRef.current = Math.max(0, dragCounterRef.current - 1)
      if (dragCounterRef.current === 0) {
        setIsDragging(false)
      }
    },
    [allowDrop]
  )

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      if (!allowDrop) return
      e.preventDefault()
      e.stopPropagation()
    },
    [allowDrop]
  )

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      if (!allowDrop) return
      e.preventDefault()
      e.stopPropagation()
      setIsDragging(false)
      dragCounterRef.current = 0

      if (e.dataTransfer.files && e.dataTransfer.files.length > 0 && e.dataTransfer.types.includes('Files')) {
        uploadFiles(e.dataTransfer.files)
      }
    },
    [allowDrop, uploadFiles]
  )

  return (
    <div
      className="relative flex-1 overflow-hidden"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {children}
      {isDragging && allowDrop && (
        <div className="absolute inset-2 z-50 flex items-center justify-center rounded-2xl border-2 border-dashed border-primary bg-primary/10 backdrop-blur-xs">
          <div className="flex flex-col items-center gap-3 text-primary">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15">
              <Upload className="h-7 w-7" />
            </div>
            <p className="text-base font-semibold">Drop files to upload to SkyDrive</p>
          </div>
        </div>
      )}
    </div>
  )
}
