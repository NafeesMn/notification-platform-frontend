/* eslint-disable react-hooks/incompatible-library */
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table'
import { Search } from 'lucide-react'

import { EmptyState, ErrorState, TableSkeleton } from '@/components/app-state'
import { StatusPill } from '@/components/status-pill'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatDateTime, formatNumber } from '@/lib/format'
import type { CampaignSummary, Channel, CampaignStatus } from '@/types/campaign'
import { useCampaignList } from '@/features/campaigns/use-campaign-list'

const columnHelper = createColumnHelper<CampaignSummary>()

const columns = [
  columnHelper.accessor('id', {
    header: 'Campaign ID',
    cell: (info) => (
      <span className="font-mono text-xs text-muted-foreground">
        {info.getValue()}
      </span>
    ),
  }),
  columnHelper.accessor('tenantId', {
    header: 'Tenant',
  }),
  columnHelper.accessor('channel', {
    header: 'Channel',
    cell: (info) => <Badge variant="outline">{info.getValue()}</Badge>,
  }),
  columnHelper.accessor('totalRecipients', {
    header: 'Total',
    cell: (info) => formatNumber(info.getValue()),
  }),
  columnHelper.accessor('sentCount', {
    header: 'Sent',
    cell: (info) => formatNumber(info.getValue()),
  }),
  columnHelper.accessor('failedCount', {
    header: 'Failed',
    cell: (info) => <span className="text-danger">{formatNumber(info.getValue())}</span>,
  }),
  columnHelper.accessor('status', {
    header: 'Status',
    cell: (info) => <StatusPill status={info.getValue()} />,
  }),
  columnHelper.accessor('createdAt', {
    header: 'Created At',
    cell: (info) => formatDateTime(info.getValue()),
  }),
]

export function CampaignListPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [tenantId, setTenantId] = useState('')
  const [channel, setChannel] = useState<Channel | 'ALL'>('ALL')
  const [status, setStatus] = useState<CampaignStatus | 'ALL'>('ALL')
  const [page, setPage] = useState(0)
  const [size, setSize] = useState(10)

  const { data, isLoading, isError, error, refetch, isFetching } = useCampaignList({
    q: search.trim() || undefined,
    tenantId: tenantId.trim() || undefined,
    channel,
    status,
    page,
    size,
  })

  const table = useReactTable({
    data: data?.items ?? [],
    columns,
    getCoreRowModel: getCoreRowModel(),
  })

  const metaStats = useMemo(() => {
    const items = data?.items ?? []
    return {
      campaigns: items.length,
      recipients: items.reduce((acc, item) => acc + item.totalRecipients, 0),
      failed: items.reduce((acc, item) => acc + item.failedCount, 0),
    }
  }, [data?.items])

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Campaign List</h1>
          <p className="text-sm text-muted-foreground">
            Live operational campaign view with polling updates.
          </p>
        </div>
        <Button variant="outline" onClick={() => refetch()}>
          Refresh {isFetching ? '…' : ''}
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Campaigns</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">
            {formatNumber(metaStats.campaigns)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Recipients</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">
            {formatNumber(metaStats.recipients)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Failed</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold text-danger">
            {formatNumber(metaStats.failed)}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by id, name, or tenant"
                className="pl-9"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value)
                  setPage(0)
                }}
              />
            </div>
            <Input
              placeholder="Tenant id"
              value={tenantId}
              onChange={(event) => {
                setTenantId(event.target.value)
                setPage(0)
              }}
            />
            <Select
              value={channel}
              onValueChange={(value) => {
                setChannel(value as Channel | 'ALL')
                setPage(0)
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Channel" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All channels</SelectItem>
                <SelectItem value="EMAIL">EMAIL</SelectItem>
                <SelectItem value="SMS">SMS</SelectItem>
                <SelectItem value="PUSH">PUSH</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={status}
              onValueChange={(value) => {
                setStatus(value as CampaignStatus | 'ALL')
                setPage(0)
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All statuses</SelectItem>
                <SelectItem value="DRAFT">DRAFT</SelectItem>
                <SelectItem value="SCHEDULED">SCHEDULED</SelectItem>
                <SelectItem value="RUNNING">RUNNING</SelectItem>
                <SelectItem value="COMPLETED">COMPLETED</SelectItem>
                <SelectItem value="FAILED">FAILED</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {isLoading ? <TableSkeleton rows={8} /> : null}
          {isError ? (
            <ErrorState
              title="Failed to load campaigns"
              message={error instanceof Error ? error.message : 'Please retry.'}
              onRetry={() => refetch()}
            />
          ) : null}

          {!isLoading && !isError && (data?.items.length ?? 0) === 0 ? (
            <EmptyState
              title="No campaigns found"
              message="Try broadening your filters or create a new campaign."
              action={
                <Button onClick={() => navigate('/campaigns/new')}>
                  Create campaign
                </Button>
              }
            />
          ) : null}

          {!isLoading && !isError && (data?.items.length ?? 0) > 0 ? (
            <>
              <div className="overflow-hidden rounded-xl border border-border">
                <Table>
                  <TableHeader>
                    {table.getHeaderGroups().map((headerGroup) => (
                      <TableRow key={headerGroup.id}>
                        {headerGroup.headers.map((header) => (
                          <TableHead key={header.id}>
                            {header.isPlaceholder
                              ? null
                              : flexRender(
                                  header.column.columnDef.header,
                                  header.getContext(),
                                )}
                          </TableHead>
                        ))}
                      </TableRow>
                    ))}
                  </TableHeader>
                  <TableBody>
                    {table.getRowModel().rows.map((row) => (
                      <TableRow
                        key={row.id}
                        className="cursor-pointer transition-all hover:bg-primary/5"
                        onClick={() => navigate(`/campaigns/${row.original.id}`)}
                      >
                        {row.getVisibleCells().map((cell) => (
                          <TableCell key={cell.id}>
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  Page {data?.page != null ? data.page + 1 : 1} of{' '}
                  {Math.max(1, data?.totalPages ?? 1)}
                </p>
                <div className="flex items-center gap-2">
                  <Select
                    value={String(size)}
                    onValueChange={(value) => {
                      setSize(Number(value))
                      setPage(0)
                    }}
                  >
                    <SelectTrigger className="w-[110px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10 / page</SelectItem>
                      <SelectItem value="20">20 / page</SelectItem>
                      <SelectItem value="50">50 / page</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    variant="outline"
                    onClick={() => setPage((current) => Math.max(0, current - 1))}
                    disabled={page === 0}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() =>
                      setPage((current) =>
                        Math.min((data?.totalPages ?? 1) - 1, current + 1),
                      )
                    }
                    disabled={page >= (data?.totalPages ?? 1) - 1}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>
    </section>
  )
}
