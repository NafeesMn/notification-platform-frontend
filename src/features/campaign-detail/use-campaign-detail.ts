import { useMemo } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'

import { env } from '@/app/env'
import { useApiMode } from '@/app/api-mode-context'
import { getCampaignService } from '@/api'
import type { CampaignStatus } from '@/types/campaign'

const ACTIVE_STATUSES: CampaignStatus[] = ['RUNNING', 'SCHEDULED']

export function useCampaignDetail(id: string) {
  const { mode } = useApiMode()
  const service = useMemo(() => getCampaignService(mode), [mode])

  const detail = useQuery({
    queryKey: ['campaign', mode, id],
    queryFn: () => service.getCampaign(id),
    enabled: Boolean(id),
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status && ACTIVE_STATUSES.includes(status)
        ? env.pollIntervalMs
        : false
    },
  })

  const metrics = useQuery({
    queryKey: ['campaign-metrics', mode, id],
    queryFn: () => service.getCampaignMetrics(id),
    enabled: Boolean(id),
    refetchInterval: detail.data?.status
      ? ACTIVE_STATUSES.includes(detail.data.status)
        ? env.pollIntervalMs
        : false
      : false,
  })

  const retryFailures = useMutation({
    mutationFn: () => service.retryFailures(id),
  })

  return { detail, metrics, retryFailures }
}

