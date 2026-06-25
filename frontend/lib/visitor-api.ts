/**
 * Visitor Tracking API client
 * Admin-only endpoints for reading visitor analytics.
 * Tracking (POST) uses a public endpoint so unauthenticated users can be captured.
 */
import { authFetch } from '@/lib/auth'
import { apiUrl } from '@/lib/api-base'

// ── Types ─────────────────────────────────────────────────────────────────────

export interface VisitorStats {
  totalVisitors: number
  activeVisitors: number
  todayVisitors: number
  returningVisitors: number
  totalPageViews: number
  todayPageViews: number
}

export interface VisitorRow {
  sessionId: string
  name: string | null
  email: string | null
  phone: string | null
  ipAddress: string | null
  country: string | null
  city: string | null
  deviceType: string | null
  browser: string | null
  os: string | null
  sourceWebsite: string | null
  firstVisit: string
  lastVisit: string
  lastVisitedPage: string
  totalVisits: number
  pagesViewed: number
  totalDuration: number
  isOnline: boolean
  isReturning: boolean
}

export interface PageVisit {
  id: string
  page: string
  referrer: string | null
  visitedAt: string
  duration: number
}

export interface VisitorDetail {
  sessionId: string
  name: string | null
  email: string | null
  phone: string | null
  ipAddress: string | null
  country: string | null
  city: string | null
  deviceType: string | null
  browser: string | null
  os: string | null
  sourceWebsite: string | null
  firstVisit: string
  lastVisit: string
  entryPage: string
  exitPage: string
  totalVisits: number
  pagesViewed: number
  totalDuration: number
  isOnline: boolean
  isReturning: boolean
  pageHistory: PageVisit[]
}

export interface VisitorPagination {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export interface VisitorListResponse {
  success: boolean
  visitors: VisitorRow[]
  pagination: VisitorPagination
}

export interface VisitorFilterOptions {
  success: boolean
  countries: string[]
  devices: string[]
  browsers: string[]
  sources: string[]  // source websites e.g. adyapanschool.com, adyapan.com
}

export interface VisitorQueryParams {
  search?: string
  searchName?: string
  searchEmail?: string
  searchPhone?: string
  filter?: 'today' | '7days' | '30days' | 'new' | 'returning' | ''
  country?: string
  device?: string
  browser?: string
  sourceWebsite?: string
  page?: number
  pageSize?: number
  sortBy?: 'lastVisit' | 'firstVisit' | 'totalVisits' | 'pagesViewed'
  sortDir?: 'asc' | 'desc'
}

// ── API helpers ───────────────────────────────────────────────────────────────

async function visitorApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const response = await authFetch(`/admin/visitors${normalizedPath}`, init)
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(payload.message || `Request failed with HTTP ${response.status}`)
  return payload as T
}

// ── Fetch functions ───────────────────────────────────────────────────────────

export function fetchVisitorStats(): Promise<{ success: boolean; stats: VisitorStats }> {
  return visitorApi('/stats')
}

export function fetchVisitors(params: VisitorQueryParams = {}): Promise<VisitorListResponse> {
  const qs = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v))
  })
  const query = qs.toString()
  return visitorApi(`?${query}`)
}

export function fetchVisitorDetail(sessionId: string): Promise<{ success: boolean; visitor: VisitorDetail }> {
  return visitorApi(`/${encodeURIComponent(sessionId)}`)
}

export function fetchVisitorFilterOptions(): Promise<VisitorFilterOptions> {
  return visitorApi('/filter-options')
}

/**
 * Track a page view — public endpoint, no auth needed.
 * Call this from any page you want to track.
 */
export async function trackPageView(data: {
  sessionId: string
  page: string
  referrer?: string
  name?: string
  email?: string
  phone?: string
  duration?: number
  sourceWebsite?: string
}): Promise<void> {
  try {
    await fetch(apiUrl('/public/track'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      cache: 'no-store',
    })
  } catch {
    // Silently fail — tracking should never break the page
  }
}
