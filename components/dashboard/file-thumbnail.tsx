'use client'

import { useState, useEffect } from 'react'
import { useApp } from '@/context/app-context'
import { FileIcon } from './file-icon'
import { cn } from '@/lib/utils'

interface FileThumbnailProps {
  path: string
  mimeType: string
  name: string
  className?: string
  iconSize?: 'sm' | 'md' | 'lg'
}

export function FileThumbnail({
  path,
  mimeType,
  name,
  className,
  iconSize = 'md',
}: FileThumbnailProps) {
  const { getSignedUrl } = useApp()
  const [loaded, setLoaded] = useState<{ path: string; url: string | null } | null>(null)
  const [erroredPath, setErroredPath] = useState<string | null>(null)
  const isImage = mimeType.startsWith('image/')

  useEffect(() => {
    let active = true

    if (!isImage) {
      return () => {
        active = false
      }
    }

    getSignedUrl(path).then((signed) => {
      if (active) {
        setLoaded({ path, url: signed })
      }
    })

    return () => {
      active = false
    }
  }, [path, isImage, getSignedUrl])

  const url = isImage && loaded?.path === path && erroredPath !== path ? loaded.url : null

  if (isImage && url) {
    return (
      <img
        src={url}
        alt={name}
        loading="lazy"
        className={cn('h-full w-full object-cover', className)}
        crossOrigin="anonymous"
        draggable={false}
        onError={() => setErroredPath(path)}
      />
    )
  }

  return (
    <div className={cn('flex items-center justify-center bg-secondary/40', className)}>
      <FileIcon mimeType={mimeType} size={iconSize} />
    </div>
  )
}
