import { useState, useEffect, useCallback } from 'react'
import { leadsService } from '@frontend/services/leads.service'
import type { Lead } from '@shared/types/lead'

export function useLeads() {
  const [leads, setLeads] = useState<Lead[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchLeads = useCallback(async () => {
    try {
      setLoading(true)
      const data = await leadsService.getAll()
      setLeads(data)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch leads')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchLeads()
  }, [fetchLeads])

  const updateStatus = useCallback(async (id: string, status: Lead['status']) => {
    const updated = await leadsService.updateStatus(id, status)
    setLeads(prev => prev.map(l => l.id === id ? updated : l))
    return updated
  }, [])

  const deleteLead = useCallback(async (id: string) => {
    await leadsService.delete(id)
    setLeads(prev => prev.filter(l => l.id !== id))
  }, [])

  return { leads, loading, error, refetch: fetchLeads, updateStatus, deleteLead }
}
