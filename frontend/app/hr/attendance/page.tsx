'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Image as ImageIcon, Pencil, Trash2 } from 'lucide-react'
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
  formatTime,
  hrInputClass,
  hrTextareaClass,
} from '@/components/hr/hr-ui'
import { hrApi, jsonBody } from '@/lib/hr-api'
import { authFetch } from '@/lib/auth'
import { createClient } from '@/lib/supabase/client'
import { useHrData } from '@/lib/use-hr-data'
import type { Attendance, Employee } from '@/types/hr'
import { Download, Search, Users, X } from 'lucide-react'

type AttendancePayload = { success: boolean; attendance: Attendance[] }
type EmployeesPayload = { success: boolean; employees: Employee[] }
type AttendanceSyncPayload = {
  success: boolean
  summary?: { total: number; present: number; late: number; halfDay: number; absent: number; leave: number }
}

const today = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(new Date())

const blankForm = {
  userId: '',
  date: today,
  checkIn: '09:00',
  checkOut: '18:00',
  status: 'PRESENT',
  notes: '',
}

function toTime(value: string | null) {
  if (!value) return ''
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(value))
  const hour = parts.find(part => part.type === 'hour')?.value || '09'
  const minute = parts.find(part => part.type === 'minute')?.value || '00'
  return `${hour}:${minute}`
}

function selfieSrc(value: string | null) {
  if (!value) return ''
  return value.startsWith('data:') ? value : `data:image/jpeg;base64,${value}`
}

