'use client'

import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { FileItem, User, ViewMode, SortBy, SortOrder, SidebarSection } from '@/lib/types'
import { formatFileSize, generateId } from '@/lib/file-helpers'
import { supabase } from '@/lib/supabase'
import { toast } from 'sonner'

interface UploadingFile {
  id: string
  name: string
  progress: number
  size: number
}

export interface AuthActionResult {
  success: boolean
  error?: string
}

export interface ProfileUpdateInput {
  name?: string
  avatarFile?: File | null
  removeAvatar?: boolean
}

interface AppContextType {
  user: User | null
  files: FileItem[]
  viewMode: ViewMode
  sortBy: SortBy
  sortOrder: SortOrder
  searchQuery: string
  activeSection: SidebarSection
  uploadingFiles: UploadingFile[]
  login: (email: string, password: string) => Promise<AuthActionResult>
  signup: (name: string, email: string, password: string) => Promise<AuthActionResult>
  resetPassword: (email: string) => Promise<AuthActionResult>
  updateProfile: (updates: ProfileUpdateInput) => Promise<boolean>
  logout: () => Promise<void>
  uploadFiles: (fileList: FileList | File[]) => Promise<void>
  trashFile: (id: string) => Promise<boolean>
  restoreFile: (id: string) => Promise<boolean>
  permanentDeleteFile: (id: string) => Promise<boolean>
  emptyTrash: () => Promise<boolean>
  renameFile: (id: string, newName: string) => Promise<boolean>
  toggleShare: (id: string) => Promise<boolean>
  refreshFiles: () => Promise<void>
  setViewMode: (mode: ViewMode) => void
  setSortBy: (sort: SortBy) => void
  setSortOrder: (order: SortOrder) => void
  setSearchQuery: (query: string) => void
  setActiveSection: (section: SidebarSection) => void
  getSignedUrl: (path: string) => Promise<string | null>
  totalStorage: number
  usedStorage: number
  loading: boolean
  syncing: boolean
}

const AppContext = createContext<AppContextType | undefined>(undefined)
const RESUMABLE_UPLOAD_THRESHOLD_BYTES = 20 * 1024 * 1024
const STANDARD_UPLOAD_TIMEOUT_MS = 120000
const SIGNED_URL_TTL_SECONDS = 3600
const SIGNED_URL_CACHE_MS = 50 * 60 * 1000 // Refresh 10 minutes before 1h expiry
const SIGNED_URL_BATCH_WINDOW_MS = 15
const MAX_AVATAR_BYTES = 5 * 1024 * 1024

function buildSafeStoragePath(userId: string, originalName: string, folder?: string): string {
  const parts = originalName.split('.')
  const ext = parts.length > 1 ? `.${parts[parts.length - 1].toLowerCase()}` : ''
  const unique = `${Date.now()}_${crypto.randomUUID()}`
  return folder ? `${userId}/${folder}/${unique}${ext}` : `${userId}/${unique}${ext}`
}

function getProjectRefFromUrl(url: string): string | null {
  try {
    const hostname = new URL(url).hostname
    const [projectRef] = hostname.split('.')
    return projectRef || null
  } catch {
    return null
  }
}

