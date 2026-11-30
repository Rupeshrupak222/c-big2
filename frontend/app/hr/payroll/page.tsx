'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { Calendar, Download, IndianRupee, RefreshCw, Settings2, Users, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import {
  HRDataState,
  HRField,
  formatCurrency,
  hrInputClass,
  hrTextareaClass,
} from '@/components/hr/hr-ui'
import { SalesPayrollRulesModal } from '@/components/payroll/sales-payroll-rules-modal'
import { hrApi, jsonBody } from '@/lib/hr-api'
import { useHrData } from '@/lib/use-hr-data'
import type { Employee, PayrollRecord } from '@/types/hr'

type SalesSummaryRow = {
  ruleApplied: boolean
  ruleName: string | null
  verifiedRevenue: number
  targetAmount: number
  targetAchievementPct: number
  matchedTierLabel: string | null
  commissionPct: number
  salesCommission: number
  milestoneBonus: number
  totalSalesIncentive: number
  baseFactorPct: number
  salesCount: number
}
type PayrollPayload = { success: boolean; payroll: PayrollRecord[]; salesSummaryByUser?: Record<string, SalesSummaryRow> }
type EmployeesPayload = { success: boolean; employees: Employee[] }
type AttendancePayload = { success: boolean; attendance: Array<{ userId: string; status: string }> }

const currentMonth = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
}).format(new Date())

function getMonthLabel(month: string) {
  const [y, m] = month.split('-')
  const d = new Date(Number(y), Number(m) - 1)
  return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
}

function getDaysInMonth(month: string) {
  const [y, m] = month.split('-')
  return new Date(Number(y), Number(m), 0).getDate()
}

function getInitials(name: string) {
  return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
}

const avatarColors = [
  'bg-blue-100 text-blue-700',
  'bg-green-100 text-green-700',
  'bg-purple-100 text-purple-700',
  'bg-orange-100 text-orange-700',
  'bg-pink-100 text-pink-700',
  'bg-teal-100 text-teal-700',
  'bg-indigo-100 text-indigo-700',
  'bg-amber-100 text-amber-700',
]

