'use client'

import React, { useState } from 'react'
import { HRDataState, HRField, HRPageHeader, HRTd, HRTable, HRTh, hrInputClass } from '@/components/hr/hr-ui'
import { useHrFoundationData } from '@/lib/use-hr-foundation-data'

type ReportRow = {
  employeeId: string
  employeeCode: string
  employeeName: string
  department: string
  present: number
  absent: number
  late: number
  halfDay: number
  leave: number
  workingHours: number
}
type Payload = {
  success: boolean
  month: string
  chart: Array<{ date: string; present: number; absent: number; late: number; leave: number }>
  report: ReportRow[]
}

const currentMonth = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7)

export default function HrReportsPage() {
  const [month, setMonth] = useState(currentMonth)
  const { data, loading, error, reload } = useHrFoundationData<Payload>(`/attendance/reports/monthly?month=${month}`, { success: true, month, chart: [], report: [] })
  const max = Math.max(1, ...data.chart.map(row => row.present + row.late + row.absent))

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <HRPageHeader title="Attendance Reports" description="Monthly attendance summary by employee with daily trend." onRefresh={reload} />
      <div className="rounded-2xl border border-gray-200 bg-white p-4"><HRField label="Report month"><input type="month" value={month} onChange={event => setMonth(event.target.value)} className={`${hrInputClass} w-56`} /></HRField></div>
      <HRDataState loading={loading} error={error} empty={false} onRetry={reload}>
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-sm font-bold text-gray-900">Daily Attendance Trend</h2>
          <div className="flex h-48 items-end gap-1 overflow-x-auto">{data.chart.map(row => (
            <div key={row.date} className="flex min-w-5 flex-1 flex-col items-center justify-end" title={`${row.date}: ${row.present} present, ${row.late} late, ${row.absent} absent`}>
              <div className="w-full rounded-t bg-orange-400" style={{ height: `${Math.max(2, ((row.present + row.late + row.absent) / max) * 150)}px` }} />
              <span className="mt-1 text-[9px] text-gray-400">{new Date(row.date).getUTCDate()}</span>
            </div>
          ))}</div>
        </div>
        <div className="mt-6">
          <HRDataState loading={false} error="" empty={data.report.length === 0} emptyLabel="No employees or attendance records are available for this month.">
            <HRTable>
              <thead><tr><HRTh>Employee</HRTh><HRTh>Department</HRTh><HRTh>Present</HRTh><HRTh>Late</HRTh><HRTh>Half Day</HRTh><HRTh>Absent</HRTh><HRTh>Leave</HRTh><HRTh>Working Hours</HRTh></tr></thead>
              <tbody>{data.report.map(row => <tr key={row.employeeId} className="border-t border-gray-100"><HRTd><p className="font-semibold text-gray-900">{row.employeeName}</p><p className="text-xs text-gray-400">{row.employeeCode}</p></HRTd><HRTd>{row.department}</HRTd><HRTd>{row.present}</HRTd><HRTd>{row.late}</HRTd><HRTd>{row.halfDay}</HRTd><HRTd>{row.absent}</HRTd><HRTd>{row.leave}</HRTd><HRTd>{row.workingHours.toFixed(2)}h</HRTd></tr>)}</tbody>
            </HRTable>
          </HRDataState>
        </div>
      </HRDataState>
    </div>
  )
}
