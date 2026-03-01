import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AlertCircle, RefreshCcw } from 'lucide-react'
import { toast } from 'sonner'

import { EmptyState, ErrorState, MetricsCardSkeleton } from '@/components/app-state'
import { StatusPill } from '@/components/status-pill'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatDateTime, formatNumber } from '@/lib/format'
import { useCampaignDetail } from '@/features/campaign-detail/use-campaign-detail'

export function CampaignDetailPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [isRetryDialogOpen, setRetryDialogOpen] = useState(false)

  const {
    detail: detailQuery,
    metrics: metricsQuery,
    retryFailures: retryMutation,
  } = useCampaignDetail(id ?? '')

  const detail = detailQuery.data
  const metrics = metricsQuery.data

  const metricCards = useMemo(() => {
    if (!detail || !metrics) return []
    return [
      { label: 'Total Recipients', value: detail.totalRecipients },
      { label: 'Sent', value: detail.sentCount },
      { label: 'Failed', value: detail.failedCount },
      { label: 'Skipped', value: detail.skippedCount ?? 0 },
      { label: 'Retry Queue', value: metrics.retryQueueSize },
    ]
  }, [detail, metrics])

  if (!id) {
    return (
      <EmptyState
        title="Campaign ID missing"
        message="No campaign identifier was provided in URL."
        action={<Button onClick={() => navigate('/campaigns')}>Back to list</Button>}
      />
    )
  }

  if (detailQuery.isLoading) {
    return (
      <section className="space-y-6">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, idx) => (
            <MetricsCardSkeleton key={`metric-skeleton-${idx}`} />
          ))}
        </div>
      </section>
    )
  }

  if (detailQuery.isError || !detail) {
    return (
      <ErrorState
        title="Failed to load campaign details"
        message={
          detailQuery.error instanceof Error
            ? detailQuery.error.message
            : 'Please retry or return to the campaign list.'
        }
        onRetry={() => detailQuery.refetch()}
      />
    )
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">{detail.name}</h1>
            <StatusPill status={detail.status} />
            <Badge variant="outline">{detail.channel}</Badge>
          </div>
          <p className="font-mono text-xs text-muted-foreground">ID: {detail.id}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Tenant: {detail.tenantId} • Created {formatDateTime(detail.createdAt)} • Updated{' '}
            {formatDateTime(detail.updatedAt)}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => detailQuery.refetch()}>
            <RefreshCcw className="h-4 w-4" />
            Refresh
          </Button>
          <Button
            variant="danger"
            onClick={() => setRetryDialogOpen(true)}
            disabled={retryMutation.isPending}
          >
            Retry Failures
          </Button>
        </div>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Message Template</CardTitle>
          <CardDescription>
            Scheduled at: {detail.scheduledAt ? formatDateTime(detail.scheduledAt) : 'Send now'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <pre className="whitespace-pre-wrap rounded-lg bg-muted p-4 text-sm">
            {detail.messageTemplate || '—'}
          </pre>
        </CardContent>
      </Card>

      {metricsQuery.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, idx) => (
            <MetricsCardSkeleton key={`metric-loading-${idx}`} />
          ))}
        </div>
      ) : null}

      {metricsQuery.isError ? (
        <ErrorState
          title="Metrics unavailable"
          message={
            metricsQuery.error instanceof Error
              ? metricsQuery.error.message
              : 'Metrics endpoint returned an error.'
          }
          onRetry={() => metricsQuery.refetch()}
        />
      ) : null}

      {metrics ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {metricCards.map((item) => (
              <Card key={item.label}>
                <CardHeader>
                  <CardDescription>{item.label}</CardDescription>
                </CardHeader>
                <CardContent className="text-2xl font-semibold">
                  {formatNumber(item.value)}
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Delivery Rate</CardTitle>
                <CardDescription>Success ratio trend over time</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={metrics.deliveryRate}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#dbe6ef" />
                    <XAxis dataKey="ts" hide />
                    <YAxis domain={[0, 100]} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="value"
                      stroke="#0e7490"
                      strokeWidth={2.4}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Throughput / minute</CardTitle>
                <CardDescription>Messages processed per minute</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={metrics.throughputPerMinute}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#dbe6ef" />
                    <XAxis dataKey="ts" hide />
                    <YAxis />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="value"
                      stroke="#0f766e"
                      strokeWidth={2.4}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Error Breakdown</CardTitle>
              <CardDescription>Current failure categories</CardDescription>
            </CardHeader>
            <CardContent className="h-80">
              {metrics.errorBreakdown.length === 0 ? (
                <EmptyState
                  title="No errors recorded"
                  message="Error breakdown will appear once delivery failures occur."
                />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.errorBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#dbe6ef" />
                    <XAxis dataKey="error" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="count" fill="#dc2626" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}

      <Dialog open={isRetryDialogOpen} onOpenChange={setRetryDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Retry failed notifications?</DialogTitle>
            <DialogDescription>
              This will enqueue failed notifications for campaign <strong>{detail.id}</strong>.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRetryDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={retryMutation.isPending}
              onClick={async () => {
                try {
                  await retryMutation.mutateAsync()
                  toast.success('Retry failures request accepted')
                  setRetryDialogOpen(false)
                  void detailQuery.refetch()
                  void metricsQuery.refetch()
                } catch (error) {
                  const message =
                    error instanceof Error
                      ? error.message
                      : 'Failed to enqueue retry request'
                  toast.error(message)
                }
              }}
            >
              <AlertCircle className="h-4 w-4" />
              Confirm Retry
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}

