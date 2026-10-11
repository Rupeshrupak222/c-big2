'use client'

import React from 'react'
import Link from 'next/link'
import { Award, Briefcase, Cake, Calendar, Clock, UserPlus, Users } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { HRDataState, HRPageHeader, HRStatus, formatDate, initials } from '@/components/hr/hr-ui'
import { hrApi, jsonBody } from '@/lib/hr-api'
import { useHrData } from '@/lib/use-hr-data'
import type { Employee, LeaveRequest } from '@/types/hr'

type DashboardData = {
  success: boolean
  stats: {
    totalEmployees: number
    activeEmployees: number
    newHiresThisMonth: number
    openPositions: number
    pendingLeaves: number
    attendanceRate: number
    upcomingBirthdays: number
  }
  topPerformers: Array<{
    id: string
    employeeId: string
    name: string
    department: string
    overallScore: number
    reviewPeriod: string
  }>
  pendingLeaves: LeaveRequest[]
  recentEmployees: Employee[]
}

const emptyDashboard: DashboardData = {
  success: true,
  stats: {
    totalEmployees: 0,
    activeEmployees: 0,
    newHiresThisMonth: 0,
    openPositions: 0,
    pendingLeaves: 0,
    attendanceRate: 0,
    upcomingBirthdays: 0,
  },
  topPerformers: [],
  pendingLeaves: [],
  recentEmployees: [],
}

