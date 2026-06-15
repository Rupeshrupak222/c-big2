'use client'

import React, { useMemo, useState } from 'react'
import { Check, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { HRDataState, HRField, HRPageHeader, HRStatus, HRTd, HRTable, HRTh, formatDate, hrInputClass, hrTextareaClass } from '@/components/hr/hr-ui'
import { getAuthRole } from '@/lib/auth'
import { hrFoundationApi, hrJson } from '@/lib/hr-foundation-api'
import { useHrFoundationData } from '@/lib/use-hr-foundation-data'
import type { HrEmployee, HrLeaveRequest, HrLeaveStatus, HrLeaveType } from '@/types/hr-foundation'

type LeavesPayload = { success: boolean; leaves: HrLeaveRequest[] }
type EmployeesPayload = { success: boolean; employees: HrEmployee[] }
const emptyForm = { employeeId: '', leaveType: 'CASUAL' as HrLeaveType, startDate: '', endDate: '', reason: '' }

export default function HrLeavesPage() {
  const { data, loading, error, reload } = useHrFoundationData<LeavesPayload>('/leaves', { success: true, leaves: [] })
  const employeesData = useHrFoundationData<EmployeesPayload>('/employees', { success: true, employees: [] })
  const [filter, setFilter] = useState<'ALL' | HrLeaveStatus>('ALL')
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const canManage = ['admin', 'hr'].includes(getAuthRole() || '')
  const rows = useMemo(() => filter === 'ALL' ? data.leaves : data.leaves.filter(row => row.status === filter), [data.leaves, filter])

  async function apply(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setFormError('')
    try {
      await hrFoundationApi('/leaves/apply', { method: 'POST', body: hrJson({ ...form, employeeId: form.employeeId || undefined }) })
      setOpen(false)
      setForm(emptyForm)
      await reload()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to apply for leave')
    } finally {
      setSaving(false)
    }
  }

  async function approve(id: string) {
    await hrFoundationApi(`/leaves/${id}/approve`, { method: 'PUT' })
    await reload()
  }

  async function reject(id: string) {
    const rejectedReason = window.prompt('Reason for rejection')
    if (!rejectedReason) return
    await hrFoundationApi(`/leaves/${id}/reject`, { method: 'PUT', body: hrJson({ rejectedReason }) })
    await reload()
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <HRPageHeader title="Leave Management" description="Apply, review and track leave requests with yearly balances." actionLabel="Apply Leave" onAction={() => { setFormError(''); setOpen(true) }} onRefresh={reload} />
      <div className="flex flex-wrap gap-2 rounded-2xl border border-gray-200 bg-white p-3">{(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map(value => <button key={value} onClick={() => setFilter(value)} className={`rounded-full px-3 py-1.5 text-xs font-bold ${filter === value ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-600'}`}>{value}</button>)}</div>

      <HRDataState loading={loading || employeesData.loading} error={error || employeesData.error} empty={rows.length === 0} emptyLabel="No leave requests match this view." onRetry={reload}>
        <HRTable>
          <thead><tr><HRTh>Employee</HRTh><HRTh>Type</HRTh><HRTh>Dates</HRTh><HRTh>Days</HRTh><HRTh>Reason</HRTh><HRTh>Status</HRTh><HRTh>Reviewed By</HRTh><HRTh>Actions</HRTh></tr></thead>
          <tbody>{rows.map(leave => (
            <tr key={leave.id} className="border-t border-gray-100 hover:bg-gray-50">
              <HRTd><p className="font-semibold text-gray-900">{leave.employeeName}</p><p className="text-xs text-gray-400">{leave.employeeCode} - {leave.department}</p></HRTd>
              <HRTd>{leave.leaveType}</HRTd><HRTd>{formatDate(leave.startDate)}<br /><span className="text-xs text-gray-400">to {formatDate(leave.endDate)}</span></HRTd><HRTd>{leave.totalDays}</HRTd>
              <HRTd className="max-w-64"><p className="line-clamp-2">{leave.reason}</p>{leave.rejectedReason && <p className="mt-1 text-xs text-red-500">Rejected: {leave.rejectedReason}</p>}</HRTd>
              <HRTd><HRStatus value={leave.status} /></HRTd><HRTd>{leave.approvedByName || '-'}</HRTd>
              <HRTd>{canManage && leave.status === 'PENDING' && <div className="flex gap-1"><Button variant="ghost" size="icon" className="text-emerald-600" onClick={() => void approve(leave.id)} aria-label="Approve leave"><Check className="h-4 w-4" /></Button><Button variant="ghost" size="icon" className="text-red-500" onClick={() => void reject(leave.id)} aria-label="Reject leave"><X className="h-4 w-4" /></Button></div>}</HRTd>
            </tr>
          ))}</tbody>
        </HRTable>
      </HRDataState>

      <Modal open={open} onClose={() => setOpen(false)} title="Apply Leave">
        <form onSubmit={apply} className="space-y-4">
          {canManage && <HRField label="Employee"><select required value={form.employeeId} onChange={event => setForm(current => ({ ...current, employeeId: event.target.value }))} className={hrInputClass}><option value="">Select employee</option>{employeesData.data.employees.filter(employee => employee.status === 'ACTIVE').map(employee => <option key={employee.id} value={employee.id}>{employee.name} ({employee.employeeCode})</option>)}</select></HRField>}
          <HRField label="Leave type"><select value={form.leaveType} onChange={event => setForm(current => ({ ...current, leaveType: event.target.value as HrLeaveType }))} className={hrInputClass}><option value="SICK">Sick</option><option value="CASUAL">Casual</option><option value="PAID">Paid</option><option value="UNPAID">Unpaid</option></select></HRField>
          <div className="grid gap-4 sm:grid-cols-2"><HRField label="Start date"><input required type="date" value={form.startDate} onChange={event => setForm(current => ({ ...current, startDate: event.target.value }))} className={hrInputClass} /></HRField><HRField label="End date"><input required type="date" value={form.endDate} onChange={event => setForm(current => ({ ...current, endDate: event.target.value }))} className={hrInputClass} /></HRField></div>
          <HRField label="Reason"><textarea required value={form.reason} onChange={event => setForm(current => ({ ...current, reason: event.target.value }))} className={hrTextareaClass} /></HRField>
          {formError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{formError}</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={saving} className="bg-orange-500 text-white hover:bg-orange-600">{saving ? 'Submitting...' : 'Submit Request'}</Button></div>
        </form>
      </Modal>
    </div>
  )
}
