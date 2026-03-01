import {
  addMinutes,
  addSeconds,
  isBefore,
  parseISO,
  subHours,
} from 'date-fns'

import type {
  CampaignDetail,
  CampaignListResult,
  CampaignMetrics,
  CampaignStatus,
  CampaignSummary,
  CreateCampaignResponse,
  RetryFailuresResponse,
} from '@/types/campaign'
import type { CampaignService } from '@/api/campaign-service'
import type { ListCampaignsParams } from '@/types/campaign'

type CampaignRecord = CampaignDetail & {
  retryQueueSize: number
}

const seedState: {
  initialized: boolean
  campaigns: Map<string, CampaignRecord>
} = {
  initialized: false,
  campaigns: new Map(),
}

function hash(value: string): number {
  let h = 0
  for (let i = 0; i < value.length; i++) {
    h = (h << 5) - h + value.charCodeAt(i)
    h |= 0
  }
  return Math.abs(h)
}

function ensureSeed() {
  if (seedState.initialized) return
  seedState.initialized = true
  const now = new Date()

  for (let i = 0; i < 32; i++) {
    const id = `cmp-${(1000 + i).toString(16)}-${hash(String(i))
      .toString(16)
      .slice(0, 8)}`
    const totalRecipients = 180 + (hash(id) % 360)
    const failedCount = hash(`${id}-f`) % 14
    const sentCount = Math.max(0, totalRecipients - failedCount - (hash(`${id}-p`) % 20))

    const statusPool: CampaignStatus[] = [
      'SCHEDULED',
      'RUNNING',
      'RUNNING',
      'COMPLETED',
      'FAILED',
      'DRAFT',
    ]
    const status = statusPool[hash(`${id}-s`) % statusPool.length]
    const createdAt = subHours(now, hash(`${id}-created`) % 72).toISOString()
    const scheduledAt =
      status === 'SCHEDULED'
        ? addMinutes(now, hash(`${id}-sched`) % 45).toISOString()
        : null

    seedState.campaigns.set(id, {
      id,
      tenantId: `tenant-${(i % 5) + 1}`,
      name: `Promo ${i + 1}`,
      channel: (['EMAIL', 'SMS', 'PUSH'] as const)[i % 3],
      messageTemplate: 'Hello {{name}}, this is your notification message.',
      scheduledAt,
      isTransactional: false,
      status,
      totalRecipients,
      sentCount: status === 'DRAFT' ? 0 : sentCount,
      failedCount: status === 'DRAFT' ? 0 : failedCount,
      skippedCount: hash(`${id}-skipped`) % 10,
      createdAt,
      updatedAt: createdAt,
      retryQueueSize: hash(`${id}-retry`) % 20,
    })
  }
}

function evolveCampaign(record: CampaignRecord): CampaignRecord {
  const next: CampaignRecord = { ...record, updatedAt: new Date().toISOString() }
  const now = new Date()

  if (next.status === 'SCHEDULED' && next.scheduledAt) {
    const scheduledAt = parseISO(next.scheduledAt)
    if (!isBefore(now, scheduledAt)) {
      next.status = 'RUNNING'
      next.scheduledAt = null
    }
    return next
  }

  if (next.status !== 'RUNNING') {
    return next
  }

  const remaining = Math.max(
    0,
    next.totalRecipients - (next.sentCount + next.failedCount),
  )

  if (remaining === 0) {
    next.status = next.failedCount > 0 ? 'FAILED' : 'COMPLETED'
    next.retryQueueSize = 0
    return next
  }

  const increment = 4 + (hash(next.id + next.updatedAt) % 25)
  const failIncrement = hash(`f-${next.id}-${next.updatedAt}`) % 4

  const appliedSent = Math.min(remaining, increment)
  const appliedFail = Math.min(remaining - appliedSent, failIncrement)

  next.sentCount += appliedSent
  next.failedCount += appliedFail
  next.retryQueueSize = Math.max(0, next.failedCount - Math.round(next.failedCount * 0.3))

  const postRemaining = Math.max(
    0,
    next.totalRecipients - (next.sentCount + next.failedCount),
  )
  if (postRemaining === 0) {
    next.status = next.failedCount > 0 ? 'FAILED' : 'COMPLETED'
    next.retryQueueSize = 0
  }

  return next
}

function tickState() {
  ensureSeed()
  for (const [id, campaign] of seedState.campaigns.entries()) {
    seedState.campaigns.set(id, evolveCampaign(campaign))
  }
}

function mapSummary(record: CampaignRecord): CampaignSummary {
  return {
    id: record.id,
    tenantId: record.tenantId,
    name: record.name,
    channel: record.channel,
    totalRecipients: record.totalRecipients,
    sentCount: record.sentCount,
    failedCount: record.failedCount,
    status: record.status,
    createdAt: record.createdAt,
  }
}

function filterCampaigns(
  records: CampaignRecord[],
  params: ListCampaignsParams,
): CampaignRecord[] {
  return records.filter((item) => {
    if (params.tenantId && item.tenantId !== params.tenantId) return false
    if (params.channel && params.channel !== 'ALL' && item.channel !== params.channel)
      return false
    if (params.status && params.status !== 'ALL' && item.status !== params.status)
      return false

    if (params.q) {
      const needle = params.q.toLowerCase()
      const haystack = `${item.id} ${item.name} ${item.tenantId}`.toLowerCase()
      if (!haystack.includes(needle)) return false
    }

    return true
  })
}

