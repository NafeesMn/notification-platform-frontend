import { toInt } from '@/lib/utils'

type EnvConfig = {
  apiBaseUrl: string
  useMocks: boolean
  pollIntervalMs: number
  defaultTenantKey: string | null
  realMetricsEndpointEnabled: boolean
}

function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value == null) return fallback
  return value.trim().toLowerCase() === 'true'
}

export const env: EnvConfig = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080',
  useMocks: parseBoolean(import.meta.env.VITE_USE_MOCKS, true),
  pollIntervalMs: toInt(import.meta.env.VITE_POLL_INTERVAL_MS, 4000),
  defaultTenantKey: import.meta.env.VITE_DEFAULT_TENANT_KEY?.trim() || null,
  realMetricsEndpointEnabled: parseBoolean(
    import.meta.env.VITE_REAL_METRICS_ENDPOINT_ENABLED,
    false,
  ),
}
