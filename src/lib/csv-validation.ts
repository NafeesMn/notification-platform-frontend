import Papa from 'papaparse'

import { CSV_EXPECTED_HEADERS } from '@/lib/constants'
import type { Channel } from '@/types/campaign'

export type CsvPreviewRow = {
  rowNumber: number
  recipientId: string
  email: string
  phone: string
  errors: string[]
  valid: boolean
}

export type CsvPreviewResult = {
  header: string[]
  headerValid: boolean
  rows: CsvPreviewRow[]
  parseError?: string
}

const emailRegex =
  /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/
const phoneRegex = /^[+]?[0-9()\-\s]{6,20}$/

function normalize(value: unknown): string {
  if (typeof value !== 'string') return ''
  return value.trim()
}

function validateRow(
  channel: Channel,
  row: Record<string, unknown>,
  rowNumber: number,
): CsvPreviewRow {
  const recipientId = normalize(row.recipientId)
  const email = normalize(row.email)
  const phone = normalize(row.phone)
  const errors: string[] = []

  if (!recipientId) {
    errors.push('recipientId is required')
  }

  if (channel === 'EMAIL' && !email) {
    errors.push('email is required for EMAIL channel')
  }

  if (channel === 'SMS' && !phone) {
    errors.push('phone is required for SMS channel')
  }

  if (email && !emailRegex.test(email)) {
    errors.push('email format is invalid')
  }

  if (phone && !phoneRegex.test(phone)) {
    errors.push('phone format is invalid')
  }

  return {
    rowNumber,
    recipientId,
    email,
    phone,
    errors,
    valid: errors.length === 0,
  }
}

export function parseCsvPreview(
  file: File,
  channel: Channel,
  previewRows: number,
): Promise<CsvPreviewResult> {
  return new Promise((resolve) => {
    Papa.parse<Record<string, unknown>>(file, {
      header: true,
      skipEmptyLines: true,
      preview: previewRows,
      complete: (results: Papa.ParseResult<Record<string, unknown>>) => {
        const header = results.meta.fields ?? []
        const headerValid =
          header.length === CSV_EXPECTED_HEADERS.length &&
          header.every((field: string, i: number) => field === CSV_EXPECTED_HEADERS[i])

        if (!headerValid) {
          resolve({
            header,
            headerValid: false,
            rows: [],
            parseError: `CSV header must match exactly: ${CSV_EXPECTED_HEADERS.join(',')}`,
          })
          return
        }

        const rows = results.data.map((row: Record<string, unknown>, index: number) =>
          validateRow(channel, row, index + 2),
        )

        resolve({
          header,
          headerValid: true,
          rows,
          parseError:
            results.errors.length > 0 ? results.errors[0]?.message : undefined,
        })
      },
      error: (error: Error) => {
        resolve({
          header: [],
          headerValid: false,
          rows: [],
          parseError: error.message,
        })
      },
    })
  })
}