export default function AttendancePage() {
  const [date, setDate] = useState(today)
  const { data, loading, error, reload } = useHrData<AttendancePayload>(`/attendance?date=${date}`, { success: true, attendance: [] })
  const employeesData = useHrData<EmployeesPayload>('/employees', { success: true, employees: [] })
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(blankForm)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [preview, setPreview] = useState<{ title: string; src: string } | null>(null)
  const [firebaseSummary, setFirebaseSummary] = useState<AttendanceSyncPayload['summary']>()

  // ── Monthly report download ──
  const now = new Date()
  const [reportSearch, setReportSearch] = useState('')
  const [reportMonth, setReportMonth] = useState(now.getMonth() + 1) // 1-12
  const [reportYear, setReportYear] = useState(now.getFullYear())
  const [selectedEmpId, setSelectedEmpId] = useState('')
  const [downloading, setDownloading] = useState(false)
  const [reportError, setReportError] = useState('')
  const [downloadingDaywise, setDownloadingDaywise] = useState(false)
  const [downloadingMonthly, setDownloadingMonthly] = useState(false)

  // Shared helper: fetch a binary endpoint and trigger a browser download.
  async function downloadBinary(endpoint: string, filename: string) {
    const res = await authFetch(endpoint)
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      throw new Error(body.message || 'Failed to generate report')
    }
    const blob = await res.blob()
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.URL.revokeObjectURL(url)
  }

  // All employees — single selected day (Attendance date picker above) as Excel.
  async function downloadAllDaywiseExcel() {
    setReportError('')
    setDownloadingDaywise(true)
    try {
      await downloadBinary(
        `/hr/attendance/all-daywise-excel?date=${encodeURIComponent(date)}`,
        `attendance_all_${date}.xlsx`,
      )
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Failed to download day-wise report')
    } finally {
      setDownloadingDaywise(false)
    }
  }

  // All employees — full selected month (month/year dropdowns) as Excel.
  async function downloadAllMonthlyExcel() {
    setReportError('')
    setDownloadingMonthly(true)
    try {
      await downloadBinary(
        `/hr/attendance/all-monthly-excel?month=${reportMonth}&year=${reportYear}`,
        `attendance_all_${reportYear}_${String(reportMonth).padStart(2, '0')}.xlsx`,
      )
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Failed to download monthly report')
    } finally {
      setDownloadingMonthly(false)
    }
  }

  async function downloadMonthlyReport() {
    if (!selectedEmpId) {
      setReportError('Please select an employee from the search results first.')
      return
    }
    setReportError('')
    setDownloading(true)
    try {
      const res = await authFetch(
        `/hr/attendance/monthly-pdf?userId=${encodeURIComponent(selectedEmpId)}&month=${reportMonth}&year=${reportYear}`,
      )
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.message || 'Failed to generate report')
      }
      const blob = await res.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      const emp = employeesData.data.employees.find(e => e.id === selectedEmpId)
      const safe = (emp?.name || 'employee').replace(/[^a-zA-Z0-9]+/g, '_')
      a.download = `attendance_${safe}_${reportMonth}_${reportYear}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Failed to download report')
    } finally {
      setDownloading(false)
    }
  }

  const syncAndReload = useCallback(async () => {
    try {
      const result = await hrApi<AttendanceSyncPayload>(`/attendance/sync-firebase?date=${date}`, { method: 'POST' })
      setFirebaseSummary(result.summary)
    } catch {
      // The live page still works from Supabase if Firebase sync is unavailable.
      setFirebaseSummary(undefined)
    }
    await reload()
  }, [date, reload])

  // Fast reload without Firebase sync — used for manual refresh button
  const quickReload = useCallback(async () => {
    await reload()
    try {
      await hrApi(`/attendance/sync-firebase?date=${date}`, { method: 'POST' })
      await reload()
    } catch {
      // Firebase sync optional
    }
  }, [date, reload])

  useEffect(() => {
    void syncAndReload()
  }, [syncAndReload])

  // Auto-refresh every 30 seconds so the table stays up to date
  useEffect(() => {
    const interval = setInterval(() => void reload(), 30_000)
    return () => clearInterval(interval)
  }, [reload])

  useEffect(() => {
    setFirebaseSummary(undefined)
    setStatusFilter(null)
  }, [date])

  useEffect(() => {
    const supabase = createClient()
    const channel = supabase
      .channel(`hr-attendance-${date}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'AttendanceRecord' },
        (payload: { new: unknown; old: unknown }) => {
          const row = (payload.new || payload.old || {}) as { date?: string }
          if (!row.date || String(row.date).slice(0, 10) === date) void reload()
        },
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel).catch(() => {})
    }
  }, [date, reload])

  const activeEmployees = useMemo(() => employeesData.data.employees.filter(employee => employee.isActive), [employeesData.data.employees])

  // Build a complete list: all active employees, merged with any attendance record for the selected date.
  // Employees with no record on the selected date appear at the bottom with status "—".
  const fullAttendanceList = useMemo(() => {
    const recordMap = new Map(data.attendance.map(row => [row.userId, row]))
    const withRecord = data.attendance
    const withoutRecord = activeEmployees
      .filter(emp => !recordMap.has(emp.id))
      .map(emp => ({
        id: `virtual-${emp.id}`,
        userId: emp.id,
        employeeName: emp.name,
        employeeCode: emp.employeeId || '',
        department: emp.specialization || '',
        date: `${date}T00:00:00.000Z`,
        status: 'NOT_MARKED' as string,
        checkIn: null,
        checkOut: null,
        workMinutes: 0,
        notes: null,
        checkInSelfie: null,
        checkOutSelfie: null,
      }))
    return [...withRecord, ...withoutRecord]
  }, [data.attendance, activeEmployees, date])

  const totals = useMemo(() => data.attendance.reduce<Record<string, number>>((result, row) => {
    result[row.status] = (result[row.status] || 0) + 1
    return result
  }, {}), [data.attendance])

  // Count employees without any record as absent (matches mobile app logic)
  const notMarkedCount = useMemo(() => {
    const recordedUserIds = new Set(data.attendance.map(r => r.userId))
    return activeEmployees.filter(emp => !recordedUserIds.has(emp.id)).length
  }, [data.attendance, activeEmployees])

  const displayedTotals = {
    // Present matches the Firebase mobile view: anyone who punched in counts as
    // present, including late arrivals and work-from-home.
    present: (totals.PRESENT || 0) + (totals.WORK_FROM_HOME || 0) + (totals.LATE || 0),
    late: totals.LATE || 0,
    halfDay: totals.HALF_DAY || 0,
    absent: (totals.ABSENT || 0) + (totals.LEAVE || 0) + notMarkedCount,
    leave: 0,
  }

  const [statusFilter, setStatusFilter] = useState<string | null>(null)
  // Universal attendance table search — filters the table below by name / employee ID.
  const [tableSearch, setTableSearch] = useState('')

  // Filter the attendance list by selected status, then by the universal search text.
  const filteredAttendanceList = useMemo(() => {
    let list = fullAttendanceList
    if (statusFilter === 'PRESENT') {
      // Present filter mirrors the Present card: includes PRESENT, WFH and LATE.
      list = list.filter(r => r.status === 'PRESENT' || r.status === 'WORK_FROM_HOME' || r.status === 'LATE')
    } else if (statusFilter === 'ABSENT_LEAVE') {
      list = list.filter(r => r.status === 'ABSENT' || r.status === 'LEAVE' || r.status === 'NOT_MARKED')
    } else if (statusFilter) {
      list = list.filter(r => r.status === statusFilter)
    }
    const q = tableSearch.trim().toLowerCase()
    if (q) {
      list = list.filter(r =>
        (r.employeeName || '').toLowerCase().includes(q) ||
        (r.employeeCode || '').toLowerCase().includes(q) ||
        (r.department || '').toLowerCase().includes(q)
      )
    }
    return list
  }, [fullAttendanceList, statusFilter, tableSearch])

  const [page, setPage] = useState(1)
  const PAGE_SIZE = 25

  useEffect(() => { setPage(1) }, [date, statusFilter, tableSearch])

  const paginatedAttendanceList = filteredAttendanceList.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  function openCreate() {
    setForm({ ...blankForm, date })
    setFormError('')
    setOpen(true)
  }

  function openEdit(row: Attendance) {
    setForm({
      userId: row.userId,
      date: row.date.slice(0, 10),
      checkIn: toTime(row.checkIn),
      checkOut: toTime(row.checkOut),
      status: row.status,
      notes: row.notes || '',
    })
    setFormError('')
    setOpen(true)
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setFormError('')
    try {
      await hrApi('/attendance', { method: 'POST', body: jsonBody(form) })
      setOpen(false)
      if (form.date !== date) setDate(form.date)
      else await reload()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save attendance')
    } finally {
      setSaving(false)
    }
  }

  async function remove(row: Attendance) {
    if (!window.confirm(`Delete attendance for ${row.employeeName} on ${formatDate(row.date)}?`)) return
    await hrApi(`/attendance/${row.id}`, { method: 'DELETE' })
    await reload()
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <HRPageHeader title="Attendance" description="Record and review daily employee attendance directly from the live database." actionLabel="Mark Attendance" onAction={openCreate} onRefresh={quickReload} />

      <div className="grid gap-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:grid-cols-[230px_1fr] dark:border-gray-800 dark:bg-gray-900">
        <div className="rounded-xl bg-gradient-to-br from-orange-50 to-amber-50/40 p-3 dark:from-gray-800 dark:to-gray-800/40">
          <HRField label="Attendance date"><input type="date" value={date} onChange={event => setDate(event.target.value)} className={hrInputClass} /></HRField>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {([
            ['Present', displayedTotals.present, 'PRESENT', 'from-green-50 to-emerald-50 ring-green-400 dark:from-green-900/20 dark:to-green-900/10', 'text-green-600', 'bg-green-500'],
            ['Late', displayedTotals.late, 'LATE', 'from-orange-50 to-amber-50 ring-orange-400 dark:from-orange-900/20 dark:to-orange-900/10', 'text-orange-600', 'bg-orange-500'],
            ['Half day', displayedTotals.halfDay, 'HALF_DAY', 'from-blue-50 to-sky-50 ring-blue-400 dark:from-blue-900/20 dark:to-blue-900/10', 'text-blue-600', 'bg-blue-500'],
            ['Absent / Leave', displayedTotals.absent, 'ABSENT_LEAVE', 'from-red-50 to-rose-50 ring-red-400 dark:from-red-900/20 dark:to-red-900/10', 'text-red-600', 'bg-red-500'],
          ] as [string, number, string, string, string, string][]).map(([label, value, filter, activeBg, activeText, dot]) => {
            const active = statusFilter === filter
            return (
              <button
                key={label}
                type="button"
                onClick={() => setStatusFilter(active ? null : filter)}
                className={`group relative overflow-hidden rounded-xl border px-3.5 py-3 text-left transition-all duration-200 ${
                  active
                    ? `border-transparent bg-gradient-to-br ${activeBg} ring-2 shadow-sm`
                    : 'border-gray-100 bg-gray-50/70 hover:border-gray-200 hover:bg-white hover:shadow-sm dark:border-gray-800 dark:bg-gray-800/60 dark:hover:bg-gray-800'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className={`h-2 w-2 rounded-full ${dot} ${active ? '' : 'opacity-60 group-hover:opacity-100'}`} />
                  <p className={`text-xs font-medium ${active ? activeText : 'text-gray-500 dark:text-gray-400'}`}>{label}</p>
                </div>
                <p className={`mt-1 text-2xl font-bold tabular-nums ${active ? activeText : 'text-gray-900 dark:text-gray-100'}`}>{value}</p>
                <p className={`mt-0.5 h-3.5 text-[10px] font-semibold ${activeText} ${active ? 'opacity-100' : 'opacity-0'}`}>Showing ▼</p>
              </button>
            )
          })}
        </div>
      </div>

      {/* ── Monthly attendance report: search a person, pick month, download PDF ── */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="mb-1 flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-100 text-orange-600 dark:bg-orange-900/30">
            <Download className="h-4 w-4" />
          </span>
          <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">Monthly Attendance Report <span className="font-normal text-gray-400">· single employee PDF</span></h3>
        </div>
        <p className="mb-3 ml-10 text-xs text-gray-400">Pick one employee and a month to download their personal attendance PDF.</p>
        <div className="grid gap-3 sm:grid-cols-[1fr_130px_110px_150px]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={reportSearch}
              onChange={e => { setReportSearch(e.target.value); setSelectedEmpId('') }}
              placeholder="Search employee by name or ID..."
              className={`${hrInputClass} pl-9`}
            />
            {reportSearch.trim() && !selectedEmpId && (
              <div className="absolute z-10 mt-1 max-h-60 w-full overflow-auto rounded-xl border border-gray-200 bg-white shadow-lg dark:border-gray-700 dark:bg-gray-800">
                {activeEmployees
                  .filter(emp => {
                    const q = reportSearch.trim().toLowerCase()
                    return emp.name.toLowerCase().includes(q) || (emp.employeeId || '').toLowerCase().includes(q)
                  })
                  .slice(0, 20)
                  .map(emp => (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() => { setSelectedEmpId(emp.id); setReportSearch(`${emp.name}${emp.employeeId ? ` (${emp.employeeId})` : ''}`); setReportError('') }}
                      className="block w-full px-3 py-2 text-left text-sm hover:bg-orange-50 dark:hover:bg-gray-700"
                    >
                      {emp.name} {emp.employeeId ? <span className="text-gray-400">({emp.employeeId})</span> : null}
                    </button>
                  ))}
                {activeEmployees.filter(emp => {
                  const q = reportSearch.trim().toLowerCase()
                  return emp.name.toLowerCase().includes(q) || (emp.employeeId || '').toLowerCase().includes(q)
                }).length === 0 && (
                  <p className="px-3 py-2 text-sm text-gray-400">No employees match.</p>
                )}
              </div>
            )}
          </div>
          <select value={reportMonth} onChange={e => setReportMonth(Number(e.target.value))} className={hrInputClass}>
            {['January','February','March','April','May','June','July','August','September','October','November','December'].map((m, i) => (
              <option key={m} value={i + 1}>{m}</option>
            ))}
          </select>
          <select value={reportYear} onChange={e => setReportYear(Number(e.target.value))} className={hrInputClass}>
            {[reportYear, now.getFullYear(), now.getFullYear() - 1, now.getFullYear() - 2]
              .filter((v, i, arr) => arr.indexOf(v) === i)
              .sort((a, b) => b - a)
              .map(yr => <option key={yr} value={yr}>{yr}</option>)}
          </select>
          <Button onClick={() => void downloadMonthlyReport()} disabled={downloading || !selectedEmpId} className="bg-orange-500 text-white hover:bg-orange-600">
            <Download className="mr-1 h-4 w-4" />
            {downloading ? 'Generating…' : 'Download PDF'}
          </Button>
        </div>
        {reportError && <p className="mt-2 text-sm text-red-600">{reportError}</p>}

        {/* ── All-employees Excel exports (day-wise + full month) ── */}
        <div className="mt-5 rounded-xl border border-dashed border-gray-200 bg-gray-50/60 p-4 dark:border-gray-700 dark:bg-gray-800/40">
          <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
            <Users className="h-3.5 w-3.5" /> All Employees · Excel Export
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              onClick={() => void downloadAllDaywiseExcel()}
              disabled={downloadingDaywise}
              className="bg-emerald-600 text-white shadow-sm transition hover:bg-emerald-700 hover:shadow"
            >
              <Download className="mr-1.5 h-4 w-4" />
              {downloadingDaywise ? 'Generating…' : `Day-wise (${date})`}
            </Button>
            <Button
              onClick={() => void downloadAllMonthlyExcel()}
              disabled={downloadingMonthly}
              className="bg-indigo-600 text-white shadow-sm transition hover:bg-indigo-700 hover:shadow"
            >
              <Download className="mr-1.5 h-4 w-4" />
              {downloadingMonthly
                ? 'Generating…'
                : `Monthly (${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][reportMonth - 1]} ${reportYear})`}
            </Button>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-gray-400">
            Day-wise uses the Attendance date above. Monthly uses the month/year selected on the left. Both include every employee with present / absent / half-day / leave status.
          </p>
        </div>
      </div>

      {/* ── Universal attendance search: live-filter the table below ── */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="mb-3 flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-100 text-orange-600 dark:bg-orange-900/30">
            <Users className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">Search Attendance</h3>
            <p className="text-xs text-gray-400">Find any employee in the list below</p>
          </div>
        </div>
        <div className="group relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400 transition-colors group-focus-within:text-orange-500" />
          <input
            value={tableSearch}
            onChange={e => setTableSearch(e.target.value)}
            placeholder="Search by employee name, ID or department…"
            className={`w-full rounded-xl border border-gray-200 bg-gray-50/70 py-2.5 pl-10 text-sm transition-all placeholder:text-gray-400 focus:border-orange-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-100 dark:border-gray-700 dark:bg-gray-800 dark:focus:bg-gray-800 ${tableSearch ? 'pr-10' : 'pr-3.5'}`}
          />
          {tableSearch && (
            <button
              type="button"
              onClick={() => setTableSearch('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-gray-400 transition hover:bg-gray-200 hover:text-gray-700 dark:hover:bg-gray-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        {tableSearch.trim() && (
          <p className="mt-2.5 flex items-center gap-1.5 text-xs text-gray-500">
            <span className="inline-flex items-center rounded-full bg-orange-50 px-2 py-0.5 font-semibold text-orange-600 dark:bg-orange-900/20">
              {filteredAttendanceList.length} result{filteredAttendanceList.length === 1 ? '' : 's'}
            </span>
            for “<span className="font-semibold text-gray-700 dark:text-gray-200">{tableSearch.trim()}</span>”
            {statusFilter ? <> within <span className="font-semibold text-orange-600">{statusFilter.replace('_', ' ')}</span></> : null}
          </p>
        )}
      </div>

      <HRDataState loading={(loading || employeesData.loading) && data.attendance.length === 0} error={error || employeesData.error} empty={filteredAttendanceList.length === 0} emptyLabel={tableSearch.trim() ? `No employees match “${tableSearch.trim()}”.` : statusFilter ? `No employees with "${statusFilter.replace('_', ' ').toLowerCase()}" status for ${formatDate(`${date}T00:00:00Z`)}.` : `No employees found for ${formatDate(`${date}T00:00:00Z`)}.`} onRetry={reload}>
        {(statusFilter || tableSearch.trim()) && (
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <p className="text-sm text-gray-500">
              {statusFilter && <>Filtered by: <span className="font-semibold text-orange-600">{statusFilter.replace('_', ' ')}</span> — </>}
              <span className="font-bold text-gray-900 dark:text-gray-100">{filteredAttendanceList.length} records</span>
            </p>
            <button
              type="button"
              onClick={() => { setStatusFilter(null); setTableSearch('') }}
              className="text-xs text-gray-400 underline hover:text-red-500"
            >
              Clear filter
            </button>
          </div>
        )}
        <HRTable>
          <thead><tr><HRTh>#</HRTh><HRTh>Employee</HRTh><HRTh>Date</HRTh><HRTh>Check in</HRTh><HRTh>Check out</HRTh><HRTh>Hours</HRTh><HRTh>Status</HRTh><HRTh>Notes</HRTh><HRTh>Actions</HRTh></tr></thead>
          <tbody>
            {paginatedAttendanceList.map((row, index) => {
              const isVirtual = row.id.startsWith('virtual-')
              const serial = (page - 1) * PAGE_SIZE + index + 1
              return (
              <tr key={row.id} className={`border-t border-gray-100 hover:bg-gray-50/60 dark:border-gray-800 dark:hover:bg-gray-800/40 ${isVirtual ? 'opacity-60' : ''}`}>
                <HRTd><span className="text-sm font-semibold tabular-nums text-gray-400">{serial}</span></HRTd>
                <HRTd><p className="font-semibold text-gray-900 dark:text-gray-100">{row.employeeName}</p><p className="text-xs text-gray-400">{row.employeeCode || row.department}</p></HRTd>
                <HRTd>{formatDate(row.date)}</HRTd>
                <HRTd>{isVirtual ? '-' : formatTime(row.checkIn)}</HRTd>
                <HRTd>{isVirtual ? '-' : formatTime(row.checkOut)}</HRTd>
                <HRTd>{!isVirtual && row.workMinutes ? `${Math.floor(row.workMinutes / 60)}h ${row.workMinutes % 60}m` : '-'}</HRTd>
                <HRTd>
                  {isVirtual
                    ? <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-400 dark:bg-gray-800">Not marked</span>
                    : <HRStatus value={row.status} />
                  }
                </HRTd>
                <HRTd>
                  <div className="flex min-w-36 flex-wrap items-center gap-2">
                    {row.checkInSelfie && (
                      <button type="button" onClick={() => setPreview({ title: `${row.employeeName} login selfie`, src: selfieSrc(row.checkInSelfie) })}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2 py-1 text-xs font-semibold text-gray-700 transition hover:border-orange-300 hover:text-orange-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200">
                        <ImageIcon className="h-3.5 w-3.5" />Login
                      </button>
                    )}
                    {row.checkOutSelfie && (
                      <button type="button" onClick={() => setPreview({ title: `${row.employeeName} logout selfie`, src: selfieSrc(row.checkOutSelfie) })}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2 py-1 text-xs font-semibold text-gray-700 transition hover:border-orange-300 hover:text-orange-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200">
                        <ImageIcon className="h-3.5 w-3.5" />Logout
                      </button>
                    )}
                    {row.notes && <span className="max-w-44 truncate text-xs text-gray-500">{row.notes}</span>}
                    {!row.checkInSelfie && !row.checkOutSelfie && !row.notes && '-'}
                  </div>
                </HRTd>
                <HRTd>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" aria-label={`${isVirtual ? 'Mark' : 'Edit'} attendance for ${row.employeeName}`}
                      onClick={() => {
                        if (isVirtual) {
                          setForm({ ...blankForm, userId: row.userId, date })
                        } else {
                          openEdit(row as Attendance)
                        }
                        setFormError('')
                        setOpen(true)
                      }}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    {!isVirtual && (
                      <Button variant="ghost" size="icon" aria-label={`Delete attendance for ${row.employeeName}`} className="text-red-500" onClick={() => void remove(row as Attendance)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </HRTd>
              </tr>
            )})}
          </tbody>
        </HRTable>
        {filteredAttendanceList.length > PAGE_SIZE && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 text-xs text-gray-500">
            <span>Showing {(page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, filteredAttendanceList.length)} of {filteredAttendanceList.length}</span>
            <div className="flex gap-1">
              <button className="px-3 py-1.5 rounded-md border border-gray-200 disabled:opacity-50" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Prev</button>
              <span className="px-3 py-1.5 text-gray-700 font-medium">{page} / {Math.ceil(filteredAttendanceList.length / PAGE_SIZE)}</span>
              <button className="px-3 py-1.5 rounded-md border border-gray-200 disabled:opacity-50" disabled={page >= Math.ceil(filteredAttendanceList.length / PAGE_SIZE)} onClick={() => setPage(p => p + 1)}>Next</button>
            </div>
          </div>
        )}
      </HRDataState>

      <Modal open={open} onClose={() => setOpen(false)} title="Mark Attendance" size="md">
        <form onSubmit={save} className="space-y-4">
          <HRField label="Employee"><select required value={form.userId} onChange={event => setForm(current => ({ ...current, userId: event.target.value }))} className={hrInputClass}><option value="">Select employee</option>{activeEmployees.map(employee => <option key={employee.id} value={employee.id}>{employee.name} {employee.employeeId ? `(${employee.employeeId})` : ''}</option>)}</select></HRField>
          <div className="grid gap-4 sm:grid-cols-2">
            <HRField label="Date"><input required type="date" value={form.date} onChange={event => setForm(current => ({ ...current, date: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Status"><select value={form.status} onChange={event => setForm(current => ({ ...current, status: event.target.value }))} className={hrInputClass}><option value="PRESENT">Present</option><option value="LATE">Late</option><option value="HALF_DAY">Half day</option><option value="WORK_FROM_HOME">Work from home</option><option value="ABSENT">Absent</option><option value="LEAVE">Leave</option></select></HRField>
            <HRField label="Check in"><input type="time" value={form.checkIn} onChange={event => setForm(current => ({ ...current, checkIn: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Check out"><input type="time" value={form.checkOut} onChange={event => setForm(current => ({ ...current, checkOut: event.target.value }))} className={hrInputClass} /></HRField>
          </div>
          <HRField label="Notes"><textarea value={form.notes} onChange={event => setForm(current => ({ ...current, notes: event.target.value }))} className={hrTextareaClass} /></HRField>
          {formError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{formError}</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={saving} className="bg-orange-500 text-white hover:bg-orange-600">{saving ? 'Saving...' : 'Save Attendance'}</Button></div>
        </form>
      </Modal>

      <Modal open={Boolean(preview)} onClose={() => setPreview(null)} title={preview?.title || 'Attendance photo'} size="md">
        {preview && (
          <div className="flex justify-center rounded-xl bg-gray-50 p-3 dark:bg-gray-800">
            <img src={preview.src} alt={preview.title} className="max-h-[70vh] max-w-full rounded-lg object-contain" />
          </div>
        )}
      </Modal>
    </div>
  )
}
