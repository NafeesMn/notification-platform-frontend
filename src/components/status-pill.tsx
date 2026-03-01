import { Badge } from '@/components/ui/badge'
import type { CampaignStatus } from '@/types/campaign'

const STATUS_VARIANT: Record<
  CampaignStatus,
  'muted' | 'success' | 'warning' | 'danger' | 'outline'
> = {
  DRAFT: 'outline',
  SCHEDULED: 'warning',
  RUNNING: 'warning',
  COMPLETED: 'success',
  FAILED: 'danger',
}

export function StatusPill({ status }: { status: CampaignStatus }) {
  return <Badge variant={STATUS_VARIANT[status]}>{status}</Badge>
}

