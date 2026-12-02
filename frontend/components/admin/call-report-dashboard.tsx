"use client"

import React, { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Download, RefreshCw, Phone, TrendingUp, Users, Clock, BarChart3, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { toast } from '@/components/ui/toast'
import { authFetch } from '@/lib/auth'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell, Legend,
} from 'recharts'

type ReportRange = 'daily' | 'weekly' | 'monthly'

type MemberReport = {
  memberId: string
  memberName: string
  role: string
  designation: string
  totalCalls: number
  totalTalkTimeSeconds: number
  avgCallDuration: number
  connected: number
  interested: number
  converted: number
  conversionRate: number
  dailyBreakdown: Record<string, { calls: number; talkTime: number; connected: number; converted: number }>
}

type ReportData = {
  success: boolean
  teamName: string
  teamLeader: string
  range: string
  startDate: string
  endDate: string
  members: MemberReport[]
}

const COLORS = ['#f97316', '#06b6d4', '#8b5cf6', '#10b981', '#f59e0b', '#ec4899', '#6366f1', '#14b8a6']
const PIE_COLORS = ['#10b981', '#f97316', '#6366f1', '#ef4444']
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

function formatSeconds(seconds: number) {
  if (seconds >= 3600) return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`
  if (seconds >= 60) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`
  return `${seconds}s`
}

