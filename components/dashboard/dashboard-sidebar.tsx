'use client'

import { useApp } from '@/context/app-context'
import { Progress } from '@/components/ui/progress'
import { Button } from '@/components/ui/button'
import { formatFileSize } from '@/lib/file-helpers'
import type { SidebarSection } from '@/lib/types'
import { cn } from '@/lib/utils'
import {
  Files,
  Share2,
  Clock,
  HardDrive,
  ImageIcon,
  FileText,
  Film,
  Package,
  Trash2,
  User,
  X,
} from 'lucide-react'

interface DashboardSidebarProps {
  open: boolean
  onClose: () => void
}

const mainNav: { id: SidebarSection; label: string; icon: React.ElementType }[] = [
  { id: 'my-files', label: 'My Files', icon: Files },
  { id: 'shared', label: 'Shared Files', icon: Share2 },
  { id: 'recent', label: 'Recent Uploads', icon: Clock },
]

const categoryNav: { id: SidebarSection; label: string; icon: React.ElementType }[] = [
  { id: 'images', label: 'Images', icon: ImageIcon },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'videos', label: 'Videos', icon: Film },
  { id: 'others', label: 'Others', icon: Package },
]

const accountNav: { id: SidebarSection; label: string; icon: React.ElementType }[] = [
  { id: 'profile', label: 'Profile', icon: User },
]

export function DashboardSidebar({ open, onClose }: DashboardSidebarProps) {
  const { activeSection, setActiveSection, usedStorage, totalStorage, files } = useApp()

  const rawPercent = totalStorage > 0 ? (usedStorage / totalStorage) * 100 : 0
  const storagePercent = Math.min(100, Math.round(rawPercent))
  const trashedCount = files.filter((f) => f.is_trashed).length

  const handleNavClick = (section: SidebarSection) => {
    setActiveSection(section)
    onClose()
  }

  function NavItem({ item }: { item: { id: SidebarSection; label: string; icon: React.ElementType } }) {
    const Icon = item.icon
    const isActive = activeSection === item.id
    return (
      <li>
        <button
          type="button"
          onClick={() => handleNavClick(item.id)}
          aria-current={isActive ? 'page' : undefined}
          className={cn(
            'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            isActive
              ? 'bg-sidebar-accent text-sidebar-accent-foreground font-semibold'
              : 'text-sidebar-foreground/75 hover:bg-secondary/80 hover:text-sidebar-foreground'
          )}
        >
          <Icon className={cn('h-4 w-4 shrink-0', isActive ? 'text-primary' : 'text-muted-foreground')} />
          <span className="truncate">{item.label}</span>
        </button>
      </li>
    )
  }

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-foreground/25 backdrop-blur-xs lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Sidebar navigation"
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-sidebar-border bg-sidebar transition-transform duration-200 ease-out lg:static lg:z-auto lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-4 lg:hidden">
          <div className="flex items-center gap-2.5">
            <img src="/logo.svg" alt="SkyDrive Logo" className="h-7 w-7 object-contain" />
            <span className="text-lg font-bold tracking-tight text-sidebar-foreground">SkyDrive</span>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close sidebar">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Browse
          </p>
          <ul className="flex flex-col gap-0.5">
            {mainNav.map((item) => (
              <NavItem key={item.id} item={item} />
            ))}
          </ul>

          <p className="mt-6 mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Categories
          </p>
          <ul className="flex flex-col gap-0.5">
            {categoryNav.map((item) => (
              <NavItem key={item.id} item={item} />
            ))}
          </ul>

          <p className="mt-6 mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Account
          </p>
          <ul className="flex flex-col gap-0.5">
            {accountNav.map((item) => (
              <NavItem key={item.id} item={item} />
            ))}
          </ul>

          <div className="mt-6 border-t border-sidebar-border pt-4">
            <ul className="flex flex-col gap-0.5">
              <li>
                <button
                  type="button"
                  onClick={() => handleNavClick('trash')}
                  aria-current={activeSection === 'trash' ? 'page' : undefined}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    activeSection === 'trash'
                      ? 'bg-sidebar-accent text-sidebar-accent-foreground font-semibold'
                      : 'text-sidebar-foreground/75 hover:bg-secondary/80 hover:text-sidebar-foreground'
                  )}
                >
                  <Trash2
                    className={cn(
                      'h-4 w-4 shrink-0',
                      activeSection === 'trash' ? 'text-primary' : 'text-muted-foreground'
                    )}
                  />
                  <span>Trash</span>
                  {trashedCount > 0 && (
                    <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-destructive/15 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-destructive">
                      {trashedCount}
                    </span>
                  )}
                </button>
              </li>
            </ul>
          </div>
        </nav>

        <div className="border-t border-sidebar-border p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <HardDrive className="h-4 w-4 text-primary" />
              <span className="text-sm font-semibold text-sidebar-foreground">Storage</span>
            </div>
            <span className="text-xs font-medium tabular-nums text-muted-foreground">
              {usedStorage > 0 && storagePercent === 0 ? '<1%' : `${storagePercent}%`}
            </span>
          </div>
          <Progress value={storagePercent} className="mb-2 h-2" aria-label="Storage used" />
          <p className="text-xs tabular-nums text-muted-foreground">
            {formatFileSize(usedStorage)} of {formatFileSize(totalStorage)} used
          </p>
        </div>
      </aside>
    </>
  )
}
