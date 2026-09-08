'use client'

import React, { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Banknote,
  Calendar,
  CheckCircle,
  Clock,
  Download,
  FileSpreadsheet,
  Filter,
  Mail,
  Phone,
  PlusCircle,
  Search,
  Send,
  Star,
  TrendingUp,
  Upload,
  User,
  Users,
  X,
  Eye,
  CalendarCheck,
  Link2,
  ChevronLeft,
  ChevronRight,
  Trash2,
  RefreshCw,
  MessageSquare,
  Bell,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { ToastContainer, useToast } from '@/components/ui/toast'
import { authFetch } from '@/lib/auth'
import { formatCurrency } from '@/lib/utils'

const formatDate = (date: Date | string | null | undefined): string => {
  if (!date) return ''
  const d = typeof date === 'string' ? new Date(date) : date
  if (isNaN(d.getTime())) return ''
  const day = String(d.getUTCDate()).padStart(2, '0')
  const month = String(d.getUTCMonth() + 1).padStart(2, '0')
  const year = String(d.getUTCFullYear()).slice(-2)
  return `${day}/${month}/${year}`
}

type EnrollmentPayment = {
  id: string
  amountPaid: number
  paymentMode: string
  paymentStatus: string
  paidAt: string
}

type Enrollment = {
  id: string
  date: string
  courseStartDate: string
  studentName: string
  studentEmail: string
  studentMobile: string
  courseName: string
  totalCourseFee: number
  paidAmount: number
  pendingAmount: number
  discount: number
  middleDrop?: boolean
  batch: string
  poc: string
  status: 'PAID' | 'ACTIVE' | 'REMINDER_DUE' | 'OVERDUE' | 'HOLD'
  channel: 'Online' | 'Offline' | 'Job Assistance'
  daysElapsed: number
  lastCalledAt?: string | null
  payments?: EnrollmentPayment[]
  installmentDueDate?: string | null
  installmentDaysOverdue?: number
}

type CallReminder = {
  enrollment: Enrollment
  daysElapsed: number
  type: '5th' | '7th' | '10th' | 'Hold'
  label: string
  color: string
}

export default function OperationsDashboard() {
  const [data, setData] = useState<Enrollment[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [batchFilter, setBatchFilter] = useState('ALL')
  const [statusFilters, setStatusFilters] = useState<string[]>(['ALL'])
  const [channelFilter, setChannelFilter] = useState('ALL')
  const [shortcutFilter, setShortcutFilter] = useState<'ALL' | '5th' | '7th' | '10th' | 'Hold'>('ALL')
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false)
  
  // Reminder modal state
  const [reminderOpen, setReminderOpen] = useState(false)
  const [reminderStudent, setReminderStudent] = useState<any>(null)
  const [reminderMethod, setReminderMethod] = useState<'whatsapp' | 'email' | null>(null)
  const [reminderAmount, setReminderAmount] = useState('')
  const [reminderDueDate, setReminderDueDate] = useState('')
  const [reminderSending, setReminderSending] = useState(false)

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1)
  const [rowsPerPage, setRowsPerPage] = useState(25)

  // Payment states (rendered inside View Modal)
  const [showCollectForm, setShowCollectForm] = useState(false)
  const [showInstallmentPrompt, setShowInstallmentPrompt] = useState(false)
  const [installmentDueDate, setInstallmentDueDate] = useState('')
  const [savingInstallmentDate, setSavingInstallmentDate] = useState(false)
  const [payAmount, setPayAmount] = useState('')
  const [payMode, setPayMode] = useState<'CASH' | 'UPI' | 'BANK_TRANSFER'>('CASH')
  const [payNotes, setPayNotes] = useState('')
  const [payDiscount, setPayDiscount] = useState('')
  const [submittingPayment, setSubmittingPayment] = useState(false)

  // View Details drawer modal state
  const [viewModalOpen, setViewModalOpen] = useState(false)
  const [viewEnrollment, setViewEnrollment] = useState<Enrollment | null>(null)

  // Edit enrollment state (for operations team)
  const [editMode, setEditMode] = useState(false)
  const [editForm, setEditForm] = useState({ studentName: '', studentEmail: '', studentMobile: '', courseName: '', totalCourseFee: '', paidAmount: '', discount: '', reason: 'none' as 'none' | 'middle_drop' | 'discount' | 'extended' | 'refund', extendedDate: '', extendedAmount: '', refundAmount: '', middleDropPending: '' })
  const [savingEdit, setSavingEdit] = useState(false)

  // Date Rescheduling state (Option 1)
  const [editDateMode, setEditDateMode] = useState(false)
  const [rescheduleDate, setRescheduleDate] = useState('')
  const [savingReschedule, setSavingReschedule] = useState(false)

  // Import modal state
  const [importModalOpen, setImportModalOpen] = useState(false)
  const [csvFile, setCsvFile] = useState<File | null>(null)
  const [importedRows, setImportedRows] = useState<any[]>([])
  const [importErrors, setImportErrors] = useState<string[]>([])
  const [importing, setImporting] = useState(false)

  // Payment link generation state
  const [showLinkGenForm, setShowLinkGenForm] = useState(false)
  const [linkGenAmount, setLinkGenAmount] = useState('')
  const [generatingLink, setGeneratingLink] = useState(false)
  const [generatedLink, setGeneratedLink] = useState('')
  const [linkGenStep, setLinkGenStep] = useState<'amount' | 'duedate' | 'generate'>('amount')
  const [linkInstallmentDueDate, setLinkInstallmentDueDate] = useState('')

  // Dismissed alerts tracking (manual call logging)
  const [dismissedAlerts, setDismissedAlerts] = useState<string[]>([])
  const [callDueDatePrompt, setCallDueDatePrompt] = useState<CallReminder | null>(null)
  const [callDueDate, setCallDueDate] = useState('')
  const [savingCallLog, setSavingCallLog] = useState(false)
  // Delete enrollment state (two-step confirmation)
  const [deleteTarget, setDeleteTarget] = useState<Enrollment | null>(null)
  const [deleteStep, setDeleteStep] = useState<1 | 2>(1)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [deleting, setDeleting] = useState(false)

  // Feedback state
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false)
  const [feedbackEnrollment, setFeedbackEnrollment] = useState<Enrollment | null>(null)
  const [feedbackRating, setFeedbackRating] = useState(0)
  const [feedbackHover, setFeedbackHover] = useState(0)
  const [feedbackText, setFeedbackText] = useState('')
  const [feedbackCategory, setFeedbackCategory] = useState('General')
  const [submittingFeedback, setSubmittingFeedback] = useState(false)
  const [feedbackSuccess, setFeedbackSuccess] = useState(false)
  const [feedbackMap, setFeedbackMap] = useState<Record<string, { rating: number; feedbackText: string; category: string; givenBy: string; createdAt: string }>>({})
  const [viewingFeedback, setViewingFeedback] = useState<{ rating: number; feedbackText: string; category: string; givenBy: string; createdAt: string; studentName?: string; poc?: string } | null>(null)

  const { toasts, addToast, removeToast } = useToast()

  async function fetchDashboardData() {
    setLoading(true)
    try {
      const res = await authFetch('/operations/dashboard')
      const result = await res.json()
      if (result.success && result.data) {
        setData(result.data)
        // Keep viewEnrollment in sync with fresh data so re-edits always see latest state
        setViewEnrollment(prev => {
          if (!prev) return prev
          const fresh = result.data.find((e: any) => e.id === prev.id)
          return fresh ? { ...prev, ...fresh } : prev
        })
      } else {
        addToast({ title: 'Fetch Failed', description: result.message || 'Could not load data.', type: 'error' })
      }
    } catch (err) {
      console.error(err)
      addToast({ title: 'Error', description: 'Network error loading dashboard data.', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void fetchDashboardData()
    // Load existing feedbacks
    authFetch('/feedback/by-enrollments').then(r => r.json()).then(d => {
      if (d.success && d.feedbackMap) setFeedbackMap(d.feedbackMap)
    }).catch(() => {})
  }, [])

  // Dynamic filter lists
  const uniqueBatches = useMemo(() => {
    const batches = data.map(item => item.batch)
    return Array.from(new Set(batches)).sort()
  }, [data])

  // Filtered dataset combining search, selectors, and shortcut filters
  const filteredData = useMemo(() => {
    return data.filter(item => {
      // Middle drop students show in ALL view and when MIDDLE_DROP filter is selected,
      // but hidden from other specific status filters
      const isMiddleDrop = (item as any).middleDrop === true
      if (isMiddleDrop && !statusFilters.includes('ALL') && !statusFilters.includes('MIDDLE_DROP')) return false

      // Refund students show in ALL view and when REFUND filter is selected,
      // but hidden from other specific status filters
      const isRefund = (item as any).refund === true
      if (isRefund && !statusFilters.includes('ALL') && !statusFilters.includes('REFUND')) return false

      const matchesSearch =
        item.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.studentEmail.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.studentMobile.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.courseName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.poc.toLowerCase().includes(searchQuery.toLowerCase())

      const matchesBatch = batchFilter === 'ALL' || (() => {
        if (!item.date) return false
        // item.date is "YYYY-MM-DD", batchFilter is "YYYY-MM"
        return item.date.startsWith(batchFilter)
      })()
      let matchesStatus = true
      if (!statusFilters.includes('ALL')) {
        matchesStatus = statusFilters.some(sf => {
          if (sf === 'REG_DONE') return item.paidAmount > 0 && item.pendingAmount > 0 && (!item.payments || item.payments.length <= 1) && item.channel !== 'Job Assistance'
          if (sf === '1ST_PAID') return item.paidAmount > 0 && item.pendingAmount > 0 && !!(item.payments && item.payments.length >= 2) && !(item as any).extendedDate && item.channel !== 'Job Assistance'
          if (sf === 'HALF_PAID') return item.channel === 'Job Assistance' && item.paidAmount >= item.totalCourseFee / 2 && item.pendingAmount > 0
          if (sf === 'JA_PENDING') return item.channel === 'Job Assistance' && item.paidAmount > 0 && item.paidAmount < item.totalCourseFee / 2 && item.pendingAmount > 0
          if (sf === 'EXTENDED') return (item as any).extendedDate === true
          if (sf === 'MIDDLE_DROP') return (item as any).middleDrop === true
          if (sf === 'REFUND') return (item as any).refund === true
          return item.status === sf
        })
      }
      const matchesChannel = channelFilter === 'ALL' || item.channel === channelFilter

      // Shortcut Filters (Option 4)
      let matchesShortcut = true
      if (shortcutFilter === '5th') {
        matchesShortcut = item.pendingAmount > 0 && item.daysElapsed === 5
      } else if (shortcutFilter === '7th') {
        matchesShortcut = item.pendingAmount > 0 && item.daysElapsed === 7
      } else if (shortcutFilter === '10th') {
        matchesShortcut = item.pendingAmount > 0 && item.daysElapsed === 10
      } else if (shortcutFilter === 'Hold') {
        matchesShortcut = item.pendingAmount > 0 && item.daysElapsed > 10
      }

      return matchesSearch && matchesBatch && matchesStatus && matchesChannel && matchesShortcut
    })
  }, [data, searchQuery, batchFilter, statusFilters, channelFilter, shortcutFilter])

  // Reset page to 1 on filter changes
  useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery, batchFilter, statusFilters, channelFilter, shortcutFilter])

  // Paginated dataset
  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * rowsPerPage
    return filteredData.slice(startIndex, startIndex + rowsPerPage)
  }, [filteredData, currentPage, rowsPerPage])

  const totalPages = Math.ceil(filteredData.length / rowsPerPage) || 1

  // Aggregate pending call alerts for the banner
  const callReminders = useMemo((): CallReminder[] => {
    const alerts: CallReminder[] = []
    const now = new Date()

    data.forEach(item => {
      // Auto-remove when paid, or manual-remove when dismissed
      if (item.pendingAmount <= 0 || dismissedAlerts.includes(item.id)) return

      // Permanent check: if they were contacted today, hide the reminder alert from UI
      if (item.lastCalledAt) {
        const lastCalled = new Date(item.lastCalledAt)
        const isToday =
          lastCalled.getDate() === now.getDate() &&
          lastCalled.getMonth() === now.getMonth() &&
          lastCalled.getFullYear() === now.getFullYear()
        if (isToday) return
      }

      const daysElapsed = item.daysElapsed

      if (daysElapsed === 5) {
        alerts.push({
          enrollment: item,
          daysElapsed,
          type: '5th',
          label: '5th Day Call: First Reminder due',
          color: 'bg-blue-50 text-blue-700 border-blue-200',
        })
      } else if (daysElapsed === 7) {
        alerts.push({
          enrollment: item,
          daysElapsed,
          type: '7th',
          label: '7th Day Call: Balance payment due',
          color: 'bg-amber-50 text-amber-700 border-amber-200',
        })
      } else if (daysElapsed === 10) {
        alerts.push({
          enrollment: item,
          daysElapsed,
          type: '10th',
          label: '10th Day Call: Extended warning',
          color: 'bg-orange-50 text-orange-700 border-orange-200',
        })
      } else if (daysElapsed > 10) {
        alerts.push({
          enrollment: item,
          daysElapsed,
          type: 'Hold',
          label: `Hold: Payment overdue by ${daysElapsed} days`,
          color: 'bg-red-50 text-red-700 border-red-200',
        })
      }
    })
    return alerts
  }, [data, dismissedAlerts])

  // Aggregated metrics counts
  const metrics = useMemo(() => {
    const totalSalesCount = filteredData.length
    const totalCollected = filteredData.reduce((sum, item) => sum + item.paidAmount, 0)
    // Only count pending for non-middle-drop students (middle drop = lost, not collectible)
    const totalPending = filteredData.reduce((sum, item) => (item as any).middleDrop ? sum : sum + item.pendingAmount, 0)
    const totalLost = filteredData.reduce((sum, item) => (item as any).middleDrop ? sum + item.pendingAmount : sum, 0)
    const holdAccountsCount = filteredData.filter(item => item.status === 'HOLD').length

    // Active counts for shortcut filter counts
    const count5th = filteredData.filter(item => item.pendingAmount > 0 && item.daysElapsed === 5).length
    const count7th = filteredData.filter(item => item.pendingAmount > 0 && item.daysElapsed === 7).length
    const count10th = filteredData.filter(item => item.pendingAmount > 0 && item.daysElapsed === 10).length
    const countHold = filteredData.filter(item => item.pendingAmount > 0 && item.daysElapsed > 10).length

    return {
      totalSalesCount,
      totalCollected,
      totalPending,
      totalLost,
      holdAccountsCount,
      count5th,
      count7th,
      count10th,
      countHold,
    }
  }, [filteredData])

  // Export as CSV
  function handleExport() {
    const headers = [
      'S.NO',
      'ENROLLMENT DATE',
      'NAME',
      'MAIL ID',
      'PHONE NO',
      'COURSE DETAILS',
      'TOTAL AMOUNT',
      'PRE REGISTRATION (PAID)',
      'POST REGISTRATION (DUE)',
      'BATCH',
      'POC',
      'STATUS',
      'CHANNEL',
    ]
    const rows = filteredData.map((item, idx) => [
      idx + 1,
      item.date,
      item.studentName,
      item.studentEmail,
      item.studentMobile,
      item.courseName,
      item.totalCourseFee,
      item.paidAmount,
      item.pendingAmount,
      item.batch,
      item.poc,
      item.status,
      item.channel,
    ])

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map(e => e.map(val => `"${val}"`).join(','))].join('\n')

    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    link.setAttribute('download', `operations_sales_report_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    addToast({ title: 'Export Successful', description: 'Operations report downloaded.', type: 'success' })
  }

  // Submit Collect Payment (Option 1 and 2 inside Modal)
  async function handlePaymentSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!viewEnrollment) return
    const amount = Number(payAmount)
    const discount = Number(payDiscount) || 0
    if (isNaN(amount) || amount <= 0) {
      addToast({ title: 'Invalid Amount', description: 'Please enter a valid payment amount.', type: 'error' })
      return
    }
    if ((amount + discount) > viewEnrollment.pendingAmount) {
      addToast({ title: 'Amount Exceeded', description: 'Payment + discount cannot exceed the pending due amount.', type: 'error' })
      return
    }

    setSubmittingPayment(true)
    try {
      const res = await authFetch('/operations/payments/collect', {
        method: 'POST',
        body: JSON.stringify({
          enrollmentId: viewEnrollment.id,
          amountPaid: amount,
          paymentMode: payMode,
          notes: payNotes,
          discount: discount,
        }),
      })
      const result = await res.json()
      if (result.success) {
        addToast({ title: 'Payment Recorded', description: `Payment of ₹${amount.toLocaleString()}${discount > 0 ? ` with ₹${discount.toLocaleString()} discount` : ''} logged successfully.`, type: 'success' })

        // Append payment to list in View Details Modal to update UI dynamically
        const newPayment: EnrollmentPayment = {
          id: result.payment?.id || 'pay_' + Math.random().toString(36).substr(2, 9),
          amountPaid: amount,
          paymentMode: payMode,
          paymentStatus: 'PAID',
          paidAt: new Date().toISOString().slice(0, 10),
        }

        const updatedPayments = viewEnrollment.payments ? [newPayment, ...viewEnrollment.payments] : [newPayment]
        const remainingDues = Math.max(viewEnrollment.pendingAmount - amount - discount, 0)

        setViewEnrollment({
          ...viewEnrollment,
          paidAmount: viewEnrollment.paidAmount + amount,
          pendingAmount: remainingDues,
          discount: (viewEnrollment.discount || 0) + discount,
          status: remainingDues === 0 ? 'PAID' : viewEnrollment.status,
          payments: updatedPayments,
        })

        setShowCollectForm(false)
        setPayAmount('')
        setPayNotes('')
        setPayDiscount('')

        // If still has pending amount, ask for next installment date
        if (remainingDues > 0) {
          setInstallmentDueDate('')
          setShowInstallmentPrompt(true)
        }

        void fetchDashboardData()
      } else {
        addToast({ title: 'Payment Failed', description: result.message || 'Failed to record payment.', type: 'error' })
      }
    } catch (err) {
      console.error(err)
      addToast({ title: 'Error', description: 'Network error submitting payment.', type: 'error' })
    } finally {
      setSubmittingPayment(false)
    }
  }

  // Save next installment due date
  async function handleSaveInstallmentDate() {
    if (!viewEnrollment || !installmentDueDate) return
    setSavingInstallmentDate(true)
    try {
      const res = await authFetch('/operations/set-installment-date', {
        method: 'POST',
        body: JSON.stringify({ enrollmentId: viewEnrollment.id, installmentDueDate }),
      })
      const data = await res.json()
      if (data.success) {
        addToast({ title: '2nd Installment Date Set', description: `Reminder will trigger on ${new Date(installmentDueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`, type: 'success' })
        void fetchDashboardData()
      } else {
        addToast({ title: 'Failed', description: data.message || 'Could not save due date.', type: 'error' })
      }
    } catch (e) {
      console.error(e)
      addToast({ title: 'Error', description: 'Network error saving due date.', type: 'error' })
    } finally {
      setSavingInstallmentDate(false)
      setShowInstallmentPrompt(false)
    }
  }

  // Submit Reschedule (Option 1)
  async function handleRescheduleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!viewEnrollment || !rescheduleDate) return
    setSavingReschedule(true)
    try {
      const res = await authFetch('/operations/reschedule', {
        method: 'POST',
        body: JSON.stringify({
          enrollmentId: viewEnrollment.id,
          courseStartDate: rescheduleDate,
        })
      })
      const result = await res.json()
      if (result.success) {
        addToast({ title: 'Rescheduled', description: 'Student batch start date has been updated.', type: 'success' })
        setViewEnrollment({
          ...viewEnrollment,
          courseStartDate: rescheduleDate,
        })
        setEditDateMode(false)
        void fetchDashboardData()
      } else {
        addToast({ title: 'Reschedule Failed', description: result.message || 'Could not update start date.', type: 'error' })
      }
    } catch (err) {
      console.error(err)
      addToast({ title: 'Error', description: 'Network error updating batch start date.', type: 'error' })
    } finally {
      setSavingReschedule(false)
    }
  }

  async function handleGeneratePaymentLink(e: React.FormEvent) {
    e.preventDefault()
    if (!viewEnrollment) return
    const amount = Number(linkGenAmount)
    if (isNaN(amount) || amount <= 0) {
      addToast({ title: 'Invalid Amount', description: 'Please enter a valid amount.', type: 'error' })
      return
    }
    if (amount > viewEnrollment.pendingAmount) {
      addToast({ title: 'Amount Exceeded', description: 'Payment link amount cannot exceed the pending due amount.', type: 'error' })
      return
    }

    // If there's already been a partial payment AND this link doesn't cover full pending,
    // ask for next installment due date first
    const remainingAfterThisLink = viewEnrollment.pendingAmount - amount
    if (viewEnrollment.paidAmount > 0 && remainingAfterThisLink > 0 && linkGenStep === 'amount') {
      setLinkGenStep('duedate')
      return
    }
    // Proceed to generate the link
    setGeneratingLink(true)
    setGeneratedLink('')
    try {
      // If due date was set, save it first
      if (linkInstallmentDueDate) {
        await authFetch('/operations/set-installment-date', {
          method: 'POST',
          body: JSON.stringify({ enrollmentId: viewEnrollment.id, installmentDueDate: linkInstallmentDueDate }),
        })
      }

      const res = await authFetch('/operations/generate-payment-link', {
        method: 'POST',
        body: JSON.stringify({
          enrollmentId: viewEnrollment.id,
          amount,
          paymentBaseUrl: window.location.origin,
        }),
      })
      const result = await res.json()
      if (result.success && result.paymentLink) {
        setGeneratedLink(result.paymentLink)
        setLinkGenStep('generate')
        addToast({ title: 'Payment Link Generated', description: 'Copy or share the link with the student.', type: 'success' })
      } else {
        addToast({ title: 'Generation Failed', description: result.message || 'Could not generate payment link.', type: 'error' })
      }
    } catch (err) {
      console.error(err)
      addToast({ title: 'Error', description: 'Network error generating payment link.', type: 'error' })
    } finally {
      setGeneratingLink(false)
    }
  }

  async function handleCopyLink() {
    if (!generatedLink) return
    await navigator.clipboard.writeText(generatedLink)
    addToast({ title: 'Link Copied', description: 'Copied to clipboard.', type: 'success' })
  }

  function handleWhatsappShare() {
    if (!generatedLink || !viewEnrollment) return
    const message = [
      `Hi ${viewEnrollment.studentName},`,
      `Adyapan payment link for course fee:`,
      generatedLink,
    ].join('\n')
    let phone = viewEnrollment.studentMobile.trim().replace(/\D/g, '')
    if (phone.length === 10) {
      phone = '91' + phone
    }
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, '_blank')
  }

  async function handleDeleteEnrollment() {
    if (!deleteTarget || deleteConfirmText !== 'DELETE') return
    setDeleting(true)
    try {
      const res = await authFetch(`/operations/enrollments/${deleteTarget.id}`, { method: 'DELETE' })
      const result = await res.json()
      if (!res.ok) throw new Error(result.message || 'Delete failed')
      addToast({ title: 'Deleted', description: `Enrollment for ${deleteTarget.studentName} has been removed.`, type: 'success' })
      setData(prev => prev.filter(e => e.id !== deleteTarget.id))
      setDeleteTarget(null)
      setDeleteStep(1)
      setDeleteConfirmText('')
    } catch (err) {
      addToast({ title: 'Error', description: err instanceof Error ? err.message : 'Delete failed', type: 'error' })
    } finally {
      setDeleting(false)
    }
  }

  // Handle local CSV reading & parsing
  function handleCsvFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setCsvFile(file)
    setImportErrors([])

    const reader = new FileReader()
    reader.onload = event => {
      try {
        const text = event.target?.result as string
        if (!text) return

        const lines = text.split(/\r?\n/)
        if (lines.length < 2) {
          setImportErrors(['CSV file has no data rows.'])
          return
        }

        const rawHeaders = lines[0].split(',').map(h => h.trim().replace(/^["']|["']$/g, ''))
        const rowsParsed: any[] = []

        // Helper to normalize header keys to match expected outputs
        const findValue = (rowData: Record<string, string>, keys: string[]) => {
          for (const key of Object.keys(rowData)) {
            const cleanKey = key.toUpperCase().replace(/[^A-Z0-9]/g, '')
            if (keys.includes(cleanKey)) return rowData[key]
          }
          return ''
        }

        for (let i = 1; i < lines.length; i++) {
          const line = lines[i].trim()
          if (!line) continue

          const splitValues = line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/)

          const rowData: Record<string, string> = {}
          rawHeaders.forEach((header, idx) => {
            const rawVal = splitValues[idx] || ''
            rowData[header] = rawVal.replace(/^["']|["']$/g, '').trim()
          })

          const parseNumeric = (val: string) => {
            if (!val) return '0'
            let str = val.trim()
            if (str.includes('-')) {
              const parts = str.split('-')
              str = parts[parts.length - 1].trim()
            }
            let multiplier = 1
            if (/k/i.test(str)) {
              multiplier = 1000
              str = str.replace(/k/gi, '')
            }
            const cleaned = str.replace(/[^\d.]/g, '')
            const num = Number(cleaned)
            return isNaN(num) ? '0' : String(num * multiplier)
          }

          const rawTotal = findValue(rowData, ['TOTALAMOUNT', 'TOTALCOURSEFEE', 'TOTAL'])
          const rawPaid = findValue(rowData, ['PREREGISTRATION', 'PAIDAMOUNT', 'PAID'])
          const rawPending = findValue(rowData, ['POSTREGISTRATIONDUE', 'PENDINGAMOUNT', 'PENDING'])

          // Populate standard alias fields to ensure preview matches and backend gets standardized names
          const normalizedRow = {
            ...rowData,
            'DATE': findValue(rowData, ['DATE']),
            'NAME': findValue(rowData, ['NAME', 'STUDENTNAME']),
            'MAIL ID': findValue(rowData, ['MAILID', 'EMAIL', 'MAIL']),
            'PHONE NO': findValue(rowData, ['PHONENO', 'PHONE', 'MOBILENO', 'MOBILE']),
            'COURSE DETAILS': findValue(rowData, ['COURSEDETAILS', 'COURSENAME', 'COURSE']),
            'TOTAL AMOUNT': parseNumeric(rawTotal),
            'PRE REGISTRATION': parseNumeric(rawPaid),
            'POST REGISTRATION (DUE)': parseNumeric(rawPending),
            'POC': findValue(rowData, ['POC']),
          }

          rowsParsed.push(normalizedRow)
        }

        setImportedRows(rowsParsed)
      } catch (err) {
        setImportErrors([`Failed to parse CSV file: ${(err as Error).message}`])
      }
    }
    reader.readAsText(file)
  }

  // Trigger Import Upload
  async function executeImport() {
    if (importedRows.length === 0) return
    setImporting(true)
    try {
      const res = await authFetch('/operations/import-sales', {
        method: 'POST',
        body: JSON.stringify({ rows: importedRows }),
      })
      const result = await res.json()
      if (result.success) {
        addToast({
          title: 'Import Complete',
          description: `Successfully imported ${result.importedCount} sales records.`,
          type: 'success',
        })
        if (result.errors && result.errors.length > 0) {
          setImportErrors(result.errors)
        } else {
          setImportModalOpen(false)
          setCsvFile(null)
          setImportedRows([])
        }
        void fetchDashboardData()
      } else {
        addToast({ title: 'Import Failed', description: result.message || 'Error occurred during import.', type: 'error' })
      }
    } catch (err) {
      console.error(err)
      addToast({ title: 'Error', description: 'Network error uploading sales data.', type: 'error' })
    } finally {
      setImporting(false)
    }
  }

  // Submit Feedback via backend REST API (no Supabase — works even if quota exceeded)
  async function handleSubmitFeedback() {
    if (!feedbackEnrollment || feedbackRating === 0) return
    setSubmittingFeedback(true)
    try {
      const res = await authFetch('/feedback', {
        method: 'POST',
        body: JSON.stringify({
          enrollmentId: feedbackEnrollment.id,
          studentName: feedbackEnrollment.studentName,
          studentMobile: feedbackEnrollment.studentMobile,
          courseName: feedbackEnrollment.courseName,
          pocName: feedbackEnrollment.poc,
          pocEmail: '',
          rating: feedbackRating,
          feedbackText: feedbackText.trim(),
          category: feedbackCategory,
          givenBy: 'Operations Team',
          givenByEmail: '',
        }),
      })
      const result = await res.json()
      if (!result.success) throw new Error(result.message || 'Failed')

      setFeedbackSuccess(true)
      addToast({
        title: '⭐ Feedback Submitted!',
        description: `${feedbackRating}-star feedback sent for ${feedbackEnrollment.studentName}. POC "${feedbackEnrollment.poc}" will be notified.`,
        type: 'success',
      })
      // Update local feedbackMap so button shows "Reviewed" immediately
      setFeedbackMap(prev => ({ ...prev, [feedbackEnrollment.id]: { rating: feedbackRating, feedbackText: feedbackText.trim(), category: feedbackCategory, givenBy: 'Operations Team', createdAt: new Date().toISOString() } }))
      setTimeout(() => {
        setFeedbackModalOpen(false)
        setFeedbackSuccess(false)
        setFeedbackRating(0)
        setFeedbackText('')
        setFeedbackCategory('General')
        setFeedbackEnrollment(null)
      }, 1800)
    } catch (e: any) {
      addToast({ title: 'Feedback Failed', description: e.message || 'Could not submit feedback.', type: 'error' })
    } finally {
      setSubmittingFeedback(false)
    }
  }

  // Log physical call — first ask for due date
  async function handleCallCompleted(reminder: CallReminder) {
    setCallDueDatePrompt(reminder)
    setCallDueDate('')
  }

  // Confirm call log with due date
  async function handleConfirmCallLog() {
    if (!callDueDatePrompt || !callDueDate) return
    setSavingCallLog(true)
    setDismissedAlerts(prev => [...prev, callDueDatePrompt.enrollment.id])
    try {
      // Log the call
      const res = await authFetch('/operations/call-log', {
        method: 'POST',
        body: JSON.stringify({ enrollmentId: callDueDatePrompt.enrollment.id }),
      })
      const result = await res.json()

      // Save the due date for reminder
      if (result.success) {
        await authFetch('/operations/set-installment-date', {
          method: 'POST',
          body: JSON.stringify({ enrollmentId: callDueDatePrompt.enrollment.id, installmentDueDate: callDueDate }),
        })
        addToast({
          title: 'Call Logged & Due Date Set',
          description: `Reminder set for ${new Date(callDueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`,
          type: 'success',
        })
        void fetchDashboardData()
      } else {
        addToast({ title: 'Logging Failed', description: result.message || 'Could not log call to DB.', type: 'error' })
      }
    } catch (err) {
      console.error(err)
      addToast({ title: 'Error', description: 'Connection error while saving.', type: 'error' })
    } finally {
      setSavingCallLog(false)
      setCallDueDatePrompt(null)
    }
  }

  return (
    <div className="p-4 sm:p-5 space-y-5 min-h-screen">
      <ToastContainer toasts={toasts} onClose={removeToast} />

      {/* ═══ VIEW EXISTING FEEDBACK MODAL ═══ */}
      {viewingFeedback && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setViewingFeedback(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-gray-900">Feedback Submitted</h3>
              <button onClick={() => setViewingFeedback(null)} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>
            {viewingFeedback.studentName && <p className="text-sm font-semibold text-gray-900 mb-1">{viewingFeedback.studentName}</p>}
            {viewingFeedback.poc && <p className="text-xs text-gray-500 mb-3">POC: {viewingFeedback.poc}</p>}
            <div className="flex items-center gap-1 mb-3">
              {[1,2,3,4,5].map(s => (
                <Star key={s} className={`w-6 h-6 ${s <= viewingFeedback.rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-200'}`} />
              ))}
              <span className="ml-2 text-sm font-bold text-gray-700">{viewingFeedback.rating}/5</span>
            </div>
            <div className="bg-gray-50 rounded-xl p-3 space-y-2">
              <div className="flex justify-between text-xs"><span className="text-gray-500">Category</span><span className="font-medium">{viewingFeedback.category}</span></div>
              {viewingFeedback.feedbackText && <div><p className="text-xs text-gray-500 mb-1">Comments</p><p className="text-sm text-gray-700 italic">"{viewingFeedback.feedbackText}"</p></div>}
              <div className="flex justify-between text-xs"><span className="text-gray-500">Given by</span><span className="font-medium">{viewingFeedback.givenBy || 'Operations Team'}</span></div>
              {viewingFeedback.createdAt && <div className="flex justify-between text-xs"><span className="text-gray-500">Date</span><span className="font-medium">{new Date(viewingFeedback.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span></div>}
            </div>
          </div>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-gray-900 tracking-tight">Operations Dashboard</h1>
          <p className="text-xs text-gray-500 mt-0.5">Manage post-sales conversions, record payments, and process batch operations.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => void fetchDashboardData()} disabled={loading} className="border border-gray-200 text-gray-700 hover:bg-gray-50 bg-white font-bold h-8 px-3 rounded-xl shadow-xs transition-all duration-150 text-xs">
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
          <Button variant="default" onClick={() => setImportModalOpen(true)} className="bg-orange-600 hover:bg-orange-700 text-white font-bold h-8 px-4 rounded-xl shadow-sm transition-all duration-150 text-xs">
            <Upload className="mr-1.5 h-3.5 w-3.5" /> Import Sales CSV
          </Button>
          <Button variant="outline" onClick={handleExport} className="border border-gray-200 text-gray-700 hover:bg-gray-50 hover:text-gray-900 hover:border-gray-300 bg-white font-bold h-8 px-4 rounded-xl shadow-xs transition-all duration-150 text-xs">
            <Download className="mr-1.5 h-3.5 w-3.5" /> Export Report
          </Button>
        </div>
      </div>

      {/* Physical Calls Reminder Alerts Banner */}
      {callReminders.length > 0 && (
        <Card className="border border-orange-200 bg-orange-50/20 shadow-sm rounded-xl">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2.5">
              <AlertTriangle className="h-4 w-4 text-orange-500 animate-pulse" />
              <h2 className="text-xs font-bold text-gray-900">Pending Physical Dues Call Reminders ({callReminders.length})</h2>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-40 overflow-y-auto pr-1">
              {callReminders.map((reminder, idx) => (
                <div key={idx} className={`p-2.5 rounded-xl border flex flex-col justify-between gap-2 shadow-xs ${reminder.color}`}>
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-[9px] uppercase tracking-wider">{reminder.type} Day Alert</span>
                      <span className="text-[9px] opacity-75 font-semibold">Dues: {formatCurrency(reminder.enrollment.pendingAmount)}</span>
                    </div>
                    <p className="font-bold text-xs mt-0.5 text-gray-900">{reminder.enrollment.studentName}</p>
                    <div className="flex items-center gap-1 text-[10px] text-gray-500 mt-0.5 font-medium">
                      <Phone className="h-2.5 w-2.5" />
                      <span>{reminder.enrollment.studentMobile}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-0.5">
                    <span className="text-[9px] italic font-medium opacity-85 truncate max-w-[130px]">{reminder.label}</span>
                    <Button
                      size="sm"
                      onClick={() => handleCallCompleted(reminder)}
                      className="bg-white border text-gray-800 hover:bg-gray-100 rounded-md text-[9px] font-bold px-1.5 py-0.5 h-6"
                    >
                      Logged Call
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Metrics Cards - Minimized Layout */}
      {/* Month Picker Banner */}
      <div className="flex items-center gap-3 bg-white border border-gray-200 rounded-xl px-4 py-2.5 shadow-xs">
        <CalendarCheck className="h-4 w-4 text-orange-500 flex-shrink-0" />
        <span className="text-xs font-bold text-gray-600">Filter by Month:</span>
        <input
          type="month"
          value={batchFilter === 'ALL' ? '' : batchFilter}
          onChange={e => setBatchFilter(e.target.value || 'ALL')}
          className="border border-gray-200 rounded-lg px-3 py-1 text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-orange-400 bg-gray-50"
        />
        {batchFilter !== 'ALL' && (
          <>
            <span className="text-xs text-gray-500">Showing {filteredData.length} enrollments</span>
            <button
              onClick={() => setBatchFilter('ALL')}
              className="text-xs font-bold text-orange-600 hover:text-orange-800 border border-orange-200 rounded-lg px-2 py-1 hover:bg-orange-50 transition-colors"
            >
              Clear → Show All
            </button>
          </>
        )}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="border border-gray-150 bg-white shadow-xs">
          <CardContent className="p-3.5 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Total Post-Sales</p>
              <p className="text-lg font-black text-gray-800 mt-0.5">{loading ? '...' : metrics.totalSalesCount}</p>
              <Badge variant="secondary" className="mt-1 text-[9px] bg-blue-50 text-blue-600 border border-blue-100 py-0 px-1 font-bold">Conversions</Badge>
            </div>
            <div className="p-2.5 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 shadow-xs"><Users className="h-4 w-4 text-white" /></div>
          </CardContent>
        </Card>

        <Card className="border border-gray-150 bg-white shadow-xs">
          <CardContent className="p-3.5 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Revenue Collected</p>
              <p className="text-lg font-black text-gray-800 mt-0.5">{loading ? '...' : formatCurrency(metrics.totalCollected)}</p>
              <Badge variant="secondary" className="mt-1 text-[9px] bg-green-50 text-green-600 border border-green-100 py-0 px-1 font-bold">Received</Badge>
            </div>
            <div className="p-2.5 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 shadow-xs"><TrendingUp className="h-4 w-4 text-white" /></div>
          </CardContent>
        </Card>

        <Card className="border border-gray-150 bg-white shadow-xs">
          <CardContent className="p-3.5 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Outstanding Dues</p>
              <p className="text-lg font-black text-gray-800 mt-0.5">{loading ? '...' : formatCurrency(metrics.totalPending)}</p>
              <Badge variant="secondary" className="mt-1 text-[9px] bg-amber-50 text-amber-600 border border-amber-100 py-0 px-1 font-bold">Receivables</Badge>
            </div>
            <div className="p-2.5 rounded-lg bg-gradient-to-br from-orange-500 to-red-500 shadow-xs"><Banknote className="h-4 w-4 text-white" /></div>
          </CardContent>
        </Card>

        <Card className="border border-gray-150 bg-white shadow-xs">
          <CardContent className="p-3.5 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Accounts on Hold</p>
              <p className="text-lg font-black text-red-600 mt-0.5">{loading ? '...' : metrics.holdAccountsCount}</p>
              <Badge variant="secondary" className="mt-1 text-[9px] bg-red-50 text-red-600 border border-red-100 py-0 px-1 font-bold">Overdue &gt;10d</Badge>
            </div>
            <div className="p-2.5 rounded-lg bg-gradient-to-br from-red-500 to-rose-600 shadow-xs"><AlertTriangle className="h-4 w-4 text-white" /></div>
          </CardContent>
        </Card>
      </div>

      {/* Call Reminder Quick Filters Shortcuts Bar */}
      <div className="flex flex-wrap items-center gap-1.5 bg-orange-50/20 p-2 rounded-xl border border-orange-100">
        <span className="text-[10px] font-black text-orange-600 uppercase tracking-wider px-2">Reminders:</span>
        <button
          onClick={() => setShortcutFilter('ALL')}
          className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${shortcutFilter === 'ALL'
              ? 'bg-orange-500 text-white shadow-xs'
              : 'bg-white hover:bg-gray-100 text-gray-600 border border-gray-200'
            }`}
        >
          All Converted ({metrics.totalSalesCount})
        </button>
        <button
          onClick={() => setShortcutFilter('5th')}
          className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${shortcutFilter === '5th'
              ? 'bg-blue-500 text-white shadow-xs'
              : 'bg-white hover:bg-blue-50 text-blue-600 border border-blue-200'
            }`}
        >
          <Clock className="h-3 w-3" /> Needs 5th Day Call ({metrics.count5th})
        </button>
        <button
          onClick={() => setShortcutFilter('7th')}
          className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${shortcutFilter === '7th'
              ? 'bg-amber-500 text-white shadow-xs'
              : 'bg-white hover:bg-amber-50 text-amber-600 border border-amber-200'
            }`}
        >
          <AlertCircle className="h-3 w-3" /> Needs 7th Day Call ({metrics.count7th})
        </button>
        <button
          onClick={() => setShortcutFilter('10th')}
          className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${shortcutFilter === '10th'
              ? 'bg-orange-500 text-white shadow-xs'
              : 'bg-white hover:bg-orange-50 text-orange-600 border border-orange-200'
            }`}
        >
          <AlertTriangle className="h-3 w-3" /> Needs 10th Day Call ({metrics.count10th})
        </button>
        <button
          onClick={() => setShortcutFilter('Hold')}
          className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${shortcutFilter === 'Hold'
              ? 'bg-red-500 text-white shadow-xs'
              : 'bg-white hover:bg-red-50 text-red-600 border border-red-200'
            }`}
        >
          <AlertTriangle className="h-3 w-3" /> Overdue on Hold ({metrics.countHold})
        </button>
      </div>

      {/* Filters Section - Minimized */}
      <Card className="border border-gray-150 bg-white shadow-xs">
        <CardContent className="p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1 min-w-[240px]">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
              <Input
                placeholder="Search student, course, POC..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 h-8 border border-gray-200 rounded-lg text-xs bg-gray-50/50 focus:ring-orange-500 focus:border-orange-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Batch Filter — Month Calendar Picker */}
            <div className="flex items-center gap-1 bg-gray-50 border border-gray-200 rounded-lg px-2 py-1 h-8">
              <span className="text-[10px] font-bold text-gray-400">Month:</span>
              <input
                type="month"
                value={batchFilter === 'ALL' ? '' : batchFilter}
                onChange={e => setBatchFilter(e.target.value || 'ALL')}
                className="bg-transparent text-[11px] font-bold text-gray-700 focus:outline-none border-none cursor-pointer"
              />
              {batchFilter !== 'ALL' && (
                <button
                  onClick={() => setBatchFilter('ALL')}
                  className="text-gray-400 hover:text-gray-600 ml-1"
                  title="Clear filter"
                >
                  ×
                </button>
              )}
            </div>

            {/* Status Filter (Multi-select) */}
            <div className="relative">
              <button
                onClick={() => setStatusDropdownOpen(!statusDropdownOpen)}
                className="flex items-center gap-1 bg-gray-50 border border-gray-200 rounded-lg px-2 py-1 h-8 cursor-pointer hover:bg-gray-100"
              >
                <span className="text-[10px] font-bold text-gray-400">Status:</span>
                <span className="text-[11px] font-bold text-gray-700 max-w-[150px] truncate">
                  {statusFilters.includes('ALL') ? 'All Status' : statusFilters.length === 1 ? statusFilters[0].replace('_', ' ') : `${statusFilters.length} selected`}
                </span>
                <svg className="w-3 h-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
              </button>
              {statusDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setStatusDropdownOpen(false)} />
                  <div className="absolute top-9 left-0 z-50 bg-white border border-gray-200 rounded-xl shadow-xl p-2 min-w-[220px] space-y-0.5 max-h-[300px] overflow-y-auto">
                  {[
                    { value: 'ALL', label: 'All Status' },
                    { value: 'PAID', label: 'Full Paid' },
                    { value: 'ACTIVE', label: 'Active' },
                    { value: 'REMINDER_DUE', label: 'Reminder Due' },
                    { value: 'OVERDUE', label: 'Overdue' },
                    { value: 'HOLD', label: 'On Hold' },
                    { value: 'REG_DONE', label: 'Reg Done (1st Yet to Pay)' },
                    { value: '1ST_PAID', label: '1st Paid (2nd Yet to Pay)' },
                    { value: 'HALF_PAID', label: 'Half Paid (JA)' },
                    { value: 'JA_PENDING', label: 'JA Pending (Less than half)' },
                    { value: 'EXTENDED', label: 'Extended Date' },
                    { value: 'MIDDLE_DROP', label: 'Middle Drop' },
                    { value: 'REFUND', label: 'Refund' },
                  ].map(opt => (
                    <label key={opt.value} className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-orange-50 cursor-pointer text-xs font-medium text-gray-700">
                      <input
                        type="checkbox"
                        checked={statusFilters.includes(opt.value)}
                        onChange={() => {
                          if (opt.value === 'ALL') {
                            setStatusFilters(['ALL'])
                          } else {
                            setStatusFilters(prev => {
                              const withoutAll = prev.filter(f => f !== 'ALL')
                              if (withoutAll.includes(opt.value)) {
                                const next = withoutAll.filter(f => f !== opt.value)
                                return next.length === 0 ? ['ALL'] : next
                              }
                              return [...withoutAll, opt.value]
                            })
                          }
                        }}
                        className="w-3.5 h-3.5 rounded border-gray-300 text-orange-500 focus:ring-orange-400"
                      />
                      {opt.label}
                    </label>
                  ))}
                  <div className="border-t pt-1.5 mt-1.5">
                    <button onClick={() => { setStatusFilters(['ALL']); setStatusDropdownOpen(false) }} className="w-full text-center text-[10px] font-bold text-orange-500 hover:text-orange-600 py-1">
                      Clear All
                    </button>
                  </div>
                </div>
                </>
              )}
            </div>

            {/* Channel Filter — 4 buttons */}
            <div className="flex items-center gap-1 bg-gray-50 border border-gray-200 rounded-lg px-1 py-0.5 h-8">
              {[{ label: 'All', value: 'ALL' }, { label: 'Online', value: 'Online' }, { label: 'Offline', value: 'Offline' }, { label: 'Job Assistance', value: 'Job Assistance' }].map(opt => (
                <button
                  key={opt.value}
                  onClick={() => setChannelFilter(opt.value)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${channelFilter === opt.value ? 'bg-orange-500 text-white shadow-sm' : 'text-gray-600 hover:bg-gray-100'}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Channel Summary Bar */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-white border border-gray-200 rounded-xl p-4 text-center">
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Total Course Amount</p>
          <p className="text-xl font-bold text-gray-900 mt-1">₹{filteredData.reduce((s, item) => s + (item.totalCourseFee - (item.discount || 0)), 0).toLocaleString('en-IN')}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4 text-center">
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Total Discount</p>
          <p className="text-xl font-bold text-orange-500 mt-1">₹{filteredData.reduce((s, item) => s + (item.discount || 0), 0).toLocaleString('en-IN')}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4 text-center">
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Total Paid</p>
          <p className="text-xl font-bold text-emerald-600 mt-1">₹{filteredData.reduce((s, item) => s + item.paidAmount, 0).toLocaleString('en-IN')}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4 text-center">
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">
            {statusFilters.includes('REFUND') && !statusFilters.includes('ALL') ? 'Refunded Amount' : statusFilters.includes('MIDDLE_DROP') && !statusFilters.includes('ALL') ? 'Lost Amount' : statusFilters.includes('EXTENDED') && !statusFilters.includes('ALL') ? 'Ext Amount (Yet to Pay)' : 'Yet to Pay'}
          </p>
          <p className={`text-xl font-bold mt-1 ${(statusFilters.includes('MIDDLE_DROP') || statusFilters.includes('REFUND')) && !statusFilters.includes('ALL') ? 'text-red-800' : 'text-red-600'}`}>
            ₹{statusFilters.includes('REFUND') && !statusFilters.includes('ALL')
              ? filteredData.reduce((s, item) => s + ((item as any).refundAmount || 0), 0).toLocaleString('en-IN')
              : statusFilters.includes('MIDDLE_DROP') && !statusFilters.includes('ALL')
              ? filteredData.reduce((s, item) => s + item.pendingAmount, 0).toLocaleString('en-IN')
              : statusFilters.includes('EXTENDED') && !statusFilters.includes('ALL')
              ? filteredData.reduce((s, item) => s + ((item as any).extendedAmount || item.pendingAmount), 0).toLocaleString('en-IN')
              : filteredData.filter(item => !(item as any).middleDrop && !(item as any).refund).reduce((s, item) => s + item.pendingAmount, 0).toLocaleString('en-IN')
            }
          </p>
        </div>
        {/* 1st Installment summary for Reg Done filter with ₹15,000 courses */}
        {statusFilters.includes('REG_DONE') && !statusFilters.includes('ALL') && filteredData.some(item => item.totalCourseFee === 15000) && (
          <div className="bg-white border border-purple-200 rounded-xl p-4 text-center col-span-3">
            <p className="text-[10px] font-bold text-purple-500 uppercase tracking-wide">1st Installment Due (₹15K courses: pending ÷ 2)</p>
            <p className="text-xl font-bold text-purple-600 mt-1">
              ₹{filteredData.reduce((s, item) => s + (item.totalCourseFee === 15000 ? Math.ceil(item.pendingAmount / 2) : item.pendingAmount), 0).toLocaleString('en-IN')}
            </p>
          </div>
        )}
      </div>

      {/* Main Table - View Action only */}
      <Card className="border border-gray-150 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto min-w-full">
          <table className="min-w-full divide-y divide-gray-100 text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 text-[10px] font-black uppercase text-gray-600 tracking-wider">
                <th className="px-3 py-2.5 border-b border-gray-200 font-extrabold">S.N</th>
                <th className="px-3 py-2.5 border-b border-gray-200 font-extrabold text-indigo-700">ENROLL DATE</th>
                <th className="px-3 py-2.5 border-b border-gray-200 font-extrabold">NAME</th>
                <th className="px-3 py-2.5 border-b border-gray-200 font-extrabold">PHONE NO</th>
                <th className="px-3 py-2.5 border-b border-gray-200 font-extrabold">COURSE DETAILS</th>
                <th className="px-3 py-2.5 border-b border-gray-200 font-extrabold text-right">TOTAL</th>
                <th className="px-3 py-2.5 border-b border-gray-200 font-extrabold text-right text-emerald-700">PAID</th>
                <th className="px-3 py-2.5 border-b border-gray-200 font-extrabold text-right text-orange-700">{statusFilters.includes('REFUND') && !statusFilters.includes('ALL') ? 'REFUNDED' : statusFilters.includes('MIDDLE_DROP') && !statusFilters.includes('ALL') ? 'LOST AMOUNT' : 'YET TO PAY'}</th>
                {statusFilters.includes('REG_DONE') && !statusFilters.includes('ALL') && (
                  <th className="px-3 py-2.5 border-b border-gray-200 font-extrabold text-right text-purple-700">1ST INST</th>
                )}
                {statusFilters.includes('EXTENDED') && !statusFilters.includes('ALL') && (
                  <th className="px-3 py-2.5 border-b border-gray-200 font-extrabold text-right text-purple-700">EXT AMOUNT</th>
                )}
                <th className="px-3 py-2.5 border-b border-gray-200 font-extrabold">BATCH</th>
                <th className="px-3 py-2.5 border-b border-gray-200 font-extrabold">POC</th>
                <th className="px-3 py-2.5 border-b border-gray-200 font-extrabold text-center">STATUS</th>
                <th className="px-3 py-2.5 border-b border-gray-200 font-extrabold text-right">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-[11px] text-gray-700 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={13} className="text-center py-8">
                    <div className="flex flex-col items-center justify-center gap-1.5">
                      <div className="h-4.5 w-4.5 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
                      <p className="text-gray-400 text-xs font-semibold">Loading records...</p>
                    </div>
                  </td>
                </tr>
              ) : paginatedData.length === 0 ? (
                <tr>
                  <td colSpan={13} className="text-center py-8 text-gray-400 font-semibold">No records match filters.</td>
                </tr>
              ) : (
                paginatedData.map((item, index) => {
                  const globalIndex = (currentPage - 1) * rowsPerPage + index + 1
                  // Highlight row if installment due date is approaching or overdue
                  const installmentDue = item.installmentDueDate ? new Date(item.installmentDueDate) : null
                  const today = new Date()
                  const daysUntilInstallment = installmentDue ? Math.floor((installmentDue.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)) : null
                  const isInstallmentDueSoon = daysUntilInstallment !== null && daysUntilInstallment <= 3 && daysUntilInstallment >= 0 && item.pendingAmount > 0
                  const isInstallmentOverdue = daysUntilInstallment !== null && daysUntilInstallment < 0 && item.pendingAmount > 0
                  const rowClass = isInstallmentOverdue ? 'bg-red-50 hover:bg-red-100' : isInstallmentDueSoon ? 'bg-amber-50 hover:bg-amber-100' : 'hover:bg-orange-50/10'
                  return (
                    <tr key={item.id} className={`${rowClass} transition-colors`}>
                      <td className="px-3 py-2 border-b border-gray-100 font-bold text-gray-400">{globalIndex}</td>
                      <td className="px-3 py-2 border-b border-gray-100 whitespace-nowrap font-bold text-indigo-700">{formatDate(item.date)}</td>
                      <td className="px-3 py-2 border-b border-gray-100 font-bold text-gray-900">
                        <span className="flex items-center gap-1.5 flex-wrap">
                          {item.studentName}
                          {isInstallmentDueSoon && (
                            <span className="text-[8px] font-bold text-amber-700 bg-amber-100 border border-amber-200 px-1.5 py-0.5 rounded-full whitespace-nowrap">
                              {item.channel === 'Job Assistance' ? `Due ${daysUntilInstallment}d` : `2nd in ${daysUntilInstallment}d`}
                            </span>
                          )}
                          {isInstallmentOverdue && (
                            <span className="text-[8px] font-bold text-red-700 bg-red-100 border border-red-200 px-1.5 py-0.5 rounded-full whitespace-nowrap">
                              {item.channel === 'Job Assistance' ? 'OVERDUE' : '2nd OVERDUE'}
                            </span>
                          )}
                          {!isInstallmentDueSoon && !isInstallmentOverdue && item.paidAmount > 0 && item.pendingAmount > 0 && (
                            <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap ${
                              item.channel === 'Job Assistance'
                                ? (item.paidAmount >= item.totalCourseFee / 2
                                  ? 'text-emerald-700 bg-emerald-50 border border-emerald-200'
                                  : 'text-orange-700 bg-orange-50 border border-orange-200')
                                : (item.payments && item.payments.length >= 2)
                                  ? 'text-emerald-700 bg-emerald-50 border border-emerald-200'
                                  : 'text-blue-700 bg-blue-50 border border-blue-200'
                            }`}>
                              {item.channel === 'Job Assistance'
                                ? (item.paidAmount >= item.totalCourseFee / 2 ? 'Half Paid' : 'Pending')
                                : (item.payments && item.payments.length >= 2) ? '1st Paid ✓' : 'Reg Done'}
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="px-3 py-2 border-b border-gray-100 whitespace-nowrap">{item.studentMobile}</td>
                      <td className="px-3 py-2 border-b border-gray-100 max-w-40 truncate font-semibold text-gray-800">{item.courseName}</td>
                      <td className="px-3 py-2 border-b border-gray-100 text-right font-semibold text-gray-900">{formatCurrency(item.totalCourseFee - (item.discount || 0))}</td>
                      <td className="px-3 py-2 border-b border-gray-100 text-right font-semibold text-emerald-600 bg-emerald-50/10">{formatCurrency(item.paidAmount)}</td>
                      <td className="px-3 py-2 border-b border-gray-100 text-right font-bold text-orange-600 bg-orange-50/10">
                        {(item as any).refund
                          ? <span className="text-red-700">{formatCurrency((item as any).refundAmount || 0)}<span className="block text-[9px] font-medium text-gray-400">refunded</span></span>
                          : <>{formatCurrency(item.pendingAmount)}{item.discount > 0 && <span className="block text-[9px] font-medium text-yellow-600">disc: -{formatCurrency(item.discount)}</span>}</>
                        }
                      </td>
                      {statusFilters.includes('REG_DONE') && !statusFilters.includes('ALL') && (
                        <td className="px-3 py-2 border-b border-gray-100 text-right font-bold text-purple-600 bg-purple-50/10">
                          {item.totalCourseFee === 15000 ? formatCurrency(Math.ceil(item.pendingAmount / 2)) : formatCurrency(item.pendingAmount)}
                        </td>
                      )}
                      {statusFilters.includes('EXTENDED') && !statusFilters.includes('ALL') && (
                        <td className="px-3 py-2 border-b border-gray-100 text-right font-bold text-purple-600 bg-purple-50/10">{formatCurrency((item as any).extendedAmount || 0)}</td>
                      )}
                      <td className="px-3 py-2 border-b border-gray-100 font-semibold">
                        <select
                          value={item.courseStartDate ? item.courseStartDate.slice(0, 7) : ''}
                          onChange={async (e) => {
                            try {
                              const res = await authFetch('/operations/update-batch', { method: 'POST', body: JSON.stringify({ enrollmentId: item.id, batch: e.target.value }) })
                              const result = await res.json()
                              if (result.success) { void fetchDashboardData() }
                            } catch {}
                          }}
                          className="text-xs font-semibold bg-transparent border border-gray-200 rounded-lg px-1.5 py-1 cursor-pointer focus:outline-none focus:ring-1 focus:ring-orange-400"
                        >
                          {(() => {
                            const months: React.ReactNode[] = []
                            const seen = new Set<string>()
                            for (let i = -3; i <= 12; i++) {
                              const d = new Date()
                              d.setDate(1)
                              d.setMonth(d.getMonth() + i)
                              const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
                              if (seen.has(val)) continue
                              seen.add(val)
                              const label = d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
                              months.push(<option key={val} value={val}>{label}</option>)
                            }
                            return months
                          })()}
                        </select>
                      </td>
                      <td className="px-3 py-2 border-b border-gray-100 font-medium">{item.poc}</td>
                      <td className="px-3 py-2 border-b border-gray-100 text-center">
                        {item.status === 'PAID' && (
                          <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md text-[10px] py-0 px-1.5 font-bold">Paid</Badge>
                        )}
                        {item.status === 'ACTIVE' && (
                          <Badge className="bg-blue-50 text-blue-700 border border-blue-200 rounded-md text-[10px] py-0 px-1.5 font-bold">Active (Day {item.daysElapsed})</Badge>
                        )}
                        {item.status === 'REMINDER_DUE' && (
                          <Badge className="bg-amber-50 text-amber-700 border border-amber-200 rounded-md text-[10px] py-0 px-1.5 font-bold flex items-center justify-center gap-0.5 mx-auto max-w-[125px]">
                            <Clock className="h-2.5 w-2.5" /> Reminder ({item.daysElapsed}d)
                          </Badge>
                        )}
                        {item.status === 'OVERDUE' && (
                          <Badge className="bg-orange-50 text-orange-700 border border-orange-200 rounded-md text-[10px] py-0 px-1.5 font-bold">Overdue ({item.daysElapsed}d)</Badge>
                        )}
                        {item.status === 'HOLD' && (
                          <Badge className="bg-red-50 text-red-700 border border-red-200 rounded-md text-[10px] py-0 px-1.5 font-bold flex items-center justify-center gap-0.5 mx-auto max-w-[125px]">
                            <AlertTriangle className="h-2.5 w-2.5" /> HOLD ({item.daysElapsed}d)
                          </Badge>
                        )}
                      </td>
                      <td className="px-3 py-2 border-b border-gray-100 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setViewEnrollment(item)
                              setRescheduleDate(item.courseStartDate)
                              setEditDateMode(false)
                              setEditMode(false)
                              setShowCollectForm(false)
                              setShowLinkGenForm(false)
                              setLinkGenAmount('')
                              setGeneratedLink('')
                              setViewModalOpen(true)
                            }}
                            className="bg-orange-50 hover:bg-orange-100 text-orange-600 hover:text-orange-700 border border-orange-200 hover:border-orange-300 h-6.5 px-3 text-[10.5px] font-bold rounded-xl shadow-xs transition-all duration-150"
                          >
                            <Eye className="h-3 w-3 mr-1" /> View Details
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              const existing = feedbackMap[item.id]
                              if (existing) {
                                // Show existing review
                                setViewingFeedback({ ...existing, studentName: item.studentName, poc: item.poc })
                              } else {
                                // Open feedback form
                                setFeedbackEnrollment(item)
                                setFeedbackRating(0)
                                setFeedbackText('')
                                setFeedbackCategory('General')
                                setFeedbackSuccess(false)
                                setFeedbackModalOpen(true)
                              }
                            }}
                            className={feedbackMap[item.id]
                              ? "bg-green-50 hover:bg-green-100 text-green-600 hover:text-green-700 border border-green-200 hover:border-green-300 h-6.5 px-2.5 text-[10.5px] font-bold rounded-xl shadow-xs transition-all duration-150"
                              : "bg-yellow-50 hover:bg-yellow-100 text-yellow-600 hover:text-yellow-700 border border-yellow-200 hover:border-yellow-300 h-6.5 px-2.5 text-[10.5px] font-bold rounded-xl shadow-xs transition-all duration-150"
                            }
                            title={feedbackMap[item.id] ? "View submitted feedback" : "Give feedback to POC"}
                          >
                            <Star className="h-3 w-3 mr-1" /> {feedbackMap[item.id] ? `Reviewed ⭐${feedbackMap[item.id].rating}` : 'Feedback'}
                          </Button>
                          {item.pendingAmount > 0 && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => { setReminderStudent(item); setReminderAmount(String(item.pendingAmount)); setReminderDueDate(''); setReminderMethod(null); setReminderOpen(true) }}
                              className="bg-blue-50 hover:bg-blue-100 text-blue-600 hover:text-blue-700 border border-blue-200 hover:border-blue-300 h-6.5 px-2.5 text-[10.5px] font-bold rounded-xl shadow-xs transition-all duration-150"
                              title="Send payment reminder"
                            >
                              <Bell className="h-3 w-3 mr-1" /> Remind
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => { setDeleteTarget(item); setDeleteStep(1); setDeleteConfirmText('') }}
                            className="bg-red-50 hover:bg-red-100 text-red-600 hover:text-red-700 border border-red-200 hover:border-red-300 h-6.5 px-2 rounded-xl shadow-xs transition-all duration-150"
                            title="Delete enrollment"
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 bg-gray-50/50 border-t border-gray-100 rounded-b-2xl text-xs text-gray-500">
          <div className="flex items-center gap-1.5 font-medium text-[11px]">
            Showing <span className="font-bold text-gray-900">{filteredData.length === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1}</span> to <span className="font-bold text-gray-900">{Math.min(currentPage * rowsPerPage, filteredData.length)}</span> of <span className="font-bold text-gray-900">{filteredData.length}</span> entries
          </div>

          <div className="flex items-center gap-4.5">
            <div className="flex items-center gap-1.5">
              <span className="text-[10.5px] font-semibold text-gray-400">Rows per page:</span>
              <select
                value={rowsPerPage}
                onChange={(e) => {
                  setRowsPerPage(Number(e.target.value))
                  setCurrentPage(1)
                }}
                className="bg-white border border-gray-200 rounded-lg px-2 py-0.5 font-bold text-gray-700 focus:outline-none focus:border-orange-500 h-6.5 text-[11px] shadow-2xs transition-colors cursor-pointer"
              >
                {[10, 25, 50, 100].map(sz => (
                  <option key={sz} value={sz}>{sz}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1">
              <Button
                size="sm"
                variant="outline"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(1)}
                className="h-6.5 w-6.5 p-0 rounded-lg font-black bg-white shadow-2xs border-gray-150 hover:bg-gray-50 text-[10px] disabled:opacity-50 disabled:hover:bg-white"
              >
                &laquo;
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                className="h-6.5 w-6.5 p-0 rounded-lg font-black bg-white shadow-2xs border-gray-150 hover:bg-gray-50 text-[10px] disabled:opacity-50 disabled:hover:bg-white flex items-center justify-center"
              >
                <ChevronLeft className="h-3 w-3" />
              </Button>

              <div className="flex items-center gap-0.5">
                {Array.from({ length: totalPages }).map((_, idx) => {
                  const pg = idx + 1
                  if (totalPages > 5 && pg !== 1 && pg !== totalPages && Math.abs(pg - currentPage) > 1) {
                    if (pg === 2 || pg === totalPages - 1) {
                      return <span key={pg} className="px-1 text-[10px] text-gray-300 font-bold select-none">...</span>
                    }
                    return null
                  }
                  return (
                    <Button
                      key={pg}
                      size="sm"
                      variant={currentPage === pg ? 'default' : 'outline'}
                      onClick={() => setCurrentPage(pg)}
                      className={`h-6.5 min-w-6.5 px-1.5 rounded-lg text-[10.5px] font-bold shadow-2xs transition-all ${
                        currentPage === pg
                          ? 'bg-orange-500 hover:bg-orange-600 text-white border-transparent'
                          : 'bg-white border-gray-150 hover:bg-gray-50 text-gray-700'
                      }`}
                    >
                      {pg}
                    </Button>
                  )
                })}
              </div>

              <Button
                size="sm"
                variant="outline"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                className="h-6.5 w-6.5 p-0 rounded-lg font-black bg-white shadow-2xs border-gray-150 hover:bg-gray-50 text-[10px] disabled:opacity-50 disabled:hover:bg-white flex items-center justify-center"
              >
                <ChevronRight className="h-3 w-3" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(totalPages)}
                className="h-6.5 w-6.5 p-0 rounded-lg font-black bg-white shadow-2xs border-gray-150 hover:bg-gray-50 text-[10px] disabled:opacity-50 disabled:hover:bg-white"
              >
                &raquo;
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* View Student Sales Profile Details Modal */}
      <Modal open={viewModalOpen} onClose={() => { setViewModalOpen(false); setEditMode(false) }} title="Student Sales Profile" size="lg">
        {viewEnrollment && (
          <div className="space-y-4">
            <div className="flex items-start justify-between border-b pb-3 gap-4">
              <div>
                <h3 className="font-black text-gray-900 text-base">{viewEnrollment.studentName}</h3>
                <span className="text-xs text-gray-400 block mt-0.5 font-medium">System Reference ID: {viewEnrollment.id}</span>
              </div>
              <div className="text-right flex items-center gap-2">
                {!editMode && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditForm({
                        studentName: viewEnrollment.studentName,
                        studentEmail: viewEnrollment.studentEmail,
                        studentMobile: viewEnrollment.studentMobile,
                        courseName: viewEnrollment.courseName,
                        totalCourseFee: String(viewEnrollment.totalCourseFee),
                        paidAmount: String(viewEnrollment.paidAmount),
                        discount: String(viewEnrollment.discount || 0),
                        reason: (viewEnrollment as any).extendedDate ? 'extended' : (viewEnrollment as any).middleDrop ? 'middle_drop' : (viewEnrollment as any).refund ? 'refund' : 'none',
                        extendedDate: viewEnrollment.installmentDueDate || '',
                        extendedAmount: (viewEnrollment as any).extendedAmount ? String((viewEnrollment as any).extendedAmount) : '',
                        refundAmount: '',
                        middleDropPending: '',
                      })
                      setEditMode(true)
                    }}
                    className="border-orange-200 hover:bg-orange-50 text-orange-600 font-bold h-7 text-xs"
                  >
                    ✏️ Edit Details
                  </Button>
                )}
                {viewEnrollment.status === 'PAID' && (
                  <Badge className="bg-green-100 text-green-800 border-green-200 text-xs px-2.5 py-0.5 font-bold">Fully Settled</Badge>
                )}
                {viewEnrollment.status !== 'PAID' && (
                  <Badge className="bg-red-100 text-red-800 border-red-200 text-xs px-2.5 py-0.5 font-bold">Dues Outstanding ({viewEnrollment.daysElapsed} days)</Badge>
                )}
              </div>
            </div>

            {/* Edit Mode Form */}
            {editMode && (
              <div className="border border-orange-200 bg-orange-50/30 p-4 rounded-xl space-y-3">
                <div className="flex items-center justify-between border-b border-orange-200 pb-2">
                  <span className="text-xs font-bold text-orange-800 flex items-center gap-1">✏️ Edit Enrollment Details</span>
                  <button type="button" onClick={() => setEditMode(false)} className="text-gray-400 hover:text-gray-600">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 mb-1">Student Name</label>
                    <Input value={editForm.studentName} onChange={e => setEditForm({ ...editForm, studentName: e.target.value })} className="h-8 rounded-lg bg-white" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 mb-1">Email</label>
                    <Input value={editForm.studentEmail} onChange={e => setEditForm({ ...editForm, studentEmail: e.target.value })} className="h-8 rounded-lg bg-white" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 mb-1">Mobile</label>
                    <Input value={editForm.studentMobile} onChange={e => setEditForm({ ...editForm, studentMobile: e.target.value })} className="h-8 rounded-lg bg-white" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 mb-1">Course Name</label>
                    <Input value={editForm.courseName} onChange={e => setEditForm({ ...editForm, courseName: e.target.value })} className="h-8 rounded-lg bg-white" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 mb-1">Total Course Fee (₹)</label>
                    <Input type="number" value={editForm.totalCourseFee} onChange={e => setEditForm({ ...editForm, totalCourseFee: e.target.value })} className="h-8 rounded-lg bg-white" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 mb-1">Paid Amount (₹)</label>
                    <Input type="number" value={editForm.paidAmount} onChange={e => setEditForm({ ...editForm, paidAmount: e.target.value })} className="h-8 rounded-lg bg-white" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 mb-1">Discount (₹)</label>
                    <Input type="number" value={editForm.discount} onChange={e => setEditForm({ ...editForm, discount: e.target.value })} className="h-8 rounded-lg bg-white" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 mb-1">Reason for Change</label>
                    <select
                      value={editForm.reason}
                      onChange={e => setEditForm({ ...editForm, reason: e.target.value as any })}
                      className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 h-8 text-xs focus:outline-none focus:ring-1 focus:ring-orange-400"
                    >
                      <option value="none">None</option>
                      <option value="discount">Discount</option>
                      <option value="middle_drop">Middle Drop</option>
                      <option value="extended">Extended Date</option>
                      <option value="refund">Refund</option>
                    </select>
                  </div>
                  {editForm.reason === 'extended' && (
                    <>
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 mb-1">Extended Due Date</label>
                        <Input type="date" value={editForm.extendedDate} onChange={e => setEditForm({ ...editForm, extendedDate: e.target.value })} className="h-8 rounded-lg bg-white" />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 mb-1">Amount for Extended Date (₹)</label>
                        <Input type="number" value={editForm.extendedAmount} onChange={e => setEditForm({ ...editForm, extendedAmount: e.target.value })} placeholder="e.g. 5000" className="h-8 rounded-lg bg-white" />
                      </div>
                    </>
                  )}
                  {editForm.reason === 'middle_drop' && (
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 mb-1">Pending Amount (₹) <span className="text-orange-500">Editable</span></label>
                      <Input type="number" value={editForm.middleDropPending} onChange={e => setEditForm({ ...editForm, middleDropPending: e.target.value })} placeholder="Enter pending amount" className="h-8 rounded-lg bg-white border-orange-300 focus:ring-orange-400" />
                    </div>
                  )}
                  {editForm.reason === 'refund' && (
                    <>
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 mb-1">Amount Retained/Paid (₹)</label>
                        <Input type="number" value={editForm.paidAmount} onChange={e => setEditForm({ ...editForm, paidAmount: e.target.value })} placeholder="Amount kept by company" className="h-8 rounded-lg bg-white" />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 mb-1">Refund Amount (₹) <span className="text-red-500">Lost</span></label>
                        <Input type="number" value={editForm.refundAmount} onChange={e => setEditForm({ ...editForm, refundAmount: e.target.value })} placeholder="Amount refunded to student" className="h-8 rounded-lg bg-white border-red-300 focus:ring-red-400" />
                      </div>
                    </>
                  )}
                  <div className="flex flex-col justify-end">
                    {editForm.reason === 'refund' ? (
                      <>
                        <span className="text-[10px] text-gray-400 font-semibold block mb-1">New Total (Retained):</span>
                        <span className="text-xs font-bold text-emerald-600 h-8 flex items-center">
                          ₹{(Number(editForm.paidAmount) || 0).toLocaleString()} <span className="text-red-500 ml-2 text-[10px]">(₹{(Number(editForm.refundAmount) || 0).toLocaleString()} refunded)</span>
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-[10px] text-gray-400 font-semibold block mb-1">New Pending:</span>
                        <span className="text-xs font-bold text-orange-600 h-8 flex items-center">
                          ₹{Math.max((Number(editForm.totalCourseFee) || 0) - (Number(editForm.paidAmount) || 0) - (Number(editForm.discount) || 0), 0).toLocaleString()}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Payment Status Summary */}
                {viewEnrollment.pendingAmount > 0 && (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-2.5 mt-2">
                    <p className="text-[10px] font-bold text-blue-700 mb-1">Payment Summary</p>
                    <div className="grid grid-cols-3 gap-2 text-[10px]">
                      <div className="text-center">
                        <p className="font-bold text-gray-900">₹{Number(editForm.totalCourseFee || 0).toLocaleString()}</p>
                        <p className="text-gray-500">Total Course</p>
                      </div>
                      <div className="text-center">
                        <p className="font-bold text-emerald-600">₹{Number(editForm.paidAmount || 0).toLocaleString()}</p>
                        <p className="text-gray-500">Reg/Paid</p>
                      </div>
                      <div className="text-center">
                        <p className="font-bold text-orange-600">₹{Math.max((Number(editForm.totalCourseFee) || 0) - (Number(editForm.paidAmount) || 0) - (Number(editForm.discount) || 0), 0).toLocaleString()}</p>
                        <p className="text-gray-500">Yet to Pay</p>
                      </div>
                    </div>
                  </div>
                )}
                <div className="flex justify-end gap-1.5 pt-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => setEditMode(false)} className="h-7 text-xs font-semibold">
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    disabled={savingEdit}
                    onClick={async () => {
                      setSavingEdit(true)
                      try {
                        const res = await authFetch('/operations/enrollments/edit', {
                          method: 'PUT',
                          body: JSON.stringify({
                            enrollmentId: viewEnrollment.id,
                            studentName: editForm.studentName,
                            studentEmail: editForm.studentEmail,
                            studentMobile: editForm.studentMobile,
                            courseName: editForm.courseName,
                            totalCourseFee: Number(editForm.totalCourseFee),
                            paidAmount: Number(editForm.paidAmount),
                            discount: Number(editForm.discount) || 0,
                            reason: editForm.reason,
                            extendedDate: editForm.extendedDate || null,
                            extendedAmount: Number(editForm.extendedAmount) || null,
                            refundAmount: editForm.reason === 'refund' ? (Number(editForm.refundAmount) || 0) : null,
                            middleDropPending: editForm.reason === 'middle_drop' && editForm.middleDropPending !== '' ? Number(editForm.middleDropPending) : null,
                          }),
                        })
                        const result = await res.json()
                        if (result.success) {
                          addToast({ title: 'Updated', description: 'Enrollment details updated successfully. Changes reflected everywhere.', type: 'success' })
                          setEditMode(false)
                          // Reset status filter to ALL so user can see the updated student
                          setStatusFilters(['ALL'])
                          // Update local state
                          const newTotal = Number(editForm.totalCourseFee)
                          const newPaid = Number(editForm.paidAmount)
                          const newDiscount = Number(editForm.discount) || 0
                          const newPending = Math.max(newTotal - newPaid - newDiscount, 0)
                          setViewEnrollment({
                            ...viewEnrollment,
                            studentName: editForm.studentName,
                            studentEmail: editForm.studentEmail,
                            studentMobile: editForm.studentMobile,
                            courseName: editForm.courseName,
                            totalCourseFee: newTotal,
                            paidAmount: newPaid,
                            pendingAmount: newPending,
                            discount: newDiscount,
                            status: newPending === 0 ? 'PAID' : viewEnrollment.status,
                            middleDrop: editForm.reason === 'middle_drop',
                            extendedDate: editForm.reason === 'extended',
                            refund: editForm.reason === 'refund',
                          } as any)
                          void fetchDashboardData()
                        } else {
                          addToast({ title: 'Failed', description: result.message || 'Could not update enrollment.', type: 'error' })
                        }
                      } catch (err) {
                        console.error(err)
                        addToast({ title: 'Error', description: 'Network error updating enrollment.', type: 'error' })
                      } finally {
                        setSavingEdit(false)
                      }
                    }}
                    className="bg-orange-500 hover:bg-orange-600 text-white font-bold h-7 text-xs"
                  >
                    {savingEdit ? 'Saving...' : 'Save Changes'}
                  </Button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Box 1: Contact Details */}
              <div className="p-3 bg-gray-50 rounded-xl border border-gray-200/50">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-2">Student Profile</span>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center gap-1.5 text-gray-800 font-semibold">
                    <User className="h-3.5 w-3.5 text-gray-400" />
                    <span>{viewEnrollment.studentName}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-gray-600 font-medium">
                    <Mail className="h-3.5 w-3.5 text-gray-400" />
                    <span className="truncate">{viewEnrollment.studentEmail}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-gray-600 font-medium">
                    <Phone className="h-3.5 w-3.5 text-gray-400" />
                    <span>{viewEnrollment.studentMobile}</span>
                  </div>
                </div>
              </div>

              {/* Box 2: Enrollment Info */}
              <div className="p-3 bg-gray-50 rounded-xl border border-gray-200/50">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-2">Enrollment details</span>
                <div className="space-y-1.5 text-xs text-gray-700 font-medium">
                  <div>Course: <span className="font-bold text-gray-900">{viewEnrollment.courseName}</span></div>
                  <div>Batch: <span className="font-bold text-gray-900">{viewEnrollment.batch}</span></div>
                  <div>Salesperson (POC): <span className="font-bold text-gray-900">{viewEnrollment.poc}</span></div>
                  <div>Channel: <span className="font-bold text-gray-900">{viewEnrollment.channel}</span></div>
                </div>
              </div>

              {/* Box 3: Timeline & Contact Audit Trail */}
              <div className="p-3 bg-gray-50 rounded-xl border border-gray-200/50">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-2">Operational Timeline</span>
                <div className="space-y-1.5 text-xs text-gray-700 font-medium">
                  <div className="flex items-center justify-between">
                    <span>Enrolled On:</span>
                    <span className="font-bold text-gray-900">{formatDate(viewEnrollment.date)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Target Start:</span>
                    <span className="font-bold text-gray-900">{formatDate(viewEnrollment.courseStartDate)}</span>
                  </div>
                  <div className="flex items-center justify-between border-t pt-1 mt-1 border-gray-200">
                    <span>Last Call Logged:</span>
                    <span className="font-bold text-gray-900">
                      {viewEnrollment.lastCalledAt ? formatDate(viewEnrollment.lastCalledAt) : <span className="text-gray-400 font-medium italic">Never</span>}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Financial Status Summary */}
            <div className="grid grid-cols-4 gap-3 p-3.5 bg-gray-900 text-white rounded-xl text-center">
              <div>
                <span className="text-[9px] font-bold opacity-60 uppercase block">Total Course Fee</span>
                <span className="text-base font-black tracking-tight">{formatCurrency(viewEnrollment.totalCourseFee)}</span>
              </div>
              <div className="border-x border-white/10">
                <span className="text-[9px] font-bold opacity-60 uppercase block">Amount Collected</span>
                <span className="text-base font-black text-emerald-400 tracking-tight">{formatCurrency(viewEnrollment.paidAmount)}</span>
              </div>
              {viewEnrollment.discount > 0 && (
                <div className="border-r border-white/10">
                  <span className="text-[9px] font-bold opacity-60 uppercase block">Discount</span>
                  <span className="text-base font-black text-yellow-400 tracking-tight">- {formatCurrency(viewEnrollment.discount)}</span>
                </div>
              )}
              <div>
                <span className="text-[9px] font-bold opacity-60 uppercase block">Outstanding Balance</span>
                <span className="text-base font-black text-orange-400 tracking-tight">{formatCurrency(viewEnrollment.pendingAmount)}</span>
              </div>
            </div>

            {/* Reschedule Start Date UI */}
            <div className="p-3 bg-orange-50/30 border border-orange-100 rounded-xl">
              {!editDateMode ? (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs">
                    <CalendarCheck className="h-4 w-4 text-orange-500" />
                    <span className="font-medium text-gray-700">Course Start Schedule: <span className="font-bold text-gray-900">{formatDate(viewEnrollment.courseStartDate)}</span></span>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => setEditDateMode(true)} className="border-orange-200 hover:bg-orange-50 text-orange-600 font-bold h-7">
                    Reschedule Start
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleRescheduleSubmit} className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-bold text-gray-700">Change Start Date:</label>
                    <Input
                      type="date"
                      required
                      value={rescheduleDate}
                      onChange={e => setRescheduleDate(e.target.value)}
                      className="h-8 py-1 rounded-lg border text-xs w-36 bg-white"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button type="button" size="sm" variant="outline" onClick={() => setEditDateMode(false)} className="h-7 text-xs font-semibold">
                      Cancel
                    </Button>
                    <Button type="submit" size="sm" disabled={savingReschedule} className="bg-orange-500 hover:bg-orange-600 text-white font-bold h-7 text-xs">
                      {savingReschedule ? 'Saving...' : 'Confirm Date'}
                    </Button>
                  </div>
                </form>
              )}
            </div>

            {/* In-Modal Payment Collection Form (Requested Update) */}
            {viewEnrollment.pendingAmount > 0 && (
              <div className="border border-emerald-100 bg-emerald-50/10 p-3.5 rounded-xl space-y-3">
                {/* Installment status banner — always show when partial payment exists */}
                {viewEnrollment.paidAmount > 0 && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2.5 flex items-center justify-between">
                    <div>
                      <p className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                        {viewEnrollment.channel === 'Job Assistance' ? (
                          viewEnrollment.paidAmount >= viewEnrollment.totalCourseFee / 2
                            ? `✓ Half Payment Done — ₹${viewEnrollment.paidAmount.toLocaleString()} received`
                            : `⏳ Pending — ₹${viewEnrollment.paidAmount.toLocaleString()} received`
                        ) : (viewEnrollment.payments && viewEnrollment.payments.length >= 2)
                          ? `✓ 1st Installment Paid — ₹${viewEnrollment.paidAmount.toLocaleString()} received`
                          : `✓ Registration Done — ₹${viewEnrollment.paidAmount.toLocaleString()} received`
                        }
                      </p>
                      <p className="text-[10px] text-gray-500 mt-0.5">
                        {viewEnrollment.channel === 'Job Assistance' ? (
                          <>Remaining balance: <strong className="text-red-600">₹{viewEnrollment.pendingAmount.toLocaleString()}</strong></>
                        ) : (viewEnrollment.payments && viewEnrollment.payments.length >= 2) ? (
                          <>Pending next installment: <strong className="text-red-600">₹{viewEnrollment.pendingAmount.toLocaleString()}</strong></>
                        ) : (
                          <>Pending course fee: <strong className="text-red-600">₹{viewEnrollment.pendingAmount.toLocaleString()}</strong></>
                        )}
                        {viewEnrollment.installmentDueDate && (
                          <span className="ml-1.5 text-gray-600">
                            • Due: <strong>{new Date(viewEnrollment.installmentDueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</strong>
                          </span>
                        )}
                      </p>
                    </div>
                    {(() => {
                      if (!viewEnrollment.installmentDueDate) return null
                      const daysLeft = Math.floor((new Date(viewEnrollment.installmentDueDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
                      if (daysLeft < 0) return (
                        <span className="text-[9px] font-bold text-red-600 bg-red-50 border border-red-200 px-2 py-1 rounded-md">
                          OVERDUE by {Math.abs(daysLeft)}d
                        </span>
                      )
                      if (daysLeft <= 3) return (
                        <span className="text-[9px] font-bold text-amber-600 bg-amber-50 border border-amber-200 px-2 py-1 rounded-md">
                          Due in {daysLeft}d
                        </span>
                      )
                      return null
                    })()}
                  </div>
                )}

                {!showCollectForm && !showLinkGenForm ? (
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div>
                      <h4 className="text-xs font-bold text-emerald-800">
                        {viewEnrollment.paidAmount > 0
                          ? (viewEnrollment.channel === 'Job Assistance'
                            ? 'Remaining Balance Payment Pending'
                            : (viewEnrollment.payments && viewEnrollment.payments.length >= 2)
                              ? '2nd Installment Payment Pending'
                              : '1st Installment Payment Pending')
                          : 'Unpaid Outstanding Dues Available'}
                      </h4>
                      <p className="text-[10px] text-gray-500 mt-0.5">Offline/physical logs or online payment links can be created below.</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        onClick={() => {
                          setPayAmount(String(viewEnrollment.pendingAmount))
                          setPayMode('CASH')
                          setPayNotes('')
                          setPayDiscount('')
                          setShowCollectForm(true)
                        }}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-8 text-xs shadow-sm"
                      >
                        Collect Offline
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => {
                          setLinkGenAmount(String(viewEnrollment.pendingAmount))
                          setGeneratedLink('')
                          setLinkGenStep('amount')
                          setLinkInstallmentDueDate('')
                          setShowLinkGenForm(true)
                        }}
                        className="bg-orange-600 hover:bg-orange-700 text-white font-bold h-8 text-xs shadow-sm"
                      >
                        Generate Payment Link
                      </Button>
                    </div>
                  </div>
                ) : showCollectForm ? (
                  <form onSubmit={handlePaymentSubmit} className="space-y-3 text-xs">
                    <div className="flex items-center justify-between border-b pb-1.5">
                      <span className="font-bold text-emerald-800 flex items-center gap-1">
                        <Banknote className="h-4 w-4" /> Record Offline Payment Log
                      </span>
                      <button type="button" onClick={() => setShowCollectForm(false)} className="text-gray-400 hover:text-gray-600">
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 mb-1">Amount to Collect (INR)</label>
                        <Input
                          type="number"
                          required
                          min="1"
                          max={viewEnrollment.pendingAmount}
                          value={payAmount}
                          onChange={e => setPayAmount(e.target.value)}
                          className="h-8 rounded-lg bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 mb-1">Payment Mode</label>
                        <select
                          value={payMode}
                          onChange={e => setPayMode(e.target.value as any)}
                          className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 h-8 text-xs focus:outline-none focus:ring-1 focus:ring-orange-400"
                        >
                          <option value="CASH">Cash</option>
                          <option value="UPI">UPI Transfer</option>
                          <option value="BANK_TRANSFER">Bank Transfer / NEFT</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 mb-1">Internal Reference / Transaction ID</label>
                      <Input
                        placeholder="Receipt ID, transaction number, NEFT ref etc..."
                        value={payNotes}
                        onChange={e => setPayNotes(e.target.value)}
                        className="h-8 rounded-lg bg-white placeholder:text-gray-300"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 mb-1">Discount (₹) <span className="text-gray-400 font-normal">— optional</span></label>
                        <Input
                          type="number"
                          min="0"
                          max={viewEnrollment.pendingAmount}
                          value={payDiscount}
                          onChange={e => setPayDiscount(e.target.value)}
                          placeholder="e.g. 1500"
                          className="h-8 rounded-lg bg-white placeholder:text-gray-300"
                        />
                        {Number(payDiscount) > 0 && (
                          <p className="text-[9px] text-emerald-600 mt-0.5 font-medium">
                            Student pays ₹{(Number(payAmount) || 0).toLocaleString()}, discount of ₹{Number(payDiscount).toLocaleString()} applied. Effective pending after: ₹{Math.max(viewEnrollment.pendingAmount - (Number(payAmount) || 0) - Number(payDiscount), 0).toLocaleString()}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-col justify-end">
                        <span className="text-[10px] text-gray-400 font-semibold block mb-1">Net outstanding after payment:</span>
                        <span className="text-xs font-bold text-gray-750 h-8 flex items-center">
                          ₹{Math.max(viewEnrollment.pendingAmount - (Number(payAmount) || 0) - (Number(payDiscount) || 0), 0).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex justify-end gap-1.5 pt-1">
                      <Button type="button" size="sm" variant="outline" onClick={() => setShowCollectForm(false)} className="h-7 text-xs font-semibold">
                        Cancel
                      </Button>
                      <Button type="submit" size="sm" disabled={submittingPayment} className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-7 text-xs">
                        {submittingPayment ? 'Logging...' : 'Confirm Payment'}
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-3 text-xs">
                    <div className="flex items-center justify-between border-b pb-1.5">
                      <span className="font-bold text-orange-850 flex items-center gap-1">
                        <Link2 className="h-4 w-4 text-orange-650" /> Generate Payment Link
                      </span>
                      <button type="button" onClick={() => setShowLinkGenForm(false)} className="text-gray-400 hover:text-gray-600">
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    {!generatedLink ? (
                      <>
                        {linkGenStep === 'amount' && (
                          <form onSubmit={handleGeneratePaymentLink} className="space-y-3">
                            {/* Show installment status if partial payment already made */}
                            {viewEnrollment.paidAmount > 0 && (
                              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                                <p className="text-[10px] font-bold text-emerald-700 flex items-center gap-1">
                                  {viewEnrollment.channel === 'Job Assistance'
                                    ? (viewEnrollment.paidAmount >= viewEnrollment.totalCourseFee / 2
                                      ? `✓ Half Payment Done — ₹${viewEnrollment.paidAmount.toLocaleString()}`
                                      : `⏳ Pending — ₹${viewEnrollment.paidAmount.toLocaleString()} received`)
                                    : (viewEnrollment.payments && viewEnrollment.payments.length >= 2)
                                      ? `✓ 1st Installment Paid — ₹${viewEnrollment.paidAmount.toLocaleString()}`
                                      : `✓ Registration Done — ₹${viewEnrollment.paidAmount.toLocaleString()}`}
                                </p>
                                <p className="text-[10px] text-gray-500 mt-0.5">
                                  Outstanding balance: <strong className="text-red-600">₹{viewEnrollment.pendingAmount.toLocaleString()}</strong>
                                </p>
                              </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-[10px] font-bold text-gray-500 mb-1">Link Amount (INR)</label>
                                <Input
                                  type="number"
                                  required
                                  min="1"
                                  max={viewEnrollment.pendingAmount}
                                  value={linkGenAmount}
                                  onChange={e => setLinkGenAmount(e.target.value)}
                                  className="h-8 rounded-lg bg-white"
                                />
                              </div>
                              <div className="flex flex-col justify-end">
                                <span className="text-[10px] text-gray-400 font-semibold block mb-1">Remaining Dues after payment:</span>
                                <span className="text-xs font-bold text-gray-750 h-8 flex items-center">
                                  {formatCurrency(Math.max(viewEnrollment.pendingAmount - (Number(linkGenAmount) || 0), 0))}
                                </span>
                              </div>
                            </div>

                            <div className="flex justify-end gap-1.5 pt-1">
                              <Button type="button" size="sm" variant="outline" onClick={() => setShowLinkGenForm(false)} className="h-7 text-xs font-semibold">
                                Cancel
                              </Button>
                              <Button type="submit" size="sm" disabled={generatingLink} className="bg-orange-600 hover:bg-orange-700 text-white font-bold h-7 text-xs">
                                {generatingLink ? 'Generating...' : (
                                  viewEnrollment.paidAmount > 0 && (viewEnrollment.pendingAmount - (Number(linkGenAmount) || 0)) > 0
                                    ? 'Next →'
                                    : 'Confirm Generate'
                                )}
                              </Button>
                            </div>
                          </form>
                        )}

                        {linkGenStep === 'duedate' && (
                          <div className="space-y-3">
                            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                              <p className="text-[10px] font-bold text-emerald-700 flex items-center gap-1">
                                {viewEnrollment.channel === 'Job Assistance'
                                  ? `✓ ₹${viewEnrollment.paidAmount.toLocaleString()} received`
                                  : `✓ 1st Installment Done — ₹${viewEnrollment.paidAmount.toLocaleString()} paid`}
                              </p>
                              <p className="text-[10px] text-gray-600 mt-0.5">
                                Generating link for remaining balance: <strong>₹{Number(linkGenAmount).toLocaleString()}</strong>
                              </p>
                              {(viewEnrollment.pendingAmount - Number(linkGenAmount)) > 0 && (
                                <p className="text-[10px] text-gray-500 mt-0.5">
                                  Will still remain after this: ₹{(viewEnrollment.pendingAmount - Number(linkGenAmount)).toLocaleString()}
                                </p>
                              )}
                            </div>

                            <div>
                              <label className="text-[10px] font-bold text-gray-700 block mb-1.5">Payment Due Date *</label>
                              <input
                                type="date"
                                value={linkInstallmentDueDate}
                                onChange={e => setLinkInstallmentDueDate(e.target.value)}
                                min={new Date().toISOString().slice(0, 10)}
                                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-400"
                              />
                              <p className="text-[10px] text-gray-400 mt-1">Set when the student should pay. Reminder triggers 3 days before due date.</p>
                            </div>

                            <div className="flex justify-end gap-1.5 pt-1">
                              <Button type="button" size="sm" variant="outline" onClick={() => setLinkGenStep('amount')} className="h-7 text-xs font-semibold">
                                Back
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                disabled={!linkInstallmentDueDate || generatingLink}
                                onClick={(e) => { setLinkGenStep('generate'); handleGeneratePaymentLink(e as any) }}
                                className="bg-orange-600 hover:bg-orange-700 text-white font-bold h-7 text-xs"
                              >
                                {generatingLink ? 'Generating...' : 'Set Date & Generate Link'}
                              </Button>
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="space-y-3 bg-white p-3 rounded-lg border border-orange-100">
                        <div className="space-y-1">
                          <span className="text-[10px] font-bold text-orange-650">Payment Link Generated Successfully!</span>
                          <div className="flex gap-2">
                            <Input
                              readOnly
                              value={generatedLink}
                              className="h-8 bg-gray-50 border-orange-200 select-all font-mono text-[10px]"
                            />
                            <Button
                              size="sm"
                              onClick={handleCopyLink}
                              className="bg-orange-600 hover:bg-orange-700 text-white font-bold h-8 text-xs shrink-0"
                            >
                              Copy Link
                            </Button>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 pt-1.5 border-t border-gray-100">
                          <Button
                            size="sm"
                            type="button"
                            onClick={handleWhatsappShare}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-8 text-xs flex items-center gap-1.5"
                          >
                            <Send className="h-3.5 w-3.5" /> Share on WhatsApp
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            type="button"
                            onClick={() => {
                              setGeneratedLink('')
                              setShowLinkGenForm(false)
                            }}
                            className="h-8 text-xs font-semibold ml-auto"
                          >
                            Done
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Sub-Section: Payment Transaction History Logs */}
            <div className="space-y-2.5">
              <div className="border-b pb-1">
                <span className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-gray-400" /> Payment Logs & Transaction History
                </span>
              </div>

              <div className="border rounded-xl overflow-hidden text-[11px] bg-white max-h-40 overflow-y-auto">
                <table className="min-w-full divide-y text-left">
                  <thead className="bg-gray-50 text-[10px] uppercase font-bold text-gray-500">
                    <tr>
                      <th className="p-2 border-b">Paid Date</th>
                      <th className="p-2 border-b">Transaction ID</th>
                      <th className="p-2 border-b">Method</th>
                      <th className="p-2 border-b text-right">Amount Received</th>
                      <th className="p-2 border-b text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y text-gray-700">
                    {viewEnrollment.payments && viewEnrollment.payments.length > 0 ? (
                      viewEnrollment.payments.map((pm, idx) => (
                        <tr key={pm.id} className="hover:bg-gray-50">
                          <td className="p-2 whitespace-nowrap font-medium text-gray-500">{formatDate(pm.paidAt)}</td>
                          <td className="p-2 font-mono text-[10px] text-gray-400">{pm.id}</td>
                          <td className="p-2 font-semibold">{pm.paymentMode}</td>
                          <td className="p-2 text-right font-bold text-emerald-600">{formatCurrency(pm.amountPaid)}</td>
                          <td className="p-2 text-center">
                            <span className="bg-green-50 text-green-700 border border-green-100 rounded px-1 text-[9px] font-black uppercase">PAID</span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="p-4 text-center text-gray-400 italic">No previous payments logged.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t">
              <Button type="button" variant="outline" onClick={() => setViewModalOpen(false)}>Close Details</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Import Sales CSV Modal */}
      <Modal open={importModalOpen} onClose={() => {
        setImportModalOpen(false)
        setCsvFile(null)
        setImportedRows([])
        setImportErrors([])
      }} title="Import Sales CSV" size="lg">
        <div className="space-y-4 text-xs">
          <div>
            <h4 className="font-bold text-gray-900 mb-1">CSV Template Columns Required:</h4>
            <p className="text-gray-500 font-medium leading-relaxed">
              Ensure your CSV file contains the following column headers. Names must match exactly:
            </p>
            <div className="mt-2 p-2 bg-gray-50 rounded-lg font-mono text-[10px] text-gray-600 border border-gray-150 select-all overflow-x-auto whitespace-nowrap">
              DATE,NAME,MAIL ID,PHONE NO,COURSE DETAILS,TOTAL AMOUNT,PRE REGISTRATION,POST REGISTRATION (DUE),POC
            </div>
            <p className="text-[10px] text-orange-600 font-semibold mt-1.5 flex items-center gap-1">
              <AlertCircle className="h-3 w-3 text-orange-500" /> Note: pre-registration is the amount paid, post-registration is the pending amount.
            </p>
          </div>

          {/* Upload Area */}
          {!csvFile ? (
            <div className="relative flex flex-col items-center justify-center border-2 border-dashed border-gray-300 bg-gray-50 hover:bg-gray-100/50 rounded-xl p-6 text-center cursor-pointer transition-colors duration-150">
              <input
                type="file"
                accept=".csv"
                onChange={handleCsvFileSelect}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <Upload className="h-8 w-8 text-gray-400 mb-2" />
              <p className="font-bold text-gray-700">Drag and drop your CSV file here</p>
              <p className="text-gray-400 text-[10px] mt-0.5">or click to browse from files (.csv)</p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-orange-50/50 border border-orange-200/50 rounded-xl">
                <div className="flex items-center gap-2 min-w-0">
                  <FileSpreadsheet className="h-5 w-5 text-orange-500 flex-shrink-0" />
                  <div className="min-w-0">
                    <span className="font-bold text-gray-800 block truncate text-[11px]">{csvFile.name}</span>
                    <span className="text-[10px] text-gray-400 font-medium">{(csvFile.size / 1024).toFixed(1)} KB • {importedRows.length} rows parsed</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCsvFile(null)
                    setImportedRows([])
                    setImportErrors([])
                  }}
                  className="p-1 rounded-full hover:bg-orange-100 text-gray-500 transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Data Preview */}
              {importedRows.length > 0 && (
                <div className="space-y-1.5">
                  <span className="font-bold text-gray-900 block">Parsed Records Preview (First 3 rows)</span>
                  <div className="border border-gray-150 rounded-lg overflow-hidden bg-white">
                    <table className="min-w-full text-left divide-y">
                      <thead className="bg-gray-50 text-[9px] font-bold text-gray-500 uppercase">
                        <tr>
                          <th className="p-1.5">Name</th>
                          <th className="p-1.5">Email</th>
                          <th className="p-1.5">Phone</th>
                          <th className="p-1.5">Course Details</th>
                          <th className="p-1.5 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y text-gray-700 text-[10px]">
                        {importedRows.slice(0, 3).map((row, idx) => (
                          <tr key={idx} className="hover:bg-gray-50">
                            <td className="p-1.5 font-bold truncate max-w-[110px]">{row['NAME'] || row.name || '-'}</td>
                            <td className="p-1.5 truncate max-w-[110px] text-gray-500">{row['MAIL ID'] || row.email || '-'}</td>
                            <td className="p-1.5">{row['PHONE NO'] || row.mobile || '-'}</td>
                            <td className="p-1.5 truncate max-w-[130px] font-semibold">{row['COURSE DETAILS'] || row.courseName || '-'}</td>
                            <td className="p-1.5 text-right font-bold text-gray-900">{formatCurrency(Number(row['TOTAL AMOUNT'] || row.totalCourseFee || 0))}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Warnings & Errors */}
          {importErrors.length > 0 && (
            <div className="p-3 bg-red-50 text-red-700 rounded-xl border border-red-200 space-y-1">
              <span className="font-bold text-red-800 flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5" /> Validation / Import Issues ({importErrors.length})
              </span>
              <div className="max-h-24 overflow-y-auto text-[10px] font-medium divide-y divide-red-150/40 pr-1">
                {importErrors.map((err, idx) => (
                  <div key={idx} className="py-1">{err}</div>
                ))}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex justify-end gap-1.5 pt-2 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setImportModalOpen(false)
                setCsvFile(null)
                setImportedRows([])
                setImportErrors([])
              }}
              className="text-xs h-8"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={importedRows.length === 0 || importing}
              onClick={executeImport}
              className="bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs h-8"
            >
              {importing ? 'Importing...' : `Confirm Import (${importedRows.length} Rows)`}
            </Button>
          </div>
        </div>
      </Modal>

      {/* ── Delete Enrollment — Two-Step Confirmation Modal ── */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
            {/* Header */}
            <div className="bg-red-600 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trash2 className="h-5 w-5 text-white" />
                <h2 className="text-base font-bold text-white">Delete Enrollment</h2>
              </div>
              <button
                onClick={() => { setDeleteTarget(null); setDeleteStep(1); setDeleteConfirmText('') }}
                className="text-white/70 hover:text-white transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-4">
              {/* Enrollment info */}
              <div className="rounded-xl bg-gray-50 border border-gray-200 p-3 space-y-1">
                <p className="text-sm font-bold text-gray-900">{deleteTarget.studentName}</p>
                <p className="text-xs text-gray-500">{deleteTarget.studentMobile} · {deleteTarget.studentEmail}</p>
                <p className="text-xs text-gray-600 font-medium">{deleteTarget.courseName}</p>
                <div className="flex gap-4 pt-1">
                  <span className="text-xs text-gray-500">Total: <span className="font-bold text-gray-800">{formatCurrency(deleteTarget.totalCourseFee)}</span></span>
                  <span className="text-xs text-gray-500">Paid: <span className="font-bold text-green-700">{formatCurrency(deleteTarget.paidAmount)}</span></span>
                  <span className="text-xs text-gray-500">Due: <span className="font-bold text-red-600">{formatCurrency(deleteTarget.pendingAmount)}</span></span>
                </div>
              </div>

              {deleteStep === 1 ? (
                <>
                  <div className="flex items-start gap-3 p-3 bg-red-50 border border-red-200 rounded-xl">
                    <AlertCircle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
                    <p className="text-xs text-red-700">
                      This will permanently delete the enrollment, all associated payments, and sales records. <strong>This cannot be undone.</strong>
                    </p>
                  </div>
                  <div className="flex gap-2 pt-1">
                    <Button variant="outline" onClick={() => setDeleteTarget(null)} className="flex-1 text-sm">
                      Cancel
                    </Button>
                    <Button
                      onClick={() => setDeleteStep(2)}
                      className="flex-1 bg-red-600 hover:bg-red-700 text-white text-sm font-bold"
                    >
                      Yes, Proceed
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <p className="text-sm font-semibold text-gray-700 mb-2">
                      Type <span className="font-bold text-red-600 bg-red-50 px-1.5 py-0.5 rounded">DELETE</span> to confirm:
                    </p>
                    <Input
                      autoFocus
                      placeholder="Type DELETE here"
                      value={deleteConfirmText}
                      onChange={e => setDeleteConfirmText(e.target.value)}
                      className="font-mono tracking-widest"
                    />
                  </div>
                  <div className="flex gap-2 pt-1">
                    <Button variant="outline" onClick={() => { setDeleteStep(1); setDeleteConfirmText('') }} className="flex-1 text-sm">
                      Back
                    </Button>
                    <Button
                      onClick={handleDeleteEnrollment}
                      disabled={deleteConfirmText !== 'DELETE' || deleting}
                      className="flex-1 bg-red-600 hover:bg-red-700 text-white text-sm font-bold disabled:opacity-40"
                    >
                      {deleting ? 'Deleting...' : 'Delete Permanently'}
                    </Button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ═══ FEEDBACK MODAL ═══ */}
      {feedbackModalOpen && feedbackEnrollment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setFeedbackModalOpen(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            {feedbackSuccess ? (
              <div className="text-center py-8">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircle className="w-8 h-8 text-green-500" />
                </div>
                <h3 className="text-lg font-bold text-gray-900 mb-1">Feedback Submitted!</h3>
                <p className="text-sm text-gray-500">POC <strong>{feedbackEnrollment.poc}</strong> will see this feedback.</p>
                <div className="flex justify-center gap-1 mt-3">
                  {[1,2,3,4,5].map(s => (
                    <Star key={s} className={`w-6 h-6 ${s <= feedbackRating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-200'}`} />
                  ))}
                </div>
              </div>
            ) : (
              <>
                {/* Header */}
                <div className="flex items-start justify-between mb-5">
                  <div>
                    <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                      <Star className="w-5 h-5 text-yellow-500 fill-yellow-400" /> Rate POC Performance
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">Feedback will be sent to <strong>{feedbackEnrollment.poc}</strong></p>
                  </div>
                  <button onClick={() => setFeedbackModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Student Info Card */}
                <div className="bg-gray-50 rounded-xl p-3 mb-4 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0">
                    <span className="text-orange-600 font-bold text-xs">{feedbackEnrollment.studentName.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase()}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm text-gray-900 truncate">{feedbackEnrollment.studentName}</p>
                    <p className="text-xs text-gray-500 flex items-center gap-2 flex-wrap">
                      <span className="flex items-center gap-1"><Phone className="w-3 h-3"/>{feedbackEnrollment.studentMobile}</span>
                      <span className="text-gray-300">·</span>
                      <span>{feedbackEnrollment.courseName}</span>
                    </p>
                  </div>
                </div>

                {/* Star Rating */}
                <div className="mb-4">
                  <p className="text-xs font-semibold text-gray-600 mb-2">Rating <span className="text-red-500">*</span></p>
                  <div className="flex items-center gap-2">
                    {[1,2,3,4,5].map(star => (
                      <button key={star}
                        onMouseEnter={() => setFeedbackHover(star)}
                        onMouseLeave={() => setFeedbackHover(0)}
                        onClick={() => setFeedbackRating(star)}
                        className="transition-transform hover:scale-110 focus:outline-none">
                        <Star className={`w-9 h-9 transition-colors ${
                          star <= (feedbackHover || feedbackRating)
                            ? 'text-yellow-400 fill-yellow-400'
                            : 'text-gray-200 fill-gray-100'
                        }`} />
                      </button>
                    ))}
                    {feedbackRating > 0 && (
                      <span className={`ml-2 text-sm font-bold ${
                        feedbackRating >= 4 ? 'text-green-600' : feedbackRating === 3 ? 'text-yellow-600' : 'text-red-500'
                      }`}>
                        {feedbackRating === 5 ? 'Excellent!' : feedbackRating === 4 ? 'Good' : feedbackRating === 3 ? 'Average' : feedbackRating === 2 ? 'Poor' : 'Very Poor'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Category */}
                <div className="mb-4">
                  <p className="text-xs font-semibold text-gray-600 mb-2">Category</p>
                  <div className="flex flex-wrap gap-2">
                    {['General','Course Quality','Support','Payment','Communication','Other'].map(cat => (
                      <button key={cat} onClick={() => setFeedbackCategory(cat)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                          feedbackCategory === cat
                            ? 'bg-orange-500 text-white border-orange-500 shadow-sm'
                            : 'bg-white text-gray-600 border-gray-200 hover:border-orange-300 hover:text-orange-600'
                        }`}>
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Comments */}
                <div className="mb-5">
                  <p className="text-xs font-semibold text-gray-600 mb-2">Comments <span className="text-gray-400 font-normal">(optional)</span></p>
                  <textarea value={feedbackText} onChange={e => setFeedbackText(e.target.value)}
                    rows={3} placeholder="Describe the POC's performance, issues, or highlights..."
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 resize-none placeholder:text-gray-400" />
                </div>

                {/* Actions */}
                <div className="flex gap-3">
                  <Button variant="outline" className="flex-1" onClick={() => setFeedbackModalOpen(false)}>Cancel</Button>
                  <Button
                    className={`flex-1 text-white gap-2 font-bold ${feedbackRating === 0 ? 'bg-gray-300 cursor-not-allowed' : 'bg-orange-500 hover:bg-orange-600'}`}
                    onClick={handleSubmitFeedback}
                    disabled={feedbackRating === 0 || submittingFeedback}>
                    {submittingFeedback
                      ? <><RefreshCw className="w-4 h-4 animate-spin"/> Sending…</>
                      : <><Send className="w-4 h-4"/> Submit Feedback</>}
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ═══ 2ND INSTALLMENT DATE PROMPT ═══ */}
      {showInstallmentPrompt && viewEnrollment && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <button className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowInstallmentPrompt(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden">
            <div className="bg-gradient-to-br from-orange-500 to-orange-600 px-5 py-4 text-white">
              <h3 className="text-base font-bold">1st Installment Received ✓</h3>
              <p className="text-xs text-orange-100 mt-0.5">Set due date for the 2nd installment</p>
            </div>
            <div className="p-5 space-y-4">
              <div className="bg-gray-50 rounded-xl p-3 text-sm">
                <p className="text-gray-600">Student: <strong>{viewEnrollment.studentName}</strong></p>
                <p className="text-gray-600">Pending: <strong className="text-red-600">₹{viewEnrollment.pendingAmount.toLocaleString()}</strong></p>
              </div>
              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1.5">2nd Installment Due Date *</label>
                <input
                  type="date"
                  value={installmentDueDate}
                  onChange={e => setInstallmentDueDate(e.target.value)}
                  min={new Date().toISOString().slice(0, 10)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                />
                <p className="text-[10px] text-gray-400 mt-1">You'll get a reminder 3 days before. After due date it goes OVERDUE.</p>
              </div>
              <div className="flex gap-3">
                <Button size="sm" variant="outline" className="flex-1" onClick={() => setShowInstallmentPrompt(false)}>Skip</Button>
                <Button
                  size="sm"
                  disabled={!installmentDueDate || savingInstallmentDate}
                  onClick={handleSaveInstallmentDate}
                  className="flex-1 bg-orange-500 hover:bg-orange-600 text-white"
                >
                  {savingInstallmentDate ? <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
                  Set Date
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══ CALL LOG DUE DATE PROMPT ═══ */}
      {callDueDatePrompt && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <button className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setCallDueDatePrompt(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden">
            <div className="bg-gradient-to-br from-blue-500 to-blue-600 px-5 py-4 text-white">
              <h3 className="text-base font-bold">Call Logged ✓</h3>
              <p className="text-xs text-blue-100 mt-0.5">Set next payment due date for reminder</p>
            </div>
            <div className="p-5 space-y-4">
              <div className="bg-gray-50 rounded-xl p-3 text-sm">
                <p className="text-gray-600">Student: <strong>{callDueDatePrompt.enrollment.studentName}</strong></p>
                <p className="text-gray-600">Pending: <strong className="text-red-600">₹{callDueDatePrompt.enrollment.pendingAmount.toLocaleString()}</strong></p>
              </div>
              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1.5">Payment Due Date *</label>
                <input
                  type="date"
                  value={callDueDate}
                  onChange={e => setCallDueDate(e.target.value)}
                  min={new Date().toISOString().slice(0, 10)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
                <p className="text-[10px] text-gray-400 mt-1">Reminder will appear on this date in the dashboard.</p>
              </div>
              <div className="flex gap-3">
                <Button size="sm" variant="outline" className="flex-1" onClick={() => setCallDueDatePrompt(null)}>Cancel</Button>
                <Button
                  size="sm"
                  disabled={!callDueDate || savingCallLog}
                  onClick={handleConfirmCallLog}
                  className="flex-1 bg-blue-500 hover:bg-blue-600 text-white"
                >
                  {savingCallLog ? <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
                  Set Date & Log Call
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══ SEND REMINDER MODAL ═══ */}
      {reminderOpen && reminderStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setReminderOpen(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-gray-900">Send Payment Reminder</h3>
                <p className="text-xs text-gray-500 mt-0.5">{reminderStudent.studentName} • {reminderStudent.courseName}</p>
              </div>
              <button onClick={() => setReminderOpen(false)} className="text-gray-400 hover:text-gray-600 text-xl">×</button>
            </div>
            <div className="p-6 space-y-4">
              {/* Method selection */}
              {!reminderMethod && (
                <div className="space-y-3">
                  <p className="text-sm font-medium text-gray-700">Choose how to send the reminder:</p>
                  <div className="grid grid-cols-2 gap-3">
                    <button onClick={() => setReminderMethod('whatsapp')}
                      className="flex flex-col items-center gap-2 p-4 rounded-xl border-2 border-gray-200 hover:border-green-400 hover:bg-green-50 transition-all">
                      <Phone className="w-6 h-6 text-green-600" />
                      <span className="text-sm font-bold text-gray-700">WhatsApp</span>
                    </button>
                    <button onClick={() => setReminderMethod('email')}
                      className="flex flex-col items-center gap-2 p-4 rounded-xl border-2 border-gray-200 hover:border-blue-400 hover:bg-blue-50 transition-all">
                      <Mail className="w-6 h-6 text-blue-600" />
                      <span className="text-sm font-bold text-gray-700">Email</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Amount input after method selection */}
              {reminderMethod && (
                <div className="space-y-4">
                  <div className="bg-gray-50 rounded-xl p-3 space-y-1">
                    <p className="text-xs text-gray-500">Student: <strong>{reminderStudent.studentName}</strong></p>
                    <p className="text-xs text-gray-500">Course: <strong>{reminderStudent.courseName}</strong></p>
                    <p className="text-xs text-gray-500">Method: <strong className={reminderMethod === 'whatsapp' ? 'text-green-600' : 'text-blue-600'}>{reminderMethod === 'whatsapp' ? 'WhatsApp' : 'Email'}</strong></p>
                  </div>
                  <div>
                    <label className="text-sm font-semibold text-gray-700 block mb-1">Reminder Amount (₹)</label>
                    <Input
                      type="number"
                      value={reminderAmount}
                      onChange={e => setReminderAmount(e.target.value)}
                      placeholder="Enter pending amount"
                      className="text-lg font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-semibold text-gray-700 block mb-1">Clear Before Date</label>
                    <Input
                      type="date"
                      value={reminderDueDate}
                      onChange={e => setReminderDueDate(e.target.value)}
                      className="text-sm"
                    />
                  </div>
                  <div className="flex gap-3">
                    <Button variant="outline" className="flex-1" onClick={() => setReminderMethod(null)}>Back</Button>
                    <Button
                      className={`flex-1 text-white font-bold ${reminderMethod === 'whatsapp' ? 'bg-green-500 hover:bg-green-600' : 'bg-blue-500 hover:bg-blue-600'}`}
                      disabled={!reminderAmount || reminderSending}
                      onClick={async () => {
                        setReminderSending(true)
                        try {
                          const res = await authFetch('/operations/send-reminder', {
                            method: 'POST',
                            body: JSON.stringify({
                              studentName: reminderStudent.studentName,
                              studentEmail: reminderStudent.studentEmail,
                              studentMobile: reminderStudent.studentMobile,
                              amount: Number(reminderAmount),
                              paidAmount: reminderStudent.paidAmount,
                              dueDate: reminderDueDate ? new Date(reminderDueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : undefined,
                              courseName: reminderStudent.courseName,
                              method: reminderMethod,
                            }),
                          })
                          const data = await res.json()
                          if (data.success) {
                            if (reminderMethod === 'whatsapp' && data.whatsappUrl) {
                              // Use location.assign to avoid popup blocker
                              const link = document.createElement('a')
                              link.href = data.whatsappUrl
                              link.target = '_blank'
                              link.rel = 'noopener noreferrer'
                              document.body.appendChild(link)
                              link.click()
                              document.body.removeChild(link)
                            }
                            addToast({ title: 'Reminder Sent', description: `${reminderMethod === 'whatsapp' ? 'WhatsApp' : 'Email'} reminder sent to ${reminderStudent.studentName}`, type: 'success' })
                            setReminderOpen(false)
                          } else {
                            addToast({ title: 'Failed', description: data.message || 'Could not send reminder', type: 'error' })
                          }
                        } catch (e: any) {
                          addToast({ title: 'Error', description: e.message || 'Failed to send', type: 'error' })
                        } finally {
                          setReminderSending(false)
                        }
                      }}
                    >
                      {reminderSending ? <RefreshCw className="w-4 h-4 animate-spin mr-1" /> : <Send className="w-4 h-4 mr-1" />}
                      Send Reminder
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
