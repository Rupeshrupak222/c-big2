"use client"

import React, { useEffect, useMemo, useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Copy, CreditCard, Link2, Plus, RefreshCw, Search, Send } from 'lucide-react'
import { authFetch, getAuthUserId, syncCurrentUserProfile } from '@/lib/auth'
import { formatCurrency } from '@/lib/utils'
import { ToastContainer, useToast } from '@/components/ui/toast'
import { AddPaymentModal } from '@/components/payments/add-payment-modal'
import { DiscountApprovalsPanel } from '@/components/payments/discount-approvals-panel'
import { apiUrl } from '@/lib/api-base'
import { TLPendingPayments } from './tl-pending-payments'

type CourseOption = {
  id: string
  name: string
  category: string
  price: number
  durationDays: number
}

type TeamMemberOption = {
  id: string
  name: string
  mobile?: string
  email?: string
  isActive?: boolean
}

// Offline course categories that determine pricing
const OFFLINE_HIGH_PRICE_CATEGORIES = [
  'data science', 'data analytics', 'gen ai', 'generative ai', 'full stack', 'cyber security', 'cybersecurity'
]
const OFFLINE_VLSI_CATEGORIES = ['vlsi']

function offlinePriceFor(courseName: string, category: string): number {
  const name = courseName.toLowerCase()
  const cat = category.toLowerCase()
  if (OFFLINE_VLSI_CATEGORIES.some(k => name.includes(k) || cat.includes(k))) return 80000
  if (OFFLINE_HIGH_PRICE_CATEGORIES.some(k => name.includes(k) || cat.includes(k))) return 60000
  return 45000
}

function registrationFeeFor(price: number) {
  if (price <= 5000) return 1500    // ₹3,000 / ₹3,500 / ₹5,000 → ₹1,500
  if (price >= 15000) return 2000   // ₹15,000 → ₹2,000
  // offline prices
  if (price === 45000 || price === 60000 || price === 80000) return 8000
  // default
  return 1500
}

function defaultPriceFor(duration: string, deliveryType: string) {
  if (!duration) return 0
  if (deliveryType === 'offline') {
    // offline always 6 months, price depends on course — return 0 so course-based logic sets it
    return 0
  }
  switch (duration) {
    case '1':
      return 3000
    case '45':
      return 3500
    case '3':
      return 5000
    case '6':
      return 15000
    default:
      return 0
  }
}

function whatsappPhone(value: string) {
  const digits = value.replace(/\D/g, '')
  if (digits.length === 10) return `91${digits}`
  return digits
}

