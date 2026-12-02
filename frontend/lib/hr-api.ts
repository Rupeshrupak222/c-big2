import { authFetch } from '@/lib/auth'
import { toApiError } from '@/lib/api-error'

export async function hrApi<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await authFetch(`/hr${path.startsWith('/') ? path : `/${path}`}`, init)

  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw toApiError(payload, response.status)
  }

  return payload as T
}

export function jsonBody(value: unknown): string {
  return JSON.stringify(value)
}
