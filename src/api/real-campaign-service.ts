import type { AxiosProgressEvent } from 'axios'

import type {
  CampaignDetail,
  CampaignListResult,
  CampaignMetrics,
  CampaignStatus,
  CampaignSummary,
  CreateCampaignResponse,
  RetryFailuresResponse,
} from '@/types/campaign'
import type {
  CampaignService,
  UploadProgressHandler,
} from '@/api/campaign-service'
import { env } from '@/app/env'
import { httpClient } from '@/api/http-client'

const statusMap: Record<string, CampaignStatus> = {
  DRAFT: 'DRAFT',
  SCHEDULED: 'SCHEDULED',
  RUNNING: 'RUNNING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
  INGESTING: 'SCHEDULED',
  READY_FOR_DISPATCH: 'SCHEDULED',
  PROCESSING: 'RUNNING',
  COMPLETED_WITH_FAILURES: 'COMPLETED',
  FAILED_IMPORT: 'FAILED',
}

const TENANT_STORAGE_KEY = 'notification-platform.tenant-key'

function normalizeTenantKey(value: string | undefined | null): string | null {
  if (typeof value !== 'string') {
    return null
  }

  const normalized = value.trim()
  return normalized.length > 0 ? normalized : null
}

function readStoredTenantKey(): string | null {
  if (typeof window === 'undefined') {
    return null
  }
  return normalizeTenantKey(window.localStorage.getItem(TENANT_STORAGE_KEY))
}

function persistTenantKey(tenantKey: string): void {
  if (typeof window === 'undefined') {
    return
  }
  window.localStorage.setItem(TENANT_STORAGE_KEY, tenantKey)
}

function resolveTenantKey(...candidates: Array<string | undefined>): string {
  const resolvedCandidate = candidates
    .map((candidate) => normalizeTenantKey(candidate))
    .find((candidate): candidate is string => candidate !== null)

  const tenantKey =
    resolvedCandidate ?? readStoredTenantKey() ?? normalizeTenantKey(env.defaultTenantKey)

  if (!tenantKey) {
    throw new Error(
      'Missing tenant key for REAL mode. Provide tenantId in the UI or set VITE_DEFAULT_TENANT_KEY.',
    )
  }

  return tenantKey
}

function toCampaignStatus(status: unknown): CampaignStatus {
  if (typeof status !== 'string') return 'DRAFT'
  return statusMap[status] ?? 'DRAFT'
}

function toSummary(item: unknown, tenantFallback: string): CampaignSummary {
  const record = (item as Record<string, unknown>) ?? {}
  const deliverySummary = (record.deliverySummary as Record<string, unknown>) ?? {}
  const id = typeof record.id === 'string' ? record.id : 'unknown-id'
  const tenantId =
    typeof record.tenantId === 'string' ? record.tenantId : tenantFallback
  const name =
    typeof record.name === 'string' && record.name.trim().length > 0
      ? record.name
      : `Campaign ${id.slice(0, 8)}`

  return {
    id,
    tenantId,
    name,
    channel: (record.channel as CampaignSummary['channel']) ?? 'EMAIL',
    totalRecipients:
      Number(deliverySummary.total ?? record.totalRecipients ?? 0) || 0,
    sentCount: Number(deliverySummary.sent ?? record.sentCount ?? 0) || 0,
    failedCount: Number(deliverySummary.failed ?? record.failedCount ?? 0) || 0,
    status: toCampaignStatus(record.status),
    createdAt:
      typeof record.createdAt === 'string'
        ? record.createdAt
        : new Date().toISOString(),
  }
}

function toDetail(item: unknown, tenantFallback: string): CampaignDetail {
  const record = (item as Record<string, unknown>) ?? {}
  const importSummary = (record.importSummary as Record<string, unknown>) ?? {}
  const deliverySummary = (record.deliverySummary as Record<string, unknown>) ?? {}

  const acceptedRows = Number(importSummary.acceptedRows ?? 0) || 0
  const invalidRows = Number(importSummary.invalidRows ?? 0) || 0

  return {
    id: String(record.id ?? ''),
    tenantId: String(record.tenantId ?? tenantFallback),
    name:
      typeof record.name === 'string' && record.name
        ? record.name
        : `Campaign ${String(record.id ?? '').slice(0, 8)}`,
    channel: (record.channel as CampaignDetail['channel']) ?? 'EMAIL',
    messageTemplate: String(record.messageTemplate ?? ''),
    scheduledAt:
      typeof record.scheduledAt === 'string'
        ? record.scheduledAt
        : (record.dispatchRequestedAt as string | null | undefined) ?? null,
    isTransactional:
      typeof record.isTransactional === 'boolean'
        ? record.isTransactional
        : false,
    status: toCampaignStatus(record.status),
    totalRecipients:
      Number(deliverySummary.total ?? acceptedRows + invalidRows) || 0,
    sentCount: Number(deliverySummary.sent ?? record.sentCount ?? 0) || 0,
    failedCount: Number(deliverySummary.failed ?? record.failedCount ?? 0) || 0,
    skippedCount: Number(deliverySummary.skipped ?? record.skippedCount ?? 0) || 0,
    createdAt:
      typeof record.createdAt === 'string'
        ? record.createdAt
        : new Date().toISOString(),
    updatedAt:
      typeof record.updatedAt === 'string'
        ? record.updatedAt
        : new Date().toISOString(),
  }
}

