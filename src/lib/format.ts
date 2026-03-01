import { format, formatDistanceToNowStrict, parseISO } from 'date-fns'

export function formatDateTime(value?: string | null): string {
  if (!value) {
    return '—'
  }
  try {
    return format(parseISO(value), 'MMM d, yyyy HH:mm')
  } catch {
    return value
  }
}

export function formatRelative(value?: string | null): string {
  if (!value) {
    return '—'
  }
  try {
    return `${formatDistanceToNowStrict(parseISO(value))} ago`
  } catch {
    return value
  }
}

export function formatNumber(value?: number | null): string {
  if (value == null || Number.isNaN(value)) {
    return '0'
  }
  return new Intl.NumberFormat().format(value)
}

export function formatPercent(value?: number | null): string {
  if (value == null || Number.isNaN(value)) {
    return '0%'
  }
  return `${Math.max(0, Math.min(100, value)).toFixed(1)}%`
}

