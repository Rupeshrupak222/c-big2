import { useState, useEffect, useCallback } from 'react'
import { paymentsService } from '@frontend/services/payments.service'
import type { Payment } from '@shared/types/payment'

export function usePayments() {
  const [payments, setPayments] = useState<Payment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchPayments = useCallback(async () => {
    try {
      setLoading(true)
      const data = await paymentsService.getAll()
      setPayments(data)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch payments')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchPayments()
  }, [fetchPayments])

  const markAsPaid = useCallback(async (id: string) => {
    const updated = await paymentsService.markAsPaid(id)
    setPayments(prev => prev.map(p => p.id === id ? updated : p))
    return updated
  }, [])

  const sendReminder = useCallback(async (id: string) => {
    return paymentsService.sendReminder(id)
  }, [])

  return { payments, loading, error, refetch: fetchPayments, markAsPaid, sendReminder }
}
