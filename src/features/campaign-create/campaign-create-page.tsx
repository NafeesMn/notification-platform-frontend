/* eslint-disable react-hooks/incompatible-library */
import { useEffect, useMemo, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { zodResolver } from '@hookform/resolvers/zod'
import { motion } from 'framer-motion'
import { FileSpreadsheet, UploadCloud } from 'lucide-react'
import { useDropzone } from 'react-dropzone'
import { Controller, useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'

import { useApiMode } from '@/app/api-mode-context'
import { getCampaignService } from '@/api'
import { ErrorState } from '@/components/app-state'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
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
import { Textarea } from '@/components/ui/textarea'
import { CSV_PREVIEW_ROWS } from '@/lib/constants'
import { parseCsvPreview, type CsvPreviewResult } from '@/lib/csv-validation'
import type { CreateCampaignPayload } from '@/types/campaign'

const createCampaignSchema = z
  .object({
    tenantId: z.string().min(1, 'tenantId is required'),
    name: z.string().min(3, 'campaign name must be at least 3 characters'),
    channel: z.enum(['EMAIL', 'SMS', 'PUSH']),
    messageTemplate: z.string().min(5, 'message template must be at least 5 characters'),
    scheduleMode: z.enum(['NOW', 'SCHEDULED']),
    scheduledAt: z.string().optional(),
  })
  .refine(
    (value) =>
      value.scheduleMode === 'NOW' ||
      (value.scheduleMode === 'SCHEDULED' && Boolean(value.scheduledAt)),
    {
      message: 'scheduled date-time is required when schedule mode is SCHEDULED',
      path: ['scheduledAt'],
    },
  )

type CreateCampaignFormValues = z.infer<typeof createCampaignSchema>

export function CampaignCreatePage() {
  const navigate = useNavigate()
  const { mode } = useApiMode()
  const service = useMemo(() => getCampaignService(mode), [mode])
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<CsvPreviewResult | null>(null)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [csvError, setCsvError] = useState<string | null>(null)

  const form = useForm<CreateCampaignFormValues>({
    resolver: zodResolver(createCampaignSchema),
    defaultValues: {
      tenantId: '',
      name: '',
      channel: 'EMAIL',
      messageTemplate: '',
      scheduleMode: 'NOW',
      scheduledAt: '',
    },
  })

  const channel = form.watch('channel')

  useEffect(() => {
    if (!selectedFile) return
    void parseCsvPreview(selectedFile, channel, CSV_PREVIEW_ROWS).then((result) => {
      setPreview(result)
      if (result.parseError) {
        setCsvError(result.parseError)
      } else {
        setCsvError(null)
      }
    })
  }, [selectedFile, channel])

  const createCampaignMutation = useMutation({
    mutationFn: async (payload: CreateCampaignPayload) =>
      service.createCampaign(payload, setUploadProgress),
    onSuccess: (result) => {
      toast.success('Campaign created successfully')
      navigate(`/campaigns/${result.campaignId}`)
    },
    onError: (error) => {
      const message = error instanceof Error ? error.message : 'Failed to create campaign'
      toast.error(message)
    },
    onSettled: () => {
      setTimeout(() => setUploadProgress(0), 700)
    },
  })

  const onDrop = (files: File[]) => {
    const [file] = files
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setCsvError('Only CSV files are supported')
      setSelectedFile(null)
      setPreview(null)
      return
    }
    setSelectedFile(file)
    setCsvError(null)
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    multiple: false,
    onDrop,
    accept: {
      'text/csv': ['.csv'],
    },
  })

  const previewStats = useMemo(() => {
    const rows = preview?.rows ?? []
    return {
      total: rows.length,
      valid: rows.filter((row) => row.valid).length,
      invalid: rows.filter((row) => !row.valid).length,
    }
  }, [preview?.rows])

  async function submit(values: CreateCampaignFormValues) {
    if (!selectedFile) {
      setCsvError('Please upload a CSV file first')
      return
    }
    if (!preview?.headerValid) {
      setCsvError('CSV header is invalid. Please use the required header format.')
      return
    }

    const payload: CreateCampaignPayload = {
      tenantId: values.tenantId.trim(),
      name: values.name.trim(),
      channel: values.channel,
      messageTemplate: values.messageTemplate,
      scheduleMode: values.scheduleMode,
      scheduledAt: values.scheduleMode === 'SCHEDULED' ? values.scheduledAt : null,
      csvFile: selectedFile,
    }

    setUploadProgress(8)
    await createCampaignMutation.mutateAsync(payload)
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Create Campaign</h1>
        <p className="text-sm text-muted-foreground">
          Configure campaign metadata, validate recipients from CSV, then submit.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Campaign Metadata</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-5" onSubmit={form.handleSubmit(submit)}>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="tenantId">Tenant ID</Label>
                  <Input id="tenantId" placeholder="tenant-1" {...form.register('tenantId')} />
                  <p className="text-xs text-danger">{form.formState.errors.tenantId?.message}</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="name">Campaign Name</Label>
                  <Input id="name" placeholder="Promo Blast March" {...form.register('name')} />
                  <p className="text-xs text-danger">{form.formState.errors.name?.message}</p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Channel</Label>
                  <Controller
                    control={form.control}
                    name="channel"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select channel" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="EMAIL">EMAIL</SelectItem>
                          <SelectItem value="SMS">SMS</SelectItem>
                          <SelectItem value="PUSH">PUSH</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Schedule</Label>
                  <Controller
                    control={form.control}
                    name="scheduleMode"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="NOW">Send now</SelectItem>
                          <SelectItem value="SCHEDULED">Scheduled</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
              </div>

              {form.watch('scheduleMode') === 'SCHEDULED' ? (
                <div className="space-y-2">
                  <Label htmlFor="scheduledAt">Scheduled Date Time</Label>
                  <Input id="scheduledAt" type="datetime-local" {...form.register('scheduledAt')} />
                  <p className="text-xs text-danger">{form.formState.errors.scheduledAt?.message}</p>
                </div>
              ) : null}

              <div className="space-y-2">
                <Label htmlFor="messageTemplate">Message Template</Label>
                <Textarea
                  id="messageTemplate"
                  placeholder="Hello {{name}}, this is your campaign message."
                  {...form.register('messageTemplate')}
                />
                <p className="text-xs text-danger">
                  {form.formState.errors.messageTemplate?.message}
                </p>
              </div>

              <div className="space-y-3">
                <Label>Recipient CSV</Label>
                <motion.div whileHover={{ y: -1 }}>
                  <div
                    {...getRootProps()}
                    className={`rounded-xl border border-dashed p-6 text-center transition ${
                      isDragActive
                        ? 'border-primary bg-primary/5'
                        : 'border-border bg-muted/30'
                    }`}
                  >
                    <input {...getInputProps()} />
                    <UploadCloud className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
                    <p className="text-sm font-medium">
                      {selectedFile
                        ? selectedFile.name
                        : 'Drop CSV here or click to browse'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Required header: recipientId,email,phone
                    </p>
                  </div>
                </motion.div>
                {csvError ? <p className="text-xs text-danger">{csvError}</p> : null}
              </div>

              {createCampaignMutation.isPending && uploadProgress > 0 ? (
                <div className="space-y-2">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Uploading campaign</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <Progress value={uploadProgress} />
                </div>
              ) : null}

              {createCampaignMutation.isError ? (
                <ErrorState
                  title="Submission failed"
                  message={
                    createCampaignMutation.error instanceof Error
                      ? createCampaignMutation.error.message
                      : 'Please check inputs and try again.'
                  }
                />
              ) : null}

              <div className="flex gap-2">
                <Button
                  type="submit"
                  disabled={createCampaignMutation.isPending || !selectedFile}
                >
                  {createCampaignMutation.isPending ? 'Submitting…' : 'Create campaign'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    form.reset()
                    setSelectedFile(null)
                    setPreview(null)
                    setCsvError(null)
                  }}
                >
                  Reset
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5" />
              CSV Preview ({CSV_PREVIEW_ROWS} rows max)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">Rows: {previewStats.total}</Badge>
              <Badge variant="success">Valid: {previewStats.valid}</Badge>
              <Badge variant="danger">Invalid: {previewStats.invalid}</Badge>
            </div>

            {preview?.rows?.length ? (
              <div className="max-h-[440px] overflow-auto rounded-xl border border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Row</TableHead>
                      <TableHead>recipientId</TableHead>
                      <TableHead>email</TableHead>
                      <TableHead>phone</TableHead>
                      <TableHead>Validation</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {preview.rows.map((row) => (
                      <TableRow key={`preview-${row.rowNumber}`}>
                        <TableCell>{row.rowNumber}</TableCell>
                        <TableCell>{row.recipientId || '—'}</TableCell>
                        <TableCell>{row.email || '—'}</TableCell>
                        <TableCell>{row.phone || '—'}</TableCell>
                        <TableCell>
                          {row.valid ? (
                            <Badge variant="success">Valid</Badge>
                          ) : (
                            <div className="space-y-1">
                              <Badge variant="danger">Invalid</Badge>
                              {row.errors.map((error) => (
                                <p
                                  key={`${row.rowNumber}-${error}`}
                                  className="text-xs text-danger"
                                >
                                  {error}
                                </p>
                              ))}
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                Upload a CSV to preview and validate rows before submit.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  )
}
