import { AnimatePresence, motion } from 'framer-motion'
import { Activity, Plus } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { type ReactNode } from 'react'

import { useApiMode } from '@/app/api-mode-context'
import { APP_NAME } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

function NavigationLink({
  to,
  children,
}: {
  to: string
  children: ReactNode
}) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          'rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground',
          isActive && 'bg-muted text-foreground',
        )
      }
    >
      {children}
    </NavLink>
  )
}

export function AppLayout() {
  const location = useLocation()
  const { mode, toggleMode } = useApiMode()

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50 via-slate-50 to-slate-100">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-card/90 backdrop-blur">
        <div className="container flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link to="/campaigns" className="inline-flex items-center gap-2">
              <span className="rounded-lg bg-primary p-1.5 text-primary-foreground">
                <Activity className="h-4 w-4" />
              </span>
              <span className="text-sm font-semibold sm:text-base">{APP_NAME}</span>
            </Link>
            <div className="hidden items-center gap-1 sm:flex">
              <NavigationLink to="/campaigns">Campaigns</NavigationLink>
              <NavigationLink to="/campaigns/new">Create</NavigationLink>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMode}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground transition hover:bg-muted"
              title="Toggle API mode"
            >
              Mode
              <Badge variant={mode === 'MOCK' ? 'warning' : 'success'}>{mode}</Badge>
            </button>
            <Button asChild size="sm">
              <Link to="/campaigns/new">
                <Plus className="h-4 w-4" />
                New Campaign
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="container py-6 sm:py-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  )
}
