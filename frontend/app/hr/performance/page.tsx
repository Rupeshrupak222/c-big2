'use client'

import React, { useMemo, useState } from 'react'
import { Award, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Modal } from '@/components/ui/modal'
import {
  HRDataState,
  HRField,
  HRPageHeader,
  HRTd,
  HRTable,
  HRTh,
  hrInputClass,
  hrTextareaClass,
} from '@/components/hr/hr-ui'
import { hrApi, jsonBody } from '@/lib/hr-api'
import { useHrData } from '@/lib/use-hr-data'
import type { Employee, PerformanceReview } from '@/types/hr'

type PerformancePayload = { success: boolean; reviews: PerformanceReview[] }
type EmployeesPayload = { success: boolean; employees: Employee[] }

const currentPeriod = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
}).format(new Date())

const emptyForm = {
  userId: '',
  reviewPeriod: currentPeriod,
  attendanceScore: '0',
  taskScore: '0',
  punctualityScore: '0',
  managerRating: '0',
  overallScore: '',
  strengths: '',
  improvements: '',
  goals: '',
}

export default function PerformancePage() {
  const { data, loading, error, reload } = useHrData<PerformancePayload>('/performance', { success: true, reviews: [] })
  const employeesData = useHrData<EmployeesPayload>('/employees', { success: true, employees: [] })
  const [period, setPeriod] = useState('ALL')
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const periods = useMemo(() => Array.from(new Set(data.reviews.map(review => review.reviewPeriod))), [data.reviews])
  const rows = useMemo(() => period === 'ALL' ? data.reviews : data.reviews.filter(review => review.reviewPeriod === period), [data.reviews, period])
  const average = rows.length ? Math.round(rows.reduce((sum, review) => sum + review.overallScore, 0) / rows.length) : 0

  function openCreate() {
    setForm(emptyForm)
    setFormError('')
    setOpen(true)
  }

  function openEdit(review: PerformanceReview) {
    setForm({
      userId: review.userId,
      reviewPeriod: review.reviewPeriod,
      attendanceScore: String(review.attendanceScore),
      taskScore: String(review.taskScore),
      punctualityScore: String(review.punctualityScore),
      managerRating: String(review.managerRating),
      overallScore: String(review.overallScore),
      strengths: review.strengths || '',
      improvements: review.improvements || '',
      goals: review.goals || '',
    })
    setFormError('')
    setOpen(true)
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setFormError('')
    try {
      await hrApi('/performance', { method: 'POST', body: jsonBody(form) })
      setOpen(false)
      await reload()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save performance review')
    } finally {
      setSaving(false)
    }
  }

  async function remove(review: PerformanceReview) {
    if (!window.confirm(`Delete ${review.employeeName}'s ${review.reviewPeriod} review?`)) return
    await hrApi(`/performance/${review.id}`, { method: 'DELETE' })
    await reload()
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <HRPageHeader title="Performance" description="Record periodic employee reviews, scores, strengths and goals." actionLabel="Add Performance Review" onAction={openCreate} onRefresh={reload} />

      <div className="grid gap-4 sm:grid-cols-[220px_1fr]">
        <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
          <HRField label="Review period"><select value={period} onChange={event => setPeriod(event.target.value)} className={hrInputClass}><option value="ALL">All periods</option>{periods.map(value => <option key={value}>{value}</option>)}</select></HRField>
        </div>
        <Card className="border-gray-200 bg-white hover:translate-y-0 dark:border-gray-800 dark:bg-gray-900">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300"><Award className="h-5 w-5" /></div>
            <div><p className="text-xs uppercase tracking-wide text-gray-400">Average overall score</p><p className="text-xl font-bold text-gray-900 dark:text-gray-100">{average}%</p></div>
            <p className="ml-auto text-sm text-gray-400">{rows.length} reviews</p>
          </CardContent>
        </Card>
      </div>

      <HRDataState loading={loading || employeesData.loading} error={error || employeesData.error} empty={rows.length === 0} emptyLabel="No performance reviews exist for this period." onRetry={reload}>
        <HRTable>
          <thead><tr><HRTh>Employee</HRTh><HRTh>Period</HRTh><HRTh>Attendance</HRTh><HRTh>Tasks</HRTh><HRTh>Punctuality</HRTh><HRTh>Manager</HRTh><HRTh>Overall</HRTh><HRTh>Reviewer</HRTh><HRTh>Actions</HRTh></tr></thead>
          <tbody>
            {rows.map(review => (
              <tr key={review.id} className="border-t border-gray-100 hover:bg-gray-50/60 dark:border-gray-800 dark:hover:bg-gray-800/40">
                <HRTd><p className="font-semibold text-gray-900 dark:text-gray-100">{review.employeeName}</p><p className="text-xs text-gray-400">{review.employeeCode || review.department}</p></HRTd>
                <HRTd>{review.reviewPeriod}</HRTd>
                <HRTd>{review.attendanceScore}%</HRTd>
                <HRTd>{review.taskScore}%</HRTd>
                <HRTd>{review.punctualityScore}%</HRTd>
                <HRTd>{review.managerRating}/5</HRTd>
                <HRTd><span className={`text-base font-bold ${review.overallScore >= 80 ? 'text-emerald-600' : review.overallScore >= 60 ? 'text-amber-600' : 'text-red-500'}`}>{review.overallScore}%</span></HRTd>
                <HRTd>{review.reviewerName}</HRTd>
                <HRTd><div className="flex gap-1"><Button variant="ghost" size="icon" aria-label={`Edit review for ${review.employeeName}`} onClick={() => openEdit(review)}><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" aria-label={`Delete review for ${review.employeeName}`} className="text-red-500" onClick={() => void remove(review)}><Trash2 className="h-4 w-4" /></Button></div></HRTd>
              </tr>
            ))}
          </tbody>
        </HRTable>
      </HRDataState>

      <Modal open={open} onClose={() => setOpen(false)} title="Performance Review" size="lg">
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <HRField label="Employee"><select required value={form.userId} onChange={event => setForm(current => ({ ...current, userId: event.target.value }))} className={hrInputClass}><option value="">Select employee</option>{employeesData.data.employees.filter(employee => employee.isActive).map(employee => <option key={employee.id} value={employee.id}>{employee.name} {employee.employeeId ? `(${employee.employeeId})` : ''}</option>)}</select></HRField>
            <HRField label="Review period"><input required type="month" value={form.reviewPeriod} onChange={event => setForm(current => ({ ...current, reviewPeriod: event.target.value }))} className={hrInputClass} /></HRField>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <HRField label="Attendance %"><input required type="number" min="0" max="100" value={form.attendanceScore} onChange={event => setForm(current => ({ ...current, attendanceScore: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Task completion %"><input required type="number" min="0" max="100" value={form.taskScore} onChange={event => setForm(current => ({ ...current, taskScore: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Punctuality %"><input required type="number" min="0" max="100" value={form.punctualityScore} onChange={event => setForm(current => ({ ...current, punctualityScore: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Manager rating / 5"><input required type="number" min="0" max="5" step="0.1" value={form.managerRating} onChange={event => setForm(current => ({ ...current, managerRating: event.target.value }))} className={hrInputClass} /></HRField>
          </div>
          <HRField label="Overall score (blank = auto calculated)"><input type="number" min="0" max="100" value={form.overallScore} onChange={event => setForm(current => ({ ...current, overallScore: event.target.value }))} className={hrInputClass} /></HRField>
          <HRField label="Strengths"><textarea value={form.strengths} onChange={event => setForm(current => ({ ...current, strengths: event.target.value }))} className={hrTextareaClass} /></HRField>
          <HRField label="Areas for improvement"><textarea value={form.improvements} onChange={event => setForm(current => ({ ...current, improvements: event.target.value }))} className={hrTextareaClass} /></HRField>
          <HRField label="Goals"><textarea value={form.goals} onChange={event => setForm(current => ({ ...current, goals: event.target.value }))} className={hrTextareaClass} /></HRField>
          {formError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{formError}</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={saving} className="bg-orange-500 text-white hover:bg-orange-600">{saving ? 'Saving...' : 'Save Review'}</Button></div>
        </form>
      </Modal>
    </div>
  )
}
