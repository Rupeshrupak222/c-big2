'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { RotateCcw, RefreshCw, Archive } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { formatCurrency } from '@/lib/utils'
import { fetchCancelledSales, restoreCancelledSaleRecord, type CancelledSaleItem } from '@/lib/sales-api'

export function CancelledSalesPanel({
  onRestored,
  refreshKey = 0,
}: {
  onRestored?: () => Promise<void> | void
  refreshKey?: number
}) {
  const [items, setItems] = useState<CancelledSaleItem[]>([])
  const [loading, setLoading] = useState(false)
  const [restoringId, setRestoringId] = useState<string | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const list = await fetchCancelledSales()
      setItems(list)
    } catch (err: any) {
      setError(err?.message || 'Failed to load cancelled deals')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load, refreshKey])

  async function handleRestore(item: CancelledSaleItem) {
    setRestoringId(item.enrollmentId)
    setError('')
    try {
      await restoreCancelledSaleRecord(item.enrollmentId)
      await load()
      await onRestored?.()
    } catch (err: any) {
      setError(err?.message || 'Failed to restore cancelled sale')
    } finally {
      setRestoringId(null)
    }
  }

  return (
    <Card className="border border-gray-200 dark:border-gray-800">
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle className="text-base font-bold flex items-center gap-2">
          <Archive className="w-4 h-4 text-gray-500" />
          Cancelled Deals ({items.length})
        </CardTitle>
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </CardHeader>
      <CardContent>
        {error && <p className="text-xs text-red-600 mb-3">{error}</p>}
        {items.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-4">No cancelled pending sales recorded.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/60 text-left text-xs uppercase text-gray-400">
                  <th className="px-3 py-2.5">Student</th>
                  <th className="px-3 py-2.5">Course</th>
                  <th className="px-3 py-2.5">Net Fee</th>
                  <th className="px-3 py-2.5">Reason</th>
                  <th className="px-3 py-2.5">Cancelled By</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map(item => (
                  <tr key={item.enrollmentId} className="border-t border-gray-100 dark:border-gray-800">
                    <td className="px-3 py-2.5 font-medium text-gray-900 dark:text-white">{item.studentName}</td>
                    <td className="px-3 py-2.5 text-gray-500">{item.courseName}</td>
                    <td className="px-3 py-2.5 font-semibold text-gray-800 dark:text-gray-200">{formatCurrency(item.amount)}</td>
                    <td className="px-3 py-2.5 text-xs text-gray-600 dark:text-gray-300">
                      <span className="font-medium">{item.cancellationReason}</span>
                      {item.cancellationNotes && <p className="text-[11px] text-gray-400">{item.cancellationNotes}</p>}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-gray-500">
                      {item.cancelledByName || '—'}
                      {item.cancelledAt && <div className="text-[10px] text-gray-400">{new Date(item.cancelledAt).toLocaleDateString()}</div>}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={restoringId === item.enrollmentId}
                        onClick={() => void handleRestore(item)}
                        className="text-xs h-7"
                      >
                        <RotateCcw className="w-3 h-3 mr-1" />
                        {restoringId === item.enrollmentId ? 'Restoring...' : 'Restore'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
