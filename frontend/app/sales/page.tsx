"use client"

import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { TrendingUp, DollarSign, ShoppingCart, Users, Download, Filter, Trophy, Target, BookOpen } from 'lucide-react'
import { mockAnalyticsData, mockCourses, mockTeamLeads } from '@/data/mock-data'
import { formatCurrency, formatNumber, getInitials } from '@/lib/utils'

const salesData = mockAnalyticsData.sales.chartData.map(item => ({
  ...item,
  target: item.sales,
}))

const coursePerformance = mockCourses.map((course, index) => ({
  name: course.title.split(' ').slice(0, 2).join(' '),
  sales: Math.floor(course.revenueGenerated / course.price),
  fill: ['#7C3AED', '#3B82F6', '#10B981', '#F59E0B'][index % 4]
}))

// ── Sales area chart as its own component so hooks work correctly ──
function SalesChart() {
  const [RC, setRC] = useState<any>(null)
  useEffect(() => { import('recharts').then(r => setRC(r)) }, [])
  if (!RC) return <div className="h-full w-full bg-gray-100 rounded-xl animate-pulse" />

  const { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } = RC
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={salesData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="gradSales" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#7C3AED" stopOpacity={0.35} />
            <stop offset="95%" stopColor="#7C3AED" stopOpacity={0.02} />
          </linearGradient>
          <linearGradient id="gradTarget" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#10B981" stopOpacity={0.3} />
            <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
        <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#6B7280', fontSize: 12 }} />
        <YAxis axisLine={false} tickLine={false} tick={{ fill: '#6B7280', fontSize: 12 }} />
        <Tooltip contentStyle={{ backgroundColor: '#fff', border: '1px solid #E5E7EB', borderRadius: '12px' }} />
        <Area type="monotone" dataKey="target" stroke="#10B981" strokeWidth={2} fill="url(#gradTarget)" name="Target" />
        <Area type="monotone" dataKey="sales" stroke="#7C3AED" strokeWidth={3} fill="url(#gradSales)" name="Sales" />
      </AreaChart>
    </ResponsiveContainer>
  )
}

// ── Course pie chart as its own component ──
function CourseChart() {
  const [RC, setRC] = useState<any>(null)
  useEffect(() => { import('recharts').then(r => setRC(r)) }, [])
  if (!RC) return <div className="h-full w-full bg-gray-100 rounded-xl animate-pulse" />

  const { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } = RC
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie data={coursePerformance} cx="50%" cy="50%" innerRadius={55} outerRadius={110} paddingAngle={4} dataKey="sales">
          {coursePerformance.map((entry, i) => (
            <Cell key={`cell-${i}`} fill={entry.fill} />
          ))}
        </Pie>
        <Tooltip
          formatter={(value: any) => [`${value} sales`]}
          contentStyle={{ backgroundColor: '#fff', border: '1px solid #E5E7EB', borderRadius: '12px' }}
        />
      </PieChart>
    </ResponsiveContainer>
  )
}

import { getAuthRole } from '@/lib/auth'
import { TLSales } from '@/components/tl'

// ── Main page ──
export default function SalesPage() {
  if (getAuthRole() === 'teamlead') return <TLSales />
  const totalSales = mockAnalyticsData.sales.total
  const totalRevenue = mockAnalyticsData.revenue.total
  const avgDealSize = totalSales > 0 ? totalRevenue / totalSales : 0

  const stats = [
    { title: 'Total Sales', value: formatNumber(totalSales), change: '0%', icon: ShoppingCart, color: 'from-blue-500 to-indigo-600' },
    { title: 'Sales Revenue', value: formatCurrency(totalRevenue), change: '0%', icon: DollarSign, color: 'from-green-500 to-teal-600' },
    { title: 'Avg. Deal Size', value: formatCurrency(avgDealSize), change: '0%', icon: Target, color: 'from-purple-500 to-pink-600' },
    { title: 'Conversion Rate', value: '0%', change: '0%', icon: TrendingUp, color: 'from-orange-500 to-red-600' },
  ]

  return (
    <div className="p-6 space-y-6 min-h-screen">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Sales Analytics</h1>
          <p className="text-sm text-gray-500 mt-0.5">Track sales performance, revenue trends, and team metrics.</p>
        </div>
        <div className="flex items-center space-x-3">
          <Button variant="outline"><Filter className="h-4 w-4 mr-2" />Filter</Button>
          <Button variant="outline"><Download className="h-4 w-4 mr-2" />Export Report</Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, i) => (
          <motion.div key={stat.title} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
            <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">{stat.title}</p>
                    <p className="text-2xl font-bold text-gray-900 mt-2">{stat.value}</p>
                    <Badge variant="success" className="mt-2 text-xs">{stat.change} vs last month</Badge>
                  </div>
                  <div className={`p-3 rounded-xl bg-gradient-to-br ${stat.color} shadow-lg`}>
                    <stat.icon className="h-6 w-6 text-white" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-xl font-semibold">Sales Performance</CardTitle>
              <Badge variant="outline">Monthly</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <SalesChart />
            </div>
          </CardContent>
        </Card>

        <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
          <CardHeader>
            <CardTitle className="text-xl font-semibold">Course Performance</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <CourseChart />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {coursePerformance.map((c, i) => (
                <div key={i} className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: c.fill }} />
                  <span className="text-sm text-gray-600 truncate">{c.name}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Top Performers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
          <CardHeader>
            <CardTitle className="text-xl font-semibold flex items-center space-x-2">
              <Trophy className="h-5 w-5 text-yellow-500" />
              <span>Top Performing Courses</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {mockCourses.sort((a, b) => b.revenueGenerated - a.revenueGenerated).slice(0, 4).map((course, i) => (
                <motion.div key={course.id} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.08 }}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                  <div className="flex items-center space-x-3">
                    <div className="relative">
                      <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-purple-600 rounded-lg flex items-center justify-center">
                        <BookOpen className="h-5 w-5 text-white" />
                      </div>
                      <Badge variant="outline" className="absolute -top-1 -right-1 text-xs w-5 h-5 p-0 flex items-center justify-center">{i + 1}</Badge>
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900 text-sm">{course.title}</p>
                      <p className="text-xs text-gray-500">{course.studentsEnrolled} students</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-green-600">{formatCurrency(course.revenueGenerated)}</p>
                    <p className="text-xs text-gray-500">{Math.floor(course.revenueGenerated / course.price)} sales</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
          <CardHeader>
            <CardTitle className="text-xl font-semibold flex items-center space-x-2">
              <Users className="h-5 w-5 text-blue-500" />
              <span>Top Sales Team</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {mockTeamLeads.sort((a, b) => b.revenue - a.revenue).slice(0, 4).map((lead, i) => (
                <motion.div key={lead.id} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.08 }}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                  <div className="flex items-center space-x-3">
                    <div className="relative">
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={lead.avatar} alt={lead.name} />
                        <AvatarFallback className="bg-orange-100 text-orange-700 font-medium">{getInitials(lead.name)}</AvatarFallback>
                      </Avatar>
                      <Badge variant="outline" className="absolute -top-1 -right-1 text-xs w-5 h-5 p-0 flex items-center justify-center">{i + 1}</Badge>
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900 text-sm">{lead.name}</p>
                      <p className="text-xs text-gray-500">Team of {lead.teamSize} • {lead.conversionRate.toFixed(1)}% conv.</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-green-600">{formatCurrency(lead.revenue)}</p>
                    <p className="text-xs text-gray-500">{lead.performance.salesThisMonth} sales this month</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
