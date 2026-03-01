/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import { env } from '@/app/env'
import type { ApiMode } from '@/types/campaign'

const STORAGE_KEY = 'notification-platform.api-mode'

type ApiModeContextValue = {
  mode: ApiMode
  setMode: (mode: ApiMode) => void
  toggleMode: () => void
}

const ApiModeContext = createContext<ApiModeContextValue | null>(null)

function resolveInitialMode(): ApiMode {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored === 'MOCK' || stored === 'REAL') {
    return stored
  }
  return env.useMocks ? 'MOCK' : 'REAL'
}

export function ApiModeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ApiMode>(resolveInitialMode)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, mode)
  }, [mode])

  const value = useMemo<ApiModeContextValue>(
    () => ({
      mode,
      setMode,
      toggleMode: () => setMode((current) => (current === 'MOCK' ? 'REAL' : 'MOCK')),
    }),
    [mode],
  )

  return <ApiModeContext.Provider value={value}>{children}</ApiModeContext.Provider>
}

export function useApiMode(): ApiModeContextValue {
  const context = useContext(ApiModeContext)
  if (!context) {
    throw new Error('useApiMode must be used within ApiModeProvider')
  }
  return context
}
