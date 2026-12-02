"use client"
import React, { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { X, RefreshCw, Phone, TrendingUp, Users, Clock, BarChart3, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toast'
import { authFetch } from '@/lib/auth'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell, Legend } from 'recharts'
type ReportRange = 'daily' | 'weekly' | 'monthly'
const PIE_COLORS = ['#10b981', '#f97316', '#6366f1', '#ef4444']
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
function formatSeconds(seconds: number) { if (seconds >= 3600) return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`; if (seconds >= 60) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`; return `${seconds}s` }
export function MemberCallAnalyticsV2({ memberId, memberName }: { memberId: string; memberName: string }) { const [open, setOpen] = useState(false); return (<><Button size="sm" variant="outline" className="text-teal-600 border-teal-200 hover:bg-teal-50" onClick={() => setOpen(true)}><BarChart3 className="w-3.5 h-3.5 mr-1" /> Analytics</Button>{open && <MemberAnalyticsModal memberId={memberId} memberName={memberName} onClose={() => setOpen(false)} />}</>) }
function MemberAnalyticsModal({ memberId, memberName, onClose }: { memberId: string; memberName: string; onClose: () => void }) {
  const [range, setRange] = useState<ReportRange>('weekly')
  const [selectedMonth, setSelectedMonth] = useState(() => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}` })
  const [leads, setLeads] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [downloading, setDownloading] = useState(false)
  const reportRef = useRef<HTMLDivElement>(null)
  useEffect(() => { fetchData() }, [])
  async function fetchData() { setLoading(true); try { const res = await authFetch(`/team-leader/members/${memberId}/leads`); const data = await res.json(); if (data.success) setLeads(data.leads || []) } catch (e) {} finally { setLoading(false) } }
  async function handlePDF() {
    if (!reportRef.current) return; setDownloading(true)
    try {
      const html2canvas = (await import('html2canvas')).default; const { jsPDF } = await import('jspdf')
      const logoBase64 = await new Promise<string>((resolve) => { const img = new Image(); img.crossOrigin = 'anonymous'; img.onload = () => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d')!.drawImage(img, 0, 0); resolve(c.toDataURL('image/png')) }; img.onerror = () => resolve(''); img.src = '/newlogo.png' })
      await new Promise(resolve => setTimeout(resolve, 800))
      const element = reportRef.current; const origStyle = element.style.cssText; const parentEl = element.parentElement; const origParent = parentEl ? parentEl.style.cssText : ''
      element.style.overflow = 'visible'; element.style.maxHeight = 'none'; element.style.height = 'auto'
      if (parentEl) { parentEl.style.overflow = 'visible'; parentEl.style.maxHeight = 'none'; parentEl.style.height = 'auto' }
      const canvas = await html2canvas(element, { scale: 2, backgroundColor: '#ffffff', logging: false, useCORS: true, allowTaint: true, width: element.scrollWidth, height: element.scrollHeight, windowWidth: element.scrollWidth, windowHeight: element.scrollHeight })
      element.style.cssText = origStyle; if (parentEl) parentEl.style.cssText = origParent
      const imgData = canvas.toDataURL('image/png'); const pdf = new jsPDF('portrait', 'mm', 'a4')
      const pdfWidth = pdf.internal.pageSize.getWidth(); const pdfHeight = pdf.internal.pageSize.getHeight(); const margin = 10; const headerHeight = 28
      if (logoBase64) pdf.addImage(logoBase64, 'PNG', margin, 7, 14, 14)
      pdf.setTextColor(31, 41, 55); pdf.setFontSize(16); pdf.setFont('helvetica', 'bold'); pdf.text('ADYAPAN', margin + 17, 12)
      pdf.setFontSize(7); pdf.setTextColor(107, 114, 128); pdf.setFont('helvetica', 'normal'); pdf.text('Individual Call Performance Report', margin + 17, 17)
      const rightX = pdfWidth - margin; pdf.setFontSize(11); pdf.setTextColor(31, 41, 55); pdf.setFont('helvetica', 'bold'); pdf.text(memberName, rightX, 11, { align: 'right' })
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(7); pdf.setTextColor(107, 114, 128)
      const pLabel = range === 'daily' ? 'Today' : range === 'weekly' ? 'Last 7 Days' : (() => { const [yr, mo] = selectedMonth.split('-').map(Number); return MONTH_NAMES[mo - 1] + ' ' + yr })()
      pdf.text(`Period: ${pLabel}`, rightX, 15, { align: 'right' })
      pdf.text(`Generated: ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`, rightX, 19, { align: 'right' })
      pdf.setDrawColor(229, 231, 235); pdf.setLineWidth(0.3); pdf.line(margin, headerHeight, pdfWidth - margin, headerHeight)
      const contentStartY = headerHeight + 3; const imgWidth = canvas.width; const imgHeight = canvas.height; const contentWidth = pdfWidth - margin * 2; const scaledH = (imgHeight * contentWidth) / imgWidth; const availFirst = pdfHeight - contentStartY - 12
      if (scaledH <= availFirst) { pdf.addImage(imgData, 'PNG', margin, contentStartY, contentWidth, scaledH) }
      else { const sH1 = (availFirst / scaledH) * imgHeight; const s1 = document.createElement('canvas'); s1.width = imgWidth; s1.height = sH1; const c1 = s1.getContext('2d'); if (c1) { c1.drawImage(canvas, 0, 0, imgWidth, sH1, 0, 0, imgWidth, sH1); pdf.addImage(s1.toDataURL('image/png'), 'PNG', margin, contentStartY, contentWidth, availFirst) }; let yOff = sH1; const pgH = pdfHeight - 20; while (yOff < imgHeight) { pdf.addPage(); const sH = Math.min((pgH / scaledH) * imgHeight, imgHeight - yOff); const dH = (sH / imgHeight) * scaledH; const sc = document.createElement('canvas'); sc.width = imgWidth; sc.height = sH; const cx = sc.getContext('2d'); if (cx) { cx.drawImage(canvas, 0, yOff, imgWidth, sH, 0, 0, imgWidth, sH); pdf.addImage(sc.toDataURL('image/png'), 'PNG', margin, 10, contentWidth, dH) }; yOff += sH } }
      const pgCount = pdf.getNumberOfPages(); for (let i = 1; i <= pgCount; i++) { pdf.setPage(i); pdf.setFontSize(7); pdf.setTextColor(156, 163, 175); pdf.text('Adyapan CRM - Confidential', margin, pdfHeight - 4); pdf.text(`Page ${i} of ${pgCount}`, pdfWidth - margin, pdfHeight - 4, { align: 'right' }) }
      pdf.save(`Adyapan-Call-Report-${memberName.replace(/\s+/g, '-')}-${range === 'monthly' ? selectedMonth : range}-${new Date().toISOString().split('T')[0]}.pdf`)
    } catch (e) { console.error('PDF failed:', e); toast.error('PDF download failed. Please try again.') } finally { setDownloading(false) }
  }
  const now = new Date()
  let startDate: Date; let endDate: Date = now
  if (range === 'weekly') { startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) }
  else if (range === 'monthly') { const [yr, mo] = selectedMonth.split('-').map(Number); startDate = new Date(yr, mo - 1, 1); endDate = new Date(yr, mo, 0, 23, 59, 59) }
  else { startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate()) }
  const filteredLeads = leads.filter(l => { const d = new Date(l.createdAt); return d >= startDate && d <= endDate })
  const totalCalls = filteredLeads.length
  const totalTalkTime = filteredLeads.reduce((sum, l) => sum + (l.callDuration || 0), 0)
  const connected = filteredLeads.filter(l => ['CONNECTED', 'INTERESTED', 'DEMO_SCHEDULED', 'CONVERTED'].includes(l.status)).length
  const interested = filteredLeads.filter(l => ['INTERESTED', 'DEMO_SCHEDULED'].includes(l.status)).length
  const converted = filteredLeads.filter(l => l.status === 'CONVERTED').length
  const avgDuration = totalCalls > 0 ? Math.round(totalTalkTime / totalCalls) : 0
  const connRate = totalCalls > 0 ? Math.round((connected / totalCalls) * 100) : 0
  const dayMap: Record<string, { date: string; calls: number; connected: number; converted: number }> = {}
  filteredLeads.forEach(l => { const day = new Date(l.createdAt).toISOString().slice(0, 10); if (!dayMap[day]) dayMap[day] = { date: day, calls: 0, connected: 0, converted: 0 }; dayMap[day].calls += 1; if (['CONNECTED', 'INTERESTED', 'DEMO_SCHEDULED', 'CONVERTED'].includes(l.status)) dayMap[day].connected += 1; if (l.status === 'CONVERTED') dayMap[day].converted += 1 })
  const dailyData = Object.values(dayMap).sort((a, b) => a.date.localeCompare(b.date)).map(d => ({ ...d, dateLabel: new Date(d.date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) }))
  const hourlyData = range === 'daily' ? (() => { const hours: Record<number, number> = {}; filteredLeads.forEach(l => { const h = new Date(l.createdAt).getHours(); hours[h] = (hours[h] || 0) + 1 }); return Array.from({ length: 24 }, (_, i) => ({ hour: `${i}:00`, calls: hours[i] || 0 })).filter(h => h.calls > 0) })() : []
  const pieData = [{ name: 'Connected', value: Math.max(0, connected - interested - converted) }, { name: 'Interested', value: interested }, { name: 'Converted', value: converted }, { name: 'New/Other', value: Math.max(0, totalCalls - connected) }].filter(d => d.value > 0)
  const rangeLabel = range === 'daily' ? 'Today' : range === 'weekly' ? 'Last 7 Days' : (() => { const [yr, mo] = selectedMonth.split('-').map(Number); return `${MONTH_NAMES[mo - 1]} ${yr}` })()
  const monthOptions = (() => { const opts: { value: string; label: string }[] = []; const n = new Date(); for (let i = 0; i < 12; i++) { const d = new Date(n.getFullYear(), n.getMonth() - i, 1); opts.push({ value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}` }) }; return opts })()
  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} transition={{ duration: 0.2 }} className="fixed inset-4 md:inset-8 lg:inset-12 z-50 bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-gray-50 to-white">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center shadow-lg shadow-teal-500/20"><BarChart3 className="w-5 h-5 text-white" /></div>
            <div><h2 className="text-lg font-bold text-gray-900">{memberName} — Call Analytics</h2><p className="text-xs text-gray-500">{rangeLabel} · {totalCalls} calls</p></div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex bg-gray-100 rounded-lg p-0.5">
              {(['daily', 'weekly', 'monthly'] as ReportRange[]).map(r => (<button key={r} onClick={() => setRange(r)} className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${range === r ? 'bg-white text-teal-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>{r === 'daily' ? 'Today' : r === 'weekly' ? 'Week' : 'Month'}</button>))}
            </div>
            {range === 'monthly' && (<select value={selectedMonth} onChange={e => setSelectedMonth(e.target.value)} className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white text-gray-700 font-medium focus:outline-none focus:ring-2 focus:ring-teal-500">{monthOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>)}
            <Button size="sm" className="bg-orange-500 hover:bg-orange-600 text-white" onClick={handlePDF} disabled={loading || downloading}>{downloading ? <RefreshCw className="w-3.5 h-3.5 mr-1 animate-spin" /> : <FileText className="w-3.5 h-3.5 mr-1" />}{downloading ? 'Generating...' : 'PDF'}</Button>
            <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 text-gray-500"><X className="w-5 h-5" /></button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-6 space-y-6" ref={reportRef}>
          {loading ? (<div className="flex items-center justify-center py-20"><RefreshCw className="w-6 h-6 text-teal-500 animate-spin" /><span className="ml-3 text-sm text-gray-500">Loading analytics...</span></div>) : (<>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-xl p-4 border border-orange-200"><Phone className="w-5 h-5 text-orange-600 mb-2" /><p className="text-2xl font-black text-orange-700">{totalCalls}</p><p className="text-xs text-orange-600 font-medium">Total Calls</p></div>
              <div className="bg-gradient-to-br from-teal-50 to-teal-100 rounded-xl p-4 border border-teal-200"><Clock className="w-5 h-5 text-teal-600 mb-2" /><p className="text-2xl font-black text-teal-700">{formatSeconds(totalTalkTime)}</p><p className="text-xs text-teal-600 font-medium">Total Talk Time</p></div>
              <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl p-4 border border-purple-200"><Users className="w-5 h-5 text-purple-600 mb-2" /><p className="text-2xl font-black text-purple-700">{connected}</p><p className="text-xs text-purple-600 font-medium">Connected</p></div>
              <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-xl p-4 border border-green-200"><TrendingUp className="w-5 h-5 text-green-600 mb-2" /><p className="text-2xl font-black text-green-700">{converted}</p><p className="text-xs text-green-600 font-medium">Converted</p></div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-gray-50 rounded-xl p-4 text-center border border-gray-100"><p className="text-xl font-bold text-gray-800">{formatSeconds(avgDuration)}</p><p className="text-xs text-gray-500 mt-1">Avg Call Duration</p></div>
              <div className="bg-gray-50 rounded-xl p-4 text-center border border-gray-100"><p className="text-xl font-bold text-cyan-700">{connRate}%</p><p className="text-xs text-gray-500 mt-1">Connection Rate</p></div>
              <div className="bg-gray-50 rounded-xl p-4 text-center border border-gray-100"><p className="text-xl font-bold text-amber-700">{interested}</p><p className="text-xs text-gray-500 mt-1">Interested</p></div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-5"><h3 className="text-sm font-bold text-gray-700 mb-4">{range === 'daily' ? 'Hourly Distribution' : 'Daily Breakdown'}</h3><ResponsiveContainer width="100%" height={250}>{range === 'daily' && hourlyData.length > 0 ? (<BarChart data={hourlyData} barGap={4}><CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" /><XAxis dataKey="hour" tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 11 }} /><Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e5e7eb', fontSize: 12 }} /><Bar dataKey="calls" fill="#f97316" radius={[4, 4, 0, 0]} name="Calls" /></BarChart>) : (<BarChart data={dailyData} barGap={4}><CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" /><XAxis dataKey="dateLabel" tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 11 }} /><Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e5e7eb', fontSize: 12 }} /><Bar dataKey="calls" fill="#f97316" radius={[4, 4, 0, 0]} name="Calls" /><Bar dataKey="connected" fill="#06b6d4" radius={[4, 4, 0, 0]} name="Connected" /><Bar dataKey="converted" fill="#10b981" radius={[4, 4, 0, 0]} name="Converted" /></BarChart>)}</ResponsiveContainer></div>
              <div className="bg-white rounded-xl border border-gray-200 p-5"><h3 className="text-sm font-bold text-gray-700 mb-4">Lead Status</h3>{pieData.length > 0 ? (<ResponsiveContainer width="100%" height={250}><PieChart><Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>{pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer>) : (<div className="flex items-center justify-center h-[250px] text-sm text-gray-400">No data</div>)}</div>
            </div>
            {dailyData.length > 1 && (<div className="bg-white rounded-xl border border-gray-200 p-5"><h3 className="text-sm font-bold text-gray-700 mb-4">Daily Call Trend</h3><ResponsiveContainer width="100%" height={200}><LineChart data={dailyData}><CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" /><XAxis dataKey="dateLabel" tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 11 }} /><Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e5e7eb', fontSize: 12 }} /><Line type="monotone" dataKey="calls" stroke="#f97316" strokeWidth={2.5} dot={{ r: 4 }} name="Calls" /><Line type="monotone" dataKey="connected" stroke="#06b6d4" strokeWidth={2} dot={{ r: 3 }} name="Connected" /><Line type="monotone" dataKey="converted" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} name="Converted" /><Legend /></LineChart></ResponsiveContainer></div>)}
            {totalCalls === 0 && <div className="text-center py-12 text-sm text-gray-400">No call data for this period</div>}
          </>)}
        </div>
      </motion.div>
    </>
  )
}
