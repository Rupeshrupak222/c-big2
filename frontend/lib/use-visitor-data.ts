'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  VisitorStats,
  VisitorRow,
  VisitorDetail,
  VisitorPagination,
  VisitorFilterOptions,
  VisitorQueryParams,
  fetchVisitorStats,
  fetchVisitors,
  fetchVisitorDetail,
  fetchVisitorFilterOptions,
} from '@/lib/visitor-api'

// ── Visitor Stats Hook ────────────────────────────────────────────────────────

export function useVisitorStats() {
  const [stats, setStats] = useState<VisitorStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await fetchVisitorStats()
      setStats(data.stats)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load visitor stats')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  return { stats, loading, error, reload: load }
}

// ── Visitor List Hook ─────────────────────────────────────────────────────────

export interface VisitorListState {
  visitors: VisitorRow[]
  pagination: VisitorPagination
  loading: boolean
  error: string
  reload: () => void
}

const DEFAULT_PAGINATION: VisitorPagination = { page: 1, pageSize: 25, total: 0, totalPages: 0 }

export function useVisitorList(params: VisitorQueryParams) {
  const [visitors, setVisitors] = useState<VisitorRow[]>([])
  const [pagination, setPagination] = useState<VisitorPagination>(DEFAULT_PAGINATION)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Stringify params to detect changes
  const paramsKey = JSON.stringify(params)
  const paramsKeyRef = useRef(paramsKey)
  paramsKeyRef.current = paramsKey

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await fetchVisitors(JSON.parse(paramsKeyRef.current))
      setVisitors(data.visitors || [])
      setPagination(data.pagination || DEFAULT_PAGINATION)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load visitors')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load, paramsKey]) // eslint-disable-line react-hooks/exhaustive-deps

  return { visitors, pagination, loading, error, reload: load }
}

// ── Visitor Detail Hook ───────────────────────────────────────────────────────

export function useVisitorDetail(sessionId: string | null) {
  const [visitor, setVisitor] = useState<VisitorDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!sessionId) {
      setVisitor(null)
      return
    }

    let active = true
    setLoading(true)
    setError('')

    fetchVisitorDetail(sessionId)
      .then(data => {
        if (active) setVisitor(data.visitor)
      })
      .catch(err => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load visitor details')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [sessionId])

  return { visitor, loading, error }
}

// ── Filter Options Hook ───────────────────────────────────────────────────────

export function useVisitorFilterOptions() {
  const [options, setOptions] = useState<VisitorFilterOptions>({ success: true, countries: [], devices: [], browsers: [], sources: [] })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchVisitorFilterOptions()
      .then(data => setOptions(data))
      .catch(() => {}) // fail silently — dropdowns just won't have options
      .finally(() => setLoading(false))
  }, [])

  return { options, loading }
}
