'use client'

import React, { useEffect, useRef, useState } from 'react'
import { AlertCircle, BookOpen, CheckCircle2, IndianRupee, Loader2 } from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { authFetch } from '@/lib/auth'
import { cn, formatCurrency } from '@/lib/utils'
import { editEmployeeSaleRecord, type SaleDeletionRecord } from '@/lib/sales-api'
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
  const [courses, setCourses] = useState<CourseOption[]>([])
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
  const [amount, setAmount] = useState('')
  const [discount, setDiscount] = useState('0')
  const [paymentMode, setPaymentMode] = useState<'online' | 'offline'>('online')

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
      setAmount(String(initialSale.totalCourseFee ?? initialSale.amount ?? ''))
      setDiscount(String(initialSale.discount ?? 0))
      const rawMode = String(initialSale.paymentMode || '').toLowerCase()
      setPaymentMode(rawMode === 'cash' || rawMode === 'offline' ? 'offline' : 'online')
    } else {
      resetForm()
    }
    let cancelled = false
    async function loadCourses() {
      setLoadingCourses(true)
      try {
        const res = await authFetch('/courses')
        const json = await res.json()
        if (!cancelled && res.ok && json.success && Array.isArray(json.courses)) {
          setCourses(json.courses)
        }
      } catch {
        if (!cancelled) setError('Could not load active courses from server.')
      } finally {
        if (!cancelled) setLoadingCourses(false)
      }
    }
    void loadCourses()
    return () => { cancelled = true }
  }, [open, initialSale])

  function handleCourseChange(nextId: string) {
    setCourseId(nextId)
    const found = courses.find(c => c.id === nextId)
    if (found) {
      setAmount(String(found.price || ''))
    }
  }

  function resetForm() {
    setStudentName('')
    setMobile('')
    setEmail('')
    setCourseId('')
    setAmount('')
    setDiscount('0')
    setPaymentMode('online')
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
    if (!courseId) errs.courseId = 'Please select a course.'
    const amtErr = validateNumber(amount, { label: 'Sale amount', required: true, min: 1 })
    if (amtErr) errs.amount = amtErr
    const discErr = validateNumber(discount, { label: 'Discount', min: 0, max: grossNum > 0 ? grossNum : undefined })
    if (discErr) errs.discount = discErr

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
        courseId,
        courseName: selectedCourse?.name || initialSale?.courseName || '',
        amount: grossNum,
        discount: discountNum,
        paymentMode,
      }
      if (isEditMode && initialSale?.id) {
        await editEmployeeSaleRecord(initialSale.id, payload)
        setSuccessMsg('Pending sale updated cleanly.')
        toast.success('Pending sale updated successfully.', 'Sale Updated')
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
    <Modal open={open} onClose={onClose} title={isEditMode ? 'Edit Pending Sale' : 'Add New Sale'} size="lg">
      <div className="space-y-4">
        <div className="rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/30 p-3 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
          Sales added here enter <strong>Pending Payment Verification</strong>. Revenue and payroll commission apply once Admin, Team Leader, or Manager confirms payment.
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
              <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 leading-4">Course *</span>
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
              <FieldError message={fieldErrors.courseId} />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4 items-start">
            <label data-field="amount" className="min-w-0 flex flex-col gap-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 leading-4 whitespace-nowrap">Sale Amount (₹) *</span>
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
              <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 leading-4 whitespace-nowrap">Mode</span>
              <select
                name="paymentMode"
                value={paymentMode}
                onChange={e => setPaymentMode(e.target.value as 'online' | 'offline')}
                className={inputClass}
              >
                <option value="online">Online</option>
                <option value="offline">Offline</option>
              </select>
            </label>
          </div>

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
