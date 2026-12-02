'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, CreditCard, IndianRupee, Loader2, UserPlus } from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/form-field'
import { toast } from '@/components/ui/toast'
import { authFetch } from '@/lib/auth'
import { extractFieldErrors, sanitizeErrorMessage, toApiError } from '@/lib/api-error'
import { formatCurrency } from '@/lib/utils'
import {
  focusFirstInvalidField,
  hasFieldErrors,
  inputErrorClass,
  normalizeMobile10,
  validateEmail,
  validateMobile,
  validateNumber,
  validateRequired,
} from '@/lib/validation'

type EnrollmentOption = {
  enrollmentId: string
  studentId: string
  studentCode?: string | null
  studentName: string
  studentMobile?: string
  courseId: string
  courseName: string
  totalCourseFee: number
  discount: number
  paidAmount: number
  pendingAmount: number
  paymentStatus: string
  salespersonId: string
  salespersonName?: string
}

type CourseOption = {
  id: string
  name: string
  category: string
  price: number
  durationDays: number
}

type SalespersonOption = {
  id: string
  name: string
  role: string
  teamId?: string | null
  teamName?: string | null
}

export function AddPaymentModal({
  open,
  onClose,
  onSuccess,
  endpointBase = '/payments',
}: {
  open: boolean
  onClose: () => void
  onSuccess: () => void
  endpointBase?: '/payments' | '/team-leader/payments' | '/manager/payments'
}) {
  const [mode, setMode] = useState<'existing' | 'new'>('existing')
  const [loadingOptions, setLoadingOptions] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const formRef = useRef<HTMLFormElement | null>(null)

  const [enrollments, setEnrollments] = useState<EnrollmentOption[]>([])
  const [courses, setCourses] = useState<CourseOption[]>([])
  const [salespeople, setSalespeople] = useState<SalespersonOption[]>([])

  // Existing enrollment payment state
  const [enrollSearch, setEnrollSearch] = useState('')
  const [selectedEnrollmentId, setSelectedEnrollmentId] = useState('')
  const [existingAmountPaid, setExistingAmountPaid] = useState('')
  const [existingDiscount, setExistingDiscount] = useState('0')

  // New direct payment state
  const [studentName, setStudentName] = useState('')
  const [mobile, setMobile] = useState('')
  const [email, setEmail] = useState('')
  const [courseId, setCourseId] = useState('')
  const [salespersonId, setSalespersonId] = useState('')
  const [totalCourseFee, setTotalCourseFee] = useState('')
  const [newDiscount, setNewDiscount] = useState('0')
  const [newAmountPaid, setNewAmountPaid] = useState('')

  // Shared payment fields
  const [paymentMode, setPaymentMode] = useState('UPI')
  const [paidAt, setPaidAt] = useState(() => new Date().toISOString().slice(0, 10))

  useEffect(() => {
    if (!open) return
    setError('')
    setSuccessMsg('')
    setFieldErrors({})
    let cancelled = false
    async function load() {
      setLoadingOptions(true)
      try {
        const res = await authFetch(`${endpointBase}/options`)
        const json = await res.json().catch(() => ({}))
        if (!cancelled && res.ok && json.success) {
          const enrollRows: EnrollmentOption[] = json.enrollments || []
          const courseRows: CourseOption[] = json.courses || []
          const peopleRows: SalespersonOption[] = json.salespeople || []
          setEnrollments(enrollRows)
          setCourses(courseRows)
          setSalespeople(peopleRows)

          const firstPending = enrollRows.find(e => Number(e.pendingAmount) > 0)
          if (firstPending) {
            setMode('existing')
            setSelectedEnrollmentId(firstPending.enrollmentId)
            setExistingAmountPaid(String(firstPending.pendingAmount))
            setExistingDiscount('0')
          } else {
            setMode('new')
          }
          if (peopleRows.length > 0 && !salespersonId) {
            setSalespersonId(peopleRows[0].id)
          }
        } else if (!cancelled && !res.ok) {
          const msg = sanitizeErrorMessage(json.message, 'Could not load payment options.')
          setError(msg)
          toast.error(msg)
        }
      } catch (err) {
        if (!cancelled) {
          const msg = sanitizeErrorMessage(err, 'Unable to reach server to load payment options.')
          setError(msg)
          toast.error(msg)
        }
      } finally {
        if (!cancelled) setLoadingOptions(false)
      }
    }
    void load()
    return () => { cancelled = true }
  }, [open, endpointBase])

  const filteredEnrollments = useMemo(() => {
    const q = enrollSearch.trim().toLowerCase()
    return enrollments.filter(e => {
      if (Number(e.pendingAmount) <= 0) return false
      if (!q) return true
      return (
        e.studentName.toLowerCase().includes(q) ||
        (e.studentMobile || '').includes(q) ||
        (e.studentCode || '').toLowerCase().includes(q) ||
        e.courseName.toLowerCase().includes(q)
      )
    })
  }, [enrollments, enrollSearch])

  const selectedEnrollment = useMemo(
    () => enrollments.find(e => e.enrollmentId === selectedEnrollmentId) || null,
    [enrollments, selectedEnrollmentId],
  )

  function clearFieldError(name: string) {
    setFieldErrors(prev => {
      if (!prev[name]) return prev
      const next = { ...prev }
      delete next[name]
      return next
    })
  }

  function handleSelectEnrollment(id: string) {
    setSelectedEnrollmentId(id)
    clearFieldError('selectedEnrollmentId')
    clearFieldError('existingAmountPaid')
    const found = enrollments.find(e => e.enrollmentId === id)
    if (found) {
      setExistingAmountPaid(String(Math.max(0, Number(found.pendingAmount || 0))))
      setExistingDiscount('0')
    }
  }

  function handleCourseChange(nextId: string) {
    setCourseId(nextId)
    clearFieldError('courseId')
    clearFieldError('totalCourseFee')
    clearFieldError('newAmountPaid')
    const found = courses.find(c => c.id === nextId)
    if (found) {
      const price = String(found.price || '')
      setTotalCourseFee(price)
      const disc = Math.max(0, Number(newDiscount || 0))
      const net = Math.max(0, Number(found.price || 0) - disc)
      setNewAmountPaid(String(net || ''))
    }
  }

  function validateForm(): Record<string, string> {
    const errors: Record<string, string> = {}
    if (mode === 'existing') {
      if (!selectedEnrollmentId) {
        errors.selectedEnrollmentId = 'Please select a pending student enrollment.'
      }
      const paidErr = validateNumber(existingAmountPaid, { label: 'Amount paid', required: true, min: 0 })
      const discErr = validateNumber(existingDiscount || '0', { label: 'Additional discount', required: false, min: 0 })
      if (paidErr) {
        errors.existingAmountPaid = paidErr
      } else {
        const paid = Number(existingAmountPaid || 0)
        const disc = Math.max(0, Number(existingDiscount || 0))
        if (paid === 0 && disc === 0) {
          errors.existingAmountPaid = 'Enter an amount paid or discount greater than 0.'
        }
      }
      if (discErr) {
        errors.existingDiscount = discErr
      }
    } else {
      const nameErr = validateRequired(studentName, 'Student name')
      if (nameErr) errors.studentName = nameErr

      const mobErr = validateMobile(mobile, { required: true, label: 'Student mobile number' })
      if (mobErr) errors.mobile = mobErr

      const emailErr = validateEmail(email, { required: false })
      if (emailErr) errors.email = emailErr

      if (!courseId) {
        errors.courseId = 'Please select a course from the catalog.'
      }

      const feeErr = validateNumber(totalCourseFee, { label: 'Total course fee', required: true, min: 1 })
      if (feeErr) errors.totalCourseFee = feeErr

      const discErr = validateNumber(newDiscount || '0', { label: 'Discount', required: false, min: 0 })
      if (discErr) errors.newDiscount = discErr

      const paidErr = validateNumber(newAmountPaid, { label: 'Amount paid', required: true, min: 1 })
      if (paidErr) {
        errors.newAmountPaid = paidErr
      } else if (!feeErr && !discErr) {
        const total = Number(totalCourseFee || 0)
        const disc = Math.max(0, Number(newDiscount || 0))
        const paid = Number(newAmountPaid || 0)
        if (paid + disc > total) {
          errors.newAmountPaid = 'Amount paid plus discount cannot exceed total course fee.'
        }
      }
    }
    return errors
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSuccessMsg('')

    const errors = validateForm()
    setFieldErrors(errors)
    if (hasFieldErrors(errors)) {
      const firstMsg = Object.values(errors)[0] || 'Please check the highlighted fields.'
      toast.warning(firstMsg)
      focusFirstInvalidField(errors, formRef.current)
      return
    }

    setSubmitting(true)
    try {
      let payload: Record<string, unknown>
      if (mode === 'existing') {
        const paid = Number(existingAmountPaid || 0)
        const disc = Math.max(0, Number(existingDiscount || 0))
        payload = {
          enrollmentId: selectedEnrollmentId,
          amountPaid: paid,
          discount: disc,
          paymentMode,
          paidAt,
        }
      } else {
        const cleanMobile = normalizeMobile10(mobile)
        const total = Number(totalCourseFee || 0)
        const disc = Math.max(0, Number(newDiscount || 0))
        const paid = Number(newAmountPaid || 0)
        const courseObj = courses.find(c => c.id === courseId)
        payload = {
          studentName: studentName.trim(),
          mobile: cleanMobile,
          email: email.trim().toLowerCase() || undefined,
          courseId,
          courseName: courseObj?.name || '',
          salespersonId: salespersonId || undefined,
          totalCourseFee: total,
          discount: disc,
          amountPaid: paid,
          paymentMode,
          paidAt,
        }
      }

      const res = await authFetch(endpointBase, {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.success) {
        throw toApiError(json, res.status, 'Unable to record payment.')
      }

      const okMsg = 'Payment recorded and verified successfully.'
      setSuccessMsg(okMsg)
      toast.success(okMsg)
      setStudentName('')
      setMobile('')
      setEmail('')
      setCourseId('')
      setTotalCourseFee('')
      setNewDiscount('0')
      setNewAmountPaid('')
      setFieldErrors({})
      onSuccess()
      setTimeout(() => {
        onClose()
        setSuccessMsg('')
      }, 700)
    } catch (err) {
      const apiFields = extractFieldErrors(err)
      if (Object.keys(apiFields).length > 0) {
        const mapped: Record<string, string> = {}
        for (const [k, v] of Object.entries(apiFields)) {
          if (mode === 'existing' && k === 'amountPaid') mapped.existingAmountPaid = v
          else if (mode === 'existing' && k === 'discount') mapped.existingDiscount = v
          else if (mode === 'existing' && k === 'enrollmentId') mapped.selectedEnrollmentId = v
          else if (mode === 'new' && k === 'amountPaid') mapped.newAmountPaid = v
          else if (mode === 'new' && k === 'discount') mapped.newDiscount = v
          else mapped[k] = v
        }
        setFieldErrors(mapped)
        focusFirstInvalidField(mapped, formRef.current)
      }
      const msg = sanitizeErrorMessage(err, 'Unable to save payment.')
      setError(msg)
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  const inputClass =
    'h-11 sm:h-10 w-full min-w-0 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 text-base sm:text-sm text-gray-900 dark:text-gray-100 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 dark:focus:ring-orange-950'

  return (
    <Modal open={open} onClose={onClose} title="Add / Record Payment" size="lg">
      <div className="space-y-4">
        {/* Mode Switcher */}
        <div className="flex flex-wrap gap-1 rounded-xl bg-gray-100 dark:bg-gray-800 p-1 w-full sm:w-fit">
          <button
            type="button"
            onClick={() => { setMode('existing'); setError(''); setFieldErrors({}) }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              mode === 'existing'
                ? 'bg-white dark:bg-gray-900 text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-500 hover:text-gray-800 dark:hover:text-gray-200'
            }`}
          >
            <CreditCard className="h-3.5 w-3.5 text-orange-500" />
            Pending Student Balance
          </button>
          <button
            type="button"
            onClick={() => { setMode('new'); setError(''); setFieldErrors({}) }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              mode === 'new'
                ? 'bg-white dark:bg-gray-900 text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-500 hover:text-gray-800 dark:hover:text-gray-200'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5 text-orange-500" />
            New Direct Payment
          </button>
        </div>

        <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-4">
          {mode === 'existing' ? (
            <>
              <label className="block space-y-1">
                <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Search Pending Student</span>
                <input
                  value={enrollSearch}
                  onChange={e => setEnrollSearch(e.target.value)}
                  placeholder="Search by student name, mobile, ID, or course..."
                  className={inputClass}
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Select Enrollment with Pending Due *</span>
                <select
                  data-field="selectedEnrollmentId"
                  aria-invalid={Boolean(fieldErrors.selectedEnrollmentId)}
                  value={selectedEnrollmentId}
                  onChange={e => handleSelectEnrollment(e.target.value)}
                  className={`${inputClass} ${inputErrorClass(Boolean(fieldErrors.selectedEnrollmentId))}`}
                  disabled={loadingOptions}
                >
                  <option value="">
                    {loadingOptions
                      ? 'Loading enrollments...'
                      : filteredEnrollments.length === 0
                        ? 'No pending student balances in scope — switch to New Direct Payment'
                        : 'Select student enrollment'}
                  </option>
                  {filteredEnrollments.map(enr => (
                    <option key={enr.enrollmentId} value={enr.enrollmentId}>
                      {enr.studentName} ({enr.courseName}) — Due: {formatCurrency(enr.pendingAmount)}
                    </option>
                  ))}
                </select>
                <FieldError message={fieldErrors.selectedEnrollmentId} />
              </label>

              {selectedEnrollment && (
                <div className="grid grid-cols-3 gap-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 p-3 text-xs">
                  <div>
                    <p className="text-gray-400">Net Course Fee</p>
                    <p className="font-bold text-gray-900 dark:text-white">
                      {formatCurrency(Math.max(0, selectedEnrollment.totalCourseFee - selectedEnrollment.discount))}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-400">Already Paid</p>
                    <p className="font-bold text-emerald-600">{formatCurrency(selectedEnrollment.paidAmount)}</p>
                  </div>
                  <div>
                    <p className="text-gray-400">Remaining Due</p>
                    <p className="font-bold text-amber-600">{formatCurrency(selectedEnrollment.pendingAmount)}</p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Amount Paid (₹) *</span>
                  <input
                    data-field="existingAmountPaid"
                    aria-invalid={Boolean(fieldErrors.existingAmountPaid)}
                    type="number"
                    min="0"
                    value={existingAmountPaid}
                    onChange={e => { setExistingAmountPaid(e.target.value); clearFieldError('existingAmountPaid') }}
                    className={`${inputClass} ${inputErrorClass(Boolean(fieldErrors.existingAmountPaid))}`}
                  />
                  <FieldError message={fieldErrors.existingAmountPaid} />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Additional Discount (₹)</span>
                  <input
                    data-field="existingDiscount"
                    aria-invalid={Boolean(fieldErrors.existingDiscount)}
                    type="number"
                    min="0"
                    value={existingDiscount}
                    onChange={e => { setExistingDiscount(e.target.value); clearFieldError('existingDiscount') }}
                    className={`${inputClass} ${inputErrorClass(Boolean(fieldErrors.existingDiscount))}`}
                  />
                  <FieldError message={fieldErrors.existingDiscount} />
                </label>
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Student Name *</span>
                  <input
                    data-field="studentName"
                    aria-invalid={Boolean(fieldErrors.studentName)}
                    value={studentName}
                    onChange={e => { setStudentName(e.target.value); clearFieldError('studentName') }}
                    placeholder="e.g. Rohan Verma"
                    className={`${inputClass} ${inputErrorClass(Boolean(fieldErrors.studentName))}`}
                  />
                  <FieldError message={fieldErrors.studentName} />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Student Mobile *</span>
                  <input
                    data-field="mobile"
                    aria-invalid={Boolean(fieldErrors.mobile)}
                    value={mobile}
                    onChange={e => { setMobile(normalizeMobile10(e.target.value)); clearFieldError('mobile') }}
                    placeholder="10-digit mobile number"
                    inputMode="numeric"
                    maxLength={10}
                    className={`${inputClass} ${inputErrorClass(Boolean(fieldErrors.mobile))}`}
                  />
                  <FieldError message={fieldErrors.mobile} />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Student Email</span>
                  <input
                    data-field="email"
                    aria-invalid={Boolean(fieldErrors.email)}
                    type="email"
                    value={email}
                    onChange={e => { setEmail(e.target.value); clearFieldError('email') }}
                    placeholder="student@example.com"
                    className={`${inputClass} ${inputErrorClass(Boolean(fieldErrors.email))}`}
                  />
                  <FieldError message={fieldErrors.email} />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Course *</span>
                  <select
                    data-field="courseId"
                    aria-invalid={Boolean(fieldErrors.courseId)}
                    value={courseId}
                    onChange={e => handleCourseChange(e.target.value)}
                    className={`${inputClass} ${inputErrorClass(Boolean(fieldErrors.courseId))}`}
                    disabled={loadingOptions}
                  >
                    <option value="">{loadingOptions ? 'Loading courses...' : 'Select course from catalog'}</option>
                    {courses.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.category}) — {formatCurrency(c.price)}
                      </option>
                    ))}
                  </select>
                  <FieldError message={fieldErrors.courseId} />
                </label>
              </div>

              {salespeople.length > 0 && (
                <label className="block space-y-1">
                  <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Credited Team Member / Seller</span>
                  <select
                    value={salespersonId}
                    onChange={e => setSalespersonId(e.target.value)}
                    className={inputClass}
                  >
                    {salespeople.map(sp => (
                      <option key={sp.id} value={sp.id}>
                        {sp.name} ({sp.role}){sp.teamName ? ` — ${sp.teamName}` : ''}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4 items-start">
                <label className="min-w-0 flex flex-col gap-1">
                  <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 leading-4 whitespace-nowrap">Total Fee (₹) *</span>
                  <input
                    data-field="totalCourseFee"
                    aria-invalid={Boolean(fieldErrors.totalCourseFee)}
                    type="number"
                    min="1"
                    value={totalCourseFee}
                    onChange={e => { setTotalCourseFee(e.target.value); clearFieldError('totalCourseFee') }}
                    className={`${inputClass} ${inputErrorClass(Boolean(fieldErrors.totalCourseFee))}`}
                  />
                  <FieldError message={fieldErrors.totalCourseFee} />
                </label>
                <label className="min-w-0 flex flex-col gap-1">
                  <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 leading-4 whitespace-nowrap">Discount (₹)</span>
                  <input
                    data-field="newDiscount"
                    aria-invalid={Boolean(fieldErrors.newDiscount)}
                    type="number"
                    min="0"
                    value={newDiscount}
                    onChange={e => { setNewDiscount(e.target.value); clearFieldError('newDiscount'); clearFieldError('newAmountPaid') }}
                    className={`${inputClass} ${inputErrorClass(Boolean(fieldErrors.newDiscount))}`}
                  />
                  <FieldError message={fieldErrors.newDiscount} />
                </label>
                <label className="min-w-0 flex flex-col gap-1">
                  <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 leading-4 whitespace-nowrap">Amount Paid (₹) *</span>
                  <input
                    data-field="newAmountPaid"
                    aria-invalid={Boolean(fieldErrors.newAmountPaid)}
                    type="number"
                    min="1"
                    value={newAmountPaid}
                    onChange={e => { setNewAmountPaid(e.target.value); clearFieldError('newAmountPaid') }}
                    className={`${inputClass} ${inputErrorClass(Boolean(fieldErrors.newAmountPaid))}`}
                  />
                  <FieldError message={fieldErrors.newAmountPaid} />
                </label>
              </div>
            </>
          )}

          {/* Shared Mode & Paid Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
            <label className="min-w-0 flex flex-col gap-1">
              <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 leading-4">Payment Mode *</span>
              <select
                value={paymentMode}
                onChange={e => setPaymentMode(e.target.value)}
                className={inputClass}
              >
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="CASHFREE">Cashfree</option>
                <option value="RAZORPAY">Razorpay</option>
              </select>
            </label>
            <label className="min-w-0 flex flex-col gap-1">
              <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 leading-4">Payment Date</span>
              <input
                type="date"
                value={paidAt}
                onChange={e => setPaidAt(e.target.value)}
                className={inputClass}
              />
            </label>
          </div>

          {mode === 'new' && Number(totalCourseFee || 0) > 0 && (
            <div className="flex items-center justify-between rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 p-3 text-xs">
              <span className="flex items-center gap-1.5 text-gray-600 dark:text-gray-300">
                <IndianRupee className="h-3.5 w-3.5 text-emerald-600" />
                Remaining Balance After Payment
              </span>
              <strong className="text-gray-900 dark:text-white">
                {formatCurrency(Math.max(0, Number(totalCourseFee || 0) - Number(newDiscount || 0) - Number(newAmountPaid || 0)))}
              </strong>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/30 p-3 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting} className="w-full sm:w-auto min-h-[42px] sm:min-h-0">
              Cancel
            </Button>
            <Button type="submit" disabled={submitting} className="w-full sm:w-auto min-h-[42px] sm:min-h-0 bg-orange-500 hover:bg-orange-600 text-white">
              {submitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</> : 'Save Payment'}
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  )
}
