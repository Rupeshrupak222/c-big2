'use client'

import React from 'react'
import Link from 'next/link'
import { CalendarCheck, Clock3, LogIn, UserMinus, Users } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { HRDataState, HRPageHeader, HRStatus, formatDate, formatTime } from '@/components/hr/hr-ui'
import { useHrFoundationData } from '@/lib/use-hr-foundation-data'
import type { HrAttendance, HrLeaveRequest } from '@/types/hr-foundation'

type DashboardPayload = {
  success: boolean
  metrics: {
    totalEmployees: number
    presentToday: number
    absentToday: number
    lateToday: number
    pendingLeaveRequests: number
  }
  monthlyAttendance: Array<{ date: string; present: number; absent: number; late: number; leave: number }>
  recentCheckIns: HrAttendance[]
  leaveStatus: HrLeaveRequest[]
}

const empty: DashboardPayload = {
  success: true,
  metrics: { totalEmployees: 0, presentToday: 0, absentToday: 0, lateToday: 0, pendingLeaveRequests: 0 },
  monthlyAttendance: [],
  recentCheckIns: [],
  leaveStatus: [],
}

export default function HrFoundationDashboard() {
  const { data, loading, error, reload } = useHrFoundationData('/dashboard', empty)
  const maxAttendance = Math.max(1, ...data.monthlyAttendance.map(row => row.present + row.late))
  const metrics = [
    ['Total Employees', data.metrics.totalEmployees, Users, 'bg-blue-50 text-blue-600'],
    ['Present Today', data.metrics.presentToday, CalendarCheck, 'bg-emerald-50 text-emerald-600'],
    ['Absent Today', data.metrics.absentToday, UserMinus, 'bg-red-50 text-red-600'],
    ['Late Today', data.metrics.lateToday, Clock3, 'bg-amber-50 text-amber-600'],
    ['Pending Leaves', data.metrics.pendingLeaveRequests, LogIn, 'bg-violet-50 text-violet-600'],
  ] as const

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <HRPageHeader title="HR Dashboard" description="Employee, attendance and leave operations from the live HRMS database." onRefresh={reload} />
      <HRDataState loading={loading} error={error} empty={false} onRetry={reload}>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {metrics.map(([label, value, Icon, tone]) => (
            <Card key={label} className="border-gray-100 bg-white shadow-sm">
              <CardContent className="flex items-center justify-between p-5">
                <div><p className="text-xs font-semibold uppercase text-gray-400">{label}</p><p className="mt-2 text-2xl font-bold text-gray-900">{value}</p></div>
                <div className={`rounded-xl p-2.5 ${tone}`}><Icon className="h-5 w-5" /></div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="mt-6 border-gray-100 bg-white shadow-sm">
          <CardHeader className="flex-row items-center justify-between border-b border-gray-100">
            <CardTitle className="text-base">Monthly Attendance</CardTitle>
            <Link href="/admin/hr/reports" className="text-xs font-semibold text-orange-600">Open report</Link>
          </CardHeader>
          <CardContent className="p-5">
            {data.monthlyAttendance.length === 0 ? <p className="py-12 text-center text-sm text-gray-400">No attendance data this month.</p> : (
              <div className="flex h-48 items-end gap-1 overflow-x-auto">
                {data.monthlyAttendance.map(row => (
                  <div key={row.date} className="group flex min-w-4 flex-1 flex-col items-center justify-end gap-1" title={`${row.date}: ${row.present} present, ${row.late} late`}>
                    <div className="w-full rounded-t bg-emerald-400" style={{ height: `${Math.max(3, ((row.present + row.late) / maxAttendance) * 150)}px` }} />
                    <span className="hidden text-[9px] text-gray-400 group-hover:block">{new Date(row.date).getUTCDate()}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="mt-6 grid gap-6 xl:grid-cols-2">
          <Card className="border-gray-100 bg-white shadow-sm">
            <CardHeader className="flex-row items-center justify-between border-b border-gray-100"><CardTitle className="text-base">Recent Check-ins</CardTitle><Link href="/admin/hr/attendance" className="text-xs font-semibold text-orange-600">View attendance</Link></CardHeader>
            <CardContent className="p-0">
              {data.recentCheckIns.length === 0 ? <p className="p-8 text-center text-sm text-gray-400">No check-ins today.</p> : data.recentCheckIns.map(row => (
                <div key={row.id} className="flex items-center justify-between border-b border-gray-50 px-5 py-3 last:border-0">
                  <div><p className="text-sm font-semibold text-gray-900">{row.employeeName}</p><p className="text-xs text-gray-400">{row.employeeCode} - {row.department}</p></div>
                  <div className="text-right"><p className="text-sm font-bold text-gray-800">{formatTime(row.checkInTime)}</p><HRStatus value={row.status} /></div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-gray-100 bg-white shadow-sm">
            <CardHeader className="flex-row items-center justify-between border-b border-gray-100"><CardTitle className="text-base">Leave Status</CardTitle><Link href="/admin/hr/leaves" className="text-xs font-semibold text-orange-600">Manage leaves</Link></CardHeader>
            <CardContent className="p-0">
              {data.leaveStatus.length === 0 ? <p className="p-8 text-center text-sm text-gray-400">No leave requests.</p> : data.leaveStatus.map(leave => (
                <div key={leave.id} className="flex items-center justify-between gap-3 border-b border-gray-50 px-5 py-3 last:border-0">
                  <div className="min-w-0"><p className="truncate text-sm font-semibold text-gray-900">{leave.employeeName}</p><p className="text-xs text-gray-400">{leave.leaveType} - {formatDate(leave.startDate)} to {formatDate(leave.endDate)}</p></div>
                  <HRStatus value={leave.status} />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </HRDataState>
    </div>
  )
}
