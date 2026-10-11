'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { Check, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import {
  HRDataState,
  HRField,
  HRPageHeader,
  HRStatus,
  HRTd,
  HRTable,
  HRTh,
  formatDate,
  hrInputClass,
  hrTextareaClass,
} from '@/components/hr/hr-ui'
import { hrApi, jsonBody } from '@/lib/hr-api'
import { useHrData } from '@/lib/use-hr-data'
import type { Employee, LeaveRequest } from '@/types/hr'

type LeavesPayload = { success: boolean; leaves: LeaveRequest[] }
type EmployeesPayload = { success: boolean; employees: Employee[] }

const emptyForm = { userId: '', leaveType: 'Casual Leave', startDate: '', endDate: '', totalDays: '', reason: '' }

export default function LeavesPage() {
  const { data, loading, error, reload } = useHrData<LeavesPayload>('/leaves', { success: true, leaves: [] })
  const employeesData = useHrData<EmployeesPayload>('/employees', { success: true, employees: [] })
  const [filter, setFilter] = useState('ALL')
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [deleting, setDeleting] = useState(false)

  const rows = useMemo(() => filter === 'ALL' ? data.leaves : data.leaves.filter(leave => leave.status === filter), [data.leaves, filter])

  const [page, setPage] = useState(1)
  const PAGE_SIZE = 25
  useEffect(() => { setPage(1) }, [filter])
  const paginatedRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const allSelected = rows.length > 0 && rows.every(r => selected.has(r.id))

  function toggleSelect(id: string) {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleAll() {
    if (allSelected) {
      setSelected(new Set())
    } else {
      setSelected(new Set(rows.map(r => r.id)))
    }
  }

  async function bulkDelete() {
    if (selected.size === 0) return
    if (!window.confirm(`Delete ${selected.size} leave request${selected.size > 1 ? 's' : ''}?`)) return
    setDeleting(true)
    try {
      await Promise.all(Array.from(selected).map(id => hrApi(`/leaves/${id}`, { method: 'DELETE' }).catch(() => {})))
      setSelected(new Set())
      await reload()
    } finally {
      setDeleting(false)
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setFormError('')
    try {
      await hrApi('/leaves', { method: 'POST', body: jsonBody(form) })
      setOpen(false)
      setForm(emptyForm)
      await reload()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create leave request')
    } finally {
      setSaving(false)
    }
  }

  async function review(id: string, status: 'APPROVED' | 'REJECTED') {
    const note = window.prompt(status === 'APPROVED' ? 'Optional approval note' : 'Reason for rejection') || ''
    await hrApi(`/leaves/${id}`, { method: 'PATCH', body: jsonBody({ status, reviewNote: note }) })
    await reload()
  }

  async function remove(leave: LeaveRequest) {
    if (!window.confirm(`Delete ${leave.employeeName}'s leave request?`)) return
    await hrApi(`/leaves/${leave.id}`, { method: 'DELETE' })
    await reload()
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <HRPageHeader title="Leaves" description="Create, approve and reject employee leave requests with a permanent review trail." actionLabel="Add Leave Request" onAction={() => { setFormError(''); setOpen(true) }} onRefresh={reload} />

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-gray-200 bg-white p-3 dark:border-gray-800 dark:bg-gray-900">
        <div className="flex flex-wrap gap-2 flex-1">
          {['ALL', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'].map(value => (
            <button key={value} onClick={() => { setFilter(value); setSelected(new Set()) }} className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${filter === value ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300'}`}>
              {value.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
        {selected.size > 0 && (
          <Button
            size="sm"
            variant="destructive"
            className="bg-red-500 hover:bg-red-600 text-white text-xs"
            onClick={bulkDelete}
            disabled={deleting}
          >
            <Trash2 className="w-3.5 h-3.5 mr-1" />
            {deleting ? 'Deleting...' : `Delete ${selected.size} selected`}
          </Button>
        )}
      </div>

      <HRDataState loading={loading || employeesData.loading} error={error || employeesData.error} empty={rows.length === 0} emptyLabel={data.leaves.length ? 'No leave requests match this status.' : 'No leave requests exist in the live database.'} onRetry={reload}>
        <HRTable>
          <thead><tr>
            <HRTh><input type="checkbox" checked={allSelected} onChange={toggleAll} className="w-4 h-4 rounded border-gray-300 text-orange-500 focus:ring-orange-500 cursor-pointer" /></HRTh>
            <HRTh>#</HRTh><HRTh>Employee</HRTh><HRTh>Leave type</HRTh><HRTh>Dates</HRTh><HRTh>Days</HRTh><HRTh>Reason</HRTh><HRTh>Status</HRTh><HRTh>Reviewed by</HRTh><HRTh>Actions</HRTh>
          </tr></thead>
          <tbody>
            {paginatedRows.map((leave, index) => (
              <tr key={leave.id} className={`border-t border-gray-100 hover:bg-gray-50/60 dark:border-gray-800 dark:hover:bg-gray-800/40 ${selected.has(leave.id) ? 'bg-orange-50/50 dark:bg-orange-900/10' : ''}`}>
                <HRTd><input type="checkbox" checked={selected.has(leave.id)} onChange={() => toggleSelect(leave.id)} className="w-4 h-4 rounded border-gray-300 text-orange-500 focus:ring-orange-500 cursor-pointer" /></HRTd>
                <HRTd><span className="text-sm font-semibold tabular-nums text-gray-400">{(page - 1) * PAGE_SIZE + index + 1}</span></HRTd>
                <HRTd><p className="font-semibold text-gray-900 dark:text-gray-100">{leave.employeeName}</p><p className="text-xs text-gray-400">{leave.employeeCode || '-'}</p></HRTd>
                <HRTd>{leave.leaveType}</HRTd>
                <HRTd>{formatDate(leave.startDate)}<br /><span className="text-xs text-gray-400">to {formatDate(leave.endDate)}</span></HRTd>
                <HRTd>{leave.totalDays}</HRTd>
                <HRTd className="max-w-64"><p className="line-clamp-2">{leave.reason}</p>{leave.reviewNote && <p className="mt-1 text-xs text-gray-400">Note: {leave.reviewNote}</p>}</HRTd>
                <HRTd><HRStatus value={leave.status} /></HRTd>
                <HRTd>{leave.reviewerName || '-'}</HRTd>
                <HRTd>
                  <div className="flex gap-1">
                    {leave.status === 'PENDING' && <>
                      <Button variant="ghost" size="icon" className="text-emerald-600" onClick={() => void review(leave.id, 'APPROVED')} aria-label="Approve leave"><Check className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" className="text-red-500" onClick={() => void review(leave.id, 'REJECTED')} aria-label="Reject leave"><X className="h-4 w-4" /></Button>
                    </>}
                    <Button variant="ghost" size="icon" className="text-red-500" onClick={() => void remove(leave)} aria-label="Delete leave request"><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </HRTd>
              </tr>
            ))}
          </tbody>
        </HRTable>
        {rows.length > PAGE_SIZE && (
          <div className="flex items-center justify-between border-t border-gray-100 px-4 py-3 text-xs text-gray-500">
            <span>Showing {(page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, rows.length)} of {rows.length}</span>
            <div className="flex gap-1">
              <button className="rounded-md border border-gray-200 px-3 py-1.5 disabled:opacity-50" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Prev</button>
              <span className="px-3 py-1.5 font-medium text-gray-700">{page} / {Math.ceil(rows.length / PAGE_SIZE)}</span>
              <button className="rounded-md border border-gray-200 px-3 py-1.5 disabled:opacity-50" disabled={page >= Math.ceil(rows.length / PAGE_SIZE)} onClick={() => setPage(p => p + 1)}>Next</button>
            </div>
          </div>
        )}
      </HRDataState>

      <Modal open={open} onClose={() => setOpen(false)} title="Add Leave Request" size="md">
        <form onSubmit={save} className="space-y-4">
          <HRField label="Employee"><select required value={form.userId} onChange={event => setForm(current => ({ ...current, userId: event.target.value }))} className={hrInputClass}><option value="">Select employee</option>{employeesData.data.employees.filter(employee => employee.isActive).map(employee => <option key={employee.id} value={employee.id}>{employee.name} {employee.employeeId ? `(${employee.employeeId})` : ''}</option>)}</select></HRField>
          <HRField label="Leave type"><select value={form.leaveType} onChange={event => setForm(current => ({ ...current, leaveType: event.target.value }))} className={hrInputClass}><option>Casual Leave</option><option>Sick Leave</option><option>Paid Leave</option><option>Emergency Leave</option><option>Unpaid Leave</option></select></HRField>
          <div className="grid gap-4 sm:grid-cols-2">
            <HRField label="Start date"><input required type="date" value={form.startDate} onChange={event => setForm(current => ({ ...current, startDate: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="End date"><input required type="date" value={form.endDate} onChange={event => setForm(current => ({ ...current, endDate: event.target.value }))} className={hrInputClass} /></HRField>
          </div>
          <HRField label="Total days (optional override)"><input type="number" min="0.5" step="0.5" value={form.totalDays} onChange={event => setForm(current => ({ ...current, totalDays: event.target.value }))} className={hrInputClass} /></HRField>
          <HRField label="Reason"><textarea required value={form.reason} onChange={event => setForm(current => ({ ...current, reason: event.target.value }))} className={hrTextareaClass} /></HRField>
          {formError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{formError}</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={saving} className="bg-orange-500 text-white hover:bg-orange-600">{saving ? 'Saving...' : 'Create Request'}</Button></div>
        </form>
      </Modal>
    </div>
  )
}
