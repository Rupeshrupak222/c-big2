'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { ArrowRight, RefreshCw, Search, ShoppingCart } from 'lucide-react'
import { formatCurrency } from '@/lib/utils'
import {
  fetchSalesRecords,
  getSaleWorkflowLabel,
  getSaleWorkflowStatus,
  type SaleDeletionRecord,
  type SalesRecordItem,
  type SaleWorkflowStatus,
} from '@/lib/sales-api'
import { SaleDeleteAction, SaleDiscountBadge } from '@/components/employee-dashboard/sale-delete-action'
import { AddSaleModal } from '@/components/employee-dashboard/add-sale-modal'

interface SalesRecordsPanelProps {
  month?: string
  limit?: number
  title?: string
  subtitle?: string
  refreshKey?: number | string
  onMutated?: () => Promise<void> | void
  viewAllHref?: string
  showTeamColumn?: boolean
}

export function SalesRecordsPanel({
  month,
  limit = 100,
  title = 'Sales Records',
  subtitle = 'Pending sales can be edited or cancelled before payment verification.',
  refreshKey,
  onMutated,
  viewAllHref,
  showTeamColumn = true,
}: SalesRecordsPanelProps) {
  const [records, setRecords] = useState<SalesRecordItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | SaleWorkflowStatus>('all')
  const [editingSale, setEditingSale] = useState<SaleDeletionRecord | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const items = await fetchSalesRecords({ month, limit })
      setRecords(items)
    } catch (e: any) {
      setError(e?.message || 'Unable to load sales records.')
    } finally {
      setLoading(false)
    }
  }, [month, limit])

  useEffect(() => {
    void load()
  }, [load, refreshKey])

  const handleAfterMutation = useCallback(async () => {
    setActionError('')
    await load()
    if (onMutated) await onMutated()
  }, [load, onMutated])

  const pendingCount = useMemo(
    () => records.filter(r => getSaleWorkflowStatus(r) === 'PENDING').length,
    [records],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return records.filter(r => {
      const wfStatus = getSaleWorkflowStatus(r)
      if (statusFilter !== 'all' && wfStatus !== statusFilter) return false
      if (!q) return true
      return (
        (r.studentName || '').toLowerCase().includes(q) ||
        (r.studentMobile || '').toLowerCase().includes(q) ||
        (r.courseName || '').toLowerCase().includes(q) ||
        (r.salespersonName || '').toLowerCase().includes(q) ||
        (r.teamName || '').toLowerCase().includes(q)
      )
    })
  }, [records, search, statusFilter])

  return (
    <>
      <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
        <CardHeader className="border-b border-gray-100 dark:border-gray-800 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base sm:text-lg font-bold flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-orange-500" />
                {title}
                <Badge variant="outline">{filtered.length}</Badge>
                {pendingCount > 0 && (
                  <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 border-0 text-[10px]">
                    {pendingCount} Pending
                  </Badge>
                )}
              </CardTitle>
              {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
            </div>

            <div className="flex items-center gap-2">
              {viewAllHref && (
                <Link
                  href={viewAllHref}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 hover:text-orange-700"
                >
                  View all <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
              <button
                type="button"
                onClick={() => void load()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-orange-600 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 mt-3">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
              <Input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search student, course, salesperson..."
                className="h-8 pl-8 text-xs"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {([
                ['all', 'All'],
                ['PENDING', 'Pending'],
                ['PARTIAL', 'Partially Completed'],
                ['COMPLETED', 'Completed'],
                ['VERIFIED', 'Verified'],
              ] as const).map(([key, label]) => (
                <Badge
                  key={key}
                  variant={statusFilter === key ? 'default' : 'outline'}
                  className="cursor-pointer text-xs"
                  onClick={() => setStatusFilter(key)}
                >
                  {label}
                </Badge>
              ))}
            </div>
          </div>

          {(error || actionError) && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400 mt-2">
              {actionError || error}
            </p>
          )}
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-800/60">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Student</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Course</th>
                  {showTeamColumn && (
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Salesperson</th>
                  )}
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Deal Amount</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Paid</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Reg. Date</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {loading && records.length === 0 ? (
                  <tr>
                    <td colSpan={showTeamColumn ? 8 : 7} className="py-10 text-center text-xs text-gray-400">
                      Loading sales records...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={showTeamColumn ? 8 : 7} className="py-10 text-center text-xs text-gray-400">
                      No matching sales records found.
                    </td>
                  </tr>
                ) : (
                  filtered.map(sale => {
                    const wfStatus = getSaleWorkflowStatus(sale)
                    const discountAmt = Number(sale.discount || 0)
                    const regDateValue = sale.enrollmentDate || sale.createdAt
                    const statusBadgeClass =
                      wfStatus === 'VERIFIED'
                        ? 'bg-green-100 text-green-700'
                        : wfStatus === 'COMPLETED'
                          ? 'bg-blue-100 text-blue-700'
                          : wfStatus === 'PARTIAL'
                            ? 'bg-indigo-100 text-indigo-700'
                            : 'bg-amber-100 text-amber-700'
                    return (
                      <tr key={sale.enrollmentId || sale.id} className="hover:bg-gray-50/60 dark:hover:bg-gray-800/40">
                        <td className="px-4 py-3">
                          <p className="font-medium text-gray-900 dark:text-white">{sale.studentName || 'Student'}</p>
                          {sale.studentMobile && (
                            <p className="text-xs text-gray-400">{sale.studentMobile}</p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{sale.courseName || '—'}</td>
                        {showTeamColumn && (
                          <td className="px-4 py-3">
                            <p className="text-gray-800 dark:text-gray-200">{sale.salespersonName || '—'}</p>
                            {sale.teamName && <p className="text-xs text-gray-400">{sale.teamName}</p>}
                          </td>
                        )}
                        <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">
                          <div>{formatCurrency(Number(sale.amount ?? sale.totalCourseFee ?? 0))}</div>
                          {discountAmt > 0 && (
                            <p className="text-[11px] text-gray-400">
                              Fee {formatCurrency(Number(sale.totalCourseFee ?? 0))} − Disc {formatCurrency(discountAmt)}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 font-semibold text-emerald-600">
                          {formatCurrency(Number(sale.paidAmount ?? 0))}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col items-start gap-1">
                            <Badge className={`text-[10px] border-0 ${statusBadgeClass}`}>
                              {getSaleWorkflowLabel(wfStatus)}
                            </Badge>
                            <SaleDiscountBadge status={sale.discountApprovalStatus} pct={sale.discountPct} />
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-400 whitespace-nowrap">
                          {regDateValue
                            ? new Date(regDateValue).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                            : '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <SaleDeleteAction
                            sale={sale}
                            onDeleted={handleAfterMutation}
                            onEdit={setEditingSale}
                            onError={setActionError}
                          />
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <AddSaleModal
        open={Boolean(editingSale)}
        initialSale={editingSale}
        onClose={() => setEditingSale(null)}
        onSuccess={() => {
          void handleAfterMutation()
        }}
      />
    </>
  )
}
