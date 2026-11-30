'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, Percent, RefreshCw, XCircle } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { formatCurrency } from '@/lib/utils'
import { fetchDiscountApprovals, decideSaleDiscount, type DiscountApprovalItem } from '@/lib/sales-api'

export function DiscountApprovalsPanel({ onDecision }: { onDecision?: () => Promise<void> | void }) {
  const [approvals, setApprovals] = useState<DiscountApprovalItem[]>([])
  const [thresholdPct, setThresholdPct] = useState(15)
  const [loading, setLoading] = useState(false)
  const [decidingId, setDecidingId] = useState<string | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchDiscountApprovals()
      setThresholdPct(res.thresholdPct)
      setApprovals(res.approvals)
    } catch (err: any) {
      setError(err?.message || 'Unable to load discount approvals')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const pendingItems = approvals.filter(a => a.discountApprovalStatus === 'PENDING')
  if (!loading && approvals.length === 0 && !error) return null

  async function handleDecision(item: DiscountApprovalItem, decision: 'APPROVED' | 'REJECTED') {
    setDecidingId(item.enrollmentId)
    setError('')
    try {
      await decideSaleDiscount(item.enrollmentId, decision)
      await load()
      await onDecision?.()
    } catch (err: any) {
      setError(err?.message || 'Decision failed')
    } finally {
      setDecidingId(null)
    }
  }

  return (
    <Card className="border border-amber-200 dark:border-amber-800/60 bg-amber-50/40 dark:bg-amber-950/10">
      <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
        <div>
          <CardTitle className="text-base font-bold flex items-center gap-2 text-gray-900 dark:text-white">
            <Percent className="w-4 h-4 text-amber-600" />
            High-Discount Approvals ({pendingItems.length} pending · &gt;{thresholdPct}%)
          </CardTitle>
          <p className="text-xs text-gray-500 mt-0.5">
            Pending deals above {thresholdPct}% discount require approval before payment collection or balance links.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </CardHeader>
      <CardContent>
        {error && <p className="text-xs text-red-600 mb-3">{error}</p>}
        {approvals.length === 0 ? (
          <p className="text-xs text-gray-500 py-2">No discount approval items.</p>
        ) : (
          <div className="space-y-2.5">
            {approvals.slice(0, 10).map(item => {
              const isPending = item.discountApprovalStatus === 'PENDING'
              return (
                <div
                  key={item.enrollmentId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-gray-900 dark:text-white">{item.studentName}</span>
                      <Badge className={`text-[10px] border-0 ${
                        isPending
                          ? 'bg-amber-100 text-amber-700'
                          : item.discountApprovalStatus === 'APPROVED'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-red-100 text-red-700'
                      }`}>
                        {item.discountApprovalStatus}
                      </Badge>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {item.courseName} · Rep: <strong>{item.salespersonName}</strong> · Gross {formatCurrency(item.totalCourseFee)} − Discount {formatCurrency(item.discount)} ({item.discountPct}%) = Net <strong>{formatCurrency(item.netAmount)}</strong>
                    </p>
                  </div>
                  {isPending ? (
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        disabled={decidingId === item.enrollmentId}
                        onClick={() => void handleDecision(item, 'APPROVED')}
                        className="h-8 bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={decidingId === item.enrollmentId}
                        onClick={() => void handleDecision(item, 'REJECTED')}
                        className="h-8 text-red-600 border-red-200 hover:bg-red-50 text-xs"
                      >
                        <XCircle className="w-3.5 h-3.5 mr-1" />
                        Reject
                      </Button>
                    </div>
                  ) : (
                    <span className="text-xs text-gray-400">
                      Reviewed by {item.discountReviewedByName || 'Supervisor'}
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
