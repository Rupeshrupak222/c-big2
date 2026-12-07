'use client'

import React, { useEffect, useRef, useState } from 'react'
import { AlertCircle, BookOpen, CheckCircle2, IndianRupee, Loader2 } from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { authFetch, getAuthRole } from '@/lib/auth'
import { cn, formatCurrency } from '@/lib/utils'
import { editEmployeeSaleRecord, getSaleWorkflowStatus, type SaleDeletionRecord, type SaleWorkflowStatus } from '@/lib/sales-api'
import { toast } from '@/components/ui/toast'
import { FieldError } from '@/components/ui/form-field'
import { extractFieldErrors, sanitizeErrorMessage, toApiError } from '@/lib/api-error'
import {
  focusFirstInvalidField,
  hasFieldErrors,
  inputErrorClass,
  validateEmail,
  validateMobile,
  validateNumber,
  validateRequired,
} from '@/lib/validation'

type CourseOption = {
  id: string
  name: string
  category: string
  price: number
  durationDays: number
}

function toDateInputValue(raw?: string | null): string {
  if (!raw) return ''
  const str = String(raw).trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str
  const dt = new Date(str)
  if (Number.isNaN(dt.getTime())) return ''
  const yyyy = dt.getFullYear()
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  const dd = String(dt.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function toMonthInputValue(raw?: string | null): string {
  if (!raw) return ''
  const str = String(raw).trim()
  if (/^\d{4}-\d{2}$/.test(str)) return str
  const dt = new Date(str)
  if (Number.isNaN(dt.getTime())) return ''
  const yyyy = dt.getFullYear()
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  return `${yyyy}-${mm}`
}

function todayDateInput(): string {
  return toDateInputValue(new Date().toISOString())
}

type SalespersonOption = {
  id: string
  name: string
  role: string
  teamId?: string | null
  teamName?: string | null
}

export function AddSaleModal({
  open,
  onClose,
  onSuccess,
  initialSale = null,
}: {
  open: boolean
  onClose: () => void
  onSuccess: () => void
  initialSale?: SaleDeletionRecord | null
}) {
  const isEditMode = Boolean(initialSale?.id)
  const role = getAuthRole() || ''
  const isLeadership = ['teamlead', 'manager', 'admin', 'superadmin'].includes(role)
  const [courses, setCourses] = useState<CourseOption[]>([])
  const [salespeople, setSalespeople] = useState<SalespersonOption[]>([])
  const [loadingCourses, setLoadingCourses] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const formRef = useRef<HTMLFormElement>(null)

  const [studentName, setStudentName] = useState('')
  const [mobile, setMobile] = useState('')
  const [email, setEmail] = useState('')
  const [courseId, setCourseId] = useState('')
  const [customCourseName, setCustomCourseName] = useState('')
  const [courseOtherMode, setCourseOtherMode] = useState(false)
  const [program, setProgram] = useState('')
  const [duration, setDuration] = useState('')
  const [batch, setBatch] = useState('')
  const [courseMode, setCourseMode] = useState('offline')
  const [salespersonId, setSalespersonId] = useState('')
  const [amount, setAmount] = useState('')
  const [discount, setDiscount] = useState('0')
  const [paymentMode, setPaymentMode] = useState<string>('online')
  const [enrollmentDate, setEnrollmentDate] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [paymentStatus, setPaymentStatus] = useState<SaleWorkflowStatus>('PENDING')
  const [paidAmount, setPaidAmount] = useState('0')
  const [editReason, setEditReason] = useState('')

  useEffect(() => {
    if (!open) return
    setError('')
    setSuccessMsg('')
    setFieldErrors({})
    if (initialSale) {
      setStudentName(initialSale.studentName || '')
      setMobile((initialSale.studentMobile || '').replace(/\D/g, '').slice(-10))
      setEmail(initialSale.studentEmail || '')
      setCourseId(initialSale.courseId || '')
      setCustomCourseName(initialSale.courseName || '')
      setCourseOtherMode(false)
      setProgram(initialSale.program || '')
      setDuration(initialSale.duration ? String(initialSale.duration) : '')
      setBatch(toMonthInputValue(initialSale.courseStartDate || initialSale.enrollmentDate || initialSale.createdAt))
      setCourseMode(initialSale.courseMode || 'offline')
      setSalespersonId(initialSale.salespersonId || '')
      setAmount(String(initialSale.totalCourseFee ?? initialSale.amount ?? ''))
      setDiscount(String(initialSale.discount ?? 0))
      const rawMode = String(initialSale.paymentMode || '').trim()
      if (isLeadership) {
        const up = rawMode.toUpperCase()
        setPaymentMode(
          ['CASHFREE', 'RAZORPAY', 'UPI', 'CASH', 'BANK_TRANSFER'].includes(up)
            ? up
            : (rawMode.toLowerCase() === 'online' ? 'CASHFREE' : 'CASH'),
        )
      } else {
        setPaymentMode(rawMode.toLowerCase() === 'cash' || rawMode.toLowerCase() === 'offline' ? 'offline' : 'online')
      }
      setEnrollmentDate(toDateInputValue(initialSale.enrollmentDate || initialSale.createdAt) || todayDateInput())
      setDueDate(toDateInputValue(initialSale.dueDate))
      setPaymentStatus(getSaleWorkflowStatus(initialSale))
      setPaidAmount(String(initialSale.paidAmount ?? 0))
      setEditReason('')
    } else {
      resetForm()
    }
    let cancelled = false
    async function loadCoursesAndOptions() {
      setLoadingCourses(true)
      try {
        const res = await authFetch('/courses')
        const json = await res.json()
        if (!cancelled && res.ok && json.success && Array.isArray(json.courses)) {
          setCourses(json.courses)
          if (initialSale && !initialSale.courseId && initialSale.courseName) {
            const matched = json.courses.find(
              (c: CourseOption) => c.name.trim().toLowerCase() === initialSale.courseName!.trim().toLowerCase(),
            )
            if (matched) {
              setCourseId(matched.id)
              if (!initialSale.program && matched.category) setProgram(matched.category)
              if (!initialSale.duration && matched.durationDays) setDuration(String(matched.durationDays))
            }
          } else if (initialSale?.courseId) {
            const matched = json.courses.find((c: CourseOption) => c.id === initialSale.courseId)
            if (matched) {
              if (!initialSale.program && matched.category) setProgram(matched.category)
              if (!initialSale.duration && matched.durationDays) setDuration(String(matched.durationDays))
            }
          }
        }
        if (isEditMode && isLeadership) {
          const optRes = await authFetch('/payments/options')
          const optJson = await optRes.json().catch(() => ({}))
          if (!cancelled && optRes.ok && optJson.success && Array.isArray(optJson.salespeople)) {
            setSalespeople(optJson.salespeople)
          }
        }
      } catch {
        if (!cancelled) setError('Could not load active courses from server.')
      } finally {
        if (!cancelled) setLoadingCourses(false)
      }
    }
    void loadCoursesAndOptions()
    return () => { cancelled = true }
  }, [open, initialSale, isEditMode, isLeadership])

  function handleCourseChange(nextId: string) {
    setCourseId(nextId)
    const found = courses.find(c => c.id === nextId)
    if (found) {
      setAmount(String(found.price || ''))
      if (found.category) setProgram(found.category)
      if (found.durationDays) setDuration(String(found.durationDays))
    }
  }

  function resetForm() {
    setStudentName('')
    setMobile('')
    setEmail('')
    setCourseId('')
    setCustomCourseName('')
    setCourseOtherMode(false)
    setProgram('')
    setDuration('')
    setBatch('')
    setCourseMode('offline')
    setSalespersonId('')
    setAmount('')
    setDiscount('0')
    setPaymentMode(isLeadership ? 'CASH' : 'online')
    setEnrollmentDate(todayDateInput())
    setDueDate('')
    setPaymentStatus('PENDING')
    setPaidAmount('0')
    setEditReason('')
  }

  const selectedCourse = courses.find(c => c.id === courseId) || null
  const grossNum = Number(amount || 0)
  const discountNum = Math.max(0, Number(discount || 0))
  const netDealAmount = Math.max(0, grossNum - discountNum)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSuccessMsg('')

    const errs: Record<string, string> = {}
    const nameErr = validateRequired(studentName, 'Student name')
    if (nameErr) errs.studentName = nameErr
    const mobileErr = validateMobile(mobile, { label: 'Student mobile number' })
    if (mobileErr) errs.mobile = mobileErr
    if (email.trim()) {
      const emailErr = validateEmail(email, { required: false })
      if (emailErr) errs.email = emailErr
    }
    const effectiveCourseName = courseOtherMode
      ? customCourseName.trim()
      : (selectedCourse?.name || initialSale?.courseName || '')
    if ((!courseOtherMode && !courseId && !(isEditMode && initialSale?.courseName)) || (courseOtherMode && !customCourseName.trim())) {
      errs.courseId = 'Please select or enter a course.'
    }
    const amtErr = validateNumber(amount, { label: 'Sale amount', required: true, min: 1 })
    if (amtErr) errs.amount = amtErr
    const discErr = validateNumber(discount, { label: 'Discount', min: 0, max: grossNum > 0 ? grossNum : undefined })
    if (discErr) errs.discount = discErr
    if (isEditMode && isLeadership && !enrollmentDate) {
      errs.enrollmentDate = 'Date of registration is required.'
    }
    if (isEditMode && isLeadership && duration.trim() !== '') {
      const durNum = Number(duration)
      if (!Number.isFinite(durNum) || durNum < 1) {
        errs.duration = 'Duration must be at least 1 day.'
      }
    }
    if (isEditMode && isLeadership && paymentStatus === 'PARTIAL') {
      const paidNum = Number(paidAmount)
      if (!Number.isFinite(paidNum) || paidNum <= 0 || paidNum >= netDealAmount) {
        errs.paidAmount = `Enter paid amount between ₹1 and ${formatCurrency(Math.max(0, netDealAmount - 1))}.`
      }
    }

    if (hasFieldErrors(errs)) {
      setFieldErrors(errs)
      focusFirstInvalidField(errs, formRef.current)
      toast.warning('Please fix the highlighted sale details.', 'Validation Required')
      return
    }

    const cleanMobile = mobile.replace(/\D/g, '').slice(-10)
    setFieldErrors({})
    setSubmitting(true)
    try {
      const payload = {
        name: studentName.trim(),
        phone: cleanMobile,
        email: email.trim().toLowerCase() || undefined,
        courseId: courseOtherMode ? '' : courseId,
        courseName: effectiveCourseName,
        amount: grossNum,
        discount: discountNum,
        paymentMode,
        ...(enrollmentDate ? { enrollmentDate } : {}),
        ...(isEditMode && isLeadership ? {
          program: program.trim() || undefined,
          duration: duration.trim() ? Number(duration) : undefined,
          batch: batch || undefined,
          courseMode,
          salespersonId: salespersonId || undefined,
          paymentStatus,
          ...(paymentStatus === 'PARTIAL' ? { paidAmount: Number(paidAmount) } : {}),
          dueDate,
          editReason: editReason.trim() || undefined,
        } : {}),
      }
      if (isEditMode && initialSale?.id) {
        await editEmployeeSaleRecord(initialSale.id, payload)
        setSuccessMsg('Record updated successfully.')
        toast.success('Record updated successfully.', 'Updated')
      } else {
        const res = await authFetch('/sales/students/manual', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        const json = await res.json().catch(() => ({}))
        if (!res.ok || !json.success) {
          throw toApiError(json, res.status, 'Failed to record sale.')
        }
        const okText =
          json.discountApprovalStatus === 'PENDING'
            ? `Sale submitted (${json.discountPct}% discount awaits TL/Manager approval before payment collection).`
            : 'Sale submitted! Status is Pending Payment Verification until Admin, Team Leader, or Manager confirms payment.'
        setSuccessMsg(okText)
        toast.success(okText, 'Sale Recorded')
        resetForm()
      }
      onSuccess()
      setTimeout(() => {
        onClose()
        setSuccessMsg('')
      }, 900)
    } catch (err) {
      const clean = sanitizeErrorMessage(err, 'Unable to save sale.')
      const mapped = extractFieldErrors(err)
      if (hasFieldErrors(mapped)) {
        setFieldErrors(mapped)
        focusFirstInvalidField(mapped, formRef.current)
      } else {
        setError(clean)
      }
      toast.error(clean, 'Sale Submission Failed')
    } finally {
      setSubmitting(false)
    }
  }

  const discountPctPreview = grossNum > 0 && discountNum > 0 ? Math.round(((Math.min(grossNum, discountNum) / grossNum) * 100) * 10) / 10 : 0

  const inputClass =
    'h-11 sm:h-10 w-full min-w-0 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 text-base sm:text-sm text-gray-900 dark:text-gray-100 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 dark:focus:ring-orange-950'

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditMode ? (isLeadership ? 'Edit Sale / Student Record' : 'Edit Pending Sale') : 'Add New Sale'}
      size="lg"
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/30 p-3 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
          {isEditMode && isLeadership
            ? 'Update student details, course, date of registration, or payment status (Pending, Partially Completed, Completed, or Verified). Changes are recorded in the CRM Audit Log.'
            : 'Sales added here enter Pending Payment Verification. Revenue and payroll commission apply once Admin, Team Leader, or Manager confirms payment.'}
        </div>

        <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
            <label data-field="studentName" className="min-w-0 flex flex-col gap-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 leading-4">Student Name *</span>
              <input
                name="studentName"
                autoComplete="name"
                required
                aria-invalid={Boolean(fieldErrors.studentName)}
                value={studentName}
                onChange={e => { setStudentName(e.target.value); setFieldErrors(p => ({ ...p, studentName: '' })) }}
                placeholder="e.g. Aarav Sharma"
                className={cn(inputClass, inputErrorClass(Boolean(fieldErrors.studentName)))}
              />
              <FieldError message={fieldErrors.studentName} />
            </label>
            <label data-field="mobile" className="min-w-0 flex flex-col gap-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 leading-4">Student Mobile *</span>
              <input
                name="mobile"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                maxLength={10}
                required
                aria-invalid={Boolean(fieldErrors.mobile)}
                value={mobile}
                onChange={e => { setMobile(e.target.value.replace(/\D/g, '').slice(0, 10)); setFieldErrors(p => ({ ...p, mobile: '' })) }}
                placeholder="10-digit mobile number"
                className={cn(inputClass, inputErrorClass(Boolean(fieldErrors.mobile)))}
              />
              <FieldError message={fieldErrors.mobile} />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
            <label data-field="email" className="min-w-0 flex flex-col gap-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 leading-4">Student Email</span>
              <input
                name="email"
                type="email"
                autoComplete="email"
                aria-invalid={Boolean(fieldErrors.email)}
                value={email}
                onChange={e => { setEmail(e.target.value); setFieldErrors(p => ({ ...p, email: '' })) }}
                placeholder="student@example.com"
                className={cn(inputClass, inputErrorClass(Boolean(fieldErrors.email)))}
              />
              <FieldError message={fieldErrors.email} />
            </label>
            <label data-field="courseId" className="min-w-0 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 leading-4">Course *</span>
                {isEditMode && isLeadership && (
                  <button
                    type="button"
                    onClick={() => {
                      setCourseOtherMode(v => !v)
                      setFieldErrors(p => ({ ...p, courseId: '' }))
                    }}
                    className="text-[11px] font-semibold text-orange-600 hover:underline"
                  >
                    {courseOtherMode ? 'Select from catalog' : 'Enter custom course'}
                  </button>
                )}
              </div>
              {courseOtherMode && isEditMode && isLeadership ? (
                <input
                  name="courseName"
                  type="text"
                  required
                  value={customCourseName}
                  onChange={e => { setCustomCourseName(e.target.value); setFieldErrors(p => ({ ...p, courseId: '' })) }}
                  placeholder="Enter custom course name"
                  className={cn(inputClass, inputErrorClass(Boolean(fieldErrors.courseId)))}
                />
              ) : (
                <select
                  name="courseId"
                  required
                  aria-invalid={Boolean(fieldErrors.courseId)}
                  value={courseId}
                  onChange={e => { handleCourseChange(e.target.value); setFieldErrors(p => ({ ...p, courseId: '' })) }}
                  className={cn(inputClass, 'truncate pr-8', inputErrorClass(Boolean(fieldErrors.courseId)))}
                  disabled={loadingCourses}
                >
                  <option value="">{loadingCourses ? 'Loading courses...' : 'Select course from catalog'}</option>
                  {courses.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.category}) — {formatCurrency(c.price)}
                    </option>
                  ))}
                </select>
              )}
              <FieldError message={fieldErrors.courseId} />
            </label>
          </div>

          {isEditMode && isLeadership && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4 items-start">
                <label className="min-w-0 flex flex-col gap-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 leading-4 whitespace-nowrap">Program / Category</span>
                  <input
                    name="program"
                    type="text"
                    value={program}
                    onChange={e => setProgram(e.target.value)}
                    placeholder="e.g. CSE / IT"
                    className={inputClass}
                  />
                </label>
                <label data-field="duration" className="min-w-0 flex flex-col gap-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 leading-4 whitespace-nowrap">Duration (Days)</span>
                  <input
                    name="duration"
                    type="number"
                    min="1"
                    inputMode="numeric"
                    value={duration}
                    onChange={e => { setDuration(e.target.value.replace(/\D/g, '')); setFieldErrors(p => ({ ...p, duration: '' })) }}
                    placeholder="e.g. 90"
                    className={cn(inputClass, inputErrorClass(Boolean(fieldErrors.duration)))}
                  />
                  <FieldError message={fieldErrors.duration} />
                </label>
                <label className="min-w-0 flex flex-col gap-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 leading-4 whitespace-nowrap">Batch (Month & Year)</span>
                  <input
                    name="batch"
                    type="month"
                    value={batch}
                    onChange={e => setBatch(e.target.value)}
                    className={inputClass}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 items-start">
                <label className="min-w-0 flex flex-col gap-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 leading-4 whitespace-nowrap">Course Mode</span>
                  <select
                    name="courseMode"
                    value={courseMode}
                    onChange={e => setCourseMode(e.target.value)}
                    className={inputClass}
                  >
                    <option value="online">Online</option>
                    <option value="offline">Offline</option>
                    <option value="job_assistance">Job Assistance</option>
                    {courseMode === 'middle_drop' && <option value="middle_drop">Middle Drop</option>}
                    {courseMode === 'refund' && <option value="refund">Refund</option>}
                  </select>
                </label>
                <label className="min-w-0 flex flex-col gap-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 leading-4 whitespace-nowrap">POC / Assigned Salesperson</span>
                  <select
                    name="salespersonId"
                    value={salespersonId}
                    onChange={e => setSalespersonId(e.target.value)}
                    className={cn(inputClass, 'truncate pr-8')}
                  >
                    <option value="">{initialSale?.salespersonName || 'Keep current POC'}</option>
                    {salespeople.map(sp => (
                      <option key={sp.id} value={sp.id}>
                        {sp.name}{sp.teamName ? ` (${sp.teamName})` : ''}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4 items-start">
            <label data-field="amount" className="min-w-0 flex flex-col gap-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 leading-4 whitespace-nowrap">Total Course Fee (₹) *</span>
              <input
                name="amount"
                type="number"
                inputMode="decimal"
                min="1"
                required
                aria-invalid={Boolean(fieldErrors.amount)}
                value={amount}
                onChange={e => { setAmount(e.target.value); setFieldErrors(p => ({ ...p, amount: '' })) }}
                placeholder="Enter amount"
                className={cn(inputClass, inputErrorClass(Boolean(fieldErrors.amount)))}
              />
              <FieldError message={fieldErrors.amount} />
            </label>
            <label data-field="discount" className="min-w-0 flex flex-col gap-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 leading-4 whitespace-nowrap">Discount (₹)</span>
              <input
                name="discount"
                type="number"
                inputMode="decimal"
                min="0"
                aria-invalid={Boolean(fieldErrors.discount)}
                value={discount}
                onChange={e => { setDiscount(e.target.value); setFieldErrors(p => ({ ...p, discount: '' })) }}
                className={cn(inputClass, inputErrorClass(Boolean(fieldErrors.discount)))}
              />
              <FieldError message={fieldErrors.discount} />
            </label>
            <label className="min-w-0 flex flex-col gap-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 leading-4 whitespace-nowrap">Payment Mode</span>
              <select
                name="paymentMode"
                value={paymentMode}
                onChange={e => setPaymentMode(e.target.value)}
                className={inputClass}
              >
                {isEditMode && isLeadership ? (
                  <>
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="CASHFREE">Cashfree (Online)</option>
                    <option value="RAZORPAY">Razorpay (Online)</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                  </>
                ) : (
                  <>
                    <option value="online">Online</option>
                    <option value="offline">Offline</option>
                  </>
                )}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
            <label data-field="enrollmentDate" className="min-w-0 flex flex-col gap-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 leading-4 whitespace-nowrap">
                Date of Registration {isEditMode && isLeadership ? '*' : ''}
              </span>
              <input
                name="enrollmentDate"
                type="date"
                required={isEditMode && isLeadership}
                aria-invalid={Boolean(fieldErrors.enrollmentDate)}
                value={enrollmentDate}
                onChange={e => { setEnrollmentDate(e.target.value); setFieldErrors(p => ({ ...p, enrollmentDate: '' })) }}
                className={cn(inputClass, inputErrorClass(Boolean(fieldErrors.enrollmentDate)))}
              />
              <FieldError message={fieldErrors.enrollmentDate} />
            </label>

            {isEditMode && isLeadership ? (
              <label data-field="paymentStatus" className="min-w-0 flex flex-col gap-1.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 leading-4 whitespace-nowrap">Payment Status *</span>
                <select
                  name="paymentStatus"
                  value={paymentStatus}
                  onChange={e => {
                    const nextSt = e.target.value as SaleWorkflowStatus
                    setPaymentStatus(nextSt)
                    setFieldErrors(p => ({ ...p, paidAmount: '' }))
                    if (nextSt === 'PENDING') setPaidAmount('0')
                    else if (nextSt === 'COMPLETED' || nextSt === 'VERIFIED') setPaidAmount(String(netDealAmount))
                  }}
                  className={inputClass}
                >
                  <option value="PENDING">Pending</option>
                  <option value="PARTIAL">Partially Completed</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="VERIFIED">Verified</option>
                </select>
              </label>
            ) : (
              <div />
            )}
          </div>

          {isEditMode && isLeadership && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 items-start">
              <label className="min-w-0 flex flex-col gap-1.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 leading-4 whitespace-nowrap">Pending Due Date</span>
                <input
                  name="dueDate"
                  type="date"
                  value={dueDate}
                  onChange={e => setDueDate(e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="min-w-0 flex flex-col gap-1.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 leading-4 whitespace-nowrap">Edit Reason / Audit Note</span>
                <input
                  name="editReason"
                  type="text"
                  value={editReason}
                  onChange={e => setEditReason(e.target.value)}
                  placeholder="Optional note for audit trail..."
                  className={inputClass}
                />
              </label>
            </div>
          )}

          {isEditMode && isLeadership && paymentStatus === 'PARTIAL' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
              <label data-field="paidAmount" className="min-w-0 flex flex-col gap-1.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 leading-4 whitespace-nowrap">Paid Amount (₹) *</span>
                <input
                  name="paidAmount"
                  type="number"
                  inputMode="decimal"
                  min="1"
                  max={Math.max(1, netDealAmount - 1)}
                  required
                  aria-invalid={Boolean(fieldErrors.paidAmount)}
                  value={paidAmount}
                  onChange={e => { setPaidAmount(e.target.value); setFieldErrors(p => ({ ...p, paidAmount: '' })) }}
                  placeholder="Amount paid so far"
                  className={cn(inputClass, inputErrorClass(Boolean(fieldErrors.paidAmount)))}
                />
                <FieldError message={fieldErrors.paidAmount} />
              </label>
              <div className="flex flex-col justify-end pb-2 text-xs text-gray-500">
                <span>Remaining Pending: <strong className="text-amber-600">{formatCurrency(Math.max(0, netDealAmount - Math.max(0, Number(paidAmount || 0))))}</strong></span>
              </div>
            </div>
          )}

          {selectedCourse && (
            <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 p-3 text-xs">
              <div className="flex items-center gap-2 min-w-0 text-gray-600 dark:text-gray-300">
                <BookOpen className="h-4 w-4 shrink-0 text-orange-500" />
                <span className="truncate">{selectedCourse.name} • {selectedCourse.durationDays} days</span>
              </div>
              <div className="flex items-center gap-1.5 font-bold text-gray-900 dark:text-white shrink-0">
                <IndianRupee className="h-3.5 w-3.5 text-emerald-600" />
                <span>Net Deal Value: {formatCurrency(netDealAmount)}</span>
              </div>
            </div>
          )}

          {discountPctPreview > 15 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/30 p-2.5 text-xs text-amber-800 dark:text-amber-300">
              High discount notice: <strong>{discountPctPreview}%</strong> exceeds 15%. Your Team Leader or Manager will need to approve this discount before payment collection.
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 p-3 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting} className="w-full sm:w-auto min-h-[42px] sm:min-h-0">
              Cancel
            </Button>
            <Button type="submit" disabled={submitting} className="w-full sm:w-auto min-h-[42px] sm:min-h-0 bg-orange-500 hover:bg-orange-600 text-white">
              {submitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</> : isEditMode ? 'Save Changes' : 'Submit Sale'}
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  )
}
