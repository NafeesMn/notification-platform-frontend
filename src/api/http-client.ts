import axios from 'axios'

import { env } from '@/app/env'
import { generateCorrelationId } from '@/lib/utils'

export class ApiError extends Error {
  status?: number
  details?: unknown

  constructor(message: string, status?: number, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

export const httpClient = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: 15_000,
})

httpClient.interceptors.request.use((config) => {
  const correlationId = generateCorrelationId()
  config.headers['X-Correlation-Id'] = correlationId
  return config
})

httpClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (!axios.isAxiosError(error)) {
      return Promise.reject(new ApiError('Unexpected API error'))
    }

    const status = error.response?.status
    const data = error.response?.data
    const message =
      (typeof data === 'object' &&
        data != null &&
        'message' in data &&
        typeof data.message === 'string' &&
        data.message) ||
      error.message ||
      'Request failed'

    return Promise.reject(new ApiError(message, status, data))
  },
)

