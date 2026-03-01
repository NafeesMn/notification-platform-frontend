export type Channel = 'EMAIL' | 'SMS' | 'PUSH'

export type CampaignStatus =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'RUNNING'
  | 'COMPLETED'
  | 'FAILED'

export type ApiMode = 'MOCK' | 'REAL'

export type CampaignSummary = {
  id: string
  tenantId: string
  name: string
  channel: Channel
  totalRecipients: number
  sentCount: number
  failedCount: number
  status: CampaignStatus
  createdAt: string
}

export type CampaignDetail = {
  id: string
  tenantId: string
  name: string
  channel: Channel
  messageTemplate: string
  scheduledAt?: string | null
  isTransactional?: boolean
  status: CampaignStatus
  totalRecipients: number
  sentCount: number
  failedCount: number
  skippedCount?: number
  createdAt: string
  updatedAt?: string
}

export type CampaignMetrics = {
  throughputPerMinute: Array<{ ts: string; value: number }>
  deliveryRate: Array<{ ts: string; value: number }>
  errorBreakdown: Array<{ error: string; count: number }>
  retryQueueSize: number
}

export type CreateCampaignResponse = {
  campaignId: string
  tenantId: string
  status: CampaignStatus
  acceptedRecipients: number
  rejectedRows: number
  message?: string
}

export type ListCampaignsParams = {
  q?: string
  tenantId?: string
  channel?: Channel | 'ALL'
  status?: CampaignStatus | 'ALL'
  page?: number
  size?: number
}

export type CampaignListResult = {
  items: CampaignSummary[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export type CreateCampaignPayload = {
  tenantId: string
  name: string
  channel: Channel
  messageTemplate: string
  scheduleMode: 'NOW' | 'SCHEDULED'
  scheduledAt?: string | null
  csvFile: File
}

export type RetryFailuresResponse = {
  campaignId: string
  status: string
  requestedAt: string
}

