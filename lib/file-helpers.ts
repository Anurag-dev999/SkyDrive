import type { FileCategory } from './types'

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`
}

const TEXT_MIME_TYPES = new Set([
  'application/json',
  'application/ld+json',
  'application/xml',
  'application/javascript',
  'application/typescript',
  'application/x-javascript',
  'application/x-sh',
  'application/sql',
  'application/yaml',
  'application/x-yaml',
])

export function isTextMimeType(mimeType: string): boolean {
  return mimeType.startsWith('text/') || TEXT_MIME_TYPES.has(mimeType)
}

export function getFileIcon(mimeType: string): string {
  if (mimeType.startsWith('image/')) return 'image'
  if (mimeType.startsWith('video/')) return 'video'
  if (mimeType.startsWith('audio/')) return 'audio'
  if (mimeType === 'application/pdf') return 'pdf'
  if (
    mimeType.includes('spreadsheet') ||
    mimeType.includes('excel') ||
    mimeType === 'text/csv'
  ) {
    return 'spreadsheet'
  }
  if (
    mimeType.includes('presentation') ||
    mimeType.includes('powerpoint')
  ) {
    return 'presentation'
  }
  if (
    mimeType.includes('document') ||
    mimeType.includes('word') ||
    isTextMimeType(mimeType)
  ) {
    return 'document'
  }
  if (mimeType.includes('zip') || mimeType.includes('compressed') || mimeType.includes('tar')) {
    return 'archive'
  }
  return 'file'
}

export function getFileColor(mimeType: string): string {
  const type = getFileIcon(mimeType)
  switch (type) {
    case 'image':
      return 'text-pink-600 dark:text-pink-400'
    case 'video':
      return 'text-rose-600 dark:text-rose-400'
    case 'audio':
      return 'text-amber-600 dark:text-amber-400'
    case 'pdf':
      return 'text-red-600 dark:text-red-400'
    case 'spreadsheet':
      return 'text-emerald-600 dark:text-emerald-400'
    case 'presentation':
      return 'text-orange-600 dark:text-orange-400'
    case 'document':
      return 'text-blue-600 dark:text-blue-400'
    case 'archive':
      return 'text-violet-600 dark:text-violet-400'
    default:
      return 'text-muted-foreground'
  }
}

export function getFileCategory(mimeType: string): FileCategory {
  if (mimeType.startsWith('image/')) return 'images'
  if (mimeType.startsWith('video/')) return 'videos'
  if (
    mimeType === 'application/pdf' ||
    mimeType.includes('document') ||
    mimeType.includes('word') ||
    mimeType.includes('spreadsheet') ||
    mimeType.includes('excel') ||
    mimeType.includes('presentation') ||
    mimeType.includes('powerpoint') ||
    isTextMimeType(mimeType)
  ) {
    return 'documents'
  }
  return 'others'
}

/**
 * Helper to generate unique identifiers locally if needed.
 */
export function generateId(): string {
  return crypto.randomUUID()
}