function isExternalUrl(value: string): boolean {
  return /^(https?:|data:|blob:)/i.test(value)
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [files, setFiles] = useState<FileItem[]>([])
  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const [sortBy, setSortBy] = useState<SortBy>('date')
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc')
  const [searchQuery, setSearchQuery] = useState('')
  const [activeSection, setActiveSection] = useState<SidebarSection>('my-files')
  const [uploadingFiles, setUploadingFiles] = useState<UploadingFile[]>([])
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)

  const signedUrlCacheRef = useRef<Map<string, { url: string; expiresAt: number }>>(new Map())
  const inFlightSignedUrlRef = useRef<Map<string, Promise<string | null>>>(new Map())
  const batchQueueRef = useRef<Map<string, Array<(url: string | null) => void>>>(new Map())
  const batchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const activeUserIdRef = useRef<string | null>(null)
  const uploadingFilesRef = useRef<UploadingFile[]>([])
  useEffect(() => {
    uploadingFilesRef.current = uploadingFiles
  }, [uploadingFiles])

  const totalStorage = 5 * 1024 * 1024 * 1024 // 5 GiB
  const usedStorage = files.filter((f) => !f.is_trashed).reduce((acc, f) => acc + f.file_size, 0)

  const flushSignedUrlBatch = useCallback(async () => {
    batchTimerRef.current = null
    const entries = Array.from(batchQueueRef.current.entries())
    batchQueueRef.current.clear()
    if (entries.length === 0) return

    const paths = entries.map(([path]) => path)

    const resolvePath = (path: string, url: string | null) => {
      const callbacks = entries.find(([p]) => p === path)?.[1]
      if (url) {
        signedUrlCacheRef.current.set(path, {
          url,
          expiresAt: Date.now() + SIGNED_URL_CACHE_MS,
        })
      }
      callbacks?.forEach((cb) => cb(url))
      inFlightSignedUrlRef.current.delete(path)
    }

    try {
      if (paths.length === 1) {
        const path = paths[0]
        const { data, error } = await supabase.storage
          .from('files')
          .createSignedUrl(path, SIGNED_URL_TTL_SECONDS)
        if (error || !data?.signedUrl) {
          console.error('Error creating signed URL:', error)
          resolvePath(path, null)
          return
        }
        resolvePath(path, data.signedUrl)
        return
      }

      const { data, error } = await supabase.storage
        .from('files')
        .createSignedUrls(paths, SIGNED_URL_TTL_SECONDS)

      if (error || !data) {
        console.error('Error batch creating signed URLs:', error)
        paths.forEach((p) => resolvePath(p, null))
        return
      }

      const urlMap = new Map<string, string | null>()
      for (const item of data) {
        if (item.path) {
          urlMap.set(item.path, item.signedUrl || null)
        }
      }
      for (const path of paths) {
        resolvePath(path, urlMap.get(path) ?? null)
      }
    } catch (err) {
      console.error('Unexpected error creating signed URLs:', err)
      paths.forEach((p) => resolvePath(p, null))
    }
  }, [])

  const getSignedUrl = useCallback(
    async (path: string): Promise<string | null> => {
      const cached = signedUrlCacheRef.current.get(path)
      if (cached && cached.expiresAt > Date.now()) {
        return cached.url
      }

      const inFlight = inFlightSignedUrlRef.current.get(path)
      if (inFlight) {
        return inFlight
      }

      const promise = new Promise<string | null>((resolve) => {
        const existingResolvers = batchQueueRef.current.get(path)
        if (existingResolvers) {
          existingResolvers.push(resolve)
        } else {
          batchQueueRef.current.set(path, [resolve])
        }

        if (!batchTimerRef.current) {
          batchTimerRef.current = setTimeout(() => {
            void flushSignedUrlBatch()
          }, SIGNED_URL_BATCH_WINDOW_MS)
        }
      })

      inFlightSignedUrlRef.current.set(path, promise)
      return promise
    },
    [flushSignedUrlBatch]
  )

  const resolveAvatarDisplayUrl = useCallback(
    async (avatarValue?: string | null): Promise<{ avatar?: string; avatarPath?: string }> => {
      if (!avatarValue) return {}
      if (isExternalUrl(avatarValue)) {
        return { avatar: avatarValue }
      }
      const signed = await getSignedUrl(avatarValue)
      return {
        avatar: signed || undefined,
        avatarPath: avatarValue,
      }
    },
    [getSignedUrl]
  )

  // Fetch files from Supabase
  const fetchFiles = useCallback(async (userId: string): Promise<boolean> => {
    const { data, error } = await supabase
      .from('files')
      .select('*')
      .eq('user_id', userId)
      .order('upload_date', { ascending: false })

    if (activeUserIdRef.current !== userId) {
      return false
    }

    if (error) {
      console.error('Error fetching files:', error)
      toast.error('Failed to load files')
      return false
    }

    setFiles(data as FileItem[])
    return true
  }, [])

  // Keep auth listener & getSession() purely synchronous (no supabase.from calls inside
  // onAuthStateChange, which would deadlock signInWithPassword() in supabase-js v2).
  useEffect(() => {
    let mounted = true

    const syncUserFromSession = (session: Session | null) => {
      if (!mounted) return

      if (session?.user) {
        activeUserIdRef.current = session.user.id
        const email = session.user.email ?? ''
        const fallbackName =
          (session.user.user_metadata?.name as string | undefined) ||
          email.split('@')[0] ||
          'User'

        setUser((prev) =>
          prev && prev.id === session.user.id
            ? { ...prev, email }
            : {
                id: session.user.id,
                email,
                name: fallbackName,
              }
        )
      } else {
        activeUserIdRef.current = null
        setUser(null)
        setFiles([])
      }

      setLoading(false)
    }

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (error) {
          console.error('Error getting session:', error)
          syncUserFromSession(null)
          return
        }
        syncUserFromSession(data.session)
      })
      .catch((err) => {
        console.error('Error getting session:', err)
        syncUserFromSession(null)
      })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      syncUserFromSession(session)
    })

    return () => {
      mounted = false
      if (batchTimerRef.current) {
        clearTimeout(batchTimerRef.current)
      }
      subscription.unsubscribe()
    }
  }, [])

  // Decoupled profile & files loading after user?.id is established
  const userId = user?.id ?? null

  useEffect(() => {
    if (!userId) return
    let active = true

    const loadUserData = async () => {
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('name, avatar_url')
        .eq('id', userId)
        .maybeSingle()

      if (profileError) {
        console.error('Error fetching profile:', profileError)
      }

      if (!active) return

      if (profile) {
        const resolvedAvatar = await resolveAvatarDisplayUrl(profile.avatar_url)
        if (!active) return

        setUser((prev) =>
          prev && prev.id === userId
            ? {
                ...prev,
                name: profile.name || prev.name,
                avatar: resolvedAvatar.avatar,
                avatarPath: resolvedAvatar.avatarPath,
              }
            : prev
        )
      }

      if (active) {
        await fetchFiles(userId)
      }
    }

    void loadUserData()

    return () => {
      active = false
    }
  }, [userId, fetchFiles, resolveAvatarDisplayUrl])

  const login = useCallback(async (email: string, password: string): Promise<AuthActionResult> => {
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        toast.error(error.message)
        return { success: false, error: error.message }
      }
      return { success: true }
    } catch (err) {
      console.error('login error', err)
      const message =
        err instanceof Error
          ? `Network error: ${err.message}`
          : 'An unknown network error occurred'
      toast.error(message)
      return { success: false, error: message }
    }
  }, [])

  const signup = useCallback(async (name: string, email: string, password: string): Promise<AuthActionResult> => {
    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { name },
        },
      })
      if (error) {
        toast.error(error.message)
        return { success: false, error: error.message }
      }
      toast.success('Check your email for the confirmation link!')
      return { success: true }
    } catch (err) {
      console.error('signup error', err)
      const message =
        err instanceof Error
          ? `Network error: ${err.message}`
          : 'An unknown network error occurred'
      toast.error(message)
      return { success: false, error: message }
    }
  }, [])

  const resetPassword = useCallback(async (email: string): Promise<AuthActionResult> => {
    try {
      const redirectTo =
        typeof window !== 'undefined' ? `${window.location.origin}/reset-password` : undefined
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo,
      })
      if (error) {
        toast.error(error.message)
        return { success: false, error: error.message }
      }
      toast.success('Password reset link sent!')
      return { success: true }
    } catch (err) {
      console.error('resetPassword error', err)
      const message =
        err instanceof Error
          ? `Network error: ${err.message}`
          : 'An unknown network error occurred'
      toast.error(message)
      return { success: false, error: message }
    }
  }, [])

  const updateProfile = useCallback(
    async ({ name, avatarFile, removeAvatar }: ProfileUpdateInput): Promise<boolean> => {
      if (!user) return false

      const trimmedName = name !== undefined ? name.trim() : user.name
      if (!trimmedName) {
        toast.error('Display name cannot be empty')
        return false
      }

      let nextAvatarDbValue: string | null | undefined = undefined
      let nextAvatarPath = user.avatarPath
      let nextAvatarDisplayUrl = user.avatar
      const previousAvatarPath = user.avatarPath

      if (avatarFile) {
        if (!avatarFile.type.startsWith('image/')) {
          toast.error('Please select an image file for your avatar')
          return false
        }
        if (avatarFile.size > MAX_AVATAR_BYTES) {
          toast.error('Avatar image must be 5 MB or smaller')
          return false
        }

        const newPath = buildSafeStoragePath(user.id, avatarFile.name, 'avatar')
        const { error: uploadError } = await supabase.storage
          .from('files')
          .upload(newPath, avatarFile, {
            upsert: false,
            contentType: avatarFile.type || 'image/png',
          })

        if (uploadError) {
          console.error('Avatar upload error:', uploadError)
          toast.error('Failed to upload avatar')
          return false
        }

        nextAvatarDbValue = newPath
        nextAvatarPath = newPath
        nextAvatarDisplayUrl = (await getSignedUrl(newPath)) || undefined
      } else if (removeAvatar) {
        nextAvatarDbValue = null
        nextAvatarPath = undefined
        nextAvatarDisplayUrl = undefined
      }

      const profilePatch: {
        name: string
        updated_at: string
        avatar_url?: string | null
      } = {
        name: trimmedName,
        updated_at: new Date().toISOString(),
      }
      if (nextAvatarDbValue !== undefined) {
        profilePatch.avatar_url = nextAvatarDbValue
      }

      const { error: dbError } = await supabase
        .from('profiles')
        .update(profilePatch)
        .eq('id', user.id)

      if (dbError) {
        console.error('Profile update error:', dbError)
        if (avatarFile && nextAvatarPath) {
          await supabase.storage.from('files').remove([nextAvatarPath]).catch(() => undefined)
        }
        toast.error('Failed to update profile')
        return false
      }

      if (trimmedName !== user.name) {
        await supabase.auth.updateUser({ data: { name: trimmedName } }).catch(() => undefined)
      }

      if ((avatarFile || removeAvatar) && previousAvatarPath && previousAvatarPath !== nextAvatarPath) {
        signedUrlCacheRef.current.delete(previousAvatarPath)
        await supabase.storage.from('files').remove([previousAvatarPath]).catch(() => undefined)
      }

      setUser((prev) =>
        prev
          ? {
              ...prev,
              name: trimmedName,
              avatar: nextAvatarDisplayUrl,
              avatarPath: nextAvatarPath,
            }
          : null
      )

      toast.success('Profile updated')
      return true
    },
    [user, getSignedUrl]
  )

  const logout = useCallback(async () => {
    try {
      await supabase.auth.signOut()
    } catch (err) {
      console.error('Sign out error:', err)
    } finally {
      activeUserIdRef.current = null
      signedUrlCacheRef.current.clear()
      inFlightSignedUrlRef.current.clear()
      batchQueueRef.current.clear()
      if (batchTimerRef.current) {
        clearTimeout(batchTimerRef.current)
        batchTimerRef.current = null
      }
      setUploadingFiles([])
      setUser(null)
      setFiles([])
      setSearchQuery('')
      setActiveSection('my-files')
      setLoading(false)
    }
  }, [])

  /**
   * Orchestrates the multi-step upload process:
   * 1. Enforces remaining storage quota (including in-flight uploads).
   * 2. Uploads the binary file data to Supabase Storage.
   * 3. Records the file metadata in the database.
   * 4. Updates local state for immediate feedback.
   */
  const uploadFiles = useCallback(
    async (fileList: FileList | File[]) => {
      if (!user) return

      const fileArray = Array.from(fileList)
      const acceptedFiles: File[] = []
      const inFlightBytes = uploadingFilesRef.current.reduce((acc, u) => acc + u.size, 0)
      let projectedUsed = usedStorage + inFlightBytes

      for (const file of fileArray) {
        if (projectedUsed + file.size > totalStorage) {
          toast.error(
            `Not enough storage for "${file.name}". ${formatFileSize(Math.max(0, totalStorage - projectedUsed))} remaining.`
          )
          continue
        }
        projectedUsed += file.size
        acceptedFiles.push(file)
      }

      if (acceptedFiles.length === 0) return

      const newUploads: UploadingFile[] = acceptedFiles.map((f) => ({
        id: generateId(),
        name: f.name,
        progress: 0,
        size: f.size,
      }))

      setUploadingFiles((prev) => [...prev, ...newUploads])

      const setUploadProgress = (uploadId: string, progress: number) => {
        setUploadingFiles((prev) =>
          prev.map((u) => (u.id === uploadId ? { ...u, progress: Math.min(100, Math.max(0, progress)) } : u))
        )
      }

      const uploadStandardWithTimeout = async (file: File, filePath: string, uploadInfo: UploadingFile) => {
        let progress = 10
        const progressTimer = setInterval(() => {
          progress = Math.min(progress + 5, 85)
          setUploadProgress(uploadInfo.id, progress)
        }, 1200)
        let timeoutId: ReturnType<typeof setTimeout> | undefined

        try {
          const uploadPromise = supabase.storage
            .from('files')
            .upload(filePath, file, {
              upsert: false,
              contentType: file.type || 'application/octet-stream',
            })

          const timeoutPromise = new Promise<never>((_, reject) => {
            timeoutId = setTimeout(
              () => reject(new Error('Upload timed out. Please try again.')),
              STANDARD_UPLOAD_TIMEOUT_MS
            )
          })

          return await Promise.race([uploadPromise, timeoutPromise])
        } finally {
          clearInterval(progressTimer)
          if (timeoutId) clearTimeout(timeoutId)
        }
      }

      const uploadResumable = async (file: File, filePath: string, uploadInfo: UploadingFile) => {
        const { Upload } = await import('tus-js-client')
        const { data: sessionData } = await supabase.auth.getSession()
        const accessToken = sessionData.session?.access_token
        if (!accessToken) {
          throw new Error('No active auth session for resumable upload')
        }
        const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
        if (!anonKey) {
          throw new Error('Missing Supabase anon key for resumable upload')
        }

        const projectRef = getProjectRefFromUrl(process.env.NEXT_PUBLIC_SUPABASE_URL || '')
        if (!projectRef) {
          throw new Error('Invalid Supabase project URL')
        }

        const endpoint = `https://${projectRef}.storage.supabase.co/storage/v1/upload/resumable`

        await new Promise<void>((resolve, reject) => {
          const upload = new Upload(file, {
            endpoint,
            chunkSize: 6 * 1024 * 1024,
            uploadDataDuringCreation: true,
            removeFingerprintOnSuccess: true,
            retryDelays: [0, 3000, 5000, 10000, 20000],
            headers: {
              authorization: `Bearer ${accessToken}`,
              apikey: anonKey,
              'x-upsert': 'false',
            },
            metadata: {
              bucketName: 'files',
              objectName: filePath,
              contentType: file.type || 'application/octet-stream',
              cacheControl: '3600',
            },
            onError: (error) => reject(error),
            onProgress: (bytesUploaded, bytesTotal) => {
              const percent = Math.round((bytesUploaded / bytesTotal) * 100)
              setUploadProgress(uploadInfo.id, percent)
            },
            onSuccess: () => resolve(),
          })

          upload.findPreviousUploads().then((previousUploads) => {
            if (previousUploads.length > 0) {
              upload.resumeFromPreviousUpload(previousUploads[0])
            }
            upload.start()
          }).catch(reject)
        })
      }

      const uploadSingleFile = async (file: File, uploadInfo: UploadingFile) => {
        const filePath = buildSafeStoragePath(user.id, file.name)
        let uploadedToStorage = false

        try {
          setUploadProgress(uploadInfo.id, 10)
          if (file.size > RESUMABLE_UPLOAD_THRESHOLD_BYTES) {
            await uploadResumable(file, filePath, uploadInfo)
          } else {
            const { error: storageError } = await uploadStandardWithTimeout(file, filePath, uploadInfo)
            if (storageError) throw storageError
            setUploadProgress(uploadInfo.id, 70)
          }
          uploadedToStorage = true

          const { data: fileData, error: dbError } = await supabase
            .from('files')
            .insert({
              user_id: user.id,
              file_name: file.name,
              file_path: filePath,
              file_size: file.size,
              mime_type: file.type || 'application/octet-stream',
              thumbnail_url: null,
            })
            .select()
            .single()

          if (dbError) {
            await supabase.storage.from('files').remove([filePath])
            throw dbError
          }

          setFiles((prev) => [fileData as FileItem, ...prev])
          setUploadProgress(uploadInfo.id, 100)

          setTimeout(() => {
            setUploadingFiles((prev) => prev.filter((u) => u.id !== uploadInfo.id))
          }, 500)
        } catch (error: unknown) {
          console.error(`Upload failed for ${file.name}:`, error)
          const message = error instanceof Error ? error.message : undefined
          if (uploadedToStorage && message?.includes('timed out')) {
            await supabase.storage.from('files').remove([filePath]).catch(() => undefined)
          }
          toast.error(message ? `Failed to upload ${file.name}: ${message}` : `Failed to upload ${file.name}`)
          setUploadingFiles((prev) => prev.filter((u) => u.id !== uploadInfo.id))
        }
      }

      await Promise.all(acceptedFiles.map((file, index) => uploadSingleFile(file, newUploads[index])))
    },
    [user, usedStorage, totalStorage]
  )

  const trashFile = useCallback(async (id: string): Promise<boolean> => {
    const now = new Date().toISOString()
    const { error } = await supabase
      .from('files')
      .update({ is_trashed: true, trashed_date: now })
      .eq('id', id)

    if (error) {
      console.error('Trash error:', error)
      toast.error('Failed to move to trash')
      return false
    }

    setFiles((prev) =>
      prev.map((f) => (f.id === id ? { ...f, is_trashed: true, trashed_date: now } : f))
    )
    return true
  }, [])

  const restoreFile = useCallback(
    async (id: string): Promise<boolean> => {
      const fileToRestore = files.find((f) => f.id === id)
      if (fileToRestore && usedStorage + fileToRestore.file_size > totalStorage) {
        toast.error('Not enough storage space to restore this file')
        return false
      }

      const { error } = await supabase
        .from('files')
        .update({ is_trashed: false, trashed_date: null })
        .eq('id', id)

      if (error) {
        console.error('Restore error:', error)
        toast.error(error.message || 'Failed to restore file')
        return false
      }

      setFiles((prev) =>
        prev.map((f) => (f.id === id ? { ...f, is_trashed: false, trashed_date: undefined } : f))
      )
      return true
    },
    [files, usedStorage, totalStorage]
  )

  const permanentDeleteFile = useCallback(
    async (id: string): Promise<boolean> => {
      const fileToDelete = files.find((f) => f.id === id)
      if (!fileToDelete) return false

      const { error: storageError } = await supabase.storage.from('files').remove([fileToDelete.file_path])
      if (storageError) {
        console.error('Storage deletion error:', storageError)
        toast.error('Failed to delete file from storage')
        return false
      }

      signedUrlCacheRef.current.delete(fileToDelete.file_path)

      const { error: dbError } = await supabase.from('files').delete().eq('id', id)

      if (dbError) {
        console.error('Permanent delete error:', dbError)
        toast.error('Failed to delete metadata')
        return false
      }

      setFiles((prev) => prev.filter((f) => f.id !== id))
      return true
    },
    [files]
  )

  const emptyTrash = useCallback(async (): Promise<boolean> => {
    if (!user) return false

    const trashedFiles = files.filter((f) => f.is_trashed)
    if (trashedFiles.length === 0) return false

    const trashedPaths = trashedFiles.map((f) => f.file_path)

    const { error: storageError } = await supabase.storage.from('files').remove(trashedPaths)
    if (storageError) {
      console.error('Storage emptyTrash error:', storageError)
      toast.error('Failed to remove trashed files from storage')
      return false
    }

    for (const path of trashedPaths) {
      signedUrlCacheRef.current.delete(path)
    }

    const { error: dbError } = await supabase
      .from('files')
      .delete()
      .eq('user_id', user.id)
      .eq('is_trashed', true)

    if (dbError) {
      console.error('Empty trash error:', dbError)
      toast.error('Failed to empty trash')
      return false
    }

    setFiles((prev) => prev.filter((f) => !f.is_trashed))
    toast.success(`Cleared ${trashedFiles.length} items from trash`)
    return true
  }, [user, files])

  const renameFile = useCallback(async (id: string, newName: string): Promise<boolean> => {
    const trimmed = newName.trim()
    if (!trimmed) {
      toast.error('File name cannot be empty')
      return false
    }

    const { error } = await supabase.from('files').update({ file_name: trimmed }).eq('id', id)

    if (error) {
      console.error('Rename error:', error)
      toast.error('Failed to rename file')
      return false
    }

    setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, file_name: trimmed } : f)))
    return true
  }, [])

  const toggleShare = useCallback(
    async (id: string): Promise<boolean> => {
      const file = files.find((f) => f.id === id)
      if (!file) return false

      const newIsShared = !file.is_shared
      const shareUrl = newIsShared ? `${window.location.origin}/share/${id}` : null

      const { error } = await supabase
        .from('files')
        .update({ is_shared: newIsShared, share_url: shareUrl })
        .eq('id', id)

      if (error) {
        console.error('Toggle share error:', error)
        toast.error('Failed to update share status')
        return false
      }

      setFiles((prev) =>
        prev.map((f) =>
          f.id === id ? { ...f, is_shared: newIsShared, share_url: shareUrl || undefined } : f
        )
      )
      toast.success(newIsShared ? 'Sharing enabled' : 'Sharing disabled')
      return true
    },
    [files]
  )

  const refreshFiles = useCallback(async () => {
    if (!user) {
      setFiles([])
      return
    }

    setSyncing(true)
    try {
      const ok = await fetchFiles(user.id)
      if (ok) {
        toast.success('Synced with SkyDrive')
      }
    } finally {
      setSyncing(false)
    }
  }, [user, fetchFiles])

  const contextValue = React.useMemo(
    () => ({
      user,
      files,
      viewMode,
      sortBy,
      sortOrder,
      searchQuery,
      activeSection,
      uploadingFiles,
      login,
      signup,
      resetPassword,
      updateProfile,
      logout,
      uploadFiles,
      trashFile,
      restoreFile,
      permanentDeleteFile,
      emptyTrash,
      renameFile,
      toggleShare,
      refreshFiles,
      setViewMode,
      setSortBy,
      setSortOrder,
      setSearchQuery,
      setActiveSection,
      getSignedUrl,
      totalStorage,
      usedStorage,
      loading,
      syncing,
    }),
    [
      user,
      files,
      viewMode,
      sortBy,
      sortOrder,
      searchQuery,
      activeSection,
      uploadingFiles,
      login,
      signup,
      resetPassword,
      updateProfile,
      logout,
      uploadFiles,
      trashFile,
      restoreFile,
      permanentDeleteFile,
      emptyTrash,
      renameFile,
      toggleShare,
      refreshFiles,
      getSignedUrl,
      totalStorage,
      usedStorage,
      loading,
      syncing,
    ]
  )

  return <AppContext.Provider value={contextValue}>{children}</AppContext.Provider>
}

export function useApp() {
  const context = useContext(AppContext)
  if (context === undefined) {
    throw new Error('useApp must be used within an AppProvider')
  }
  return context
}