function fallbackMetrics(detail: CampaignDetail): CampaignMetrics {
  const now = Date.now()
  const total = Math.max(1, detail.totalRecipients)
  const failedRate = (detail.failedCount / total) * 100
  const deliveredRate = (detail.sentCount / total) * 100

  return {
    throughputPerMinute: Array.from({ length: 12 }).map((_, index) => ({
      ts: new Date(now - (11 - index) * 60_000).toISOString(),
      value: Math.max(0, Math.round((detail.sentCount / 12) * (0.6 + index / 20))),
    })),
    deliveryRate: Array.from({ length: 12 }).map((_, index) => ({
      ts: new Date(now - (11 - index) * 60_000).toISOString(),
      value: Math.max(0, Math.min(100, deliveredRate - (11 - index) * 0.25)),
    })),
    errorBreakdown: [
      { error: 'PROVIDER_TEMPORARY_UNAVAILABLE', count: detail.failedCount },
      {
        error: 'VALIDATION',
        count: Math.max(0, Math.round((failedRate / 100) * detail.failedCount)),
      },
    ],
    retryQueueSize: Math.max(0, detail.failedCount - Math.round(detail.failedCount * 0.35)),
  }
}

function onUploadProgress(
  onProgress: UploadProgressHandler | undefined,
): ((event: AxiosProgressEvent) => void) | undefined {
  if (!onProgress) return undefined
  return (event) => {
    const total = event.total ?? 1
    const loaded = event.loaded ?? 0
    const percent = Math.round((loaded / total) * 100)
    onProgress(percent)
  }
}

export const realCampaignService: CampaignService = {
  async listCampaigns(params) {
    const tenantKey = resolveTenantKey(params.tenantId)
    persistTenantKey(tenantKey)

    const response = await httpClient.get('/campaigns', {
      params: {
        q: params.q || undefined,
        tenantId: params.tenantId || undefined,
        channel: params.channel && params.channel !== 'ALL' ? params.channel : undefined,
        status: params.status && params.status !== 'ALL' ? params.status : undefined,
        page: params.page ?? 0,
        size: params.size ?? 10,
      },
      headers: {
        'X-Tenant-Key': tenantKey,
      },
    })

    const body = (response.data as Record<string, unknown>) ?? {}
    const items = Array.isArray(body.items) ? body.items : []
    const tenantFallback = params.tenantId ?? tenantKey

    return {
      items: items.map((item) => toSummary(item, tenantFallback)),
      page: Number(body.page ?? 0) || 0,
      size: Number(body.size ?? 10) || 10,
      totalElements: Number(body.totalElements ?? items.length) || items.length,
      totalPages: Number(body.totalPages ?? 1) || 1,
    } satisfies CampaignListResult
  },

  async getCampaign(id) {
    const tenantKey = resolveTenantKey()
    const response = await httpClient.get(`/campaigns/${id}`, {
      headers: {
        'X-Tenant-Key': tenantKey,
      },
    })
    const detail = toDetail(response.data, tenantKey)
    persistTenantKey(detail.tenantId)
    return detail
  },

  async getCampaignMetrics(id) {
    const tenantKey = resolveTenantKey()
    if (!env.realMetricsEndpointEnabled) {
      const detail = await this.getCampaign(id)
      return fallbackMetrics(detail)
    }

    try {
      const response = await httpClient.get(`/campaigns/${id}/metrics`, {
        headers: {
          'X-Tenant-Key': tenantKey,
        },
      })
      return response.data as CampaignMetrics
    } catch {
      const detail = await this.getCampaign(id)
      return fallbackMetrics(detail)
    }
  },

  async createCampaign(payload, progressHandler) {
    const tenantKey = resolveTenantKey(payload.tenantId)
    persistTenantKey(tenantKey)

    const metadata = {
      channel: payload.channel,
      campaignType: 'MARKETING',
      messageTemplate: payload.messageTemplate,
      createdBy: 'ops-dashboard',
    }

    const formData = new FormData()
    formData.append(
      'metadata',
      new Blob([JSON.stringify(metadata)], { type: 'application/json' }),
    )
    formData.append('file', payload.csvFile)

    const response = await httpClient.post('/campaigns', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
        'X-Tenant-Key': tenantKey,
      },
      onUploadProgress: onUploadProgress(progressHandler),
    })

    const body = (response.data as Record<string, unknown>) ?? {}
    return {
      campaignId: String(body.campaignId ?? ''),
      tenantId: tenantKey,
      status: toCampaignStatus(body.status),
      acceptedRecipients:
        Number((body.importSummary as Record<string, unknown>)?.acceptedRows ?? 0) || 0,
      rejectedRows:
        Number((body.importSummary as Record<string, unknown>)?.invalidRows ?? 0) || 0,
      message: 'Campaign accepted for processing',
    } satisfies CreateCampaignResponse
  },

  async retryFailures(id) {
    const tenantKey = resolveTenantKey()
    const response = await httpClient.post(`/campaigns/${id}/retry-failures`, undefined, {
      headers: {
        'X-Tenant-Key': tenantKey,
      },
    })
    const body = (response.data as Record<string, unknown>) ?? {}
    return {
      campaignId: String(body.campaignId ?? id),
      status: String(body.status ?? 'RETRY_ACCEPTED'),
      requestedAt:
        typeof body.requestedAt === 'string'
          ? body.requestedAt
          : new Date().toISOString(),
    } satisfies RetryFailuresResponse
  },
}
