"use client"

import React from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Users, UserPlus, Briefcase, Clock, Calendar, Cake, TrendingUp, Award } from 'lucide-react'
import { HR_STATS, HR_EMPLOYEES, HR_LEAVES, HR_PERFORMANCE } from '@/data/hr-data'

export default function HRDashboard() {
  const stats = [
    { title: 'Total Employees', value: HR_STATS.totalEmployees, icon: Users, color: 'bg-blue-50 text-blue-500', change: '+3 this quarter' },
    { title: 'Active Employees', value: HR_STATS.activeEmployees, icon: UserPlus, color: 'bg-emerald-50 text-emerald-500', change: `${HR_STATS.newHiresThisMonth} new this month` },
    { title: 'Open Positions', value: HR_STATS.openPositions, icon: Briefcase, color: 'bg-orange-50 text-orange-500', change: '28 applications' },
    { title: 'Pending Leaves', value: HR_STATS.pendingLeaves, icon: Clock, color: 'bg-violet-50 text-violet-500', change: 'Awaiting approval' },
    { title: 'Attendance Rate', value: `${HR_STATS.attendanceRate}%`, icon: Calendar, color: 'bg-sky-50 text-sky-500', change: 'This month' },
    { title: 'Upcoming Birthdays', value: HR_STATS.upcomingBirthdays, icon: Cake, color: 'bg-pink-50 text-pink-500', change: 'This week' },
  ]

  const topPerformers = HR_PERFORMANCE.sort((a, b) => b.overall - a.overall).slice(0, 5)
  const pendingLeaves = HR_LEAVES.filter(l => l.status === 'pending')

  return (
    <div className="p-6 space-y-6 min-h-screen bg-gray-50">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">HR Dashboard</h1>
        <p className="text-sm text-gray-500 mt-0.5">Employee management and HR operations overview.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {stats.map((stat, i) => (
          <motion.div key={stat.title} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
            <Card className="border border-gray-100 shadow-sm bg-white hover:shadow-md transition-shadow">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">{stat.title}</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">{stat.value}</p>
                    <p className="text-xs text-gray-400 mt-1">{stat.change}</p>
                  </div>
                  <div className={`${stat.color} p-2.5 rounded-xl`}><stat.icon className="h-5 w-5" /></div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Performers */}
        <Card className="border border-gray-100 shadow-sm bg-white">
          <CardHeader className="pb-3 border-b border-gray-100">
            <CardTitle className="text-base font-bold flex items-center gap-2"><Award className="h-4 w-4 text-yellow-500" />Top Performers</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-gray-50">
              {topPerformers.map((p, i) => {
                const emp = HR_EMPLOYEES.find(e => e.id === p.id)
                return (
                  <div key={p.id} className="flex items-center gap-3 px-5 py-3">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${i === 0 ? 'bg-yellow-100 text-yellow-700' : i === 1 ? 'bg-gray-100 text-gray-600' : 'bg-orange-50 text-orange-600'}`}>#{i + 1}</span>
                    <Avatar className="h-8 w-8"><AvatarImage src={emp?.avatar} /><AvatarFallback className="bg-orange-50 text-orange-700 text-xs font-bold">{p.name.split(' ').map(n => n[0]).join('')}</AvatarFallback></Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate">{p.name}</p>
                      <p className="text-xs text-gray-400">{p.department}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-emerald-600">{p.overall}%</p>
                      <p className="text-[10px] text-gray-400">Score</p>
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>

        {/* Pending Leave Requests */}
        <Card className="border border-gray-100 shadow-sm bg-white">
          <CardHeader className="pb-3 border-b border-gray-100">
            <CardTitle className="text-base font-bold flex items-center gap-2"><Clock className="h-4 w-4 text-orange-500" />Pending Leave Requests</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-gray-50">
              {pendingLeaves.map(l => (
                <div key={l.id} className="flex items-center justify-between px-5 py-3">
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{l.employee}</p>
                    <p className="text-xs text-gray-400">{l.type} • {l.from.toLocaleDateString()} - {l.to.toLocaleDateString()}</p>
                  </div>
                  <div className="flex gap-2">
                    <button className="px-3 py-1 bg-emerald-50 text-emerald-700 text-xs font-semibold rounded-lg hover:bg-emerald-100 transition-colors">Approve</button>
                    <button className="px-3 py-1 bg-red-50 text-red-600 text-xs font-semibold rounded-lg hover:bg-red-100 transition-colors">Reject</button>
                  </div>
                </div>
              ))}
              {pendingLeaves.length === 0 && <div className="text-center py-8 text-gray-400 text-sm">No pending requests</div>}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Hires */}
      <Card className="border border-gray-100 shadow-sm bg-white">
        <CardHeader className="pb-3 border-b border-gray-100">
          <CardTitle className="text-base font-bold flex items-center gap-2"><TrendingUp className="h-4 w-4 text-blue-500" />Recent Employees</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50"><tr>
                {['Employee','Department','Designation','Joined','Status'].map(h => <th key={h} className="py-2.5 px-4 text-xs font-semibold text-gray-500 uppercase text-left">{h}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-gray-50">
                {HR_EMPLOYEES.slice(0, 6).map(e => (
                  <tr key={e.id} className="hover:bg-gray-50/50">
                    <td className="py-2.5 px-4"><div className="flex items-center gap-2"><Avatar className="h-7 w-7"><AvatarImage src={e.avatar} /><AvatarFallback className="bg-orange-50 text-orange-700 text-[10px] font-bold">{e.name.split(' ').map(n => n[0]).join('')}</AvatarFallback></Avatar><span className="text-sm font-medium text-gray-900">{e.name}</span></div></td>
                    <td className="py-2.5 px-4 text-sm text-gray-600">{e.department}</td>
                    <td className="py-2.5 px-4 text-sm text-gray-600">{e.designation}</td>
                    <td className="py-2.5 px-4 text-xs text-gray-400">{e.joiningDate.toLocaleDateString()}</td>
                    <td className="py-2.5 px-4"><Badge className={`text-[10px] border-0 ${e.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>{e.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
