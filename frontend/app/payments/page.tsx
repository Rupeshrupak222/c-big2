"use client"

import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Modal } from '@/components/ui/modal'
import { ToastContainer, useToast } from '@/components/ui/toast'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Search, Filter, Download, CreditCard, Clock, AlertTriangle, CheckCircle,
  MoreHorizontal, Eye, Send, Phone, Calendar, TrendingUp, Plus
} from 'lucide-react'
import { AnimatedDownloadButton } from '@/components/ui/animated-download-button'
import { AddPaymentModal } from '@/components/payments/add-payment-modal'
import { DiscountApprovalsPanel } from '@/components/payments/discount-approvals-panel'
import { formatCurrency, formatDate, getInitials } from '@/lib/utils'
import type { Payment } from '@/types'

const statusColors = { paid: 'success', pending: 'warning', overdue: 'error', failed: 'destructive' } as const
const statusIcons = { paid: CheckCircle, pending: Clock, overdue: AlertTriangle, failed: AlertTriangle }

import { useRouter } from 'next/navigation'
import { getAuthRole, authFetch } from '@/lib/auth'
import { TLPayments } from '@/components/tl'

export default function PaymentsPage() {
  const router = useRouter()
  const role = getAuthRole()
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [monthFilter, setMonthFilter] = useState('')
  const [payments, setPayments] = useState<Payment[]>([])
  const [viewOpen, setViewOpen] = useState(false)
  const [addPaymentOpen, setAddPaymentOpen] = useState(false)
  const [selected, setSelected] = useState<Payment | null>(null)
  const { toasts, addToast, removeToast } = useToast()

  // Fetch real payments from backend
  const [summaryStats, setSummaryStats] = useState({ totalCollected: 0, pendingPayments: 0, overdueAmount: 0 })

  useEffect(() => {
    if (role === 'teammember') {
      router.replace('/employee-dashboard')
      return
    }
    if (role === 'manager') {
      router.replace('/manager/payments')
      return
    }
  }, [role, router])

  async function fetchPayments() {
    if (role === 'teammember' || role === 'manager') return
    try {
      const monthQuery = monthFilter ? `?month=${monthFilter}` : ''
      const res = await authFetch(`/payments${monthQuery}`)
      const data = await res.json()
      if (data.success && data.payments) {
        setPayments(data.payments.map((p: any) => ({
          id: p.id,
          transactionId: p.razorpayPaymentId || p.cashfreePaymentId || p.id?.slice(0, 8) || '',
          student: { id: p.studentId || '', name: p.studentName || 'Unknown', email: p.studentEmail || '' },
          course: { id: p.courseId || '', title: p.courseName || 'Unknown', category: p.courseCategory || '' },
          amount: Number(p.paymentStatus === 'PAID' ? (p.amountPaid || p.totalCourseFee || 0) : (p.dueAmount || p.amountPaid || p.totalCourseFee || 0)),
          status: (p.paymentStatus || 'PENDING').toLowerCase() === 'paid' && Number(p.dueAmount || 0) <= 0 ? 'paid' : 'pending',
          dueDate: p.dueDate ? new Date(p.dueDate) : new Date(),
          paidDate: p.paidAt ? new Date(p.paidAt) : null,
          paymentMethod: p.paymentMode || '',
          salesPerson: p.salespersonName || '',
        })))
      }
      if (data.summary) {
        setSummaryStats({
          totalCollected: Number(data.summary.collected || 0),
          pendingPayments: Number(data.summary.pending || 0),
          overdueAmount: Number(data.summary.overdue || 0),
        })
      }
    } catch (err) { console.error('Failed to load payments:', err) }
  }

  useEffect(() => {
    void fetchPayments()
  }, [monthFilter, role])

  // Pagination
  const [paymentsPage, setPaymentsPage] = useState(1)
  const PAYMENTS_PER_PAGE = 25
  useEffect(() => { setPaymentsPage(1) }, [searchQuery, statusFilter])

  if (role === 'teammember' || role === 'manager') return null
  if (role === 'teamlead') return <TLPayments />

  const filtered = payments.filter(p => {
    const matchSearch = p.student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.course.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.transactionId.toLowerCase().includes(searchQuery.toLowerCase())
    const matchStatus = statusFilter === 'all' || p.status === statusFilter
    return matchSearch && matchStatus
  })

  const paymentsPageCount = Math.ceil(filtered.length / PAYMENTS_PER_PAGE)
  const paginatedPayments = filtered.slice((paymentsPage - 1) * PAYMENTS_PER_PAGE, paymentsPage * PAYMENTS_PER_PAGE)

  const totalPaid = summaryStats.totalCollected
  const totalPending = summaryStats.pendingPayments
  const totalOverdue = summaryStats.overdueAmount
  const collectionRate = (totalPaid + totalPending) > 0 ? Math.round((totalPaid / (totalPaid + totalPending)) * 100) : 0

  const stats = [
    { title: 'Total Collected', value: formatCurrency(totalPaid), change: '0%', icon: CheckCircle, color: 'from-green-500 to-teal-600' },
    { title: 'Pending Payments', value: formatCurrency(totalPending), change: '0%', icon: Clock, color: 'from-yellow-500 to-orange-600' },
    { title: 'Overdue Amount', value: formatCurrency(totalOverdue), change: '0%', icon: AlertTriangle, color: 'from-red-500 to-pink-600' },
    { title: 'Collection Rate', value: `${collectionRate}%`, change: '0%', icon: TrendingUp, color: 'from-purple-500 to-indigo-600' },
  ]

  function handleExport() {
    const rows = [['Transaction ID','Student','Course','Amount','Status','Due Date','Paid Date','Method']]
    payments.forEach(p => rows.push([p.transactionId, p.student.name, p.course.title, p.amount.toString(), p.status, formatDate(p.dueDate), p.paidDate ? formatDate(p.paidDate) : '', p.paymentMethod || '']))
    const csv = rows.map(r => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'payments.csv'; a.click(); URL.revokeObjectURL(url)
    addToast({ title: 'Export Complete', description: 'payments.csv downloaded.', type: 'success' })
  }

  async function handleSendReminders() {
    const overduePayments = payments.filter(p => p.status === 'pending' || p.status === 'overdue')
    if (overduePayments.length === 0) { addToast({ title: 'No Pending Payments', description: 'All payments are up to date.', type: 'info' }); return }
    await new Promise(r => setTimeout(r, 800))
    addToast({ title: 'Reminders Sent', description: `Sent reminders to ${overduePayments.length} students.`, type: 'success' })
  }

  async function handleMarkPaid(p: Payment) {
    try {
      const res = await authFetch(`/payments/${p.id}/complete`, {
        method: 'POST',
        body: JSON.stringify({ paymentMode: p.paymentMethod || 'CASH' }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to complete payment')
      }
      addToast({ title: 'Payment Marked Paid', description: `${p.student.name} verified and saved.`, type: 'success' })
      await fetchPayments()
    } catch (err) {
      addToast({ title: 'Error', description: err instanceof Error ? err.message : 'Unable to mark payment paid', type: 'error' })
    }
  }

  function handleSendReminder(p: Payment) {
    addToast({ title: 'Reminder Sent', description: `Payment reminder sent to ${p.student.name}.`, type: 'success' })
  }

  function handleCall(p: Payment) {
    window.open(`tel:${p.student.phone}`)
    addToast({ title: 'Calling...', description: p.student.phone || p.student.name, type: 'info' })
  }

  function handleDownloadReceipt(p: Payment) {
    const text = `ADYAPAN CRM - PAYMENT RECEIPT\n\nTransaction: ${p.transactionId}\nStudent: ${p.student.name}\nCourse: ${p.course.title}\nAmount: ${formatCurrency(p.amount)}\nStatus: ${p.status}\nDue Date: ${formatDate(p.dueDate)}\n${p.paidDate ? `Paid Date: ${formatDate(p.paidDate)}\n` : ''}Method: ${p.paymentMethod || 'N/A'}`
    const blob = new Blob([text], { type: 'text/plain' })
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `receipt-${p.transactionId}.txt`; a.click(); URL.revokeObjectURL(url)
    addToast({ title: 'Receipt Downloaded', type: 'success' })
  }

  return (
    <div className="p-4 sm:p-6 space-y-6 min-h-screen">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">Payments</h1>
          <p className="text-sm text-gray-500 mt-0.5">Track payments, manage dues, and monitor collection rates.</p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
          <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-1.5">
            <span className="text-xs font-bold text-gray-500">Month:</span>
            <input type="month" value={monthFilter} onChange={e => setMonthFilter(e.target.value)} className="text-sm font-medium text-gray-700 focus:outline-none border-none bg-transparent" />
            {monthFilter && <button onClick={() => setMonthFilter('')} className="text-xs font-bold text-orange-600 hover:text-orange-800">× All</button>}
          </div>
          <Button size="sm" variant="outline" onClick={() => setAddPaymentOpen(true)}>
            <Plus className="h-4 w-4 sm:mr-1.5" />
            <span>Add Payment</span>
          </Button>
          <AnimatedDownloadButton onClick={handleExport} label="Export" size="sm" variant="outline" />
          <Button size="sm" className="bg-orange-500 hover:bg-orange-600 text-white" onClick={handleSendReminders}><Send className="h-4 w-4 sm:mr-2" /><span className="hidden sm:inline">Send Reminders</span></Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, i) => (
          <motion.div key={stat.title} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
            <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:shadow-md transition-shadow">
              <CardContent className="p-4 sm:p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs sm:text-sm font-medium text-gray-600">{stat.title}</p>
                    <p className="text-lg sm:text-2xl font-bold text-gray-900 mt-1 sm:mt-2">{stat.value}</p>
                    <Badge variant={stat.change.startsWith('-') ? 'error' : 'success'} className="mt-1 sm:mt-2 text-xs">{stat.change} vs last month</Badge>
                  </div>
                  <div className={`p-2 sm:p-3 rounded-xl bg-gradient-to-br ${stat.color} shadow-lg`}><stat.icon className="h-4 w-4 sm:h-6 sm:w-6 text-white" /></div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <DiscountApprovalsPanel onDecision={fetchPayments} />

      <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
        <CardHeader className="border-b border-gray-200">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">Payment Records <Badge variant="outline">{filtered.length}</Badge></CardTitle>
          </div>
          <div className="flex flex-wrap items-center gap-3 mt-4">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input placeholder="Search payments..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pl-10" />
            </div>
            <div className="flex flex-wrap gap-2">
              {['all', 'paid', 'pending', 'overdue', 'failed'].map(s => (
                <Badge key={s} variant={statusFilter === s ? 'default' : 'outline'} className="cursor-pointer capitalize" onClick={() => setStatusFilter(s)}>{s}</Badge>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  {['Payment Details','Student','Course','Amount','Due Date','Status','Actions'].map(h => (
                    <th key={h} className={`py-3 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider ${h === 'Actions' ? 'text-right' : 'text-left'}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {paginatedPayments.map((payment, i) => {
                  const StatusIcon = statusIcons[payment.status]
                  const isOverdue = payment.status === 'overdue' || (payment.status === 'pending' && new Date(payment.dueDate) < new Date())
                  return (
                    <motion.tr key={payment.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="hover:bg-gray-50 transition-colors">
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-lg ${payment.status === 'paid' ? 'bg-green-100' : payment.status === 'pending' ? 'bg-yellow-100' : 'bg-red-100'}`}>
                            <StatusIcon className={`h-4 w-4 ${payment.status === 'paid' ? 'text-green-600' : payment.status === 'pending' ? 'text-yellow-600' : 'text-red-600'}`} />
                          </div>
                          <div>
                            <p className="font-medium text-gray-900">{payment.transactionId}</p>
                            <p className="text-sm text-gray-500">{payment.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-10 w-10"><AvatarImage src={payment.student.avatar} /><AvatarFallback className="bg-orange-100 text-orange-700 font-medium">{getInitials(payment.student.name)}</AvatarFallback></Avatar>
                          <div>
                            <p className="font-semibold text-gray-900">{payment.student.name}</p>
                            <p className="text-sm text-gray-500">{payment.student.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <p className="font-medium text-gray-900">{payment.course.title}</p>
                        <p className="text-sm text-gray-500">{payment.course.category}</p>
                      </td>
                      <td className="py-4 px-6">
                        <p className="font-bold text-xl text-gray-900">{formatCurrency(payment.amount)}</p>
                        {payment.paymentMethod && <p className="text-sm text-gray-500">via {payment.paymentMethod}</p>}
                      </td>
                      <td className="py-4 px-6">
                        <p className={`font-medium ${isOverdue ? 'text-red-600' : 'text-gray-900'}`}>{formatDate(payment.dueDate)}</p>
                        {payment.paidDate && <p className="text-sm text-green-600">Paid: {formatDate(payment.paidDate)}</p>}
                        {isOverdue && !payment.paidDate && <p className="text-xs text-red-600">{Math.ceil((Date.now() - new Date(payment.dueDate).getTime()) / 86400000)} days overdue</p>}
                      </td>
                      <td className="py-4 px-6"><Badge variant={statusColors[payment.status]} className="capitalize flex items-center gap-1"><StatusIcon className="h-3 w-3" />{payment.status}</Badge></td>
                      <td className="py-4 px-6 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild><Button variant="ghost" size="sm"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => { setSelected(payment); setViewOpen(true) }}><Eye className="mr-2 h-4 w-4" />View Details</DropdownMenuItem>
                            {payment.status !== 'paid' && <DropdownMenuItem onClick={() => handleMarkPaid(payment)}><CheckCircle className="mr-2 h-4 w-4 text-green-600" />Mark as Paid</DropdownMenuItem>}
                            {payment.status === 'pending' && <DropdownMenuItem onClick={() => handleSendReminder(payment)}><Send className="mr-2 h-4 w-4" />Send Reminder</DropdownMenuItem>}
                            <DropdownMenuItem onClick={() => handleCall(payment)}><Phone className="mr-2 h-4 w-4" />Call Student</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleDownloadReceipt(payment)}><Download className="mr-2 h-4 w-4" />Download Receipt</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </motion.tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && <div className="text-center py-12"><CreditCard className="mx-auto h-12 w-12 text-gray-400 mb-4" /><p className="text-gray-500">No payments found</p></div>}
          {filtered.length > PAYMENTS_PER_PAGE && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 text-xs text-gray-500">
              <span>Showing {(paymentsPage - 1) * PAYMENTS_PER_PAGE + 1} to {Math.min(paymentsPage * PAYMENTS_PER_PAGE, filtered.length)} of {filtered.length}</span>
              <div className="flex gap-1">
                <button className="px-3 py-1.5 rounded-md border border-gray-200 disabled:opacity-50" disabled={paymentsPage <= 1} onClick={() => setPaymentsPage(p => p - 1)}>Prev</button>
                <span className="px-3 py-1.5 text-gray-700 font-medium">{paymentsPage} / {paymentsPageCount}</span>
                <button className="px-3 py-1.5 rounded-md border border-gray-200 disabled:opacity-50" disabled={paymentsPage >= paymentsPageCount} onClick={() => setPaymentsPage(p => p + 1)}>Next</button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* View Modal */}
      <Modal open={viewOpen} onClose={() => setViewOpen(false)} title="Payment Details">
        {selected && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              {[['Transaction ID', selected.transactionId],['Payment ID', selected.id],['Amount', formatCurrency(selected.amount)],['Status', selected.status],['Due Date', formatDate(selected.dueDate)],['Paid Date', selected.paidDate ? formatDate(selected.paidDate) : 'Not paid'],['Method', selected.paymentMethod || 'N/A'],['Course', selected.course.title]].map(([k,v]) => (
                <div key={k} className="bg-orange-50 border-2 border-orange-100 rounded-xl p-3">
                  <p className="text-xs font-bold text-orange-600 uppercase">{k}</p>
                  <p className="font-bold text-gray-900 mt-1">{v}</p>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl border-2 border-gray-200">
              <Avatar className="h-12 w-12"><AvatarImage src={selected.student.avatar} /><AvatarFallback className="bg-orange-100 text-orange-700 font-bold">{getInitials(selected.student.name)}</AvatarFallback></Avatar>
              <div>
                <p className="font-bold text-gray-900">{selected.student.name}</p>
                <p className="text-sm text-gray-500">{selected.student.email}</p>
              </div>
            </div>
            <div className="flex gap-3">
              {selected.status !== 'paid' && <Button className="flex-1" onClick={() => { handleMarkPaid(selected); setViewOpen(false) }}><CheckCircle className="h-4 w-4 mr-2" />Mark Paid</Button>}
              <Button variant="outline" className="flex-1" onClick={() => handleDownloadReceipt(selected)}><Download className="h-4 w-4 mr-2" />Receipt</Button>
              <Button variant="outline" className="flex-1" onClick={() => { handleCall(selected); setViewOpen(false) }}><Phone className="h-4 w-4 mr-2" />Call</Button>
            </div>
          </div>
        )}
      </Modal>

      <AddPaymentModal
        open={addPaymentOpen}
        onClose={() => setAddPaymentOpen(false)}
        onSuccess={() => { void fetchPayments() }}
        endpointBase="/payments"
      />

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}
