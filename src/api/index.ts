import type { CampaignService } from '@/api/campaign-service'
import { mockCampaignService } from '@/api/mock-campaign-service'
import { realCampaignService } from '@/api/real-campaign-service'
import type { ApiMode } from '@/types/campaign'

export function getCampaignService(mode: ApiMode): CampaignService {
  return mode === 'MOCK' ? mockCampaignService : realCampaignService
}

