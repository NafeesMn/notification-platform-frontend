import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'

import { env } from '@/app/env'
import { useApiMode } from '@/app/api-mode-context'
import { getCampaignService } from '@/api'
import type { ListCampaignsParams } from '@/types/campaign'

export function useCampaignList(params: ListCampaignsParams) {
  const { mode } = useApiMode()
  const service = useMemo(() => getCampaignService(mode), [mode])

  return useQuery({
    queryKey: ['campaigns', mode, params],
    queryFn: () => service.listCampaigns(params),
    refetchInterval: env.pollIntervalMs,
  })
}