// ─── Team Call Report Dashboard (opened from Export Report button) ────────────
export function TeamCallReportDashboard({
  leaderId,
  teamName,
  onClose,
}: {
  leaderId: string
  teamName: string
  onClose: () => void
}) {
  const [range, setRange] = useState<ReportRange>('daily')
  const [selectedMonth, setSelectedMonth] = useState(() => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}` })
  const [data, setData] = useState<ReportData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [downloading, setDownloading] = useState(false)
  const reportRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetchReport(range, selectedMonth)
  }, [range, selectedMonth])

  async function fetchReport(r: ReportRange, month?: string) {
    setLoading(true)
    setError('')
    try {
      const monthParam = r === 'monthly' && month ? `&month=${month}` : ''
      const res = await authFetch(`/admin/team-leaders/${leaderId}/call-report?range=${r}${monthParam}`)
      const json = await res.json()
      if (!res.ok || !json.success) throw new Error(json.message || 'Failed to load report')
      setData(json)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load report')
    } finally {
      setLoading(false)
    }
  }

  async function handleDownloadPDF() {
    if (!reportRef.current || !data) return
    setDownloading(true)
    try {
      const html2canvas = (await import('html2canvas')).default
      const { jsPDF } = await import('jspdf')

      // Load logo as base64
      const logoBase64 = await new Promise<string>((resolve) => {
        const img = new Image()
        img.crossOrigin = 'anonymous'
        img.onload = () => {
          const c = document.createElement('canvas')
          c.width = img.width
          c.height = img.height
          c.getContext('2d')!.drawImage(img, 0, 0)
          resolve(c.toDataURL('image/png'))
        }
        img.onerror = () => resolve('')
        img.src = '/newlogo.png'
      })

      // Wait for charts to render fully
      await new Promise(resolve => setTimeout(resolve, 500))

      const element = reportRef.current
      
      // Temporarily remove overflow constraint to capture full scrollable content
      const originalStyle = element.style.cssText
      const parentEl = element.parentElement
      const originalParentStyle = parentEl ? parentEl.style.cssText : ''
      element.style.overflow = 'visible'
      element.style.maxHeight = 'none'
      element.style.height = 'auto'
      if (parentEl) {
        parentEl.style.overflow = 'visible'
        parentEl.style.maxHeight = 'none'
        parentEl.style.height = 'auto'
      }

      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        logging: false,
        width: element.scrollWidth,
        height: element.scrollHeight,
        windowWidth: element.scrollWidth,
        windowHeight: element.scrollHeight,
      })

      // Restore original styles
      element.style.cssText = originalStyle
      if (parentEl) parentEl.style.cssText = originalParentStyle

      const imgData = canvas.toDataURL('image/png')
      const pdf = new jsPDF('portrait', 'mm', 'a4')
      const pdfWidth = pdf.internal.pageSize.getWidth()
      const pdfHeight = pdf.internal.pageSize.getHeight()
      const margin = 10

      // --- Branded Header on first page ---
      const headerHeight = 28
      // Adyapan Logo
      if (logoBase64) {
        pdf.addImage(logoBase64, 'PNG', margin, 7, 14, 14)
      }

      // Company Name
      pdf.setTextColor(31, 41, 55)
      pdf.setFontSize(16)
      pdf.setFont('helvetica', 'bold')
      pdf.text('ADYAPAN', margin + 17, 12)
      pdf.setFontSize(7)
      pdf.setTextColor(107, 114, 128)
      pdf.setFont('helvetica', 'normal')
      pdf.text('CRM Call Analytics Report', margin + 17, 17)

      // Report details - right aligned
      const rightX = pdfWidth - margin
      pdf.setFontSize(9)
      pdf.setTextColor(31, 41, 55)
      pdf.setFont('helvetica', 'bold')
      pdf.text(teamName, rightX, 10, { align: 'right' })
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(7)
      pdf.setTextColor(107, 114, 128)
      const periodLabel = range === 'daily' ? 'Today' : range === 'weekly' ? 'Last 7 Days' : 'Last 30 Days'
      pdf.text(`Period: ${periodLabel}`, rightX, 14.5, { align: 'right' })
      pdf.text(`Generated: ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`, rightX, 18.5, { align: 'right' })
      pdf.text(`Team Leader: ${data.teamLeader || teamName}`, rightX, 22.5, { align: 'right' })

      // Divider line
      pdf.setDrawColor(229, 231, 235)
      pdf.setLineWidth(0.3)
      pdf.line(margin, headerHeight, pdfWidth - margin, headerHeight)

      // --- Content ---
      const contentStartY = headerHeight + 3
      const availableHeight = pdfHeight - contentStartY - 8
      const imgWidth = canvas.width
      const imgHeight = canvas.height
      const contentWidth = pdfWidth - margin * 2
      const scaledContentHeight = (imgHeight * contentWidth) / imgWidth

      if (scaledContentHeight <= availableHeight) {
        pdf.addImage(imgData, 'PNG', margin, contentStartY, contentWidth, scaledContentHeight)
      } else {
        // First page
        const firstPageContentH = availableHeight
        const sourceH1 = (firstPageContentH / scaledContentHeight) * imgHeight
        const sliceCanvas1 = document.createElement('canvas')
        sliceCanvas1.width = imgWidth
        sliceCanvas1.height = sourceH1
        const ctx1 = sliceCanvas1.getContext('2d')
        if (ctx1) {
          ctx1.drawImage(canvas, 0, 0, imgWidth, sourceH1, 0, 0, imgWidth, sourceH1)
          pdf.addImage(sliceCanvas1.toDataURL('image/png'), 'PNG', margin, contentStartY, contentWidth, firstPageContentH)
        }

        // Subsequent pages
        let yOffset = sourceH1
        const pageContentH = pdfHeight - 15
        while (yOffset < imgHeight) {
          pdf.addPage()
          const sourceH = Math.min((pageContentH / scaledContentHeight) * imgHeight, imgHeight - yOffset)
          const destH = (sourceH / imgHeight) * scaledContentHeight

          const sliceCanvas = document.createElement('canvas')
          sliceCanvas.width = imgWidth
          sliceCanvas.height = sourceH
          const ctx = sliceCanvas.getContext('2d')
          if (ctx) {
            ctx.drawImage(canvas, 0, yOffset, imgWidth, sourceH, 0, 0, imgWidth, sourceH)
            pdf.addImage(sliceCanvas.toDataURL('image/png'), 'PNG', margin, 8, contentWidth, destH)
          }
          yOffset += sourceH
        }
      }

      // Footer on last page
      const pageCount = pdf.getNumberOfPages()
      for (let i = 1; i <= pageCount; i++) {
        pdf.setPage(i)
        pdf.setFontSize(7)
        pdf.setTextColor(156, 163, 175)
        pdf.text(`Adyapan CRM - Confidential`, margin, pdfHeight - 4)
        pdf.text(`Page ${i} of ${pageCount}`, pdfWidth - margin, pdfHeight - 4, { align: 'right' })
      }

      const fileRangeLabel = range === 'daily' ? 'today' : range === 'weekly' ? 'weekly' : selectedMonth
      pdf.save(`Adyapan-Call-Report-${teamName.replace(/\s+/g, '-')}-${fileRangeLabel}-${new Date().toISOString().split('T')[0]}.pdf`)
    } catch (e) {
      console.error('PDF generation failed:', e)
      toast.error('PDF download failed. Please try again.')
    } finally {
      setDownloading(false)
    }
  }

  // Prepare chart data
  const membersBarData = (data?.members || []).map(m => ({
    name: m.memberName.split(' ')[0],
    calls: m.totalCalls,
    talkMin: Math.round(m.totalTalkTimeSeconds / 60),
    connected: m.connected,
    converted: m.converted,
  }))

  // Daily trend line chart
  const dailyTrend = (() => {
    const dayMap: Record<string, { date: string; calls: number; talkTime: number; connected: number; converted: number }> = {}
    for (const m of (data?.members || [])) {
      for (const [day, stats] of Object.entries(m.dailyBreakdown || {})) {
        if (!dayMap[day]) dayMap[day] = { date: day, calls: 0, talkTime: 0, connected: 0, converted: 0 }
        dayMap[day].calls += stats.calls
        dayMap[day].talkTime += stats.talkTime
        dayMap[day].connected += stats.connected
        dayMap[day].converted += stats.converted
      }
    }
    return Object.values(dayMap).sort((a, b) => a.date.localeCompare(b.date)).map(d => ({
      ...d,
      dateLabel: new Date(d.date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
    }))
  })()

  // Pie chart: lead status distribution
  const totalStats = (data?.members || []).reduce(
    (acc, m) => ({
      calls: acc.calls + m.totalCalls,
      connected: acc.connected + m.connected,
      interested: acc.interested + m.interested,
      converted: acc.converted + m.converted,
      talkTime: acc.talkTime + m.totalTalkTimeSeconds,
    }),
    { calls: 0, connected: 0, interested: 0, converted: 0, talkTime: 0 }
  )

  const pieData = [
    { name: 'Connected', value: totalStats.connected },
    { name: 'Interested', value: totalStats.interested },
    { name: 'Converted', value: totalStats.converted },
    { name: 'New/Other', value: Math.max(0, totalStats.calls - totalStats.connected) },
  ].filter(d => d.value > 0)

  function handleDownloadCSV() {
    if (!data) return
    const rows: string[][] = []
    rows.push(['Member', 'Role', 'Total Calls', 'Talk Time', 'Avg Duration', 'Connected', 'Interested', 'Converted', 'Conv. Rate'])
    for (const m of data.members) {
      rows.push([m.memberName, m.role || m.designation, String(m.totalCalls), formatSeconds(m.totalTalkTimeSeconds), `${m.avgCallDuration}s`, String(m.connected), String(m.interested), String(m.converted), `${m.conversionRate}%`])
    }
    rows.push([])
    rows.push(['Date', 'Member', 'Calls', 'Talk Time', 'Connected', 'Converted'])
    for (const m of data.members) {
      for (const [day, stats] of Object.entries(m.dailyBreakdown || {}).sort(([a], [b]) => b.localeCompare(a))) {
        rows.push([day, m.memberName, String(stats.calls), formatSeconds(stats.talkTime), String(stats.connected), String(stats.converted)])
      }
    }
    const csv = rows.map(r => r.map(v => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `call-report-${teamName.replace(/\s+/g, '-')}-${range}-${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const rangeLabel = range === 'daily' ? 'Today' : range === 'weekly' ? 'Last 7 Days' : (() => { const [yr, mo] = selectedMonth.split('-').map(Number); return `${MONTH_NAMES[mo - 1]} ${yr}` })()

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-4 md:inset-8 lg:inset-12 z-50 bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-gray-50 to-white">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center shadow-lg shadow-teal-500/20">
              <BarChart3 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">{teamName} — Call Analytics</h2>
              <p className="text-xs text-gray-500">{rangeLabel} · {data?.members?.length || 0} members</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Range Toggle */}
            <div className="flex bg-gray-100 rounded-lg p-0.5">
              {(['daily', 'weekly', 'monthly'] as ReportRange[]).map(r => (
                <button
                  key={r}
                  onClick={() => setRange(r)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${range === r ? 'bg-white text-teal-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  {r === 'daily' ? 'Today' : r === 'weekly' ? 'Week' : 'Month'}
                </button>
              ))}
            </div>
            {range === 'monthly' && (
              <select value={selectedMonth} onChange={e => setSelectedMonth(e.target.value)} className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white text-gray-700 font-medium focus:outline-none focus:ring-2 focus:ring-teal-500">
                {(() => { const opts: { value: string; label: string }[] = []; const n = new Date(); for (let i = 0; i < 12; i++) { const d = new Date(n.getFullYear(), n.getMonth() - i, 1); opts.push({ value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}` }) }; return opts })().map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            )}
            <Button size="sm" variant="outline" onClick={handleDownloadCSV} disabled={!data || loading}>
              <Download className="w-3.5 h-3.5 mr-1" /> CSV
            </Button>
            <Button size="sm" className="bg-orange-500 hover:bg-orange-600 text-white" onClick={handleDownloadPDF} disabled={!data || loading || downloading}>
              {downloading ? <RefreshCw className="w-3.5 h-3.5 mr-1 animate-spin" /> : <FileText className="w-3.5 h-3.5 mr-1" />}
              {downloading ? 'Generating...' : 'PDF'}
            </Button>
            <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 text-gray-500">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6" ref={reportRef}>
          {loading && (
            <div className="flex items-center justify-center py-20">
              <RefreshCw className="w-6 h-6 text-teal-500 animate-spin" />
              <span className="ml-3 text-sm text-gray-500">Loading analytics...</span>
            </div>
          )}

          {error && (
            <div className="text-center py-12">
              <p className="text-red-500 text-sm">{error}</p>
              <Button size="sm" variant="outline" className="mt-3" onClick={() => fetchReport(range)}>Retry</Button>
            </div>
          )}

          {!loading && !error && data && (
            <>
              {/* KPI Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-xl p-4 border border-orange-200">
                  <Phone className="w-5 h-5 text-orange-600 mb-2" />
                  <p className="text-2xl font-black text-orange-700">{totalStats.calls}</p>
                  <p className="text-xs text-orange-600 font-medium">Total Calls</p>
                </div>
                <div className="bg-gradient-to-br from-teal-50 to-teal-100 rounded-xl p-4 border border-teal-200">
                  <Clock className="w-5 h-5 text-teal-600 mb-2" />
                  <p className="text-2xl font-black text-teal-700">{formatSeconds(totalStats.talkTime)}</p>
                  <p className="text-xs text-teal-600 font-medium">Total Talk Time</p>
                </div>
                <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl p-4 border border-purple-200">
                  <Users className="w-5 h-5 text-purple-600 mb-2" />
                  <p className="text-2xl font-black text-purple-700">{totalStats.connected}</p>
                  <p className="text-xs text-purple-600 font-medium">Connected</p>
                </div>
                <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-xl p-4 border border-green-200">
                  <TrendingUp className="w-5 h-5 text-green-600 mb-2" />
                  <p className="text-2xl font-black text-green-700">{totalStats.converted}</p>
                  <p className="text-xs text-green-600 font-medium">Converted</p>
                </div>
              </div>

              {/* Charts Row 1: Bar + Pie */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Calls per Member Bar Chart */}
                <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-5">
                  <h3 className="text-sm font-bold text-gray-700 mb-4">Calls per Member</h3>
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={membersBarData} barGap={4}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{ borderRadius: 12, border: '1px solid #e5e7eb', fontSize: 12 }}
                        formatter={(value: number, name: string) => [value, name === 'calls' ? 'Calls' : name === 'connected' ? 'Connected' : 'Converted']}
                      />
                      <Bar dataKey="calls" fill="#f97316" radius={[4, 4, 0, 0]} name="Calls" />
                      <Bar dataKey="connected" fill="#06b6d4" radius={[4, 4, 0, 0]} name="Connected" />
                      <Bar dataKey="converted" fill="#10b981" radius={[4, 4, 0, 0]} name="Converted" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Lead Status Pie */}
                <div className="bg-white rounded-xl border border-gray-200 p-5">
                  <h3 className="text-sm font-bold text-gray-700 mb-4">Lead Status</h3>
                  <ResponsiveContainer width="100%" height={250}>
                    <PieChart>
                      <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                        {pieData.map((_, i) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Daily Trend Line Chart */}
              {dailyTrend.length > 1 && (
                <div className="bg-white rounded-xl border border-gray-200 p-5">
                  <h3 className="text-sm font-bold text-gray-700 mb-4">Daily Call Trend</h3>
                  <ResponsiveContainer width="100%" height={200}>
                    <LineChart data={dailyTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="dateLabel" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e5e7eb', fontSize: 12 }} />
                      <Line type="monotone" dataKey="calls" stroke="#f97316" strokeWidth={2.5} dot={{ r: 4 }} name="Calls" />
                      <Line type="monotone" dataKey="connected" stroke="#06b6d4" strokeWidth={2} dot={{ r: 3 }} name="Connected" />
                      <Line type="monotone" dataKey="converted" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} name="Converted" />
                      <Legend />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Members Table */}
              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <div className="px-5 py-3 border-b border-gray-100 bg-gray-50">
                  <h3 className="text-sm font-bold text-gray-700">Member Performance</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
                        <th className="text-left px-4 py-3">Member</th>
                        <th className="text-center px-3 py-3">Calls</th>
                        <th className="text-center px-3 py-3">Talk Time</th>
                        <th className="text-center px-3 py-3">Avg/Call</th>
                        <th className="text-center px-3 py-3">Connected</th>
                        <th className="text-center px-3 py-3">Converted</th>
                        <th className="text-center px-3 py-3">Conv. %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {(data.members || []).map(m => (
                        <tr key={m.memberId} className="hover:bg-orange-50/30">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-gray-900">{m.memberName}</p>
                            <p className="text-xs text-gray-400">{m.designation || m.role}</p>
                          </td>
                          <td className="text-center px-3 py-3 font-bold text-gray-900">{m.totalCalls}</td>
                          <td className="text-center px-3 py-3 text-teal-700 font-medium">{formatSeconds(m.totalTalkTimeSeconds)}</td>
                          <td className="text-center px-3 py-3 text-gray-600">{m.avgCallDuration}s</td>
                          <td className="text-center px-3 py-3 text-cyan-700 font-medium">{m.connected}</td>
                          <td className="text-center px-3 py-3 text-green-700 font-bold">{m.converted}</td>
                          <td className="text-center px-3 py-3">
                            <Badge className={`text-[10px] border-0 ${m.conversionRate > 5 ? 'bg-green-100 text-green-700' : m.conversionRate > 0 ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-100 text-gray-500'}`}>
                              {m.conversionRate}%
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </>
  )
}

// ─── Individual Member Call Analytics (shown in call history panel) ────────────
export function MemberCallAnalytics({ memberId, memberName }: { memberId: string; memberName: string }) {
  const [range, setRange] = useState<ReportRange>('daily')
  const [leads, setLeads] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [showCharts, setShowCharts] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const memberReportRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetchData()
  }, [])

  async function fetchData() {
    setLoading(true)
    try {
      const res = await authFetch(`/team-leader/members/${memberId}/leads`)
      const data = await res.json()
      if (data.success) setLeads(data.leads || [])
    } catch (e) { /* ignore */ }
    finally { setLoading(false) }
  }

  async function handleMemberPDF() {
    if (!memberReportRef.current) return
    setDownloading(true)
    try {
      const html2canvas = (await import('html2canvas')).default
      const { jsPDF } = await import('jspdf')

      // Load logo as base64
      const logoBase64 = await new Promise<string>((resolve) => {
        const img = new Image()
        img.crossOrigin = 'anonymous'
        img.onload = () => {
          const c = document.createElement('canvas')
          c.width = img.width
          c.height = img.height
          c.getContext('2d')!.drawImage(img, 0, 0)
          resolve(c.toDataURL('image/png'))
        }
        img.onerror = () => resolve('')
        img.src = '/newlogo.png'
      })

      // Wait for charts to render fully
      await new Promise(resolve => setTimeout(resolve, 500))

      const canvas = await html2canvas(memberReportRef.current, {
        scale: 2,
        backgroundColor: '#ffffff',
        logging: false,
        useCORS: true,
        allowTaint: true,
        windowWidth: memberReportRef.current.scrollWidth,
      })

      const imgData = canvas.toDataURL('image/png')
      const pdf = new jsPDF('portrait', 'mm', 'a4')
      const pdfWidth = pdf.internal.pageSize.getWidth()
      const pdfHeight = pdf.internal.pageSize.getHeight()
      const margin = 10

      // --- Branded Header ---
      const headerHeight = 28
      // Adyapan Logo
      if (logoBase64) {
        pdf.addImage(logoBase64, 'PNG', margin, 7, 14, 14)
      }

      // Company Name
      pdf.setTextColor(31, 41, 55)
      pdf.setFontSize(16)
      pdf.setFont('helvetica', 'bold')
      pdf.text('ADYAPAN', margin + 17, 12)
      pdf.setFontSize(7)
      pdf.setTextColor(107, 114, 128)
      pdf.setFont('helvetica', 'normal')
      pdf.text('Individual Call Performance Report', margin + 17, 17)

      // Employee name and date - right side
      const rightX = pdfWidth - margin
      pdf.setFontSize(11)
      pdf.setTextColor(31, 41, 55)
      pdf.setFont('helvetica', 'bold')
      pdf.text(memberName, rightX, 11, { align: 'right' })
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(7)
      pdf.setTextColor(107, 114, 128)
      const periodLabel = range === 'daily' ? 'Today' : range === 'weekly' ? 'Last 7 Days' : 'Last 30 Days'
      pdf.text(`Period: ${periodLabel}`, rightX, 15, { align: 'right' })
      pdf.text(`Generated: ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`, rightX, 19, { align: 'right' })

      // Divider
      pdf.setDrawColor(229, 231, 235)
      pdf.setLineWidth(0.3)
      pdf.line(margin, headerHeight, pdfWidth - margin, headerHeight)

      // --- Content ---
      const contentStartY = headerHeight + 3
      const contentWidth = pdfWidth - margin * 2
      const scaledHeight = (canvas.height * contentWidth) / canvas.width
      pdf.addImage(imgData, 'PNG', margin, contentStartY, contentWidth, scaledHeight)

      // Footer
      pdf.setFontSize(7)
      pdf.setTextColor(156, 163, 175)
      pdf.text('Adyapan CRM - Confidential', margin, pdfHeight - 4)
      pdf.text('Page 1 of 1', pdfWidth - margin, pdfHeight - 4, { align: 'right' })

      pdf.save(`Adyapan-Call-Report-${memberName.replace(/\s+/g, '-')}-${range}-${new Date().toISOString().split('T')[0]}.pdf`)
    } catch (e) {
      console.error('PDF failed:', e)
      toast.error('PDF download failed. Please try again.')
    } finally {
      setDownloading(false)
    }
  }

  if (!showCharts) {
    return (
      <Button
        size="sm"
        variant="outline"
        className="text-teal-600 border-teal-200 hover:bg-teal-50"
        onClick={() => setShowCharts(true)}
      >
        <BarChart3 className="w-3.5 h-3.5 mr-1" /> Analytics
      </Button>
    )
  }

  // Filter by range
  const now = new Date()
  let startDate: Date
  if (range === 'weekly') {
    startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
  } else if (range === 'monthly') {
    startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
  } else {
    startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  }

  const filteredLeads = leads.filter(l => new Date(l.createdAt) >= startDate)
  const totalCalls = filteredLeads.length
  const totalTalkTime = filteredLeads.reduce((sum, l) => sum + (l.callDuration || 0), 0)
  const connected = filteredLeads.filter(l => ['CONNECTED', 'INTERESTED', 'DEMO_SCHEDULED', 'CONVERTED'].includes(l.status)).length
  const interested = filteredLeads.filter(l => ['INTERESTED', 'DEMO_SCHEDULED'].includes(l.status)).length
  const converted = filteredLeads.filter(l => l.status === 'CONVERTED').length
  const avgCallDuration = totalCalls > 0 ? Math.round(totalTalkTime / totalCalls) : 0
  const connectionRate = totalCalls > 0 ? Math.round((connected / totalCalls) * 100) : 0

  // Daily breakdown for chart
  const dayMap: Record<string, { date: string; calls: number; talkTime: number; connected: number }> = {}
  filteredLeads.forEach(l => {
    const day = new Date(l.createdAt).toISOString().slice(0, 10)
    if (!dayMap[day]) dayMap[day] = { date: day, calls: 0, talkTime: 0, connected: 0 }
    dayMap[day].calls += 1
    dayMap[day].talkTime += (l.callDuration || 0)
    if (['CONNECTED', 'INTERESTED', 'DEMO_SCHEDULED', 'CONVERTED'].includes(l.status)) dayMap[day].connected += 1
  })
  const dailyData = Object.values(dayMap).sort((a, b) => a.date.localeCompare(b.date)).map(d => ({
    ...d,
    dateLabel: new Date(d.date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
    talkMin: Math.round(d.talkTime / 60),
  }))

  // Hourly distribution for today
  const hourlyData = range === 'daily' ? (() => {
    const hours: Record<number, number> = {}
    filteredLeads.forEach(l => {
      const h = new Date(l.createdAt).getHours()
      hours[h] = (hours[h] || 0) + 1
    })
    return Array.from({ length: 24 }, (_, i) => ({ hour: `${i}:00`, calls: hours[i] || 0 })).filter(h => h.calls > 0)
  })() : []

  const rangeLabel = range === 'daily' ? 'Today' : range === 'weekly' ? 'Last 7 Days' : 'Last 30 Days'

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      className="mt-3 bg-gray-50 rounded-xl border border-gray-200 overflow-hidden"
      ref={memberReportRef}
    >
      {/* Header */}
      <div className="px-4 py-3 flex items-center justify-between border-b border-gray-100">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-teal-600" />
          <span className="text-xs font-bold text-gray-700">Analytics — {rangeLabel}</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex bg-white rounded-md p-0.5 border border-gray-200">
            {(['daily', 'weekly', 'monthly'] as ReportRange[]).map(r => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`px-2 py-1 rounded text-[10px] font-bold transition-all ${range === r ? 'bg-teal-500 text-white' : 'text-gray-500 hover:text-gray-700'}`}
              >
                {r === 'daily' ? 'Today' : r === 'weekly' ? '7D' : '30D'}
              </button>
            ))}
          </div>
          <button onClick={handleMemberPDF} disabled={downloading} className="p-1 rounded hover:bg-teal-100 text-teal-600" title="Download PDF">
            {downloading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
          </button>
          <button onClick={() => setShowCharts(false)} className="p-1 rounded hover:bg-gray-200 text-gray-400">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-4 gap-2 px-4 py-3">
        <div className="text-center">
          <p className="text-lg font-black text-orange-600">{totalCalls}</p>
          <p className="text-[10px] text-gray-500">Calls</p>
        </div>
        <div className="text-center">
          <p className="text-lg font-black text-teal-600">{formatSeconds(totalTalkTime)}</p>
          <p className="text-[10px] text-gray-500">Talk Time</p>
        </div>
        <div className="text-center">
          <p className="text-lg font-black text-purple-600">{connected}</p>
          <p className="text-[10px] text-gray-500">Connected</p>
        </div>
        <div className="text-center">
          <p className="text-lg font-black text-green-600">{converted}</p>
          <p className="text-[10px] text-gray-500">Converted</p>
        </div>
      </div>

      {/* Chart */}
      {dailyData.length > 0 && (
        <div className="px-4 pb-4">
          <ResponsiveContainer width="100%" height={140}>
            {range === 'daily' && hourlyData.length > 0 ? (
              <BarChart data={hourlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="hour" tick={{ fontSize: 9 }} />
                <YAxis tick={{ fontSize: 9 }} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 11 }} />
                <Bar dataKey="calls" fill="#f97316" radius={[3, 3, 0, 0]} name="Calls" />
              </BarChart>
            ) : (
              <BarChart data={dailyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="dateLabel" tick={{ fontSize: 9 }} />
                <YAxis tick={{ fontSize: 9 }} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 11 }} />
                <Bar dataKey="calls" fill="#f97316" radius={[3, 3, 0, 0]} name="Calls" />
                <Bar dataKey="connected" fill="#06b6d4" radius={[3, 3, 0, 0]} name="Connected" />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      )}

      {totalCalls === 0 && (
        <div className="px-4 pb-4 text-center text-xs text-gray-400">No call data for this period</div>
      )}
    </motion.div>
  )
}
