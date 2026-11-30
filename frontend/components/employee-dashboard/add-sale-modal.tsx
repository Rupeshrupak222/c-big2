'use client'

import React, { useEffect, useState } from 'react'
import { AlertCircle, BookOpen, CheckCircle2, IndianRupee, Loader2 } from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { authFetch } from '@/lib/auth'
import { formatCurrency } from '@/lib/utils'
import { editEmployeeSaleRecord, type SaleDeletionRecord } from '@/lib/sales-api'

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

    const cleanMobile = mobile.replace(/\D/g, '').slice(-10)
    if (!studentName.trim()) {
      setError('Student name is required.')
      return
    }
    if (!/^\d{10}$/.test(cleanMobile)) {
      setError('Enter a valid 10-digit student mobile number.')
      return
    }
    if (!courseId) {
      setError('Please select a course.')
      return
    }
    if (!Number.isFinite(grossNum) || grossNum <= 0) {
      setError('Sale amount must be greater than 0.')
      return
    }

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
      } else {
        const res = await authFetch('/sales/students/manual', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        const json = await res.json().catch(() => ({}))
        if (!res.ok || !json.success) {
          throw new Error(json.message || 'Failed to record sale')
        }
        setSuccessMsg(
          json.discountApprovalStatus === 'PENDING'
            ? `Sale submitted (${json.discountPct}% discount awaits TL/Manager approval before payment collection).`
            : 'Sale submitted! Status is Pending Payment Verification until Admin, Team Leader, or Manager confirms payment.'
        )
        resetForm()
      }
      onSuccess()
      setTimeout(() => {
        onClose()
        setSuccessMsg('')
      }, 900)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save sale')
    } finally {
      setSubmitting(false)
    }
  }

  const discountPctPreview = grossNum > 0 && discountNum > 0 ? Math.round(((Math.min(grossNum, discountNum) / grossNum) * 100) * 10) / 10 : 0

  const inputClass =
    'h-10 w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 text-sm text-gray-900 dark:text-gray-100 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 dark:focus:ring-orange-950'

  return (
    <Modal open={open} onClose={onClose} title={isEditMode ? 'Edit Pending Sale' : 'Add New Sale'} size="lg">
      <div className="max-h-[75vh] overflow-y-auto px-5 py-4 sm:px-6">
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-300">
          Sales added here enter <strong>Pending Payment Verification</strong>. Revenue and payroll commission apply once Admin, Team Leader, or Manager confirms payment.
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Student Name *</span>
              <input
                required
                value={studentName}
                onChange={e => setStudentName(e.target.value)}
                placeholder="e.g. Aarav Sharma"
                className={inputClass}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Student Mobile *</span>
              <input
                required
                value={mobile}
                onChange={e => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="10-digit mobile number"
                className={inputClass}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Student Email</span>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="student@example.com"
                className={inputClass}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Course *</span>
              <select
                required
                value={courseId}
                onChange={e => handleCourseChange(e.target.value)}
                className={inputClass}
                disabled={loadingCourses}
              >
                <option value="">{loadingCourses ? 'Loading courses...' : 'Select course from catalog'}</option>
                {courses.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.category}) — {formatCurrency(c.price)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Course Fee / Sale Amount (₹) *</span>
              <input
                required
                type="number"
                min="1"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                placeholder="Enter amount"
                className={inputClass}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Discount (₹)</span>
              <input
                type="number"
                min="0"
                value={discount}
                onChange={e => setDiscount(e.target.value)}
                className={inputClass}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Mode</span>
              <select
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
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 p-3 text-xs">
              <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
                <BookOpen className="h-4 w-4 text-orange-500" />
                <span>{selectedCourse.name} • {selectedCourse.durationDays} days</span>
              </div>
              <div className="flex items-center gap-1.5 font-bold text-gray-900 dark:text-white">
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

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting} className="bg-orange-500 hover:bg-orange-600 text-white">
              {submitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</> : isEditMode ? 'Save Changes' : 'Submit Sale'}
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  )
}
