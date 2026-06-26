'use client'

import React, { useMemo, useState } from 'react'
import { LogIn, LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { HRDataState, HRField, HRPageHeader, HRStatus, HRTd, HRTable, HRTh, formatDate, formatTime, hrInputClass } from '@/components/hr/hr-ui'
import { getAuthRole } from '@/lib/auth'
import { hrFoundationApi, hrJson } from '@/lib/hr-foundation-api'
import { useHrFoundationData } from '@/lib/use-hr-foundation-data'
import type { HrAttendance, HrEmployee } from '@/types/hr-foundation'

type AttendancePayload = {
  success: boolean
  date: string
  summary: { totalEmployees: number; present: number; absent: number; late: number; leave: number }
  attendance: HrAttendance[]
}
type EmployeesPayload = { success: boolean; employees: HrEmployee[] }

const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())

export default function HrAttendancePage() {
  const [date, setDate] = useState(today)
  const path = `/attendance/today?date=${date}`
  const { data, loading, error, reload } = useHrFoundationData<AttendancePayload>(path, {
    success: true, date, summary: { totalEmployees: 0, present: 0, absent: 0, late: 0, leave: 0 }, attendance: [],
  })
  const employeesData = useHrFoundationData<EmployeesPayload>('/employees', { success: true, employees: [] })
  const [action, setAction] = useState<'check-in' | 'check-out' | null>(null)
  const [employeeId, setEmployeeId] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const canManage = ['admin', 'hr'].includes(getAuthRole() || '')
  const activeEmployees = useMemo(() => employeesData.data.employees.filter(employee => employee.status === 'ACTIVE'), [employeesData.data.employees])

  // Merge attendance records with all active employees so everyone shows up,
  // not just those with records on the selected date.
  const fullAttendanceList = useMemo(() => {
    const recordMap = new Map(data.attendance.map(row => [row.employeeId, row]))
    const withoutRecord = activeEmployees
      .filter(emp => !recordMap.has(emp.id))
      .map(emp => ({
        id: `virtual-${emp.id}`,
        employeeId: emp.id,
        employeeName: emp.name,
        employeeCode: emp.employeeCode || '',
        department: emp.department || '',
        date: date,
        status: 'NOT_MARKED' as string,
        checkInTime: null,
        checkOutTime: null,
        workingHours: 0,
        checkInSource: null,
        checkOutSource: null,
      }))
    return [...data.attendance, ...withoutRecord]
  }, [data.attendance, activeEmployees, date])

  function openAction(value: 'check-in' | 'check-out', targetEmployeeId = '') {
    setAction(value)
    setEmployeeId(targetEmployeeId)
    setFormError('')
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!action) return
    setSaving(true)
    setFormError('')
    try {
      await hrFoundationApi(`/attendance/${action}`, {
        method: 'POST',
        body: hrJson({ employeeId: employeeId || undefined, date, source: 'WEB', deviceInfo: navigator.userAgent }),
      })
      setAction(null)
      await reload()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to update attendance')
    } finally {
      setSaving(false)
    }
  }

  const cards = [
    ['Employees', data.summary.totalEmployees],
    ['Present', data.summary.present],
    ['Absent', data.summary.absent],
    ['Late', data.summary.late],
    ['On Leave', data.summary.leave],
  ]

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <HRPageHeader title="Attendance Management" description="Daily check-in and check-out records ready for web and mobile sources." onRefresh={reload} />
      <div className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4 lg:flex-row lg:items-end lg:justify-between">
        <HRField label="Attendance date"><input type="date" value={date} onChange={event => setDate(event.target.value)} className={`${hrInputClass} w-56`} /></HRField>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => openAction('check-in')}><LogIn className="mr-2 h-4 w-4" />Check In</Button>
          <Button className="bg-orange-500 text-white hover:bg-orange-600" onClick={() => openAction('check-out')}><LogOut className="mr-2 h-4 w-4" />Check Out</Button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">{cards.map(([label, value]) => <div key={label} className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm"><p className="text-xs font-semibold uppercase text-gray-400">{label}</p><p className="mt-1 text-2xl font-bold text-gray-900">{value}</p></div>)}</div>

      <HRDataState loading={loading || employeesData.loading} error={error || employeesData.error} empty={fullAttendanceList.length === 0} emptyLabel="No employees are available in this access scope." onRetry={reload}>
        <HRTable>
          <thead><tr><HRTh>Employee</HRTh><HRTh>Date</HRTh><HRTh>Check In</HRTh><HRTh>Check Out</HRTh><HRTh>Hours</HRTh><HRTh>Source</HRTh><HRTh>Status</HRTh><HRTh>Action</HRTh></tr></thead>
          <tbody>{fullAttendanceList.map(row => {
            const isVirtual = row.id.startsWith('virtual-')
            return (
              <tr key={row.id} className={`border-t border-gray-100 hover:bg-gray-50 ${isVirtual ? 'opacity-60' : ''}`}>
                <HRTd><p className="font-semibold text-gray-900">{row.employeeName}</p><p className="text-xs text-gray-400">{row.employeeCode} - {row.department}</p></HRTd>
                <HRTd>{formatDate(row.date)}</HRTd>
                <HRTd>{isVirtual ? '-' : formatTime(row.checkInTime)}</HRTd>
                <HRTd>{isVirtual ? '-' : formatTime(row.checkOutTime)}</HRTd>
                <HRTd>{!isVirtual && row.workingHours ? `${row.workingHours.toFixed(2)}h` : '-'}</HRTd>
                <HRTd>{isVirtual ? '-' : (row.checkInSource || '-')}</HRTd>
                <HRTd>
                  {isVirtual
                    ? <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-400">Not marked</span>
                    : <HRStatus value={row.status} />
                  }
                </HRTd>
                <HRTd>
                  <div className="flex gap-1">
                    {!isVirtual && !row.checkInTime && <Button size="sm" variant="outline" onClick={() => openAction('check-in', row.employeeId)}>In</Button>}
                    {!isVirtual && row.checkInTime && !row.checkOutTime && <Button size="sm" variant="outline" onClick={() => openAction('check-out', row.employeeId)}>Out</Button>}
                    {isVirtual && <Button size="sm" variant="outline" onClick={() => openAction('check-in', row.employeeId)}>In</Button>}
                  </div>
                </HRTd>
              </tr>
            )
          })}</tbody>
        </HRTable>
      </HRDataState>

      <Modal open={Boolean(action)} onClose={() => setAction(null)} title={action === 'check-in' ? 'Employee Check In' : 'Employee Check Out'}>
        <form onSubmit={submit} className="space-y-4">
          {canManage && <HRField label="Employee"><select required value={employeeId} onChange={event => setEmployeeId(event.target.value)} className={hrInputClass}><option value="">Select employee</option>{activeEmployees.map(employee => <option key={employee.id} value={employee.id}>{employee.name} ({employee.employeeCode})</option>)}</select></HRField>}
          {!canManage && <p className="rounded-xl bg-blue-50 p-3 text-sm text-blue-700">This action will be recorded against your own employee profile.</p>}
          <HRField label="Date"><input type="date" value={date} onChange={event => setDate(event.target.value)} className={hrInputClass} /></HRField>
          {formError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{formError}</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setAction(null)}>Cancel</Button><Button disabled={saving} className="bg-orange-500 text-white hover:bg-orange-600">{saving ? 'Saving...' : action === 'check-in' ? 'Check In' : 'Check Out'}</Button></div>
        </form>
      </Modal>
    </div>
  )
}
