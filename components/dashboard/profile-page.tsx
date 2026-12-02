'use client'

import { useRef, useState } from 'react'
import { useApp } from '@/context/app-context'
import { formatFileSize } from '@/lib/file-helpers'
import { Progress } from '@/components/ui/progress'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { HardDrive, Mail, ShieldCheck, Camera, Trash2, Loader2, Files } from 'lucide-react'

export function ProfilePage() {
  const { user, files, usedStorage, totalStorage, updateProfile } = useApp()
  const [draftName, setDraftName] = useState<string | null>(null)
  const [savingName, setSavingName] = useState(false)
  const [updatingAvatar, setUpdatingAvatar] = useState(false)
  const avatarInputRef = useRef<HTMLInputElement>(null)

  const name = draftName ?? user?.name ?? ''

  const rawPercent = totalStorage > 0 ? (usedStorage / totalStorage) * 100 : 0
  const storagePercent = Math.min(100, Math.round(rawPercent))
  const remainingStorage = Math.max(0, totalStorage - usedStorage)
  const limitGB = Math.round(totalStorage / (1024 * 1024 * 1024))
  const activeCount = files.filter((f) => !f.is_trashed).length
  const sharedCount = files.filter((f) => !f.is_trashed && f.is_shared).length

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'U'

  const trimmedName = name.trim()
  const nameChanged = Boolean(trimmedName) && trimmedName !== (user?.name || '')

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!nameChanged) return
    setSavingName(true)
    try {
      const ok = await updateProfile({ name: trimmedName })
      if (ok) {
        setDraftName(null)
      }
    } finally {
      setSavingName(false)
    }
  }

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setUpdatingAvatar(true)
    try {
      await updateProfile({ avatarFile: file })
    } finally {
      setUpdatingAvatar(false)
    }
  }

  const handleRemoveAvatar = async () => {
    setUpdatingAvatar(true)
    try {
      await updateProfile({ removeAvatar: true })
    } finally {
      setUpdatingAvatar(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Profile &amp; Storage
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your account identity and monitor your private vault capacity.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Profile Card */}
        <Card className="border-border shadow-xs md:col-span-2">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg font-semibold">Personal Information</CardTitle>
            <CardDescription>Update your display name and profile avatar.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex flex-wrap items-center gap-4">
              <Avatar className="h-16 w-16 border border-border">
                {user?.avatar && (
                  <AvatarImage src={user.avatar} alt={user.name} className="object-cover" />
                )}
                <AvatarFallback className="bg-primary text-primary-foreground text-xl font-bold">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-semibold text-foreground">{user?.name}</p>
                <p className="truncate text-sm text-muted-foreground">{user?.email}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleAvatarChange}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={updatingAvatar}
                    onClick={() => avatarInputRef.current?.click()}
                  >
                    {updatingAvatar ? (
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Camera className="mr-1.5 h-3.5 w-3.5" />
                    )}
                    {user?.avatar ? 'Change avatar' : 'Upload avatar'}
                  </Button>
                  {user?.avatar && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={updatingAvatar}
                      onClick={handleRemoveAvatar}
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                      Remove
                    </Button>
                  )}
                </div>
              </div>
            </div>

            <form onSubmit={handleSaveName} className="space-y-3 border-t border-border pt-5">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="profile-name">Display name</Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    id="profile-name"
                    type="text"
                    value={name}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="Your name"
                    className="h-10 bg-background"
                  />
                  <Button
                    type="submit"
                    disabled={!nameChanged || savingName}
                    className="h-10 shrink-0"
                  >
                    {savingName && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Save changes
                  </Button>
                </div>
              </div>
            </form>

            <div className="grid gap-3 pt-1 sm:grid-cols-2">
              <div className="flex items-center gap-3 rounded-xl border border-border bg-secondary/35 p-3">
                <Mail className="h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Email
                  </p>
                  <p className="truncate text-sm font-medium text-foreground">{user?.email}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Vault Security
                  </p>
                  <p className="truncate text-sm font-medium text-foreground">
                    RLS Isolation Active
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Storage Card */}
        <Card className="border-border shadow-xs">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-semibold">Storage Plan</CardTitle>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <HardDrive className="h-4 w-4" />
              </div>
            </div>
            <CardDescription>{limitGB} GB Private Vault</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="font-semibold tabular-nums text-foreground">
                  {formatFileSize(usedStorage)} used
                </span>
                <span className="tabular-nums text-muted-foreground">
                  {usedStorage > 0 && storagePercent === 0 ? '<1%' : `${storagePercent}%`}
                </span>
              </div>
              <Progress value={storagePercent} className="h-2.5" aria-label="Storage quota usage" />
              <p className="text-xs tabular-nums text-muted-foreground">
                {formatFileSize(remainingStorage)} available of {formatFileSize(totalStorage)}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-border bg-secondary/35 p-3">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Files className="h-3.5 w-3.5" />
                  <span>Files</span>
                </div>
                <p className="mt-1 text-lg font-bold tabular-nums text-foreground">{activeCount}</p>
              </div>
              <div className="rounded-xl border border-border bg-secondary/35 p-3">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Shared</span>
                </div>
                <p className="mt-1 text-lg font-bold tabular-nums text-foreground">{sharedCount}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-3">
              <div
                className={`h-2.5 w-2.5 rounded-full ${
                  storagePercent > 90 ? 'bg-destructive' : 'bg-emerald-500'
                }`}
              />
              <span className="text-xs font-medium text-foreground">
                {storagePercent > 90 ? 'Storage nearly full' : 'Healthy storage capacity'}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