function getAvatarColor(index: number) {
  return avatarColors[index % avatarColors.length]
}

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
  const attendanceData = useHrData<AttendancePayload>(`/attendance?month=${month}`, { success: true, attendance: [] })
  const [open, setOpen] = useState(false)
  const [rulesOpen, setRulesOpen] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [syncMessage, setSyncMessage] = useState('')
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  // Auto-refresh every 60 seconds to keep payroll data current
  useEffect(() => {
    const interval = setInterval(() => void reload(), 60_000)
    return () => clearInterval(interval)
  }, [reload])

  const daysInMonth = getDaysInMonth(month)
  const activeEmployees = useMemo(() => employeesData.data.employees.filter(e => e.isActive), [employeesData.data.employees])

  // Build attendance summary per employee
  const attendanceSummary = useMemo(() => {
    const summary: Record<string, { present: number; absent: number; late: number }> = {}
    for (const emp of activeEmployees) {
      summary[emp.id] = { present: 0, absent: 0, late: 0 }
    }
    for (const record of attendanceData.data.attendance) {
      if (!summary[record.userId]) summary[record.userId] = { present: 0, absent: 0, late: 0 }
      const s = record.status?.toUpperCase()
      if (s === 'PRESENT' || s === 'WORK_FROM_HOME') summary[record.userId].present++
      else if (s === 'ABSENT') summary[record.userId].absent++
      else if (s === 'LATE') { summary[record.userId].late++; summary[record.userId].present++ }
      else if (s === 'HALF_DAY') { summary[record.userId].present += 0.5; summary[record.userId].absent += 0.5 }
    }
    return summary
  }, [activeEmployees, attendanceData.data.attendance])

  // Build merged table rows: use payroll data + dynamic verified sales metrics
  const tableRows = useMemo(() => {
    const payrollMap = new Map(data.payroll.map(p => [p.userId, p]))
    return activeEmployees.map(emp => {
      const payroll: any = payrollMap.get(emp.id)
      const salesSummary = data.salesSummaryByUser?.[emp.id] || null
      const att = attendanceSummary[emp.id] || { present: 0, absent: 0, late: 0 }
      const verifiedSalesRevenue = Number(payroll?.verifiedSalesRevenue ?? salesSummary?.verifiedRevenue ?? 0)
      const targetAmount = Number(payroll?.targetAmount ?? salesSummary?.targetAmount ?? 0)
      const targetPct = salesSummary
        ? Number(salesSummary.targetAchievementPct || 0)
        : targetAmount > 0
          ? (verifiedSalesRevenue / targetAmount) * 100
          : 0
      const salesIncentive = payroll
        ? Number(payroll.bonus || 0)
        : Number(salesSummary?.totalSalesIncentive || 0)
      const adjustedBase = payroll
        ? Number(payroll.baseSalary || 0)
        : Math.round(emp.baseSalary * (Number(salesSummary?.baseFactorPct ?? 100) / 100))
      const salary = adjustedBase + salesIncentive
      const deductions = payroll ? payroll.deductions : 0
      const netPayable = salary - deductions
      return {
        id: emp.id,
        name: emp.name,
        email: emp.email,
        designation: emp.designation || emp.specialization || emp.department || '-',
        employeeId: emp.employeeId,
        present: att.present,
        absent: att.absent,
        late: att.late,
        verifiedSalesRevenue,
        targetAmount,
        targetPct,
        salesIncentive,
        salesCount: Number(payroll?.salesCount ?? salesSummary?.salesCount ?? 0),
        salary,
        deductions,
        netPayable,
        payroll,
      }
    })
  }, [activeEmployees, data.payroll, data.salesSummaryByUser, attendanceSummary])

  const totals = useMemo(() => tableRows.reduce((acc, row) => ({
    present: acc.present + row.present,
    absent: acc.absent + row.absent,
    late: acc.late + row.late,
    verifiedSales: acc.verifiedSales + row.verifiedSalesRevenue,
    salesIncentive: acc.salesIncentive + row.salesIncentive,
    salary: acc.salary + row.salary,
    deductions: acc.deductions + row.deductions,
    netPayable: acc.netPayable + row.netPayable,
  }), { present: 0, absent: 0, late: 0, verifiedSales: 0, salesIncentive: 0, salary: 0, deductions: 0, netPayable: 0 }), [tableRows])

  function openCreate() {
    setForm({ ...emptyForm, payrollMonth: month })
    setFormError('')
    setOpen(true)
  }

  function selectEmployee(userId: string) {
    const employee = employeesData.data.employees.find(item => item.id === userId)
    const salesSummary = data.salesSummaryByUser?.[userId]
    const adjustedBase = Math.round((employee?.baseSalary || 0) * (Number(salesSummary?.baseFactorPct ?? 100) / 100))
    setForm(current => ({
      ...current,
      userId,
      baseSalary: String(adjustedBase),
      bonus: String(salesSummary?.totalSalesIncentive ?? 0),
    }))
  }

  async function handleSyncSales() {
    setSyncing(true)
    setSyncMessage('')
    try {
      const res = await hrApi<{ success: boolean; synced?: number; syncedCount?: number }>('/payroll/sync-sales', {
        method: 'POST',
        body: jsonBody({ month }),
      })
      const count = res.synced ?? res.syncedCount ?? 0
      setSyncMessage(`Synced verified sales incentives for ${count} employee(s).`)
      await reload()
    } catch (err) {
      setSyncMessage(err instanceof Error ? err.message : 'Failed to sync sales payroll')
    } finally {
      setSyncing(false)
    }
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

  function exportCSV() {
    const header = ['#', 'Employee', 'Email', 'Designation', 'Present Days', 'Absent Days', 'Late Days', 'Verified Sales', 'Target %', 'Sales Incentive', 'Salary (Monthly)', 'Deductions', 'Net Payable']
    const rows = tableRows.map((row, i) => [i + 1, row.name, row.email, row.designation, row.present, row.absent, row.late, row.verifiedSalesRevenue, `${row.targetPct.toFixed(1)}%`, row.salesIncentive, row.salary, row.deductions, row.netPayable])
    const csv = [header, ...rows].map(r => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `payroll-${month}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  function downloadPayslip(row: typeof tableRows[0], index: number) {
    const monthLabel = getMonthLabel(month)
    const content = [
      '═══════════════════════════════════════════════════',
      '              ADYAPAN - SALARY SLIP               ',
      '═══════════════════════════════════════════════════',
      '',
      `  Month:          ${monthLabel}`,
      `  Employee:       ${row.name}`,
      `  Email:          ${row.email}`,
      `  Employee ID:    ${row.employeeId || '-'}`,
      `  Designation:    ${row.designation}`,
      '',
      '───────────────────────────────────────────────────',
      '  ATTENDANCE & SALES SUMMARY',
      '───────────────────────────────────────────────────',
      `  Working Days:   ${daysInMonth}`,
      `  Present Days:   ${row.present}`,
      `  Absent Days:    ${row.absent}`,
      `  Late Days:      ${row.late}`,
      `  Verified Sales: ₹${row.verifiedSalesRevenue.toLocaleString('en-IN')} (${row.salesCount} sales, ${row.targetPct.toFixed(1)}% target)`,
      '',
      '───────────────────────────────────────────────────',
      '  EARNINGS & DEDUCTIONS',
      '───────────────────────────────────────────────────',
      `  Sales Incentive:       ₹${row.salesIncentive.toLocaleString('en-IN')}`,
      `  Gross Salary:          ₹${row.salary.toLocaleString('en-IN')}`,
      `  Deductions:          - ₹${row.deductions.toLocaleString('en-IN')}`,
      '                         ─────────────────',
      `  Net Payable:           ₹${row.netPayable.toLocaleString('en-IN')}`,
      '',
      '═══════════════════════════════════════════════════',
      '  This is a system-generated payslip.',
      '  Adyapan Education Pvt. Ltd.',
      '═══════════════════════════════════════════════════',
    ].join('\n')

    const blob = new Blob([content], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `payslip-${row.name.replace(/\s+/g, '-').toLowerCase()}-${month}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  const netPreview = Number(form.baseSalary || 0) + Number(form.bonus || 0) - Number(form.deductions || 0)
  const isLoading = loading || employeesData.loading || attendanceData.loading

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Attendance &amp; Payroll – Everyone</h1>
          <p className="mt-1 text-sm text-gray-500">View attendance summary, verified sales incentives, and payment details for {getMonthLabel(month)}.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setRulesOpen(true)} className="gap-2">
            <Settings2 className="h-3.5 w-3.5 text-orange-500" /> Sales Payroll Rules
          </Button>
          <Button variant="outline" size="sm" onClick={handleSyncSales} disabled={syncing} className="gap-2">
            <Zap className={`h-3.5 w-3.5 text-emerald-600 ${syncing ? 'animate-pulse' : ''}`} /> {syncing ? 'Syncing...' : 'Sync Sales Incentives'}
          </Button>
          <Button size="sm" onClick={openCreate} className="gap-2 bg-orange-500 text-white hover:bg-orange-600">
            Record Payroll
          </Button>
          <Button variant="outline" size="sm" onClick={reload} className="gap-2">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
          <Button variant="outline" size="sm" onClick={exportCSV} className="gap-2">
            <Download className="h-3.5 w-3.5" /> Export
          </Button>
          <div className="relative">
            <input
              type="month"
              value={month}
              onChange={e => setMonth(e.target.value)}
              className="h-9 rounded-lg border border-gray-200 bg-white px-3 pr-8 text-sm font-medium text-gray-700 shadow-sm focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-100 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
            />
          </div>
        </div>
      </div>

      {syncMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
          {syncMessage}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">Total Employees</p>
          <p className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">{activeEmployees.length}</p>
          <p className="mt-1 text-xs text-gray-400">Active Employees</p>
        </div>
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">Verified Sales</p>
              <p className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">{formatCurrency(totals.verifiedSales)}</p>
              <p className="mt-1 text-xs text-gray-400">Incentive: {formatCurrency(totals.salesIncentive)}</p>
            </div>
            <div className="rounded-lg bg-green-50 p-2 dark:bg-green-900/20"><Calendar className="h-4 w-4 text-green-500" /></div>
          </div>
        </div>
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">Absent Days</p>
              <p className="mt-2 text-3xl font-bold text-red-500">{totals.absent}</p>
              <p className="mt-1 text-xs text-gray-400">Present: {totals.present}</p>
            </div>
            <div className="rounded-lg bg-red-50 p-2 dark:bg-red-900/20"><Calendar className="h-4 w-4 text-red-500" /></div>
          </div>
        </div>
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">Total Payable</p>
              <p className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">{formatCurrency(totals.netPayable)}</p>
              <p className="mt-1 text-xs text-gray-400">For {getMonthLabel(month)}</p>
            </div>
            <div className="rounded-lg bg-orange-50 p-2 dark:bg-orange-900/20"><IndianRupee className="h-4 w-4 text-orange-500" /></div>
          </div>
        </div>
      </div>

      {/* Table */}
      <HRDataState loading={isLoading} error={error || employeesData.error} empty={activeEmployees.length === 0} emptyLabel="No active employees found." onRetry={reload}>
        <div className="overflow-x-auto rounded-xl border border-gray-100 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 dark:border-gray-800">
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-400">#</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-400">Employee</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-400">Designation</th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-gray-400">Present Days</th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-gray-400">Absent Days</th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-gray-400">Late Days</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-400">Verified Sales</th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-gray-400">Target %</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-400">Sales Incentive</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-400">Salary (Monthly)</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-400">Deductions</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-400">Net Payable</th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-gray-400">Slip</th>
              </tr>
            </thead>
            <tbody>
              {tableRows.map((row, index) => (
                <tr key={row.id} className="border-b border-gray-50 transition-colors hover:bg-gray-50/60 dark:border-gray-800/50 dark:hover:bg-gray-800/30">
                  <td className="px-4 py-3 text-sm text-gray-500">{index + 1}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold ${getAvatarColor(index)}`}>
                        {getInitials(row.name)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-gray-900 dark:text-white">{row.name}</p>
                        <p className="truncate text-xs text-gray-400">{row.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{row.designation}</td>
                  <td className="px-4 py-3 text-center">
                    <span className="text-sm text-gray-700 dark:text-gray-200">{row.present}</span>
                    <span className="text-xs text-gray-400"> / {daysInMonth}</span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`text-sm font-medium ${row.absent > 0 ? 'text-red-500' : 'text-gray-500'}`}>{row.absent}</span>
                  </td>
                  <td className="px-4 py-3 text-center text-sm text-gray-600 dark:text-gray-300">{row.late}</td>
                  <td className="px-4 py-3 text-right text-sm text-gray-700 dark:text-gray-200">{formatCurrency(row.verifiedSalesRevenue)}</td>
                  <td className="px-4 py-3 text-center text-xs font-semibold text-orange-600">{row.targetAmount > 0 ? `${row.targetPct.toFixed(0)}%` : '—'}</td>
                  <td className="px-4 py-3 text-right text-sm font-semibold text-emerald-600">{formatCurrency(row.salesIncentive)}</td>
                  <td className="px-4 py-3 text-right text-sm text-gray-700 dark:text-gray-200">{formatCurrency(row.salary)}</td>
                  <td className="px-4 py-3 text-right text-sm text-gray-700 dark:text-gray-200">{formatCurrency(row.deductions)}</td>
                  <td className="px-4 py-3 text-right text-sm font-bold text-green-600">{formatCurrency(row.netPayable)}</td>
                  <td className="px-4 py-3 text-center">
                    <button
                      onClick={() => downloadPayslip(row, index)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-orange-600 transition hover:bg-orange-50 dark:hover:bg-orange-900/20"
                      title={`Download payslip for ${row.name}`}
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            {tableRows.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-gray-200 bg-gray-50/80 dark:border-gray-700 dark:bg-gray-800/50">
                  <td className="px-4 py-3" />
                  <td className="px-4 py-3 text-sm font-bold text-gray-700 dark:text-gray-200">Total / Average</td>
                  <td className="px-4 py-3" />
                  <td className="px-4 py-3 text-center">
                    <span className="text-sm font-bold text-gray-700 dark:text-gray-200">{totals.present}</span>
                    <span className="text-xs text-gray-400"> / {daysInMonth}</span>
                  </td>
                  <td className="px-4 py-3 text-center text-sm font-bold text-red-500">{totals.absent}</td>
                  <td className="px-4 py-3 text-center text-sm font-bold text-gray-700 dark:text-gray-200">{totals.late}</td>
                  <td className="px-4 py-3 text-right text-sm font-bold text-gray-700 dark:text-gray-200">{formatCurrency(totals.verifiedSales)}</td>
                  <td className="px-4 py-3" />
                  <td className="px-4 py-3 text-right text-sm font-bold text-emerald-600">{formatCurrency(totals.salesIncentive)}</td>
                  <td className="px-4 py-3 text-right text-sm font-bold text-gray-700 dark:text-gray-200">{formatCurrency(totals.salary)}</td>
                  <td className="px-4 py-3 text-right text-sm font-bold text-gray-700 dark:text-gray-200">{formatCurrency(totals.deductions)}</td>
                  <td className="px-4 py-3 text-right text-sm font-bold text-green-600">{formatCurrency(totals.netPayable)}</td>
                  <td className="px-4 py-3" />
                </tr>
              </tfoot>
            )}
          </table>
          <p className="border-t border-gray-100 px-4 py-2 text-xs text-gray-400 dark:border-gray-800">* All amounts are in INR (₹)</p>
        </div>
      </HRDataState>

      {/* Create/Edit Modal */}
      <Modal open={open} onClose={() => setOpen(false)} title="Create or Update Payroll" size="md">
        <form onSubmit={save} className="space-y-4">
          <HRField label="Employee">
            <select required value={form.userId} onChange={e => selectEmployee(e.target.value)} className={hrInputClass}>
              <option value="">Select employee</option>
              {activeEmployees.map(emp => (
                <option key={emp.id} value={emp.id}>{emp.name} {emp.employeeId ? `(${emp.employeeId})` : ''}</option>
              ))}
            </select>
          </HRField>
          <HRField label="Payroll month">
            <input required type="month" value={form.payrollMonth} onChange={e => setForm(c => ({ ...c, payrollMonth: e.target.value }))} className={hrInputClass} />
          </HRField>
          <div className="grid gap-4 sm:grid-cols-3">
            <HRField label="Base salary"><input required type="number" min="0" value={form.baseSalary} onChange={e => setForm(c => ({ ...c, baseSalary: e.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Bonus / Sales Incentive"><input type="number" min="0" value={form.bonus} onChange={e => setForm(c => ({ ...c, bonus: e.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Deductions"><input type="number" min="0" value={form.deductions} onChange={e => setForm(c => ({ ...c, deductions: e.target.value }))} className={hrInputClass} /></HRField>
          </div>
          <div className="rounded-xl bg-orange-50 p-4 dark:bg-orange-950/30">
            <p className="text-xs font-semibold uppercase text-orange-600">Net salary</p>
            <p className="mt-1 text-xl font-bold text-orange-700 dark:text-orange-300">{formatCurrency(netPreview)}</p>
          </div>
          <HRField label="Status">
            <select value={form.status} onChange={e => setForm(c => ({ ...c, status: e.target.value }))} className={hrInputClass}>
              <option value="DRAFT">Draft</option><option value="PROCESSING">Processing</option><option value="PAID">Paid</option><option value="FAILED">Failed</option>
            </select>
          </HRField>
          <HRField label="Payment reference"><input value={form.paymentReference} onChange={e => setForm(c => ({ ...c, paymentReference: e.target.value }))} className={hrInputClass} /></HRField>
          <HRField label="Notes"><textarea value={form.notes} onChange={e => setForm(c => ({ ...c, notes: e.target.value }))} className={hrTextareaClass} /></HRField>
          {formError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{formError}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={saving} className="bg-orange-500 text-white hover:bg-orange-600">{saving ? 'Saving...' : 'Save Payroll'}</Button>
          </div>
        </form>
      </Modal>

      <SalesPayrollRulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} onUpdated={() => void reload()} />
    </div>
  )
}