export default function HRDashboard() {
  const { data, loading, error, reload } = useHrData('/dashboard', emptyDashboard)

  async function reviewLeave(id: string, status: 'APPROVED' | 'REJECTED') {
    await hrApi(`/leaves/${id}`, {
      method: 'PATCH',
      body: jsonBody({ status }),
    })
    await reload()
  }

  const dashboard = data ?? emptyDashboard
  const stats = dashboard.stats ?? emptyDashboard.stats

  const cards = [
    { title: 'Total Employees', value: stats.activeEmployees, icon: Users, tone: 'bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-300', note: 'Active employee records', href: '/hr/employees' },
    { title: 'New This Month', value: stats.newHiresThisMonth, icon: UserPlus, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300', note: 'Joined this month', href: '/hr/employees?filter=new-this-month' },
    { title: 'Open Positions', value: stats.openPositions, icon: Briefcase, tone: 'bg-orange-50 text-orange-600 dark:bg-orange-950/40 dark:text-orange-300', note: 'Currently accepting candidates', href: '/hr/recruitment' },
    { title: 'Pending Leaves', value: stats.pendingLeaves, icon: Clock, tone: 'bg-violet-50 text-violet-600 dark:bg-violet-950/40 dark:text-violet-300', note: 'Awaiting HR review', href: '/hr/leaves' },
    { title: 'Attendance Rate', value: `${stats.attendanceRate}%`, icon: Calendar, tone: 'bg-sky-50 text-sky-600 dark:bg-sky-950/40 dark:text-sky-300', note: 'Current month records', href: '/hr/attendance' },
    { title: 'Upcoming Birthdays', value: stats.upcomingBirthdays, icon: Cake, tone: 'bg-pink-50 text-pink-600 dark:bg-pink-950/40 dark:text-pink-300', note: 'Next seven days', href: '/hr/employees?filter=birthday' },
  ]

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <HRPageHeader title="HR Dashboard" description="Live workforce, attendance, leave and recruitment overview." onRefresh={reload} />

      <HRDataState loading={loading} error={error} empty={false} onRetry={reload}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map(stat => {
            const Icon = stat.icon
            return (
              <Link key={stat.title} href={stat.href}>
                <Card className="cursor-pointer border-gray-200 bg-white transition-all hover:-translate-y-0.5 hover:shadow-lg active:translate-y-0 dark:border-gray-800 dark:bg-gray-900">
                  <CardContent className="flex items-start justify-between p-5">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">{stat.title}</p>
                      <p className="mt-1 text-2xl font-bold text-gray-900 dark:text-gray-100">{stat.value}</p>
                      <p className="mt-1 text-xs text-gray-400">{stat.note}</p>
                    </div>
                    <div className={`rounded-xl p-2.5 ${stat.tone}`}><Icon className="h-5 w-5" /></div>
                  </CardContent>
                </Card>
              </Link>
            )
          })}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
          <Card className="border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:shadow-md transition-shadow">
            <CardHeader className="flex-row items-center justify-between border-b border-gray-100 pb-3 dark:border-gray-800">
              <CardTitle className="flex items-center gap-2 text-base"><Award className="h-4 w-4 text-amber-500" />Top Performers</CardTitle>
              <Link href="/hr/performance" className="text-xs font-semibold text-orange-600 hover:text-orange-700">View reviews</Link>
            </CardHeader>
            <CardContent className="p-0">
              {data.topPerformers.length === 0 ? (
                <p className="p-8 text-center text-sm text-gray-400">No performance reviews have been recorded.</p>
              ) : data.topPerformers.map((performer, index) => (
                <div key={performer.id} className="flex items-center gap-3 border-b border-gray-50 px-5 py-3 last:border-0 dark:border-gray-800">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-orange-50 text-xs font-bold text-orange-700 dark:bg-orange-950/40 dark:text-orange-300">#{index + 1}</span>
                  <Avatar className="h-9 w-9"><AvatarFallback className="bg-gray-100 text-xs font-bold text-gray-700 dark:bg-gray-800 dark:text-gray-200">{initials(performer.name)}</AvatarFallback></Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-gray-900 dark:text-gray-100">{performer.name}</p>
                    <p className="truncate text-xs text-gray-400">{performer.department} · {performer.reviewPeriod}</p>
                  </div>
                  <p className="text-sm font-bold text-emerald-600">{performer.overallScore}%</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:shadow-md transition-shadow">
            <CardHeader className="flex-row items-center justify-between border-b border-gray-100 pb-3 dark:border-gray-800">
              <CardTitle className="flex items-center gap-2 text-base"><Clock className="h-4 w-4 text-orange-500" />Pending Leave Requests</CardTitle>
              <Link href="/hr/leaves" className="text-xs font-semibold text-orange-600 hover:text-orange-700">View all</Link>
            </CardHeader>
            <CardContent className="p-0">
              {data.pendingLeaves.length === 0 ? (
                <p className="p-8 text-center text-sm text-gray-400">No leave requests are awaiting review.</p>
              ) : data.pendingLeaves.map(leave => (
                <div key={leave.id} className="flex flex-col gap-3 border-b border-gray-50 px-5 py-3 last:border-0 sm:flex-row sm:items-center dark:border-gray-800">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-gray-900 dark:text-gray-100">{leave.employeeName}</p>
                    <p className="text-xs text-gray-400">{leave.leaveType} · {formatDate(leave.startDate)} to {formatDate(leave.endDate)}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" className="h-8 flex-1 border-red-200 text-xs text-red-600 hover:bg-red-50 sm:flex-none" onClick={() => void reviewLeave(leave.id, 'REJECTED')}>Reject</Button>
                    <Button size="sm" className="h-8 flex-1 bg-emerald-600 text-xs text-white hover:bg-emerald-700 sm:flex-none" onClick={() => void reviewLeave(leave.id, 'APPROVED')}>Approve</Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <Card className="mt-6 border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:shadow-md transition-shadow">
          <CardHeader className="flex-row items-center justify-between border-b border-gray-100 pb-3 dark:border-gray-800">
            <CardTitle className="text-base">Recent Employees</CardTitle>
            <Link href="/hr/employees" className="text-xs font-semibold text-orange-600 hover:text-orange-700">Manage employees</Link>
          </CardHeader>
          <CardContent className="p-0">
            {data.recentEmployees.length === 0 ? (
              <p className="p-8 text-center text-sm text-gray-400">No employee records found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px]">
                  <thead className="bg-gray-50 dark:bg-gray-800/70">
                    <tr>{['#', 'Employee', 'Department', 'Designation', 'Joined', 'Status'].map(label => <th key={label} className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500">{label}</th>)}</tr>
                  </thead>
                  <tbody>
                    {data.recentEmployees.map((employee, index) => (
                      <tr key={employee.id} className="border-t border-gray-50 dark:border-gray-800">
                        <td className="px-4 py-3 text-sm font-semibold tabular-nums text-gray-400">{index + 1}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Avatar className="h-8 w-8"><AvatarFallback className="bg-orange-50 text-xs font-bold text-orange-700 dark:bg-orange-950/40 dark:text-orange-300">{initials(employee.name)}</AvatarFallback></Avatar>
                            <div><p className="text-sm font-medium text-gray-900 dark:text-gray-100">{employee.name}</p><p className="text-xs text-gray-400">{employee.employeeId || employee.email}</p></div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{employee.department}</td>
                        <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{employee.designation || '-'}</td>
                        <td className="px-4 py-3 text-sm text-gray-500">{formatDate(employee.joiningDate)}</td>
                        <td className="px-4 py-3"><HRStatus value={employee.isActive ? 'ACTIVE' : 'INACTIVE'} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </HRDataState>
    </div>
  )
}
