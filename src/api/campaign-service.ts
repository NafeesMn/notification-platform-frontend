import type {
  CampaignDetail,
  CampaignListResult,
  CampaignMetrics,
  CreateCampaignPayload,
  CreateCampaignResponse,
  ListCampaignsParams,
  RetryFailuresResponse,
} from '@/types/campaign'

export type UploadProgressHandler = (progress: number) => void

export interface CampaignService {
  listCampaigns(params: ListCampaignsParams): Promise<CampaignListResult>
  getCampaign(id: string): Promise<CampaignDetail>
  getCampaignMetrics(id: string): Promise<CampaignMetrics>
  createCampaign(
    payload: CreateCampaignPayload,
    onProgress?: UploadProgressHandler,
  ): Promise<CreateCampaignResponse>
  retryFailures(id: string): Promise<RetryFailuresResponse>
}