function formatStudentName(value: string) {
  return value
    .replace(/[^a-zA-Z\s]/g, '')
    .replace(/\s+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ')
}

function formatStudentNameInput(value: string) {
  const hasTrailingSpace = /\s$/.test(value)
  const formatted = formatStudentName(value)
  return hasTrailingSpace && formatted ? `${formatted} ` : formatted
}

function isValidName(value: string) {
  return /^[A-Z][a-z]*(?: [A-Z][a-z]*)*$/.test(value.trim())
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
}

export function TLPayments() {
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [courses, setCourses] = useState<CourseOption[]>([])
  const [members, setMembers] = useState<TeamMemberOption[]>([])
  const [studentName, setStudentName] = useState('')
  const [studentEmail, setStudentEmail] = useState('')
  const [studentMobile, setStudentMobile] = useState('')
  const [courseId, setCourseId] = useState('')
  const [salespersonId, setSalespersonId] = useState('')
  const [deliveryType, setDeliveryType] = useState('')
  const [duration, setDuration] = useState('')
  const [customPrice, setCustomPrice] = useState('')
  const [generatedLink, setGeneratedLink] = useState('')
  const [generatedAmount, setGeneratedAmount] = useState(0)
  const [loadingOptions, setLoadingOptions] = useState(false)
  const [creatingLink, setCreatingLink] = useState(false)
  const [activeView, setActiveView] = useState<'registration' | 'pending'>('registration')
  const [paymentsList, setPaymentsList] = useState<{ id: string; studentCode?: string | null; student: string; course: string; amount: number; dueAmount?: number; status: string; date: string | Date; member?: string }[]>([])
  const [completingId, setCompletingId] = useState<string | null>(null)
  const [addPaymentOpen, setAddPaymentOpen] = useState(false)
  const [paymentSummary, setPaymentSummary] = useState<{ collected: number; pending: number; total: number }>({ collected: 0, pending: 0, total: 0 })
  const { toasts, addToast, removeToast } = useToast()

  const selectedCourse = useMemo(
    () => courses.find(course => course.id === courseId) || null,
    [courses, courseId],
  )

  // when delivery type changes, fix duration to '6' for offline
  React.useEffect(() => {
    if (deliveryType === 'offline') {
      setDuration('6')
    }
  }, [deliveryType])

  // when duration, delivery type, or course changes, set default price
  React.useEffect(() => {
    if (deliveryType === 'offline') {
      if (selectedCourse) {
        const p = offlinePriceFor(selectedCourse.name, selectedCourse.category)
        setCustomPrice(String(p))
      }
    } else {
      const p = defaultPriceFor(duration, deliveryType)
      if (p > 0) setCustomPrice(String(p))
    }
  }, [duration, deliveryType, selectedCourse])

  useEffect(() => {
    loadOptions()
  }, [])

  // Auto-poll payments list every 30 seconds so new payments appear without manual refresh
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const paymentsRes = await authFetch('/team-leader/payments')
        const paymentsData = await paymentsRes.json()
        if (paymentsRes.ok && paymentsData.success && paymentsData.payments) {
          setPaymentsList(paymentsData.payments.map((p: any) => ({
            id: p.id,
            studentCode: p.studentCode || null,
            student: p.studentName || 'Unknown',
            course: p.courseName || 'Unknown',
            amount: Number(p.paymentStatus === 'PAID' ? (p.amountPaid || 0) : (p.dueAmount || p.amountPaid || 0)),
            dueAmount: Number(p.dueAmount ?? 0),
            status: (p.paymentStatus || '').toLowerCase() === 'paid' && Number(p.dueAmount ?? 0) <= 0 ? 'paid' : 'pending',
            date: p.paidAt || p.createdAt || '',
            member: p.salespersonName || '',
          })))
          if (paymentsData.summary) setPaymentSummary(paymentsData.summary)
        }
      } catch { /* silent — will retry on next interval */ }
    }, 30000)
    return () => clearInterval(interval)
  }, [])

  async function handleCompletePayment(paymentId: string, studentLabel: string) {
    setCompletingId(paymentId)
    try {
      const res = await authFetch(`/team-leader/payments/${paymentId}/complete`, {
        method: 'POST',
        body: JSON.stringify({}),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Unable to complete payment')
      }
      addToast({ title: 'Payment Completed', description: `${studentLabel} marked paid.`, type: 'success' })
      await loadOptions()
    } catch (err) {
      addToast({ title: 'Error', description: err instanceof Error ? err.message : 'Unable to complete payment', type: 'error' })
    } finally {
      setCompletingId(null)
    }
  }

  async function loadOptions() {
    setLoadingOptions(true)
    try {
      await syncCurrentUserProfile()
      const userId = getAuthUserId()
      const coursesResponse = await fetch(apiUrl('/courses'))
      const coursesData = await coursesResponse.json()

      if (!coursesResponse.ok) throw new Error(coursesData.message || 'Unable to load courses')

      const activeCourses = (coursesData.courses || []) as CourseOption[]
      setCourses(activeCourses)
      setCourseId(current => current || '')

      if (!userId) {
        setMembers([])
        addToast({ title: 'Profile Sync Needed', description: 'Refresh once or login again as team leader.', type: 'error' })
        return
      }

      const membersResponse = await authFetch('/team-leader/team-members')
      const membersData = await membersResponse.json()
      const teamMembers = membersResponse.ok
        ? ((membersData.teamMembers || []) as TeamMemberOption[]).filter(member => member.isActive !== false)
        : []
      const activeMembers = [{ id: userId, name: 'Me (Team Leader)' }, ...teamMembers]

      setMembers(activeMembers)
      setSalespersonId(current => current || userId)

      if (!membersResponse.ok) {
        addToast({
          title: 'Team Members Not Loaded',
          description: 'You can still create the sale as team leader.',
          type: 'info',
        })
      }
    } catch (error) {
      addToast({
        title: 'Load Failed',
        description: error instanceof Error ? error.message : 'Unable to load payment form.',
        type: 'error',
      })
    } finally {
      setLoadingOptions(false)
    }

    // Load real payments data from API
    try {
      const paymentsRes = await authFetch('/team-leader/payments')
      const paymentsData = await paymentsRes.json()
      if (paymentsRes.ok && paymentsData.success && paymentsData.payments) {
        if (paymentsData.summary) setPaymentSummary(paymentsData.summary)
        setPaymentsList(paymentsData.payments.map((p: any) => ({
          id: p.id,
          studentCode: p.studentCode || null,
          student: p.studentName || 'Unknown',
          course: p.courseName || 'Unknown',
          amount: Number(p.paymentStatus === 'PAID' ? (p.amountPaid || 0) : (p.dueAmount || p.amountPaid || 0)),
          dueAmount: Number(p.dueAmount ?? 0),
          status: (p.paymentStatus || '').toLowerCase() === 'paid' && Number(p.dueAmount ?? 0) <= 0 ? 'paid' : 'pending',
          date: p.paidAt || p.createdAt || '',
          member: p.salespersonName || '',
        })))
      }
    } catch { /* ignore — payments list is supplementary */ }
  }

  async function handleRefresh() {
    setStudentName('')
    setStudentEmail('')
    setStudentMobile('')
    setGeneratedLink('')
    setGeneratedAmount(0)
      setDeliveryType('online')
      setDuration('1')
      setCustomPrice('')
    await loadOptions()
  }

  async function handleGenerateLink() {
    await syncCurrentUserProfile()
    const userId = getAuthUserId()
    if (!userId) {
      addToast({ title: 'Login Required', description: 'Please login again as team leader.', type: 'error' })
      return
    }

    const finalSalespersonId = salespersonId || userId

   if (!studentName.trim() || !studentMobile.trim() || !studentEmail.trim() || !courseId || !finalSalespersonId || !customPrice.trim()) {
     addToast({ title: 'Missing Details', description: 'Name, mobile, email, course, price, and seller are required.', type: 'error' })
      return
    }

    if (!isValidName(studentName)) {
      addToast({ title: 'Invalid Name', description: 'Use letters only. First letter should be capital.', type: 'error' })
      return
    }

    if (studentMobile.length !== 10) {
      addToast({ title: 'Invalid Mobile', description: 'Mobile number must be exactly 10 digits after +91.', type: 'error' })
      return
    }

    if (!isValidEmail(studentEmail)) {
      addToast({ title: 'Invalid Email', description: 'Enter a valid email address only.', type: 'error' })
         }

         const priceNum = parseInt(customPrice, 10)
         if (isNaN(priceNum) || priceNum <= 0) {
           addToast({ title: 'Invalid Price', description: 'Please enter a valid price amount.', type: 'error' })
      return
    }
    setCreatingLink(true)
    setGeneratedLink('')
    try {
      const returnUrl = window.location.protocol === 'https:'
        ? `${window.location.origin}/pay/register/success`
        : undefined
      // SECURITY: We send only student identifiers + the course/delivery selection.
      // The registration fee is ALWAYS computed server-side from the course price in
      // the database — the client never sends an authoritative amount. deliveryType is
      // sent only so the server can pick the correct fee tier (online vs offline).
      const response = await authFetch('/team-leader/registration-payment-link', {
        method: 'POST',
        body: JSON.stringify({
          studentName: studentName.trim(),
          email: studentEmail.trim().toLowerCase(),
          mobile: studentMobile,
          courseId,
          salespersonId: finalSalespersonId,
          paymentBaseUrl: window.location.origin,
          returnUrl,
          deliveryType,
          duration: parseInt(duration, 10),
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Unable to create payment link')

      setGeneratedLink(data.paymentLink)
      // Display the server-authoritative amount returned by the backend.
      setGeneratedAmount(Number(data.amount || data.order?.order_amount || 0))
      addToast({ title: 'Payment Link Ready', description: 'Registration link created successfully.', type: 'success' })
    } catch (error) {
      addToast({
        title: 'Link Failed',
        description: error instanceof Error ? error.message : 'Unable to create payment link.',
        type: 'error',
      })
    } finally {
      setCreatingLink(false)
    }
  }

  async function handleCopyLink() {
    if (!generatedLink) return
    await navigator.clipboard.writeText(generatedLink)
    addToast({ title: 'Copied', description: 'Payment link copied.', type: 'success' })
  }

  function handleWhatsappShare() {
    if (!generatedLink) return
    const courseText = selectedCourse ? selectedCourse.name : 'your selected course'
    const message = [
      `Hi ${studentName.trim() || 'Student'},`,
      `Adyapan registration payment link for ${courseText}:`,
      generatedLink,
    ].join('\n')
    window.open(`https://wa.me/${whatsappPhone(studentMobile)}?text=${encodeURIComponent(message)}`, '_blank')
  }

  const filtered = paymentsList.filter(p => {
    const mf = filter === 'all' || p.status === filter
    const ms = p.student.toLowerCase().includes(search.toLowerCase()) || p.course.toLowerCase().includes(search.toLowerCase())
    return mf && ms
  })

  // Use enrollment-based summary from backend (matches dashboard Team Revenue / Pending)
  const collected = paymentSummary.collected
  const pending = paymentSummary.pending
  const formatPaymentDate = (date: string | Date) =>
    date instanceof Date ? date.toLocaleDateString() : new Date(date).toLocaleDateString()

  return (
    <div className="p-4 sm:p-6 space-y-6 min-h-screen">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">Payments</h1>
          <p className="text-sm text-gray-500 mt-0.5">Team-related payment tracking.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setAddPaymentOpen(true)} className="bg-orange-500 hover:bg-orange-600 text-white">
            <Plus className="h-4 w-4 mr-2" />
            Add Payment
          </Button>
          <Button variant="outline" onClick={handleRefresh} disabled={loadingOptions}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loadingOptions ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit">
        <button
          onClick={() => setActiveView('registration')}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${activeView === 'registration' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
        >
          Registration Links
        </button>
        <button
          onClick={() => setActiveView('pending')}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${activeView === 'pending' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
        >
          Pending / Balance Links
        </button>
      </div>

      {activeView === 'pending' ? (
        <TLPendingPayments />
      ) : (
      <>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.1fr)_minmax(340px,0.9fr)] gap-5">
        <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="h-9 w-9 rounded-lg bg-orange-50 flex items-center justify-center">
                  <Link2 className="h-4 w-4 text-orange-500" />
                </div>
                <div>
                  <p className="font-semibold text-gray-900">Registration Payment Link</p>
                  <p className="text-xs text-gray-500">Only team leader login can create this link.</p>
                </div>
              </div>
              <div>
                <Badge className="bg-orange-50 text-orange-700 border-0">
                  Reg. {formatCurrency(
                    deliveryType === 'offline'
                      ? 8000
                      : registrationFeeFor(parseInt(customPrice || '0', 10) || (selectedCourse ? Number(selectedCourse.price) : 0))
                  )}
                </Badge>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Input
                placeholder="Student Name"
                value={studentName}
                onChange={event => setStudentName(formatStudentNameInput(event.target.value))}
                onBlur={() => setStudentName(formatStudentName(studentName))}
              />
              <div className="flex h-10 overflow-hidden rounded-md border border-input bg-background">
                <span className="flex items-center border-r border-input bg-gray-50 px-3 text-sm font-semibold text-gray-600">+91</span>
                <Input
                  className="h-full rounded-none border-0 focus-visible:ring-0"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="10 digit mobile"
                  value={studentMobile}
                  onChange={event => setStudentMobile(event.target.value.replace(/\D/g, '').slice(0, 10))}
                />
              </div>
              <Input
                type="email"
                placeholder="Email address"
                value={studentEmail}
                onChange={event => setStudentEmail(event.target.value.trim().toLowerCase())}
              />
              <select
                className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={salespersonId}
                onChange={event => setSalespersonId(event.target.value)}
              >
                <option value="">Select team member</option>
                {members.map(member => (
                  <option key={member.id} value={member.id}>{member.name}</option>
                ))}
              </select>
            </div>

            <select
              className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={courseId}
              onChange={event => setCourseId(event.target.value)}
            >
              <option value="">Select course</option>
              {courses.map(course => (
                <option key={course.id} value={course.id}>
                  {course.name} - {course.category}
                </option>
              ))}
            </select>

           {/* Online / Offline + Duration + Amount */}
           <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
             <select
               className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
               value={deliveryType}
               onChange={event => setDeliveryType(event.target.value)}
             >
               <option value="">Select delivery type</option>
               <option value="online">Online</option>
               <option value="offline">Offline</option>
             </select>
             <select
               className={`h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ${deliveryType === 'offline' ? 'appearance-none bg-gray-100 cursor-not-allowed' : ''}`}
               value={duration}
               onChange={event => setDuration(event.target.value)}
               disabled={deliveryType === 'offline'}
             >
               <option value="">Select duration</option>
               {deliveryType === 'offline' ? (
                 <option value="6">6 Months</option>
               ) : (
                 <>
                   <option value="1">1 Month</option>
                   <option value="45">45 Days</option>
                   <option value="3">3 Months</option>
                   <option value="6">6 Months</option>
                 </>
               )}
             </select>
             <Input
               type="number"
               placeholder="Price amount"
               value={customPrice}
               readOnly
               tabIndex={-1}
               className="bg-gray-100 cursor-not-allowed font-semibold focus:ring-0 focus:border-gray-200"
               min="0"
             />
           </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <Button className="bg-orange-500 hover:bg-orange-600 text-white" onClick={handleGenerateLink} disabled={creatingLink || loadingOptions}>
                <CreditCard className="h-4 w-4 mr-2" />
                {creatingLink ? 'Generating...' : 'Generate Registration Link'}
              </Button>
              <Button variant="outline" onClick={handleCopyLink} disabled={!generatedLink}>
                <Copy className="h-4 w-4 mr-2" />
                Copy
              </Button>
              <Button variant="outline" onClick={handleWhatsappShare} disabled={!generatedLink}>
                <Send className="h-4 w-4 mr-2" />
                WhatsApp
              </Button>
            </div>

            {generatedLink && (
              <div className="rounded-lg border border-orange-100 bg-orange-50 p-3">
                <p className="text-xs font-semibold text-orange-700 mb-1">Amount: {formatCurrency(generatedAmount)}</p>
                <p className="break-all text-sm text-gray-700">{generatedLink}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-4">
          <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900"><CardContent className="p-4"><p className="text-xs text-gray-400 uppercase font-semibold">Collected</p><p className="text-xl font-bold text-emerald-600 mt-1">{formatCurrency(collected)}</p></CardContent></Card>
          <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900"><CardContent className="p-4"><p className="text-xs text-gray-400 uppercase font-semibold">Pending</p><p className="text-xl font-bold text-yellow-600 mt-1">{formatCurrency(pending)}</p></CardContent></Card>
          <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900"><CardContent className="p-4"><p className="text-xs text-gray-400 uppercase font-semibold">Total</p><p className="text-xl font-bold text-gray-900 mt-1">{formatCurrency(collected + pending)}</p></CardContent></Card>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <div className="flex gap-2">
          {['all','paid','pending'].map(s => (
            <Badge key={s} variant={filter === s ? 'default' : 'outline'} className="cursor-pointer capitalize" onClick={() => setFilter(s)}>{s}</Badge>
          ))}
        </div>
      </div>
      <DiscountApprovalsPanel onDecision={loadOptions} />
      <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>{['ID','Student','Course','Amount','Status','Date','Member','Action'].map(h => <th key={h} className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase text-left">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.slice((filter === 'all' ? 0 : 0), 25).map(p => (
                  <tr key={p.id} className="hover:bg-gray-50/50">
                    <td className="py-3 px-4 text-xs font-mono font-bold text-orange-600">{p.studentCode || '—'}</td>
                    <td className="py-3 px-4 text-sm font-medium text-gray-900">{p.student}</td>
                    <td className="py-3 px-4 text-sm text-gray-600">{p.course}</td>
                    <td className="py-3 px-4 text-sm font-semibold text-gray-900">{formatCurrency(p.amount)}</td>
                    <td className="py-3 px-4"><Badge className={`text-[10px] border-0 ${p.status === 'paid' ? 'bg-emerald-50 text-emerald-700' : 'bg-yellow-50 text-yellow-700'}`}>{p.status}</Badge></td>
                    <td className="py-3 px-4 text-xs text-gray-400">{formatPaymentDate(p.date)}</td>
                    <td className="py-3 px-4 text-sm text-gray-600">{p.member || '-'}</td>
                    <td className="py-3 px-4">
                      {p.status !== 'paid' ? (
                        <Button
                          size="sm"
                          disabled={completingId === p.id}
                          onClick={() => void handleCompletePayment(p.id, p.student)}
                          className="h-7 px-2.5 text-xs bg-orange-500 hover:bg-orange-600 text-white"
                        >
                          {completingId === p.id ? 'Saving...' : 'Complete Payment'}
                        </Button>
                      ) : (
                        <span className="text-xs text-emerald-600 font-medium">Completed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && <div className="text-center py-12 text-gray-400">No payments found</div>}
        </CardContent>
      </Card>
      </>
      )}
      <AddPaymentModal
        open={addPaymentOpen}
        onClose={() => setAddPaymentOpen(false)}
        onSuccess={() => { void loadOptions() }}
        endpointBase="/team-leader/payments"
      />
      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}