function buildMetrics(record: CampaignRecord): CampaignMetrics {
  const now = new Date()
  const total = Math.max(1, record.totalRecipients)
  const deliveryRate = (record.sentCount / total) * 100

  return {
    throughputPerMinute: Array.from({ length: 20 }).map((_, idx) => {
      const baseline = Math.max(0, Math.round((record.sentCount / 20) * (0.5 + idx / 22)))
      return {
        ts: addMinutes(now, -19 + idx).toISOString(),
        value: baseline + (hash(`${record.id}-t-${idx}`) % 7),
      }
    }),
    deliveryRate: Array.from({ length: 20 }).map((_, idx) => ({
      ts: addMinutes(now, -19 + idx).toISOString(),
      value: Math.max(0, Math.min(100, deliveryRate - (19 - idx) * 0.45)),
    })),
    errorBreakdown: [
      {
        error: 'PROVIDER_TEMPORARY_UNAVAILABLE',
        count: Math.round(record.failedCount * 0.6),
      },
      {
        error: 'CHANNEL_RATE_LIMIT_EXCEEDED',
        count: Math.round(record.failedCount * 0.25),
      },
      {
        error: 'INVALID_RECIPIENT',
        count: Math.max(0, record.failedCount - Math.round(record.failedCount * 0.85)),
      },
    ],
    retryQueueSize: record.retryQueueSize,
  }
}

function readFileRowCount(file: File): Promise<number> {
  return file.text().then((text) => {
    const rows = text
      .split(/\r?\n/)
      .slice(1)
      .map((line) => line.trim())
      .filter(Boolean)
    return rows.length
  })
}

export const mockCampaignService: CampaignService = {
  async listCampaigns(params) {
    tickState()
    const page = params.page ?? 0
    const size = params.size ?? 10
    const all = filterCampaigns(
      Array.from(seedState.campaigns.values()).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt),
      ),
      params,
    )
    const start = page * size
    const paged = all.slice(start, start + size)

    return {
      items: paged.map(mapSummary),
      page,
      size,
      totalElements: all.length,
      totalPages: Math.max(1, Math.ceil(all.length / size)),
    } satisfies CampaignListResult
  },

  async getCampaign(id) {
    tickState()
    const item = seedState.campaigns.get(id)
    if (!item) throw new Error('Campaign not found in mock dataset')
    return { ...item }
  },

  async getCampaignMetrics(id) {
    tickState()
    const item = seedState.campaigns.get(id)
    if (!item) throw new Error('Campaign metrics unavailable')
    return buildMetrics(item)
  },

  async createCampaign(payload, onProgress) {
    ensureSeed()
    if (onProgress) {
      onProgress(10)
      await new Promise((resolve) => setTimeout(resolve, 120))
      onProgress(55)
    }

    const totalRows = await readFileRowCount(payload.csvFile)
    const rejectedRows = Math.max(0, hash(`${payload.name}-${payload.tenantId}`) % 3)
    const acceptedRecipients = Math.max(0, totalRows - rejectedRows)

    const campaignId = `cmp-${Date.now().toString(36)}-${Math.round(Math.random() * 1000)}`
    const now = new Date().toISOString()
    const scheduledAt =
      payload.scheduleMode === 'SCHEDULED' && payload.scheduledAt
        ? new Date(payload.scheduledAt).toISOString()
        : null

    const status: CampaignStatus =
      payload.scheduleMode === 'SCHEDULED' ? 'SCHEDULED' : 'RUNNING'

    seedState.campaigns.set(campaignId, {
      id: campaignId,
      tenantId: payload.tenantId,
      name: payload.name,
      channel: payload.channel,
      messageTemplate: payload.messageTemplate,
      scheduledAt,
      isTransactional: false,
      status,
      totalRecipients: acceptedRecipients,
      sentCount: 0,
      failedCount: 0,
      skippedCount: 0,
      createdAt: now,
      updatedAt: now,
      retryQueueSize: 0,
    })

    if (onProgress) {
      onProgress(100)
    }

    return {
      campaignId,
      tenantId: payload.tenantId,
      status,
      acceptedRecipients,
      rejectedRows,
      message: 'Campaign accepted (mock mode)',
    } satisfies CreateCampaignResponse
  },

  async retryFailures(id) {
    tickState()
    const campaign = seedState.campaigns.get(id)
    if (!campaign) throw new Error('Campaign not found')

    const retryable = Math.max(0, campaign.failedCount)
    if (retryable > 0) {
      campaign.status = 'RUNNING'
      campaign.retryQueueSize = retryable
      campaign.scheduledAt = addSeconds(new Date(), 5).toISOString()
      campaign.updatedAt = new Date().toISOString()
      seedState.campaigns.set(id, campaign)
    }

    return {
      campaignId: id,
      status: 'RETRY_ACCEPTED',
      requestedAt: new Date().toISOString(),
    } satisfies RetryFailuresResponse
  },
}
