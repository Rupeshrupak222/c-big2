"use client"

import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ToastContainer, useToast } from '@/components/ui/toast'
import { BarChart3, Download, TrendingUp, Users, DollarSign, FileText, Calendar, Filter, Loader2 } from 'lucide-react'
import { mockAnalyticsData, mockStudents, mockCourses, mockPayments } from '@/data/mock-data'
import { formatCurrency } from '@/lib/utils'

const reports = [
  { title: 'Revenue Report', description: 'Monthly and quarterly revenue analysis', icon: DollarSign, color: 'from-green-500 to-teal-600', type: 'Financial', key: 'revenue' },
  { title: 'Sales Performance', description: 'Team and individual sales metrics', icon: TrendingUp, color: 'from-blue-500 to-indigo-600', type: 'Sales', key: 'sales' },
  { title: 'Student Analytics', description: 'Enrollment trends and student behavior', icon: Users, color: 'from-purple-500 to-pink-600', type: 'Academic', key: 'students' },
  { title: 'Course Performance', description: 'Course enrollment and completion rates', icon: BarChart3, color: 'from-orange-500 to-red-600', type: 'Academic', key: 'courses' },
]

export default function ReportsPage() {
  const [generating, setGenerating] = useState<string | null>(null)
  const [generated, setGenerated] = useState<Record<string, string>>({})
  const [filterType, setFilterType] = useState('All')
  const { toasts, addToast, removeToast } = useToast()

  function buildCSV(key: string): string {
    if (key === 'revenue') {
      const rows = [['Month','Revenue (₹)','Sales Count']]
      mockAnalyticsData.revenue.chartData.forEach(d => rows.push([d.month, d.revenue.toString(), d.sales.toString()]))
      return rows.map(r => r.join(',')).join('\n')
    }
    if (key === 'sales') {
      const rows = [['Month','Sales','Revenue (₹)']]
      mockAnalyticsData.sales.chartData.forEach(d => rows.push([d.month, d.sales.toString(), d.revenue.toString()]))
      return rows.map(r => r.join(',')).join('\n')
    }
    if (key === 'students') {
      const rows = [['ID','Name','Email','Status','Total Paid (₹)','Joined']]
      mockStudents.forEach(s => rows.push([s.id, s.name, s.email, s.status, s.totalPaid.toString(), s.joinedAt.toLocaleDateString()]))
      return rows.map(r => r.join(',')).join('\n')
    }
    if (key === 'courses') {
      const rows = [['ID','Title','Category','Students','Revenue (₹)','Price (₹)','Instructor']]
      mockCourses.forEach(c => rows.push([c.id, c.title, c.category, c.studentsEnrolled.toString(), c.revenueGenerated.toString(), c.price.toString(), c.instructor]))
      return rows.map(r => r.join(',')).join('\n')
    }
    return ''
  }

  async function handleGenerate(key: string, title: string) {
    setGenerating(key)
    addToast({ title: 'Generating Report', description: `Preparing ${title}...`, type: 'info', duration: 2000 })
    await new Promise(r => setTimeout(r, 1500))
    const ts = new Date().toLocaleTimeString()
    setGenerated(p => ({ ...p, [key]: ts }))
    setGenerating(null)
    addToast({ title: 'Report Ready', description: `${title} generated at ${ts}`, type: 'success' })
  }

  function handleDownload(key: string, title: string) {
    const csv = buildCSV(key)
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${key}-report-${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
    addToast({ title: 'Downloaded', description: `${title} exported as CSV.`, type: 'success' })
  }

  const types = ['All', 'Financial', 'Sales', 'Academic']
  const filtered = filterType === 'All' ? reports : reports.filter(r => r.type === filterType)

  const summaryStats = [
    { label: 'Total Revenue', value: formatCurrency(mockAnalyticsData.revenue.total), color: 'text-green-600' },
    { label: 'Total Students', value: mockAnalyticsData.students.total.toLocaleString(), color: 'text-blue-600' },
    { label: 'Total Sales', value: mockAnalyticsData.sales.total.toLocaleString(), color: 'text-purple-600' },
    { label: 'Pending Payments', value: formatCurrency(mockAnalyticsData.payments.pending), color: 'text-orange-600' },
  ]

  return (
    <div className="p-6 space-y-6 min-h-screen">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Reports & Analytics</h1>
          <p className="text-sm text-gray-500 mt-0.5">Generate and download comprehensive business reports.</p>
        </div>
        <div className="flex items-center space-x-3">
          <div className="flex gap-2">
            {types.map(t => <Badge key={t} variant={filterType === t ? 'default' : 'outline'} className="cursor-pointer" onClick={() => setFilterType(t)}>{t}</Badge>)}
          </div>
          <Button className="bg-orange-500 hover:bg-orange-600 text-white" onClick={() => reports.forEach(r => handleDownload(r.key, r.title))}><FileText className="h-4 w-4 mr-2" />Export All</Button>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {summaryStats.map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
            <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
              <CardContent className="p-5 text-center">
                <p className={`text-2xl font-black ${s.color}`}>{s.value}</p>
                <p className="text-xs font-semibold text-gray-500 mt-1 uppercase tracking-wide">{s.label}</p>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filtered.map((report, index) => (
          <motion.div key={report.key} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.1 }}>
            <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:shadow-xl transition-all duration-300 group">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-center space-x-4">
                    <div className={`p-3 rounded-xl bg-gradient-to-br ${report.color} shadow-lg group-hover:scale-110 transition-transform`}>
                      <report.icon className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-lg font-semibold text-gray-900">{report.title}</CardTitle>
                      <p className="text-sm text-gray-600 mt-1">{report.description}</p>
                    </div>
                  </div>
                  <Badge variant="outline">{report.type}</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2 text-sm text-gray-500">
                    <Calendar className="h-4 w-4" />
                    <span>{generated[report.key] ? `Generated at ${generated[report.key]}` : 'Not yet generated'}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Button variant="outline" size="sm" onClick={() => handleDownload(report.key, report.title)} disabled={!generated[report.key]}>
                      <Download className="h-4 w-4 mr-2" />Download
                    </Button>
                    <Button size="sm" onClick={() => handleGenerate(report.key, report.title)} disabled={generating === report.key}>
                      {generating === report.key ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                      {generating === report.key ? 'Generating...' : 'Generate'}
                    </Button>
                  </div>
                </div>
                {generated[report.key] && (
                  <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-xl flex items-center gap-2">
                    <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                    <span className="text-sm text-green-700 font-semibold">Report ready — click Download to export CSV</span>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}
