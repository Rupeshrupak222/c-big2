'use client'

import React, { useMemo, useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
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
  formatCurrency,
  formatDate,
  hrInputClass,
  hrTextareaClass,
} from '@/components/hr/hr-ui'
import { hrApi, jsonBody } from '@/lib/hr-api'
import { useHrData } from '@/lib/use-hr-data'
import type { Employee, PayrollRecord } from '@/types/hr'

type PayrollPayload = { success: boolean; payroll: PayrollRecord[] }
type EmployeesPayload = { success: boolean; employees: Employee[] }

const currentMonth = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
}).format(new Date())

const emptyForm = {
  userId: '',
  payrollMonth: currentMonth,
  baseSalary: '0',
  bonus: '0',
  deductions: '0',
  status: 'DRAFT',
  paymentReference: '',
  notes: '',
}

export default function PayrollPage() {
  const [month, setMonth] = useState(currentMonth)
  const { data, loading, error, reload } = useHrData<PayrollPayload>(`/payroll?month=${month}`, { success: true, payroll: [] })
  const employeesData = useHrData<EmployeesPayload>('/employees', { success: true, employees: [] })
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const totals = useMemo(() => data.payroll.reduce((sum, row) => ({
    gross: sum.gross + row.baseSalary + row.bonus,
    deductions: sum.deductions + row.deductions,
    net: sum.net + row.netSalary,
  }), { gross: 0, deductions: 0, net: 0 }), [data.payroll])

  function openCreate() {
    setForm({ ...emptyForm, payrollMonth: month })
    setFormError('')
    setOpen(true)
  }

  function openEdit(row: PayrollRecord) {
    setForm({
      userId: row.userId,
      payrollMonth: row.payrollMonth.slice(0, 7),
      baseSalary: String(row.baseSalary),
      bonus: String(row.bonus),
      deductions: String(row.deductions),
      status: row.status,
      paymentReference: row.paymentReference || '',
      notes: row.notes || '',
    })
    setFormError('')
    setOpen(true)
  }

  function selectEmployee(userId: string) {
    const employee = employeesData.data.employees.find(item => item.id === userId)
    setForm(current => ({ ...current, userId, baseSalary: String(employee?.baseSalary || 0) }))
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setFormError('')
    try {
      await hrApi('/payroll', { method: 'POST', body: jsonBody(form) })
      setOpen(false)
      if (form.payrollMonth !== month) setMonth(form.payrollMonth)
      else await reload()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save payroll')
    } finally {
      setSaving(false)
    }
  }

  async function remove(row: PayrollRecord) {
    if (!window.confirm(`Delete payroll for ${row.employeeName} for ${row.payrollMonth.slice(0, 7)}?`)) return
    await hrApi(`/payroll/${row.id}`, { method: 'DELETE' })
    await reload()
  }

  const netPreview = Number(form.baseSalary || 0) + Number(form.bonus || 0) - Number(form.deductions || 0)

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <HRPageHeader title="Payroll" description="Generate monthly payroll records from employee salary profiles and track payment completion." actionLabel="Create Payroll" onAction={openCreate} onRefresh={reload} />

      <div className="grid gap-4 rounded-2xl border border-gray-200 bg-white p-4 sm:grid-cols-[220px_repeat(3,1fr)] dark:border-gray-800 dark:bg-gray-900">
        <HRField label="Payroll month"><input type="month" value={month} onChange={event => setMonth(event.target.value)} className={hrInputClass} /></HRField>
        {[['Gross', totals.gross], ['Deductions', totals.deductions], ['Net Payable', totals.net]].map(([label, amount]) => (
          <div key={label} className="rounded-xl bg-gray-50 px-4 py-3 dark:bg-gray-800">
            <p className="text-xs text-gray-400">{label}</p>
            <p className="mt-1 text-lg font-bold text-gray-900 dark:text-gray-100">{formatCurrency(Number(amount))}</p>
          </div>
        ))}
      </div>

      <HRDataState loading={loading || employeesData.loading} error={error || employeesData.error} empty={data.payroll.length === 0} emptyLabel={`No payroll records exist for ${month}.`} onRetry={reload}>
        <HRTable>
          <thead><tr><HRTh>Employee</HRTh><HRTh>Month</HRTh><HRTh>Base</HRTh><HRTh>Bonus</HRTh><HRTh>Deductions</HRTh><HRTh>Net Salary</HRTh><HRTh>Status</HRTh><HRTh>Paid / Reference</HRTh><HRTh>Actions</HRTh></tr></thead>
          <tbody>
            {data.payroll.map(row => (
              <tr key={row.id} className="border-t border-gray-100 hover:bg-gray-50/60 dark:border-gray-800 dark:hover:bg-gray-800/40">
                <HRTd><p className="font-semibold text-gray-900 dark:text-gray-100">{row.employeeName}</p><p className="text-xs text-gray-400">{row.employeeCode || row.department}</p></HRTd>
                <HRTd>{row.payrollMonth.slice(0, 7)}</HRTd>
                <HRTd>{formatCurrency(row.baseSalary)}</HRTd>
                <HRTd className="text-emerald-600">{formatCurrency(row.bonus)}</HRTd>
                <HRTd className="text-red-500">{formatCurrency(row.deductions)}</HRTd>
                <HRTd className="font-bold text-gray-900 dark:text-gray-100">{formatCurrency(row.netSalary)}</HRTd>
                <HRTd><HRStatus value={row.status} /></HRTd>
                <HRTd><p>{formatDate(row.paidAt)}</p><p className="max-w-40 truncate text-xs text-gray-400">{row.paymentReference || '-'}</p></HRTd>
                <HRTd><div className="flex gap-1"><Button variant="ghost" size="icon" aria-label={`Edit payroll for ${row.employeeName}`} onClick={() => openEdit(row)}><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" aria-label={`Delete payroll for ${row.employeeName}`} className="text-red-500" onClick={() => void remove(row)}><Trash2 className="h-4 w-4" /></Button></div></HRTd>
              </tr>
            ))}
          </tbody>
        </HRTable>
      </HRDataState>

      <Modal open={open} onClose={() => setOpen(false)} title="Create or Update Payroll" size="md">
        <form onSubmit={save} className="space-y-4">
          <HRField label="Employee"><select required value={form.userId} onChange={event => selectEmployee(event.target.value)} className={hrInputClass}><option value="">Select employee</option>{employeesData.data.employees.filter(employee => employee.isActive).map(employee => <option key={employee.id} value={employee.id}>{employee.name} {employee.employeeId ? `(${employee.employeeId})` : ''}</option>)}</select></HRField>
          <HRField label="Payroll month"><input required type="month" value={form.payrollMonth} onChange={event => setForm(current => ({ ...current, payrollMonth: event.target.value }))} className={hrInputClass} /></HRField>
          <div className="grid gap-4 sm:grid-cols-3">
            <HRField label="Base salary"><input required type="number" min="0" value={form.baseSalary} onChange={event => setForm(current => ({ ...current, baseSalary: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Bonus"><input type="number" min="0" value={form.bonus} onChange={event => setForm(current => ({ ...current, bonus: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Deductions"><input type="number" min="0" value={form.deductions} onChange={event => setForm(current => ({ ...current, deductions: event.target.value }))} className={hrInputClass} /></HRField>
          </div>
          <div className="rounded-xl bg-orange-50 p-4 dark:bg-orange-950/30"><p className="text-xs font-semibold uppercase text-orange-600">Net salary</p><p className="mt-1 text-xl font-bold text-orange-700 dark:text-orange-300">{formatCurrency(netPreview)}</p></div>
          <HRField label="Status"><select value={form.status} onChange={event => setForm(current => ({ ...current, status: event.target.value }))} className={hrInputClass}><option value="DRAFT">Draft</option><option value="PROCESSING">Processing</option><option value="PAID">Paid</option><option value="FAILED">Failed</option></select></HRField>
          <HRField label="Payment reference"><input value={form.paymentReference} onChange={event => setForm(current => ({ ...current, paymentReference: event.target.value }))} className={hrInputClass} /></HRField>
          <HRField label="Notes"><textarea value={form.notes} onChange={event => setForm(current => ({ ...current, notes: event.target.value }))} className={hrTextareaClass} /></HRField>
          {formError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{formError}</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={saving} className="bg-orange-500 text-white hover:bg-orange-600">{saving ? 'Saving...' : 'Save Payroll'}</Button></div>
        </form>
      </Modal>
    </div>
  )
}
