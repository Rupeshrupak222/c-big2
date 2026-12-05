'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { CheckCircle, Clock, AlertTriangle, CreditCard, RefreshCw, Search, TrendingUp, Loader2, Plus } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { ToastContainer, useToast } from '@/components/ui/toast'
import { AddPaymentModal } from '@/components/payments/add-payment-modal'
import { DiscountApprovalsPanel } from '@/components/payments/discount-approvals-panel'
import { SaleDeleteAction } from '@/components/employee-dashboard/sale-delete-action'
import { AddSaleModal } from '@/components/employee-dashboard/add-sale-modal'
import type { SaleDeletionRecord } from '@/lib/sales-api'
import { authFetch } from '@/lib/auth'
import { formatCurrency, formatDate } from '@/lib/utils'

type ManagerPayment = {
  id: string
  enrollmentId: string
  studentCode?: string | null
  studentName: string | null
  studentEmail?: string | null
  studentMobile?: string | null
  courseId?: string
  courseName: string | null
  program?: string
  duration?: number | null
  courseStartDate?: string | null
  courseMode?: string
  enrollmentDate?: string | null
  salespersonId?: string
  salespersonName: string | null
  teamName: string | null
  amountPaid: number
  dueAmount: number
  totalCourseFee: number
  discount?: number
  discountPct?: number
  discountApprovalStatus?: string
  enrollmentPaidAmount?: number
  enrollmentPendingAmount: number
  enrollmentStatus: string | null
  saleStatus: string | null
  paymentMode: string
  paymentStatus: string
  dueDate: string | null
  paidAt: string | null
  createdAt: string
}

