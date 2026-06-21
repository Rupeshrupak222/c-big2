'use client'

/**
 * useAdminLiveData — fetches admin dashboard data and subscribes to
 * Supabase Realtime changes so the admin dashboard updates live
 * whenever the LeadDialer app or any CRM user makes changes.
 *
 * Listens to: enrollments, payments, leads, sales tables.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import {
  AdminDashboardData,
  AdminLead,
  RecentTransaction,
  fetchAdminDashboard,
  fetchAdminLeads,
  fetchAdminPayments,
} from '@/lib/admin-api'

// ── Admin dashboard live state ────────────────────────────────────────────────

export interface AdminLiveState {
  dashboard: AdminDashboardData | null
  leads: AdminLead[]
  loading: boolean
  leadsLoading: boolean
  error: string
  lastUpdated: Date | null
  isLive: boolean        // true once realtime subscription is active
  reload: () => void
  reloadLeads: () => void
}

const EMPTY_DASHBOARD: AdminDashboardData = {
  success: false,
  summary: {
    totalRevenue: 0,
    paidAmount: 0,
    pendingAmount: 0,
    overdueAmount: 0,
    totalStudents: 0,
    totalEnrollments: 0,
    totalSales: 0,
    totalTeamLeaders: 0,
    totalEmployees: 0,
    totalLeads: 0,
    connectedLeads: 0,
  },
  teamWiseRevenue: [],
  courseWiseSales: [],
  recentTransactions: [],
  topPerformingSalesMembers: [],
  topPerformingTeam: null,
}

export function useAdminLiveData(): AdminLiveState {
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null)
  const [leads, setLeads] = useState<AdminLead[]>([])
  const [loading, setLoading] = useState(true)
  const [leadsLoading, setLeadsLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [isLive, setIsLive] = useState(false)

  // Debounce reloads triggered by realtime — don't hammer the backend
  const reloadTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const loadDashboard = useCallback(async (attempt = 1) => {
    try {
      setError('')
      const data = await fetchAdminDashboard()
      setDashboard(data)
      setLastUpdated(new Date())
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load dashboard data'
      // Retry once on auth/network errors (session might not be ready on first render)
      if (attempt === 1 && (msg.includes('session') || msg.includes('401') || msg.includes('network'))) {
        setTimeout(() => { void loadDashboard(2) }, 1500)
        return
      }
      setError(msg)
      console.error('[Dashboard] fetch failed:', msg)
    } finally {
      setLoading(false)
    }
  }, [])

  const loadLeads = useCallback(async () => {
    try {
      setLeadsLoading(true)
      const data = await fetchAdminLeads()
      setLeads(data.leads || [])
    } catch {
      // don't overwrite main error for leads failure
    } finally {
      setLeadsLoading(false)
    }
  }, [])

  // Debounced reload triggered by realtime events
  const scheduleReload = useCallback(() => {
    if (reloadTimer.current) clearTimeout(reloadTimer.current)
    reloadTimer.current = setTimeout(() => {
      void loadDashboard()
    }, 800) // wait 800ms to batch rapid changes
  }, [loadDashboard])

  // Initial data load — only dashboard, not leads (leads load lazily on their own page)
  useEffect(() => {
    void loadDashboard()
  }, [loadDashboard])

  // Supabase Realtime subscription — listen for changes in key tables
  useEffect(() => {
    let channel: ReturnType<ReturnType<typeof createClient>['channel']> | null = null

    try {
      const supabase = createClient()

      // Subscribe to postgres_changes on the tables that affect admin dashboard
      channel = supabase
        .channel('admin-live-dashboard')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'Enrollment' },
          () => scheduleReload(),
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'Payment' },
          () => scheduleReload(),
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'Sale' },
          () => scheduleReload(),
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'Lead' },
          () => {
            // Only reload the dashboard summary counters, not the full leads list
            scheduleReload()
          },
        )
        .subscribe((status: string) => {
          if (status === 'SUBSCRIBED') {
            setIsLive(true)
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            setIsLive(false)
          }
        })
    } catch {
      // Supabase realtime not available — dashboard still works, just not live
      setIsLive(false)
    }

    return () => {
      if (reloadTimer.current) clearTimeout(reloadTimer.current)
      if (channel) {
        createClient().removeChannel(channel).catch(() => {})
      }
    }
  }, [scheduleReload, loadLeads])

  return {
    dashboard,
    leads,
    loading,
    leadsLoading,
    error,
    lastUpdated,
    isLive,
    reload: loadDashboard,
    reloadLeads: loadLeads,
  }
}

// ── Simpler hook for components that only need one piece of data ─────────────

export function useAdminData<T>(fetcher: () => Promise<T>, initialData: T) {
  const [data, setData] = useState(initialData)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setData(await fetcher())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load data')
    } finally {
      setLoading(false)
    }
  }, [fetcher])

  useEffect(() => { void reload() }, [reload])

  return { data, loading, error, reload }
}
