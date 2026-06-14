import { authFetch } from '@/lib/auth'

export async function hrApi<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await authFetch(`/hr${path.startsWith('/') ? path : `/${path}`}`, init)

  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(payload.message || `Request failed with HTTP ${response.status}`)
  }

  return payload as T
}

export function jsonBody(value: unknown): string {
  return JSON.stringify(value)
}
