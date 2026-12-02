'use client'

import { useApp } from '@/context/app-context'
import { AuthPage } from '@/components/auth/auth-page'
import { Dashboard } from '@/components/dashboard/dashboard'
import { Skeleton } from '@/components/ui/skeleton'

export default function Home() {
  const { user, loading } = useApp()

  if (loading) {
    return (
      <main className="flex min-h-dvh flex-col bg-background" aria-busy="true" aria-label="Loading SkyDrive">
        <div className="flex h-16 items-center justify-between border-b border-border bg-card px-4 lg:px-6">
          <div className="flex items-center gap-2.5">
            <img src="/logo.svg" alt="SkyDrive Logo" className="h-8 w-8 object-contain" />
            <span className="text-lg font-bold tracking-tight text-foreground">SkyDrive</span>
          </div>
          <Skeleton className="h-9 w-56 rounded-lg hidden sm:block" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-9 rounded-lg" />
            <Skeleton className="h-9 w-9 rounded-full" />
          </div>
        </div>
        <div className="flex flex-1">
          <div className="hidden lg:flex w-64 flex-col gap-3 border-r border-border bg-sidebar p-4">
            <Skeleton className="h-4 w-16 rounded" />
            <Skeleton className="h-9 w-full rounded-lg" />
            <Skeleton className="h-9 w-full rounded-lg" />
            <Skeleton className="h-9 w-full rounded-lg" />
            <Skeleton className="mt-4 h-4 w-20 rounded" />
            <Skeleton className="h-9 w-full rounded-lg" />
            <Skeleton className="h-9 w-full rounded-lg" />
          </div>
          <div className="flex-1 p-6 space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-2">
                <Skeleton className="h-6 w-32 rounded" />
                <Skeleton className="h-4 w-16 rounded" />
              </div>
              <div className="flex gap-2">
                <Skeleton className="h-9 w-28 rounded-lg" />
                <Skeleton className="h-9 w-16 rounded-lg" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {Array.from({ length: 10 }).map((_, idx) => (
                <div key={idx} className="rounded-xl border border-border bg-card overflow-hidden">
                  <Skeleton className="aspect-[4/3] w-full rounded-none" />
                  <div className="p-3 space-y-2">
                    <Skeleton className="h-4 w-3/4 rounded" />
                    <Skeleton className="h-3 w-1/2 rounded" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    )
  }

  if (!user) {
    return <AuthPage />
  }

  return <Dashboard />
}