export default function ManagerPaymentsPage() {
  const [payments, setPayments] = useState<ManagerPayment[]>([])
  const [summary, setSummary] = useState({ collected: 0, pending: 0, overdue: 0, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'paid'>('all')
  const [monthFilter, setMonthFilter] = useState('')
  const [completing, setCompleting] = useState<ManagerPayment | null>(null)
  const [editingSale, setEditingSale] = useState<SaleDeletionRecord | null>(null)
  const [addPaymentOpen, setAddPaymentOpen] = useState(false)
  const [collectAmount, setCollectAmount] = useState('')
  const [collectMode, setCollectMode] = useState('CASH')
  const [submitting, setSubmitting] = useState(false)
  const { toasts, addToast, removeToast } = useToast()

  const loadPayments = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const q = monthFilter ? `?month=${monthFilter}` : ''
      const res = await authFetch(`/manager/payments${q}`)
      const json = await res.json()
      if (!res.ok || !json.success) throw new Error(json.message || 'Failed to load payments')
      setPayments(json.payments || [])
      if (json.summary) setSummary(json.summary)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch payments')
    } finally {
      setLoading(false)
    }
  }, [monthFilter])

  useEffect(() => { void loadPayments() }, [loadPayments])

  function openCompleteModal(p: ManagerPayment) {
    const due = Math.max(0, Number(p.dueAmount || p.enrollmentPendingAmount || 0))
    setCompleting(p)
    setCollectAmount(String(due || Number(p.totalCourseFee || 0)))
    setCollectMode(p.paymentMode || 'CASH')
  }

  async function submitComplete(e: React.FormEvent) {
    e.preventDefault()
    if (!completing) return
    setSubmitting(true)
    try {
      const res = await authFetch(`/manager/payments/${completing.id}/complete`, {
        method: 'POST',
        body: JSON.stringify({
          amountPaid: collectAmount === '' ? undefined : Number(collectAmount),
          paymentMode: collectMode,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.success) throw new Error(json.message || 'Failed to complete payment')
      addToast({ title: 'Payment Confirmed', description: `${completing.studentName || 'Student'} payment verified.`, type: 'success' })
      setCompleting(null)
      await loadPayments()
    } catch (err) {
      addToast({ title: 'Action Failed', description: err instanceof Error ? err.message : 'Unable to complete payment', type: 'error' })
    } finally {
      setSubmitting(false)
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return payments.filter(p => {
      const isPaid = p.paymentStatus === 'PAID' && Number(p.dueAmount || 0) <= 0
      const matchStatus = statusFilter === 'all' || (statusFilter === 'paid' ? isPaid : !isPaid)
      const matchSearch =
        !q ||
        (p.studentName || '').toLowerCase().includes(q) ||
        (p.courseName || '').toLowerCase().includes(q) ||
        (p.salespersonName || '').toLowerCase().includes(q) ||
        (p.teamName || '').toLowerCase().includes(q) ||
        (p.studentCode || '').toLowerCase().includes(q)
      return matchStatus && matchSearch
    })
  }, [payments, search, statusFilter])

  const collectionRate = summary.total > 0 ? Math.round((summary.collected / summary.total) * 100) : 0

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">Team Payments</h1>
          <p className="text-sm text-gray-500 mt-0.5">Verify pending sales and complete fee payments across your managed teams.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={() => setAddPaymentOpen(true)} className="bg-orange-500 hover:bg-orange-600 text-white">
            <Plus className="h-4 w-4 mr-1.5" /> Add Payment
          </Button>
          <input
            type="month"
            value={monthFilter}
            onChange={e => setMonthFilter(e.target.value)}
            className="h-9 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 text-sm"
          />
          <Button variant="outline" size="sm" onClick={() => void loadPayments()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border border-gray-200 dark:border-gray-800">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-gray-400">Collected</p>
              <p className="text-xl font-bold text-emerald-600 mt-1">{formatCurrency(summary.collected)}</p>
            </div>
            <CheckCircle className="h-7 w-7 text-emerald-500" />
          </CardContent>
        </Card>
        <Card className="border border-gray-200 dark:border-gray-800">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-gray-400">Pending</p>
              <p className="text-xl font-bold text-amber-600 mt-1">{formatCurrency(summary.pending)}</p>
            </div>
            <Clock className="h-7 w-7 text-amber-500" />
          </CardContent>
        </Card>
        <Card className="border border-gray-200 dark:border-gray-800">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-gray-400">Overdue</p>
              <p className="text-xl font-bold text-red-600 mt-1">{formatCurrency(summary.overdue)}</p>
            </div>
            <AlertTriangle className="h-7 w-7 text-red-500" />
          </CardContent>
        </Card>
        <Card className="border border-gray-200 dark:border-gray-800">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-gray-400">Collection Rate</p>
              <p className="text-xl font-bold text-gray-900 dark:text-white mt-1">{collectionRate}%</p>
            </div>
            <TrendingUp className="h-7 w-7 text-orange-500" />
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search student, course, seller, team..." className="pl-9" />
        </div>
        <div className="flex gap-2">
          {(['all', 'pending', 'paid'] as const).map(s => (
            <Badge
              key={s}
              variant={statusFilter === s ? 'default' : 'outline'}
              className="cursor-pointer capitalize px-3 py-1"
              onClick={() => setStatusFilter(s)}
            >
              {s}
            </Badge>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
      )}

      <DiscountApprovalsPanel onDecision={loadPayments} />

      {/* Table */}
      <Card className="border border-gray-200 dark:border-gray-800">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-800/60 border-b border-gray-100 dark:border-gray-800">
                <tr>
                  {['Student', 'Course', 'Salesperson / Team', 'Paid', 'Due', 'Status', 'Date', 'Action'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {filtered.map(p => {
                  const isPending = p.paymentStatus !== 'PAID' || Number(p.dueAmount || 0) > 0
                  return (
                    <tr key={p.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-gray-900 dark:text-white">{p.studentName || 'Unknown'}</p>
                        <p className="text-xs text-gray-400">{p.studentCode || p.studentMobile || '—'}</p>
                      </td>
                      <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{p.courseName || '—'}</td>
                      <td className="px-4 py-3">
                        <p className="text-gray-800 dark:text-gray-200">{p.salespersonName || '—'}</p>
                        <p className="text-xs text-gray-400">{p.teamName || '—'}</p>
                      </td>
                      <td className="px-4 py-3 font-semibold text-emerald-600">{formatCurrency(p.amountPaid)}</td>
                      <td className="px-4 py-3 font-semibold text-amber-600">{formatCurrency(p.dueAmount)}</td>
                      <td className="px-4 py-3">
                        <Badge className={`text-[10px] border-0 ${!isPending ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                          {p.paymentStatus}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-400">{formatDate(p.paidAt || p.createdAt)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {isPending ? (
                            <Button size="sm" onClick={() => openCompleteModal(p)} className="bg-orange-500 hover:bg-orange-600 text-white h-8 text-xs">
                              Complete Payment
                            </Button>
                          ) : (
                            <span className="text-xs text-emerald-600 font-medium">Verified</span>
                          )}
                          {p.enrollmentId && (
                            <SaleDeleteAction
                              sale={{
                                id: p.enrollmentId,
                                enrollmentId: p.enrollmentId,
                                courseId: p.courseId,
                                studentCode: p.studentCode,
                                studentName: p.studentName || '',
                                studentMobile: p.studentMobile || '',
                                studentEmail: p.studentEmail || '',
                                courseName: p.courseName || '',
                                program: p.program,
                                duration: p.duration,
                                courseStartDate: p.courseStartDate,
                                courseMode: p.courseMode,
                                salespersonId: p.salespersonId,
                                salespersonName: p.salespersonName || '',
                                totalCourseFee: Number(p.totalCourseFee || 0),
                                discount: Number(p.discount || 0),
                                discountPct: p.discountPct,
                                discountApprovalStatus: p.discountApprovalStatus,
                                paymentMode: p.paymentMode,
                                dueDate: p.dueDate,
                                amount: Math.max(0, Number(p.totalCourseFee || 0) - Number(p.discount || 0)),
                                paidAmount: Number(p.enrollmentPaidAmount ?? p.amountPaid ?? 0),
                                saleStatus: p.saleStatus || undefined,
                                paymentStatus: p.enrollmentStatus || p.paymentStatus,
                                enrollmentDate: p.enrollmentDate,
                                createdAt: p.createdAt,
                              }}
                              onEdit={setEditingSale}
                              onDeleted={loadPayments}
                              onError={msg => msg && addToast({ title: 'Action Failed', description: msg, type: 'error' })}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {!loading && filtered.length === 0 && (
            <div className="py-12 text-center text-gray-400">
              <CreditCard className="mx-auto h-10 w-10 opacity-40 mb-2" />
              <p className="text-sm">No payment records found for your managed teams.</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Modal open={Boolean(completing)} onClose={() => setCompleting(null)} title="Complete & Verify Payment" size="sm">
        {completing && (
          <form onSubmit={submitComplete} className="p-5 space-y-4">
            <div className="rounded-xl bg-gray-50 dark:bg-gray-800/60 p-3 text-xs space-y-1">
              <p className="font-bold text-sm text-gray-900 dark:text-white">{completing.studentName}</p>
              <p className="text-gray-500">{completing.courseName}</p>
              <p className="text-gray-600 dark:text-gray-300">Remaining Due: <strong>{formatCurrency(completing.dueAmount)}</strong></p>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-semibold uppercase text-gray-500">Amount Collected (₹)</span>
              <Input type="number" min="0" required value={collectAmount} onChange={e => setCollectAmount(e.target.value)} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold uppercase text-gray-500">Payment Mode</span>
              <select
                value={collectMode}
                onChange={e => setCollectMode(e.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="CASHFREE">Cashfree</option>
                <option value="RAZORPAY">Razorpay</option>
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
              </select>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCompleting(null)} disabled={submitting}>Cancel</Button>
              <Button type="submit" disabled={submitting} className="bg-orange-500 hover:bg-orange-600 text-white">
                {submitting ? <><Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />Confirming...</> : 'Confirm Paid'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <AddPaymentModal
        open={addPaymentOpen}
        onClose={() => setAddPaymentOpen(false)}
        onSuccess={() => { void loadPayments() }}
        endpointBase="/manager/payments"
      />

      <AddSaleModal
        open={Boolean(editingSale)}
        initialSale={editingSale}
        onClose={() => setEditingSale(null)}
        onSuccess={() => { void loadPayments() }}
      />

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}
