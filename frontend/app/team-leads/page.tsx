"use client"

import React, { useEffect, useMemo, useState, useCallback } from 'react'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Progress } from '@/components/ui/progress'
import { Modal } from '@/components/ui/modal'
import { ToastContainer, useToast } from '@/components/ui/toast'
import {
  ArrowLeft, Calendar, CreditCard, DollarSign, Mail, Pencil, Phone, Plus,
  Search, ShoppingCart, Target, Trash2, TrendingDown, TrendingUp,
  Trophy, UserCheck, Users, X, TrendingUp as TrendUp, Star,
  BookOpen, Activity, ChevronRight, RefreshCw, Download, FileSpreadsheet,
  BarChart3, Sparkles,
} from 'lucide-react'
import { TL_PROFILE } from '@/data/team-lead-data'
import { useProfile } from '@/lib/use-profile'
import { authFetch, getAuthRole, getAuthUserId } from '@/lib/auth'
import { isLeadGenAccount } from '@/lib/lead-gen'
import { saveProfile } from '@/lib/profile-store'
import { formatCurrency, cn } from '@/lib/utils'
import { AdyapanLoader } from '@/components/ui/adyapan-loader'
import { TeamCallReportDashboard, MemberCallAnalytics } from '@/components/admin/call-report-dashboard'
import { MemberCallAnalyticsV2 } from '@/components/admin/member-call-analytics'
import { SalesRecordsPanel } from '@/components/sales/sales-records-panel'

const NON_SALES_ROLES = ['TECH', 'TECH_LEAD', 'HR', 'OPERATIONAL_HEAD']

type MemberStatus = 'active' | 'inactive'

type TeamMember = {
  id: string
  name: string
  email: string
  phone: string
  avatar: string
  role: string
  dbRole: string
  status: MemberStatus
  joinedAt: Date
  joiningDateRaw?: string
  targetSales: number
  employeeId: string
  designation: string
  specialization: string
  employmentType: string
  performance: {
    revenue: number
    pendingAmount: number
    salesCount: number
    conversionRate: number
    leadsTotal: number
    leadsConverted: number
    studentsAdded: number
  }
}

type TeamMemberRaw = {
  id: string
  name: string
  email: string
  mobile: string
  employeeId?: string
  designation?: string
  specialization?: string
  joiningDate?: string
  isActive: boolean
  role?: string
  revenue?: number
  pendingAmount?: number
  salesCount?: number
  studentsAdded?: number
  leadsTotal?: number
  leadsConverted?: number
  conversionRate?: number
}

// ─── Lead status config ──────────────────────────────────────────────────────
const LEAD_STATUS_CONFIG: Record<string, { label: string; color: string; dot: string }> = {
  NEW:            { label: 'New',          color: 'bg-blue-100 text-blue-700',    dot: 'bg-blue-500' },
  CONNECTED:      { label: 'Connected',    color: 'bg-teal-100 text-teal-700',    dot: 'bg-teal-500' },
  INTERESTED:     { label: 'Interested',   color: 'bg-purple-100 text-purple-700', dot: 'bg-purple-500' },
  DEMO_SCHEDULED: { label: 'Demo',         color: 'bg-cyan-100 text-cyan-700',    dot: 'bg-cyan-500' },
  CONVERTED:      { label: 'Converted ✓', color: 'bg-green-100 text-green-700',  dot: 'bg-green-500' },
  LOST:           { label: 'Lost',         color: 'bg-gray-100 text-gray-500',    dot: 'bg-gray-400' },
}

// ─── 360° Member Profile Panel ──────────────────────────────────────────────
function MemberProfile360({ member, onClose, initialTab }: { member: TeamMember; onClose: () => void; initialTab?: 'overview' | 'leads' | 'history' }) {
  const initials = member.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
  const isNonSales = NON_SALES_ROLES.includes(member.dbRole)
  const [activeTab, setActiveTab] = useState<'overview' | 'leads' | 'history'>(initialTab || 'overview')
  const [leads, setLeads] = useState<any[]>([])
  const [leadStats, setLeadStats] = useState({ total: 0, connected: 0, interested: 0, demoScheduled: 0, converted: 0, lost: 0 })
  const [leadsLoading, setLeadsLoading] = useState(false)
  const [leadsError, setLeadsError] = useState('')
  const [leadSearch, setLeadSearch] = useState('')
  const [leadFilter, setLeadFilter] = useState('all')
  const [histIdx, setHistIdx] = useState(0)
  const [updatingLeadId, setUpdatingLeadId] = useState<string | null>(null)

  async function fetchLeads() {
    setLeadsLoading(true); setLeadsError('')
    try {
      const res = await authFetch(`/team-leader/members/${member.id}/leads`)
      const data = await res.json()
      if (data.success) { setLeads(data.leads || []); setLeadStats(data.stats || leadStats) }
      else setLeadsError(data.message || 'Failed to load leads')
    } catch { setLeadsError('Failed to load leads') }
    finally { setLeadsLoading(false) }
  }

  // Fetch leads immediately on mount so header stats show without clicking tab
  useEffect(() => { fetchLeads() }, [])

  // Fetch performance data if not provided (e.g. for team leaders)
  const [perfData, setPerfData] = useState(member.performance)
  useEffect(() => {
    if (member.performance.revenue > 0 || member.performance.salesCount > 0 || member.performance.leadsTotal > 0) return
    async function fetchPerf() {
      try {
        const res = await authFetch(`/admin/employee-analytics/${member.id}?period=30d`)
        const data = await res.json()
        if (data.success && data.summary) {
          setPerfData({
            revenue: data.summary.revenue || 0,
            pendingAmount: data.summary.pendingAmount || 0,
            salesCount: data.summary.totalSales || 0,
            conversionRate: data.summary.conversionRate || 0,
            leadsTotal: data.summary.totalCalls || 0,
            leadsConverted: data.summary.totalEnrollments || 0,
            studentsAdded: data.summary.totalStudents || 0,
          })
        }
      } catch { /* ignore */ }
    }
    fetchPerf()
  }, [member.id])

  async function updateLeadStatus(leadId: string, status: string) {
    const prev = leads.find(l => l.id === leadId)?.status
    setLeads(p => p.map(l => l.id === leadId ? { ...l, status } : l))
    setUpdatingLeadId(leadId)
    try {
      const res = await authFetch(`/team-leader/members/${member.id}/leads/${leadId}`, {
        method: 'PATCH', body: JSON.stringify({ status }),
      })
      const data = await res.json()
      if (!data.success) setLeads(p => p.map(l => l.id === leadId ? { ...l, status: prev } : l))
      else {
        setLeadStats(s => {
          const n = { ...s }
          if (prev === 'CONNECTED') n.connected = Math.max(0, n.connected - 1)
          if (prev === 'INTERESTED') n.interested = Math.max(0, n.interested - 1)
          if (prev === 'DEMO_SCHEDULED') n.demoScheduled = Math.max(0, n.demoScheduled - 1)
          if (prev === 'CONVERTED') n.converted = Math.max(0, n.converted - 1)
          if (status === 'CONNECTED') n.connected += 1
          if (status === 'INTERESTED') n.interested += 1
          if (status === 'DEMO_SCHEDULED') n.demoScheduled += 1
          if (status === 'CONVERTED') n.converted += 1
          return n
        })
      }
    } catch { setLeads(p => p.map(l => l.id === leadId ? { ...l, status: prev } : l)) }
    finally { setUpdatingLeadId(null) }
  }

  const filteredLeads = leads.filter(l =>
    (!leadSearch || l.name?.toLowerCase().includes(leadSearch.toLowerCase()) || l.mobile?.includes(leadSearch)) &&
    (leadFilter === 'all' || l.status === leadFilter)
  )

  const salesStats = [
    { label: 'Revenue', value: formatCurrency(perfData.revenue), icon: DollarSign, color: 'text-orange-500', bg: 'bg-orange-50' },
    { label: 'Pending', value: formatCurrency(perfData.pendingAmount), icon: CreditCard, color: 'text-purple-500', bg: 'bg-purple-50' },
    { label: 'Sales', value: perfData.salesCount, icon: ShoppingCart, color: 'text-emerald-500', bg: 'bg-emerald-50' },
    { label: 'Students', value: perfData.studentsAdded, icon: Users, color: 'text-blue-500', bg: 'bg-blue-50' },
    { label: 'Leads', value: perfData.leadsTotal, icon: Target, color: 'text-indigo-500', bg: 'bg-indigo-50' },
    { label: 'Converted', value: perfData.leadsConverted, icon: UserCheck, color: 'text-teal-500', bg: 'bg-teal-50' },
  ]

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.22 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg max-h-[90vh] bg-white shadow-2xl flex flex-col overflow-hidden rounded-2xl border border-gray-200">
      {/* Header */}
      <div className="bg-gradient-to-br from-orange-500 to-orange-600 px-6 py-5 text-white flex-shrink-0 rounded-t-2xl">
        <div className="flex items-start justify-between mb-3">
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/20 transition-colors"><X className="w-5 h-5" /></button>
          <Badge className={cn('border-0 text-xs', member.status === 'active' ? 'bg-emerald-400/30 text-white' : 'bg-red-400/30 text-white')}>
            {member.status === 'active' ? 'Active' : 'Inactive'}
          </Badge>
        </div>
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center text-xl font-bold text-white border-2 border-white/30 flex-shrink-0">{initials}</div>
          <div className="min-w-0">
            <h2 className="text-lg font-bold truncate">{member.name}</h2>
            <p className="text-orange-100 text-sm">{member.designation || member.role || 'Sales Executive'}</p>
            {member.employeeId && <p className="text-orange-200 text-xs mt-0.5">ID: {member.employeeId}</p>}
          </div>
        </div>
        {!isNonSales && (
          <div className="grid grid-cols-4 gap-2 mt-4">
            {[
              { label: 'Leads', value: leadStats.total || perfData.leadsTotal },
              { label: 'Connected', value: leadStats.connected },
              { label: 'Interested', value: leadStats.interested },
              { label: 'Converted', value: leadStats.converted || perfData.leadsConverted },
            ].map(s => (
              <div key={s.label} className="bg-white/15 rounded-xl p-2 text-center">
                <p className="text-lg font-bold leading-none">{s.value}</p>
                <p className="text-[10px] text-orange-200 mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Tabs */}
      {(!isNonSales || member.dbRole === 'HR') && (
        <div className="flex border-b border-gray-100 bg-white flex-shrink-0">
          {(member.dbRole === 'HR' ? ['overview', 'history'] as const : ['overview', 'leads', 'history'] as const).map(tab => (
            <button key={tab} onClick={() => { setActiveTab(tab as any); if ((tab === 'leads' || tab === 'history') && leads.length === 0 && !leadsLoading) fetchLeads() }}
              className={cn('flex-1 py-3 text-sm font-semibold transition-colors border-b-2',
                activeTab === tab ? 'border-orange-500 text-orange-600' : 'border-transparent text-gray-500 hover:text-gray-800')}>
              {tab === 'overview' ? 'Overview' : tab === 'leads' ? `Leads${leadStats.total ? ` (${leadStats.total})` : ''}` : 'History'}
            </button>
          ))}
        </div>
      )}

      {/* Body */}
      <div className="flex-1 overflow-y-auto">
        {/* ── OVERVIEW ── */}
        {(activeTab === 'overview' || (isNonSales && activeTab !== 'history')) && (
          <div className="p-5 space-y-4">
            <div className="bg-gray-50 rounded-2xl p-4 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-3">Contact</h3>
              <div className="flex items-center gap-3 text-sm text-gray-700"><Mail className="w-4 h-4 text-gray-400 flex-shrink-0" /><span className="truncate">{member.email}</span></div>
              <div className="flex items-center gap-3 text-sm text-gray-700"><Phone className="w-4 h-4 text-gray-400 flex-shrink-0" /><span>{member.phone || '—'}</span></div>
              <div className="flex items-center gap-3 text-sm text-gray-700"><Calendar className="w-4 h-4 text-gray-400 flex-shrink-0" /><span>Joined {member.joinedAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span></div>
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-3">{isNonSales ? 'Work Info' : 'Performance'}</h3>
              {isNonSales ? (
                <div className="space-y-3">
                  <div className="bg-blue-50 rounded-xl p-4"><p className="text-xs font-semibold text-blue-500 uppercase tracking-wide mb-1">Department</p><p className="text-sm font-bold text-blue-800">{member.dbRole === 'HR' ? 'HR' : 'Technology'}</p></div>
                  <div className="bg-indigo-50 rounded-xl p-4"><p className="text-xs font-semibold text-indigo-500 uppercase tracking-wide mb-1">Role</p><p className="text-sm font-bold text-indigo-800">{member.designation || member.role || '—'}</p></div>
                  <div className="bg-purple-50 rounded-xl p-4"><p className="text-xs font-semibold text-purple-500 uppercase tracking-wide mb-1">Employment Type</p><p className="text-sm font-bold text-purple-800">{member.employmentType || 'Full Time'}</p></div>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-3">
                  {salesStats.map(s => (
                    <div key={s.label} className={cn('rounded-xl p-3 text-center', s.bg)}>
                      <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center mx-auto mb-1.5', s.bg)}><s.icon className={cn('w-4 h-4', s.color)} /></div>
                      <p className="text-lg font-bold text-gray-900 leading-none">{s.value}</p>
                      <p className="text-[10px] text-gray-500 mt-0.5 font-medium">{s.label}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {!isNonSales && (
              <div className="bg-gray-50 rounded-2xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400">Conversion Rate</h3>
                  <span className="text-lg font-bold text-gray-900">{member.performance.conversionRate}%</span>
                </div>
                <Progress value={member.performance.conversionRate} className="h-2" />
                <p className="text-xs text-gray-500 mt-1.5">{member.performance.leadsConverted} converted out of {member.performance.leadsTotal} leads</p>
              </div>
            )}
            {!isNonSales && member.specialization && (
              <div className="bg-blue-50 rounded-2xl p-4"><h3 className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-2">Specialization</h3><p className="text-sm font-semibold text-blue-700">{member.specialization}</p></div>
            )}
            {!isNonSales && (
              <button onClick={() => { setActiveTab('leads'); if (leads.length === 0 && !leadsLoading) fetchLeads() }}
                className="w-full bg-orange-500 hover:bg-orange-600 text-white rounded-2xl py-3 font-semibold text-sm flex items-center justify-center gap-2 transition-colors">
                <Target className="w-4 h-4" /> View Call Logs &amp; Leads
              </button>
            )}
          </div>
        )}

        {/* ── LEADS TAB ── */}
        {activeTab === 'leads' && !isNonSales && (
          <div className="flex flex-col">
            <div className="grid grid-cols-5 gap-px bg-gray-100 border-b border-gray-100">
              {[
                { label: 'Total', value: leadStats.total, color: 'text-gray-700' },
                { label: 'Connected', value: leadStats.connected, color: 'text-teal-600' },
                { label: 'Interested', value: leadStats.interested, color: 'text-purple-600' },
                { label: 'Demo', value: leadStats.demoScheduled, color: 'text-cyan-600' },
                { label: 'Converted', value: leadStats.converted, color: 'text-green-600' },
              ].map(s => (
                <div key={s.label} className="bg-white py-3 text-center">
                  <p className={cn('text-base font-bold', s.color)}>{s.value}</p>
                  <p className="text-[10px] text-gray-400 mt-0.5">{s.label}</p>
                </div>
              ))}
            </div>
            <div className="p-3 border-b border-gray-100 space-y-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                <input value={leadSearch} onChange={e => setLeadSearch(e.target.value)} placeholder="Search name or phone..."
                  className="w-full pl-8 pr-3 py-2 text-xs border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400 bg-gray-50" />
              </div>
              <div className="flex gap-1.5 overflow-x-auto scrollbar-hide">
                {['all','NEW','CONNECTED','INTERESTED','DEMO_SCHEDULED','CONVERTED','LOST'].map(s => (
                  <button key={s} onClick={() => setLeadFilter(s)}
                    className={cn('px-2.5 py-1 rounded-lg text-[10px] font-semibold whitespace-nowrap flex-shrink-0 transition-colors',
                      leadFilter === s ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200')}>
                    {s === 'all' ? 'All' : (LEAD_STATUS_CONFIG[s]?.label || s)}
                  </button>
                ))}
              </div>
            </div>
            {leadsLoading && <div className="flex items-center justify-center py-12"><AdyapanLoader message="Loading leads" size="sm" /></div>}
            {!leadsLoading && leadsError && <div className="p-4 text-sm text-red-500 text-center">{leadsError}<button onClick={fetchLeads} className="block mx-auto mt-2 text-orange-500 text-xs underline">Retry</button></div>}
            {!leadsLoading && !leadsError && filteredLeads.length === 0 && <div className="flex flex-col items-center py-12 text-gray-400"><Target className="w-10 h-10 mb-2 opacity-30" /><p className="text-sm">No leads found</p></div>}
            {!leadsLoading && !leadsError && filteredLeads.map(lead => {
              const cfg = LEAD_STATUS_CONFIG[lead.status] || LEAD_STATUS_CONFIG.NEW
              return (
                <div key={lead.id} className="px-4 py-3 border-b border-gray-50 hover:bg-gray-50 transition-colors">
                  <div className="flex items-start gap-3">
                    <span className={cn('w-2 h-2 rounded-full block mt-2 flex-shrink-0', cfg.dot)} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-gray-900 truncate">{lead.name}</p>
                        <Badge className={cn('text-[9px] border-0 flex-shrink-0', cfg.color)}>{cfg.label}</Badge>
                      </div>
                      <div className="flex items-center gap-3 mt-0.5">
                        <span className="text-xs text-gray-500 flex items-center gap-1"><Phone className="w-3 h-3" />{lead.mobile || '—'}</span>
                        {lead.courseInterested && <span className="text-[10px] text-indigo-500 font-medium truncate">{lead.courseInterested.name}</span>}
                      </div>
                      <p className="text-[10px] text-gray-400 mt-0.5">{lead.updatedAt ? new Date(lead.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''}</p>
                    </div>
                    <div className="flex-shrink-0">
                      {updatingLeadId === lead.id
                        ? <div className="w-4 h-4 border-2 border-orange-400 border-t-transparent rounded-full animate-spin" />
                        : <select value={lead.status} onChange={e => updateLeadStatus(lead.id, e.target.value)}
                            className="text-[10px] border border-gray-200 rounded-lg px-1.5 py-1 bg-white text-gray-700 cursor-pointer focus:outline-none focus:ring-1 focus:ring-orange-400">
                            <option value="NEW">New</option>
                            <option value="CONNECTED">Connected</option>
                            <option value="INTERESTED">Interested</option>
                            <option value="DEMO_SCHEDULED">Demo</option>
                            <option value="CONVERTED">✓ Sale</option>
                            <option value="LOST">Lost</option>
                          </select>
                      }
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* ── HISTORY TAB ── */}
        {activeTab === 'history' && (!isNonSales || member.dbRole === 'HR') && (() => {
          if (leadsLoading) return <div className="flex items-center justify-center py-12"><AdyapanLoader message="Loading leads" size="sm" /></div>
          if (leads.length === 0) return <div className="flex flex-col items-center py-12 text-gray-400"><Target className="w-8 h-8 mb-2 opacity-30" /><p className="text-sm">No call history available</p></div>

          const dayMap: Record<string, { dials: number; talkTimeSeconds: number; leads: any[]; dateObj: Date }> = {}
          leads.forEach((l: any) => {
            const d = new Date(l.createdAt)
            const key = d.toISOString().slice(0, 10)
            if (!dayMap[key]) dayMap[key] = { dials: 0, talkTimeSeconds: 0, leads: [], dateObj: d }
            dayMap[key].dials += 1
            dayMap[key].talkTimeSeconds += (l.callDuration || 0)
            dayMap[key].leads.push(l)
          })
          const sortedDays = Object.keys(dayMap).sort((a, b) => b.localeCompare(a))
          const curKey = sortedDays[histIdx]
          const day = dayMap[curKey]
          const isToday = curKey === new Date().toISOString().slice(0, 10)
          const dayLabel = isToday ? 'Today' : day.dateObj.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

          return (
            <div className="flex flex-col overflow-hidden flex-1">
              {/* Refresh bar */}
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-100 bg-gray-50 flex-shrink-0">
                <p className="text-xs text-gray-400">
                  Updated {new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                </p>
                <div className="flex items-center gap-3">
                  <ExportMemberCallsButton memberId={member.id} memberName={member.name} />
                  <button onClick={() => fetchLeads()} disabled={leadsLoading}
                    className="flex items-center gap-1.5 text-xs text-orange-500 hover:text-orange-600 font-medium disabled:opacity-50">
                    <RefreshCw className={cn('w-3.5 h-3.5', leadsLoading && 'animate-spin')} />Refresh
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100 flex-shrink-0">
                <button onClick={() => setHistIdx(i => Math.min(i + 1, sortedDays.length - 1))} disabled={histIdx >= sortedDays.length - 1}
                  className="flex items-center gap-1 text-sm font-bold text-orange-500 disabled:text-gray-300">◀ Prev</button>
                <span className="text-base font-bold text-gray-900">{dayLabel}</span>
                <button onClick={() => setHistIdx(i => Math.max(i - 1, 0))} disabled={histIdx === 0}
                  className="flex items-center gap-1 text-sm font-bold text-orange-500 disabled:text-gray-300">Next ▶</button>
              </div>
              <div className="px-5 py-4 flex-shrink-0">
                <div className="grid grid-cols-2 gap-3 mb-2">
                  <div className="bg-gray-50 rounded-xl p-3 text-center">
                    <p className="text-2xl font-bold text-gray-900">{day.dials}</p>
                    <p className="text-xs text-gray-400 mt-0.5">Calls</p>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-3 text-center">
                    <p className="text-2xl font-bold text-teal-600">
                      {day.talkTimeSeconds >= 3600
                        ? `${Math.floor(day.talkTimeSeconds / 3600)}h ${Math.floor((day.talkTimeSeconds % 3600) / 60)}m ${day.talkTimeSeconds % 60}s`
                        : `${Math.floor(day.talkTimeSeconds / 60)}m ${day.talkTimeSeconds % 60}s`}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">Talk Time</p>
                  </div>
                </div>
                <p className="text-xs text-gray-400 text-center">Ø Avg/call: {day.dials > 0 ? Math.round(day.talkTimeSeconds / day.dials) : 0}s</p>
              </div>
              <div className="border-t border-gray-100 flex-shrink-0 px-4 pt-3 pb-1">
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Call Records · {dayLabel}</p>
              </div>
              <div className="overflow-y-auto flex-1">
                {day.leads.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map((lead: any) => {
                  const cfg = LEAD_STATUS_CONFIG[lead.status] || LEAD_STATUS_CONFIG.NEW
                  const t = new Date(lead.createdAt)
                  const dur = lead.callDuration || 0
                  const durLabel = dur > 0 ? (dur >= 60 ? `${Math.floor(dur / 60)}m ${dur % 60}s` : `${dur}s`) : ''
                  return (
                    <div key={lead.id + lead.createdAt} className="mx-4 mb-2 bg-white border border-gray-100 rounded-2xl p-3 shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-gray-900 truncate">{lead.name || 'Manual Dial'}</p>
                          <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-1">
                            <Phone className="w-3 h-3 flex-shrink-0" />{lead.mobile || '—'}
                            {durLabel && <><span className="text-gray-300">·</span><span className="text-teal-600 font-medium">{durLabel}</span></>}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1 flex-shrink-0">
                          <p className="text-xs text-gray-400">{t.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}</p>
                          <Badge className={cn('text-[9px] border-0', cfg.color)}>{cfg.label}</Badge>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })()}
      </div>
      </div>
    </motion.div>
  )
}

// ─── Team Members Slide-in Panel ─────────────────────────────────────────────
function TeamMembersPanel({
  leader,
  onClose,
}: {
  leader: { id: string; name: string; teamName: string }
  onClose: () => void
}) {
  const [members, setMembers] = useState<TeamMember[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<TeamMember | null>(null)
  const [selectedTab, setSelectedTab] = useState<'overview' | 'leads' | 'history'>('overview')
  const [search, setSearch] = useState('')

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const res = await authFetch(`/admin/team-leaders/${leader.id}/members`)
        const data = await res.json()
        if (!res.ok || !data.success) throw new Error(data.message || 'Failed to load members')
        if (!cancelled) {
          setMembers((data.teamMembers as TeamMemberRaw[]).map(m => ({
            id: m.id,
            name: m.name,
            email: m.email,
            phone: m.mobile || '',
            avatar: '',
            role: m.designation || 'Sales Executive',
            dbRole: m.role || 'SALES_MEMBER',
            status: m.isActive ? 'active' : 'inactive',
            joinedAt: m.joiningDate ? new Date(m.joiningDate) : new Date(),
            targetSales: 10,
            employeeId: m.employeeId || '',
            designation: m.designation || '',
            specialization: m.specialization || '',
            employmentType: (m as any).employmentType || 'Full Time',
            performance: {
              revenue: Number(m.revenue || 0),
              pendingAmount: Number(m.pendingAmount || 0),
              salesCount: Number(m.salesCount || 0),
              conversionRate: Number(m.conversionRate || 0),
              leadsTotal: Number(m.leadsTotal || 0),
              leadsConverted: Number(m.leadsConverted || 0),
              studentsAdded: Number(m.studentsAdded || 0),
            },
          })))
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [leader.id])

  const filtered = members.filter(m =>
    m.name.toLowerCase().includes(search.toLowerCase()) ||
    m.email.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm"
        onClick={onClose}
      />
      <motion.div
        initial={{ opacity: 0, x: 60 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: 60 }}
        transition={{ duration: 0.25 }}
        className="fixed inset-y-0 right-0 z-40 w-full max-w-md bg-white shadow-2xl flex flex-col border-l border-gray-200"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-900">{leader.name}</h2>
            <p className="text-xs text-gray-500">{leader.teamName} · {members.length} members</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 transition-colors text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search */}
        <div className="px-5 py-3 border-b border-gray-100">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search members..."
              className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400 bg-gray-50"
            />
          </div>
        </div>

        {/* Members List */}
        <div className="flex-1 overflow-y-auto">
          {loading && (
            <div className="flex items-center justify-center py-16">
              <AdyapanLoader message="Loading team leaders" size="sm" />
            </div>
          )}
          {!loading && error && (
            <div className="px-5 py-4 text-sm text-red-500">{error}</div>
          )}
          {!loading && !error && filtered.length === 0 && (
            <div className="flex flex-col items-center py-16 text-gray-400">
              <Users className="w-10 h-10 mb-3 opacity-40" />
              <p className="text-sm font-medium">No members found</p>
            </div>
          )}
          {!loading && !error && filtered.map((member, idx) => {
            const initials = member.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
            return (
              <motion.div
                key={member.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
                className="px-5 py-4 border-b border-gray-50 hover:bg-orange-50/40 cursor-pointer transition-colors"
                onClick={() => setSelected(member)}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center text-sm font-bold text-orange-700 flex-shrink-0">
                    {initials}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-sm text-gray-900 truncate">{member.name}</p>
                      <Badge variant={member.status === 'active' ? 'success' : 'secondary'} className="text-[10px] ml-2 flex-shrink-0">
                        {member.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-gray-500 truncate">{member.email}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-300 flex-shrink-0" />
                </div>
                {/* Mini stats */}
                {['TECH','TECH_LEAD','HR'].includes(member.dbRole) ? (
                  <div className="mt-2 pl-[52px]">
                    <p className="text-xs text-blue-600 font-medium truncate">{member.specialization || member.designation || '—'}</p>
                  </div>
                ) : (
                <div className="mt-2 ml-13 grid grid-cols-3 gap-2 pl-[52px]">
                  <div className="text-center">
                    <p className="text-xs font-bold text-gray-900">{formatCurrency(member.performance.revenue)}</p>
                    <p className="text-[10px] text-gray-400">Revenue</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-bold text-gray-900">{member.performance.salesCount}</p>
                    <p className="text-[10px] text-gray-400">Sales</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-bold text-gray-900">{member.performance.conversionRate}%</p>
                    <p className="text-[10px] text-gray-400">Conv.</p>
                  </div>
                </div>
                )}
              </motion.div>
            )
          })}
        </div>
      </motion.div>

      {/* 360° Profile Drawer */}
      <AnimatePresence>
        {selected && (
          <MemberProfile360 member={selected} onClose={() => setSelected(null)} initialTab={selectedTab} />
        )}
      </AnimatePresence>
    </>
  )
}

type TeamLeaderStatus = 'Active' | 'Inactive'

type TeamLeader = {
  id: string
  name: string
  email: string
  phone: string
  employeeId: string
  designation: string
  specialization: string
  teamName: string
  teamId: string
  memberCount: number
  activeMemberCount: number
  managerId: string | null
  managerName: string | null
  status: TeamLeaderStatus
  joinedAt: Date
  joiningDateRaw?: string
}

const emptyMemberForm = {
  name: '',
  email: '',
  phone: '',
  password: '',
  role: 'Sales Executive',
  targetSales: '10',
  status: 'active' as MemberStatus,
}

const emptyLeaderForm = {
  name: '',
  email: '',
  phone: '',
  employeeId: '',
  password: '',
  designation: 'Sales',
  specialization: 'Sales',
  joiningDate: '',
  teamName: '',
  status: 'Active' as TeamLeaderStatus,
}

function Spark({ data, color }: { data: { m: string; v: number }[]; color: string }) {
  const W = 180
  const H = 44
  const vals = data.map(d => d.v)
  if (vals.length === 0) return <svg viewBox={`0 0 ${W} ${H}`} className="h-11 w-full" />
  const min = Math.min(...vals)
  const max = Math.max(...vals)
  const r = max - min || 1
  const pts = vals.map((v, i) => ({ x: vals.length > 1 ? (i / (vals.length - 1)) * W : W / 2, y: H - ((v - min) / r) * H * 0.8 - H * 0.1 }))
  const path = pts.reduce((a, p, i) => i === 0 ? `M${p.x},${p.y}` : `${a} C${(pts[i - 1].x + p.x) / 2},${pts[i - 1].y} ${(pts[i - 1].x + p.x) / 2},${p.y} ${p.x},${p.y}`, '')
  const area = path ? `${path} L${W},${H} L0,${H} Z` : ''

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-11 w-full">
      <defs>
        <linearGradient id={`s-${color.slice(1)}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#s-${color.slice(1)})`} />
      <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
      {pts.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="2.5" fill={color} stroke="white" strokeWidth="1" />)}
    </svg>
  )
}

function FormField({
  label,
  value,
  onChange,
  type = 'text',
}: {
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
}) {
  return (
    <div>
      <label className="mb-1 block text-sm font-semibold text-gray-700">{label}</label>
      <Input type={type} value={value} onChange={event => onChange(event.target.value)} />
    </div>
  )
}

// ─── Team Members View (full page, shown when a leader card is clicked) ───────
function TeamMembersView({
  leader,
  onBack,
  canEdit,
  targets,
  onSetTarget,
  onToast,
  onMemberDeleted,
}: {
  leader: { id: string; name: string; teamName: string }
  onBack: () => void
  canEdit?: boolean
  targets?: Record<string, number>
  onSetTarget?: (user: { id: string; name: string; role: string }) => void
  onToast?: (toast: { title: string; description?: string; type?: 'success' | 'error' | 'info' }) => void
  onMemberDeleted?: () => void
}) {
  const [members, setMembers] = useState<TeamMember[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<TeamMember | null>(null)
  const [selectedTab, setSelectedTab] = useState<'overview' | 'leads' | 'history'>('overview')
  const [search, setSearch] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<TeamMember | null>(null)
  const [deletingMember, setDeletingMember] = useState(false)
  const [editTarget, setEditTarget] = useState<TeamMember | null>(null)
  const [savingMember, setSavingMember] = useState(false)
  const [memberForm, setMemberForm] = useState({
    name: '',
    email: '',
    phone: '',
    employeeId: '',
    designation: '',
    specialization: '',
    joiningDate: '',
    status: 'active' as MemberStatus,
  })

  function openEditMember(member: TeamMember) {
    setEditTarget(member)
    setMemberForm({
      name: member.name,
      email: member.email,
      phone: member.phone || '',
      employeeId: member.employeeId || '',
      designation: member.designation || '',
      specialization: member.specialization || '',
      joiningDate: member.joiningDateRaw || '',
      status: member.status,
    })
  }

  async function handleSaveMember() {
    if (!editTarget || !memberForm.name.trim()) {
      onToast?.({ title: 'Missing details', description: 'Member name is required.', type: 'error' })
      return
    }
    setSavingMember(true)
    try {
      const response = await authFetch(`/admin/team-leaders/${leader.id}/members/${editTarget.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: memberForm.name.trim(),
          email: memberForm.email.trim().toLowerCase(),
          mobile: memberForm.phone.trim(),
          employeeId: memberForm.employeeId.trim() || null,
          designation: memberForm.designation.trim() || null,
          specialization: memberForm.specialization.trim() || null,
          joiningDate: memberForm.joiningDate || '',
          isActive: memberForm.status === 'active',
        }),
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.message || 'Unable to update team member.')

      const updated = data.teamMember
      setMembers(prev => prev.map(m => m.id === editTarget.id ? {
        ...m,
        name: updated.name,
        email: updated.email,
        phone: updated.mobile || '',
        employeeId: updated.employeeId || '',
        designation: updated.designation || '',
        role: updated.designation || 'Sales Executive',
        specialization: updated.specialization || '',
        status: updated.isActive ? 'active' : 'inactive',
        joiningDateRaw: updated.joiningDate ? String(updated.joiningDate).slice(0, 10) : '',
        joinedAt: updated.joiningDate ? new Date(updated.joiningDate) : m.joinedAt,
      } : m))
      onToast?.({
        title: 'Team Member Updated',
        description: `${updated.name} updated successfully.`,
        type: 'success',
      })
      setEditTarget(null)
      onMemberDeleted?.()
    } catch (err) {
      onToast?.({
        title: 'Unable to update',
        description: err instanceof Error ? err.message : 'Please try again.',
        type: 'error',
      })
    } finally {
      setSavingMember(false)
    }
  }

  async function handleDeleteMember() {
    if (!deleteTarget) return
    setDeletingMember(true)
    try {
      const response = await authFetch(`/admin/team-leaders/${leader.id}/members/${deleteTarget.id}`, {
        method: 'DELETE',
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.message || 'Unable to delete team member.')

      setMembers(prev => prev.filter(m => m.id !== deleteTarget.id))
      if (selected?.id === deleteTarget.id) setSelected(null)
      onToast?.({
        title: 'Team Member Removed',
        description: `${deleteTarget.name} removed. Past payments & sales history preserved.`,
        type: 'info',
      })
      setDeleteTarget(null)
      onMemberDeleted?.()
    } catch (err) {
      onToast?.({
        title: 'Unable to delete',
        description: err instanceof Error ? err.message : 'Please try again.',
        type: 'error',
      })
    } finally {
      setDeletingMember(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const res = await authFetch(`/admin/team-leaders/${leader.id}/members`)
        const data = await res.json()
        if (!res.ok || !data.success) throw new Error(data.message || 'Failed to load members')
        if (!cancelled) {
          const dbMembers = (data.teamMembers as TeamMemberRaw[]).map(m => ({
            id: m.id,
            name: m.name,
            email: m.email,
            phone: m.mobile || '',
            avatar: '',
            role: m.designation || 'Sales Executive',
            dbRole: m.role || 'SALES_MEMBER',
            status: (m.isActive ? 'active' : 'inactive') as 'active' | 'inactive',
            joinedAt: m.joiningDate ? new Date(m.joiningDate) : new Date(),
            joiningDateRaw: m.joiningDate ? String(m.joiningDate).slice(0, 10) : '',
            targetSales: 10,
            employeeId: m.employeeId || '',
            designation: m.designation || '',
            specialization: m.specialization || '',
            employmentType: (m as any).employmentType || 'Full Time',
            performance: {
              revenue: Number(m.revenue || 0),
              pendingAmount: Number(m.pendingAmount || 0),
              salesCount: Number(m.salesCount || 0),
              conversionRate: Number(m.conversionRate || 0),
              leadsTotal: Number(m.leadsTotal || 0),
              leadsConverted: Number(m.leadsConverted || 0),
              studentsAdded: Number(m.studentsAdded || 0),
            },
          }))
          setMembers(dbMembers)
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [leader.id])

  const filtered = members.filter(m =>
    m.name.toLowerCase().includes(search.toLowerCase()) ||
    m.email.toLowerCase().includes(search.toLowerCase())
  )

  // Show member detail view (only for overview/leads, not history)
  if (selected && selectedTab !== 'history') {
    return (
      <div className="space-y-6">
        {/* Back to members */}
        <button onClick={() => setSelected(null)} className="flex items-center gap-2 text-sm text-gray-500 hover:text-orange-500 transition-colors">
          <ArrowLeft className="w-4 h-4" />
          Back to {leader.name}'s Team
        </button>

        {/* Member Detail Card */}
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-orange-500 to-orange-600 px-8 py-8 text-white">
            <div className="flex items-center gap-5">
              <div className="w-20 h-20 rounded-2xl bg-white/20 flex items-center justify-center text-3xl font-bold border-2 border-white/30">
                {selected.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
              </div>
              <div>
                <h2 className="text-2xl font-bold">{selected.name}</h2>
                <p className="text-orange-100 mt-1">{selected.designation || selected.role || 'Sales Executive'}</p>
                {selected.employeeId && <p className="text-orange-200 text-sm mt-0.5">Employee ID: {selected.employeeId}</p>}
                <Badge className={cn('mt-2 border-0 text-xs', selected.status === 'active' ? 'bg-emerald-400/30 text-white' : 'bg-red-400/30 text-white')}>
                  {selected.status === 'active' ? 'Active' : 'Inactive'}
                </Badge>
              </div>
            </div>
          </div>

          <div className="p-8 space-y-6">
            {/* Contact Info */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="flex items-center gap-3 bg-gray-50 dark:bg-gray-800 rounded-xl p-4">
                <Mail className="w-5 h-5 text-gray-400" />
                <div>
                  <p className="text-xs text-gray-400">Email</p>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{selected.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 bg-gray-50 dark:bg-gray-800 rounded-xl p-4">
                <Phone className="w-5 h-5 text-gray-400" />
                <div>
                  <p className="text-xs text-gray-400">Phone</p>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{selected.phone || '—'}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 bg-gray-50 dark:bg-gray-800 rounded-xl p-4">
                <Calendar className="w-5 h-5 text-gray-400" />
                <div>
                  <p className="text-xs text-gray-400">Joined</p>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{selected.joinedAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                </div>
              </div>
            </div>

            {/* Performance Stats */}
            <div>
              {['TECH','TECH_LEAD','HR'].includes(selected.dbRole) ? (
                <>
                <h3 className="text-sm font-bold uppercase tracking-widest text-gray-400 mb-4">Work Info</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-5">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-blue-500 mb-2">Department</h4>
                    <p className="text-sm font-semibold text-blue-800 dark:text-blue-300">{selected.dbRole === 'HR' ? 'HR' : 'Technology'}</p>
                  </div>
                  <div className="bg-indigo-50 dark:bg-indigo-900/20 rounded-xl p-5">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-indigo-500 mb-2">Role</h4>
                    <p className="text-sm font-semibold text-indigo-800 dark:text-indigo-300">{selected.designation || selected.role || '—'}</p>
                  </div>
                  <div className="bg-purple-50 dark:bg-purple-900/20 rounded-xl p-5">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-purple-500 mb-2">Employment Type</h4>
                    <p className="text-sm font-semibold text-purple-800 dark:text-purple-300">{selected.employmentType || 'Full Time'}</p>
                  </div>
                </div>
                </>
              ) : (selected.performance.revenue > 0 || selected.performance.salesCount > 0 || selected.performance.leadsTotal > 0) ? (
                <>
                <h3 className="text-sm font-bold uppercase tracking-widest text-gray-400 mb-4">Performance</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                {[
                  { label: 'Revenue', value: formatCurrency(selected.performance.revenue), icon: DollarSign, color: 'text-orange-500', bg: 'bg-orange-50' },
                  { label: 'Pending', value: formatCurrency(selected.performance.pendingAmount), icon: CreditCard, color: 'text-purple-500', bg: 'bg-purple-50' },
                  { label: 'Sales', value: selected.performance.salesCount, icon: ShoppingCart, color: 'text-emerald-500', bg: 'bg-emerald-50' },
                  { label: 'Students', value: selected.performance.studentsAdded, icon: Users, color: 'text-blue-500', bg: 'bg-blue-50' },
                  { label: 'Leads', value: selected.performance.leadsTotal, icon: Target, color: 'text-indigo-500', bg: 'bg-indigo-50' },
                  { label: 'Converted', value: selected.performance.leadsConverted, icon: UserCheck, color: 'text-teal-500', bg: 'bg-teal-50' },
                ].map(s => (
                  <div key={s.label} className={cn('rounded-xl p-4 text-center', s.bg)}>
                    <s.icon className={cn('w-5 h-5 mx-auto mb-2', s.color)} />
                    <p className="text-lg font-bold text-gray-900">{s.value}</p>
                    <p className="text-xs text-gray-500 mt-1">{s.label}</p>
                  </div>
                ))}
                </div>
                </>
              ) : null}
            </div>

            {/* Conversion Rate — only for sales members with data */}
            {!['TECH','TECH_LEAD','HR'].includes(selected.dbRole) && selected.performance.leadsTotal > 0 && (
            <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-gray-700 dark:text-gray-300">Conversion Rate</h3>
                <span className="text-2xl font-bold text-gray-900 dark:text-white">{selected.performance.conversionRate}%</span>
              </div>
              <Progress value={selected.performance.conversionRate} className="h-2.5" />
              <p className="text-xs text-gray-500 mt-2">{selected.performance.leadsConverted} converted out of {selected.performance.leadsTotal} leads</p>
            </div>
            )}

            {/* Specialization — only show for sales members */}
            {!['TECH','TECH_LEAD','HR'].includes(selected.dbRole) && selected.specialization && (
              <div className="bg-blue-50 dark:bg-blue-950/30 rounded-xl p-5">
                <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-2">Specialization</h3>
                <p className="text-sm font-semibold text-blue-700 dark:text-blue-400">{selected.specialization}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Back to leaders */}
      <button onClick={onBack} className="flex items-center gap-2 text-sm text-gray-500 hover:text-orange-500 transition-colors">
        <ArrowLeft className="w-4 h-4" />
        Back to Team Leaders
      </button>

      {/* Team header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{leader.name}'s Team</h1>
          <p className="mt-1 text-sm text-gray-500">
            {leader.teamName} · {members.filter(m => m.status === 'active').length} active member{members.filter(m => m.status === 'active').length === 1 ? '' : 's'}
            {members.filter(m => m.status !== 'active').length > 0 && (
              <span className="text-gray-400"> · {members.filter(m => m.status !== 'active').length} past</span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <ExportCallReportButton leaderId={leader.id} teamName={leader.teamName} />
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search members..." className="pl-10" />
          </div>
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-20">
          <AdyapanLoader message="Loading team leaders" />
        </div>
      )}

      {/* Error */}
      {!loading && error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-3 text-sm text-red-600">{error}</div>
      )}

      {/* Empty */}
      {!loading && !error && filtered.length === 0 && (
        <div className="flex flex-col items-center py-20 text-gray-400">
          <Users className="w-12 h-12 mb-3 opacity-40" />
          <p className="text-lg font-medium">No members found</p>
        </div>
      )}

      {/* Member Cards */}
      {!loading && !error && filtered.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filtered.map(member => {
            const initials = member.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
            const isNonSales = NON_SALES_ROLES.includes(member.dbRole)
            return (
              <div
                key={member.id}
                className={cn(
                  "rounded-2xl border p-5 transition-all duration-200 hover:shadow-md",
                  member.status === 'active'
                    ? "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 hover:border-orange-200"
                    : "bg-red-50/30 dark:bg-red-950/10 border-red-200 dark:border-red-900/40"
                )}
              >
                {/* Avatar & Status */}
                <div className="flex items-start justify-between mb-4">
                  <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center text-white text-sm font-bold shadow-md", member.status !== 'active' ? "bg-gradient-to-br from-gray-400 to-gray-500 shadow-gray-500/20" : isNonSales ? "bg-gradient-to-br from-blue-500 to-indigo-600 shadow-blue-500/20" : "bg-gradient-to-br from-orange-400 to-orange-600 shadow-orange-500/20")}>
                    {initials}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {member.status === 'active' ? (
                      <Badge variant="success" className="text-[10px]">active</Badge>
                    ) : (
                      <Badge className="border border-red-300 bg-red-100 text-[10px] font-bold uppercase text-red-600 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">Inactive</Badge>
                    )}
                    {canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditMember(member)}
                          className={cn(
                            "p-1.5 rounded-lg transition-colors",
                            member.status !== 'active'
                              ? "text-orange-600 bg-orange-50 hover:bg-orange-100"
                              : "text-gray-400 hover:text-orange-600 hover:bg-orange-50"
                          )}
                          title="Edit member"
                          aria-label={`Edit ${member.name}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(member)}
                          className={cn(
                            "p-1.5 rounded-lg transition-colors",
                            member.status !== 'active'
                              ? "text-red-500 bg-red-100/70 hover:bg-red-200/80 dark:bg-red-950/50 dark:hover:bg-red-900/60"
                              : "text-gray-300 hover:text-red-500 hover:bg-red-50"
                          )}
                          title={member.status !== 'active' ? 'Delete inactive member' : 'Delete member'}
                          aria-label={`Delete ${member.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Name & Role */}
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">{member.name}</h3>
                <p className="text-xs text-gray-500 mt-0.5">{member.designation || member.role}</p>

                {/* Non-sales: show designation/specialization */}
                {isNonSales ? (
                  <div className="mt-4 space-y-2">
                    <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg px-3 py-2">
                      <p className="text-[10px] font-semibold text-blue-500 uppercase tracking-wide">
                        {member.dbRole === 'HR' ? 'HR Role' : 'Projects / Skills'}
                      </p>
                      <p className="text-xs font-medium text-blue-800 dark:text-blue-300 mt-0.5">{member.specialization || member.designation || '—'}</p>
                    </div>
                  </div>
                ) : (
                  /* Sales member: show revenue/sales/conv */
                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    <div className="bg-gray-50 dark:bg-gray-800 rounded-lg py-2">
                      <p className="text-xs font-bold text-gray-900 dark:text-white">{formatCurrency(member.performance.revenue)}</p>
                      <p className="text-[10px] text-gray-400">Revenue</p>
                    </div>
                    <div className="bg-gray-50 dark:bg-gray-800 rounded-lg py-2">
                      <p className="text-xs font-bold text-gray-900 dark:text-white">{member.performance.salesCount}</p>
                      <p className="text-[10px] text-gray-400">Sales</p>
                    </div>
                    <div className="bg-gray-50 dark:bg-gray-800 rounded-lg py-2">
                      <p className="text-xs font-bold text-gray-900 dark:text-white">{member.performance.conversionRate}%</p>
                      <p className="text-[10px] text-gray-400">Conv.</p>
                    </div>
                  </div>
                )}

                {/* View Details Button */}
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full mt-4 text-orange-600 border-orange-200 hover:bg-orange-50 hover:border-orange-300"
                  onClick={() => { setSelectedTab('overview'); setSelected(member) }}
                >
                  View Details
                  <ChevronRight className="w-3.5 h-3.5 ml-1" />
                </Button>
                {!['TECH','TECH_LEAD'].includes(member.dbRole) && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full mt-2 text-teal-600 border-teal-200 hover:bg-teal-50 hover:border-teal-300"
                    onClick={() => { setSelectedTab('history'); setSelected(member) }}
                  >
                    <Phone className="w-3.5 h-3.5 mr-1" />
                    View Calls History
                  </Button>
                )}
                {canEdit && !NON_SALES_ROLES.includes(member.dbRole) && onSetTarget && (
                  <button
                    onClick={() => onSetTarget({ id: member.id, name: member.name, role: 'SALES_MEMBER' })}
                    className="w-full mt-2 text-xs font-semibold text-purple-600 border border-purple-200 rounded-lg py-1.5 hover:bg-purple-50 transition-colors flex items-center justify-center gap-1"
                  >
                    <Target className="w-3 h-3" /> {targets && targets[member.id] ? `Target: ${formatCurrency(targets[member.id])}` : 'Set Target'}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
      {/* History Panel */}
      <AnimatePresence>
        {selected && selectedTab === 'history' && (
          <MemberProfile360 member={selected} onClose={() => { setSelected(null); setSelectedTab('overview') }} initialTab="history" />
        )}
      </AnimatePresence>

      {/* Edit Member Modal */}
      <Modal open={Boolean(editTarget)} onClose={() => !savingMember && setEditTarget(null)} title="Edit Team Member">
        <div className="space-y-4">
          <FormField label="Full Name" value={memberForm.name} onChange={value => setMemberForm(prev => ({ ...prev, name: value }))} />
          <FormField label="Email" type="email" value={memberForm.email} onChange={value => setMemberForm(prev => ({ ...prev, email: value }))} />
          <FormField label="Phone" type="tel" value={memberForm.phone} onChange={value => setMemberForm(prev => ({ ...prev, phone: value }))} />
          <FormField label="Employee ID" value={memberForm.employeeId} onChange={value => setMemberForm(prev => ({ ...prev, employeeId: value }))} />
          <FormField label="Designation" value={memberForm.designation} onChange={value => setMemberForm(prev => ({ ...prev, designation: value }))} />
          <FormField label="Specialization" value={memberForm.specialization} onChange={value => setMemberForm(prev => ({ ...prev, specialization: value }))} />
          <FormField label="Joining Date" type="date" value={memberForm.joiningDate} onChange={value => setMemberForm(prev => ({ ...prev, joiningDate: value }))} />
          <div>
            <label className="mb-1 block text-sm font-semibold text-gray-700">Status</label>
            <select
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
              value={memberForm.status}
              onChange={event => setMemberForm(prev => ({ ...prev, status: event.target.value as MemberStatus }))}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <Button className="flex-1 bg-orange-500 text-white hover:bg-orange-600" disabled={savingMember} onClick={handleSaveMember}>
              {savingMember ? 'Saving...' : 'Save Changes'}
            </Button>
            <Button variant="outline" className="flex-1" disabled={savingMember} onClick={() => setEditTarget(null)}>Cancel</Button>
          </div>
        </div>
      </Modal>

      {/* Delete Member Modal */}
      <Modal open={Boolean(deleteTarget)} onClose={() => !deletingMember && setDeleteTarget(null)} title="Delete Team Member">
        <div className="space-y-4">
          <p className="text-gray-600">
            Delete <strong>{deleteTarget?.name}</strong> from <strong>{leader.teamName}</strong>?
          </p>
          <p className="text-xs text-gray-500">
            This removes the member from Team Members and Employees lists. All past payments, sales, and enrollment history will be preserved.
          </p>
          <div className="flex gap-3 pt-2">
            <Button className="flex-1 bg-red-500 text-white hover:bg-red-600" disabled={deletingMember} onClick={handleDeleteMember}>
              {deletingMember ? 'Deleting...' : 'Yes, Delete'}
            </Button>
            <Button variant="outline" className="flex-1" disabled={deletingMember} onClick={() => setDeleteTarget(null)}>Cancel</Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

function AdminTeamLeaders({ canEdit = true }: { canEdit?: boolean }) {
  const [leaders, setLeaders] = useState<TeamLeader[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [editingLeader, setEditingLeader] = useState<TeamLeader | null>(null)
  const [savingLeader, setSavingLeader] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [selectedLeader, setSelectedLeader] = useState<TeamLeader | null>(null)
  const [viewTeamLeader, setViewTeamLeader] = useState<{ id: string; name: string; teamName: string } | null>(null)
  const [callHistoryLeader, setCallHistoryLeader] = useState<TeamLeader | null>(null)
  const [form, setForm] = useState(emptyLeaderForm)
  const { toasts, addToast, removeToast } = useToast()

  // Revenue Target state
  const [targetModalOpen, setTargetModalOpen] = useState(false)
  const [targetUser, setTargetUser] = useState<{ id: string; name: string; role: string; teamName?: string } | null>(null)
  const [targetAmount, setTargetAmount] = useState('')
  const [targetType, setTargetType] = useState<'monthly' | '10days' | '15days'>('monthly')
  const [targets, setTargets] = useState<Record<string, number>>({}) // userId -> amount

  // Assign Manager state
  const [assignManagerOpen, setAssignManagerOpen] = useState(false)
  const [assignManagerLeader, setAssignManagerLeader] = useState<TeamLeader | null>(null)
  const [managers, setManagers] = useState<{ id: string; name: string; email: string; mobile: string }[]>([])
  const [managersLoading, setManagersLoading] = useState(false)
  const [assigningManager, setAssigningManager] = useState(false)

  // Always show list view when this page mounts or sidebar link is clicked
  // This handles: sidebar click on "Team Leaders" while already viewing a member
  useEffect(() => {
    // Custom event dispatched by sidebar Link click
    function handleNavClick() { setViewTeamLeader(null) }
    window.addEventListener('sidebar-nav', handleNavClick)
    return () => window.removeEventListener('sidebar-nav', handleNavClick)
  }, [])

  useEffect(() => {
    loadLeaders()
    loadTargets()
  }, [])

  async function loadTargets() {
    try {
      const month = new Date().getMonth() + 1
      const year = new Date().getFullYear()
      const response = await authFetch(`/admin/revenue-targets?month=${month}&year=${year}`)
      const data = await response.json()
      if (data.success && data.targets) {
        const map: Record<string, number> = {}
        data.targets.forEach((t: any) => { map[t.userId] = Number(t.amount) })
        setTargets(map)
      }
    } catch {}
  }

  async function handleSaveTarget() {
    if (!targetUser || !targetAmount) return
    const amount = Number(targetAmount)
    if (isNaN(amount) || amount <= 0) {
      addToast({ title: 'Invalid amount', description: 'Enter a valid positive amount', type: 'error' })
      return
    }
    try {
      const month = new Date().getMonth() + 1
      const year = new Date().getFullYear()
      const res = await authFetch('/admin/revenue-targets', {
        method: 'POST',
        body: JSON.stringify({ userId: targetUser.id, amount, month, year, targetType }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to save target')
      setTargets(prev => ({ ...prev, [targetUser.id]: amount }))
      setTargetModalOpen(false)
      setTargetUser(null)
      setTargetAmount('')
      setTargetType('monthly')

      // Send N-day email if selected
      if (targetType === '10days' || targetType === '15days') {
        const days = targetType === '15days' ? 15 : 10
        authFetch('/admin/ten-day-target-email', {
          method: 'POST',
          body: JSON.stringify({ userIds: [targetUser.id], days }),
        }).catch(() => {})
        addToast({ title: 'Target Saved', description: `${days}-day target set for ${targetUser.name}. Email sending…`, type: 'success' })
      } else {
        addToast({ title: 'Target Saved', description: `₹${amount.toLocaleString('en-IN')} target set for ${targetUser.name}`, type: 'success' })
      }
    } catch (err) {
      addToast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed to save', type: 'error' })
    }
  }

  async function loadManagers() {
    setManagersLoading(true)
    try {
      const res = await authFetch('/admin/managers')
      const data = await res.json()
      if (data.success) setManagers(data.managers || [])
    } catch (e) {
      console.error('Failed to load managers:', e)
    } finally {
      setManagersLoading(false)
    }
  }

  async function handleAssignManager(managerId: string) {
    if (!assignManagerLeader) return
    setAssigningManager(true)
    try {
      const res = await authFetch(`/admin/teams/${assignManagerLeader.teamId}/assign-manager`, {
        method: 'PUT',
        body: JSON.stringify({ managerId }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to assign manager')
      const assignedManager = managers.find(m => m.id === managerId)
      setLeaders(prev => prev.map(l =>
        l.id === assignManagerLeader.id
          ? { ...l, managerId, managerName: assignedManager?.name || null }
          : l
      ))
      setAssignManagerOpen(false)
      setAssignManagerLeader(null)
      addToast({ title: 'Manager Assigned', description: `${assignedManager?.name || 'Manager'} assigned to ${assignManagerLeader.name}`, type: 'success' })
    } catch (err) {
      addToast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed to assign', type: 'error' })
    } finally {
      setAssigningManager(false)
    }
  }

  async function loadLeaders() {
    try {
      setLoading(true)
      const userId = getAuthUserId()
      if (!userId) throw new Error('Admin login required.')

      const response = await authFetch('/admin/team-leaders')
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.message || 'Unable to load team leaders.')

      setLeaders((data.teamLeaders || []).map((leader: any) => ({
        id: leader.id,
        name: leader.name,
        email: leader.email,
        phone: leader.mobile || '',
        employeeId: leader.employeeId || '',
        designation: leader.designation || '',
        specialization: leader.specialization || '',
        teamName: leader.teamName || '',
        teamId: leader.teamId || '',
        memberCount: Number(leader.memberCount || 0),
        activeMemberCount: Number(leader.activeMemberCount ?? leader.memberCount ?? 0),
        managerId: leader.managerId || null,
        managerName: leader.managerName || null,
        status: leader.isActive ? 'Active' : 'Inactive',
        joinedAt: leader.joiningDate ? new Date(leader.joiningDate) : new Date(leader.createdAt),
        joiningDateRaw: leader.joiningDate ? String(leader.joiningDate).slice(0, 10) : '',
      })))
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load team leaders.')
    } finally {
      setLoading(false)
    }
  }

  const filteredLeaders = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return leaders
    return leaders.filter(leader =>
      [leader.name, leader.email, leader.phone, leader.teamName].some(value => value.toLowerCase().includes(query))
    )
  }, [leaders, search])

  const activeLeaders = leaders.filter(leader => leader.status === 'Active').length

  function openAddLeaderModal() {
    setEditingLeader(null)
    setForm(emptyLeaderForm)
    setAddOpen(true)
  }

  function openEditLeaderModal(leader: TeamLeader) {
    setEditingLeader(leader)
    setForm({
      name: leader.name,
      email: leader.email,
      phone: leader.phone || '',
      employeeId: leader.employeeId || '',
      password: '',
      designation: leader.designation || 'Sales',
      specialization: leader.specialization || 'Sales',
      joiningDate: leader.joiningDateRaw || '',
      teamName: leader.teamName || '',
      status: leader.status,
    })
    setAddOpen(true)
  }

  async function handleSaveLeader() {
    if (!form.name.trim() || !form.email.trim()) {
      addToast({ title: 'Missing details', description: 'Name and email required.', type: 'error' })
      return
    }

    setSavingLeader(true)
    try {
      const userId = getAuthUserId()
      if (!userId) throw new Error('Admin login required.')

      const isEdit = Boolean(editingLeader)
      const response = await authFetch(isEdit ? `/admin/team-leaders/${editingLeader!.id}` : '/admin/team-leaders', {
        method: isEdit ? 'PUT' : 'POST',
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          mobile: form.phone.trim(),
          ...(isEdit ? {} : { password: form.password.trim() || undefined }),
          employeeId: form.employeeId.trim() || null,
          designation: form.designation.trim() || 'Sales',
          specialization: form.specialization.trim() || 'Sales',
          joiningDate: isEdit ? (form.joiningDate || '') : (form.joiningDate || null),
          teamName: form.teamName.trim(),
          isActive: form.status === 'Active',
        }),
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.message || `Unable to ${isEdit ? 'update' : 'add'} team leader.`)

      await loadLeaders()
      setForm(emptyLeaderForm)
      setEditingLeader(null)
      setAddOpen(false)
      addToast({
        title: isEdit ? 'Team Leader Updated' : 'Team Leader Added',
        description: `${form.name.trim()} ${isEdit ? 'updated' : 'added'} successfully.`,
        type: 'success',
      })
    } catch (err) {
      addToast({
        title: editingLeader ? 'Unable to update' : 'Unable to add',
        description: err instanceof Error ? err.message : 'Please try again.',
        type: 'error',
      })
    } finally {
      setSavingLeader(false)
    }
  }

  async function handleDeleteLeader() {
    if (!selectedLeader) return

    try {
      const userId = getAuthUserId()
      if (!userId) throw new Error('Admin login required.')

      const response = await authFetch(`/admin/team-leaders/${selectedLeader.id}`, {
        method: 'DELETE',
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.message || 'Unable to delete team leader.')

      setLeaders(prev => prev.filter(leader => leader.id !== selectedLeader.id))
      setDeleteOpen(false)
      addToast({
        title: 'Team Leader Removed',
        description: `${selectedLeader.name} removed. Past payments & sales history preserved.`,
        type: 'info',
      })
      setSelectedLeader(null)
    } catch (err) {
      addToast({ title: 'Unable to delete', description: err instanceof Error ? err.message : 'Please try again.', type: 'error' })
    }
  }

  // If viewing a team leader's members
  if (viewTeamLeader) {
    return (
      <div className="min-h-screen p-6 text-gray-900">
        <TeamMembersView
          leader={viewTeamLeader}
          onBack={() => setViewTeamLeader(null)}
          canEdit={canEdit}
          targets={targets}
          onSetTarget={(user) => { setTargetUser(user); setTargetAmount(targets[user.id] ? String(targets[user.id]) : ''); setTargetType('monthly'); setTargetModalOpen(true) }}
          onToast={addToast}
          onMemberDeleted={loadLeaders}
        />
        <ToastContainer toasts={toasts} onClose={removeToast} />

        {/* Set Revenue Target Modal */}
        <Modal open={targetModalOpen} onClose={() => { setTargetModalOpen(false); setTargetUser(null); setTargetType('monthly') }} title="Set Revenue Target">
          <div className="space-y-4">
            {targetUser && (
              <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white ${targetUser.role === 'TEAM_LEADER' ? 'bg-orange-500' : 'bg-blue-500'}`}>
                  {targetUser.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-900">{targetUser.name}</p>
                  <p className="text-xs text-gray-500">{targetUser.role === 'TEAM_LEADER' ? 'Team Leader' : 'Team Member'}</p>
                </div>
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Target Type</label>
              <div className="flex gap-2">
                {([{ value: 'monthly', label: 'Monthly' }, { value: '10days', label: '10 Days' }, { value: '15days', label: '15 Days' }] as const).map(opt => (
                  <button key={opt.value} type="button" onClick={() => setTargetType(opt.value)}
                    className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium border transition-colors ${targetType === opt.value ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-gray-600 border-gray-200 hover:border-orange-300 hover:text-orange-600'}`}>
                    {opt.label}
                  </button>
                ))}
              </div>
              {targetType !== 'monthly' && (
                <p className="text-xs text-orange-600 mt-1.5">A {targetType === '10days' ? '10' : '15'}-day target email will be sent after saving.</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Target Amount (₹)</label>
              <Input
                type="number"
                placeholder="e.g. 500000"
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                min={0}
                autoFocus
              />
              {targetAmount && Number(targetAmount) > 0 && (
                <p className="text-xs text-gray-400 mt-1">Target: {formatCurrency(Number(targetAmount))}</p>
              )}
            </div>
            <div className="flex gap-3 pt-2">
              <Button
                className="flex-1 bg-orange-500 text-white hover:bg-orange-600"
                onClick={handleSaveTarget}
                disabled={!targetAmount || Number(targetAmount) <= 0}
              >
                Save Target
              </Button>
              <Button variant="outline" className="flex-1" onClick={() => { setTargetModalOpen(false); setTargetUser(null); setTargetType('monthly') }}>Cancel</Button>
            </div>
          </div>
        </Modal>
      </div>
    )
  }

  return (
    <div className="min-h-screen p-6 text-gray-900">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Team Leaders</h1>
            <p className="mt-1 text-sm text-gray-500">{leaders.length} team leaders · {activeLeaders} active</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search leaders..." className="pl-10" />
            </div>
            <Button className="bg-orange-500 text-white hover:bg-orange-600" onClick={openAddLeaderModal} style={canEdit ? undefined : { display: 'none' }}>
              <Plus className="mr-2 h-4 w-4" />
              Add Team Leader
            </Button>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-3 text-sm font-medium text-red-600">
            {error}
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="flex items-center justify-center py-20">
            <AdyapanLoader message="Loading team leaders" />
          </div>
        )}

        {/* Team Leader Cards Grid */}
        {!loading && filteredLeaders.length === 0 && (
          <div className="flex flex-col items-center py-20 text-gray-400">
            <Users className="w-12 h-12 mb-3 opacity-40" />
            <p className="text-lg font-medium">No team leaders found</p>
          </div>
        )}

        {!loading && filteredLeaders.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredLeaders.map(leader => {
              const initials = leader.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
              return (
                <div
                  key={leader.id}
                  onClick={() => setViewTeamLeader({ id: leader.id, name: leader.name, teamName: leader.teamName })}
                  className={cn(
                    "group relative bg-white dark:bg-gray-900 border rounded-2xl p-5 cursor-pointer transition-all duration-200 hover:shadow-lg hover:-translate-y-1",
                    leader.status === 'Active'
                      ? 'border-gray-200 dark:border-gray-800 hover:shadow-orange-500/10 hover:border-orange-300'
                      : 'border-red-200 bg-red-50/30 dark:border-red-900/40 dark:bg-red-950/10 hover:shadow-red-500/10'
                  )}
                >
                  {/* Status dot */}
                  <span className={cn(
                    "absolute top-4 right-4 w-2.5 h-2.5 rounded-full",
                    leader.status === 'Active' ? 'bg-emerald-400' : 'bg-red-400'
                  )} />

                  {/* Inactive / Resigned stamp */}
                  {leader.status !== 'Active' && (
                    <span className="absolute top-3.5 left-1/2 -translate-x-1/2 rounded-full border border-red-300 bg-red-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-red-600 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
                      Inactive · Resigned
                    </span>
                  )}

                  {/* Avatar */}
                  <div className={cn(
                    "w-14 h-14 rounded-2xl flex items-center justify-center text-white text-lg font-bold mb-4 shadow-md",
                    leader.status === 'Active'
                      ? 'bg-gradient-to-br from-orange-400 to-orange-600 shadow-orange-500/20'
                      : 'bg-gradient-to-br from-gray-400 to-gray-500 shadow-gray-500/20'
                  )}>
                    {initials}
                  </div>

                  {/* Info */}
                  <h3 className="text-base font-bold text-gray-900 dark:text-white group-hover:text-orange-600 transition-colors">
                    {leader.name}
                  </h3>
                  <p className="text-sm text-gray-500 mt-0.5">{leader.designation || leader.teamName || 'No team assigned'}</p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-gray-400">
                    <Users className="h-3 w-3" /> {leader.teamName || 'No team'} · {leader.activeMemberCount} active member{leader.activeMemberCount === 1 ? '' : 's'}
                    {leader.memberCount > leader.activeMemberCount && (
                      <span className="text-gray-300">· {leader.memberCount - leader.activeMemberCount} past</span>
                    )}
                  </p>

                  {/* Meta */}
                  <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-800 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <Mail className="w-3.5 h-3.5 text-gray-400" />
                      <span className="truncate">{leader.email}</span>
                    </div>
                    {leader.phone && (
                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <Phone className="w-3.5 h-3.5 text-gray-400" />
                        <span>{leader.phone}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <Calendar className="w-3.5 h-3.5 text-gray-400" />
                      <span>Joined {leader.joinedAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                    </div>
                  </div>

                  {/* Footer action hint */}
                  <div className="mt-4 flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <Badge variant={leader.status === 'Active' ? 'success' : 'secondary'} className="text-[10px]">
                        {leader.status}
                      </Badge>
                      <span className="text-xs font-medium text-orange-500 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                        View Team <ChevronRight className="w-3 h-3" />
                      </span>
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); setCallHistoryLeader(leader) }}
                      className="w-full text-xs font-semibold text-teal-600 border border-teal-200 rounded-lg py-1.5 hover:bg-teal-50 transition-colors flex items-center justify-center gap-1"
                      style={{ display: ['nandini@adyapan.com','mounika@adyapan.com'].includes(leader.email?.toLowerCase()) ? 'none' : undefined }}
                    >
                      <Phone className="w-3 h-3" /> View Calls History
                    </button>
                    {/* Edit actions are hidden for inactive leaders — their record is read-only history. */}
                    {canEdit && leader.status === 'Active' && !['nandini@adyapan.com','mounika@adyapan.com'].includes(leader.email?.toLowerCase()) && (
                      <button
                        onClick={(e) => { e.stopPropagation(); setTargetUser({ id: leader.id, name: leader.name, role: 'TEAM_LEADER' }); setTargetAmount(targets[leader.id] ? String(targets[leader.id]) : ''); setTargetType('monthly'); setTargetModalOpen(true) }}
                        className="w-full text-xs font-semibold text-purple-600 border border-purple-200 rounded-lg py-1.5 hover:bg-purple-50 transition-colors flex items-center justify-center gap-1"
                      >
                        <Target className="w-3 h-3" /> {targets[leader.id] ? `Target: ${formatCurrency(targets[leader.id])}` : 'Set Target'}
                      </button>
                    )}
                    {canEdit && leader.status === 'Active' && (
                      <button
                        onClick={(e) => { e.stopPropagation(); setAssignManagerLeader(leader); setAssignManagerOpen(true); if (managers.length === 0) loadManagers() }}
                        className="w-full text-xs font-semibold text-orange-600 border border-orange-200 rounded-lg py-1.5 hover:bg-orange-50 transition-colors flex items-center justify-center gap-1"
                      >
                        <Users className="w-3 h-3" /> {leader.managerName ? `Manager: ${leader.managerName}` : 'Assign Manager'}
                      </button>
                    )}
                    {canEdit && leader.status !== 'Active' && leader.managerName && (
                      <p className="w-full rounded-lg border border-gray-200 py-1.5 text-center text-xs font-medium text-gray-400">
                        Manager: {leader.managerName}
                      </p>
                    )}
                  </div>

                  {/* Edit & Delete buttons — available for both active and inactive leaders; payments/sales history is preserved. */}
                  {canEdit && (
                  <div className={cn(
                    "absolute top-4 left-4 flex items-center gap-1 transition-all",
                    leader.status !== 'Active' ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                  )}>
                    <button
                      onClick={(e) => { e.stopPropagation(); openEditLeaderModal(leader) }}
                      className={cn(
                        "p-1.5 rounded-lg transition-all",
                        leader.status !== 'Active'
                          ? "text-orange-600 bg-white/90 border border-orange-200 hover:bg-orange-50 shadow-sm"
                          : "text-gray-300 hover:text-orange-600 hover:bg-orange-50"
                      )}
                      title="Edit team leader"
                      aria-label={`Edit ${leader.name}`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); setSelectedLeader(leader); setDeleteOpen(true) }}
                      className={cn(
                        "p-1.5 rounded-lg transition-all",
                        leader.status !== 'Active'
                          ? "text-red-500 bg-white/90 border border-red-200 hover:bg-red-50 hover:text-red-600 shadow-sm"
                          : "text-gray-300 hover:text-red-500 hover:bg-red-50"
                      )}
                      title={leader.status !== 'Active' ? 'Delete inactive team leader' : 'Delete team leader'}
                      aria-label={`Delete ${leader.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      <Modal open={addOpen} onClose={() => { if (!savingLeader) { setAddOpen(false); setEditingLeader(null) } }} title={editingLeader ? 'Edit Team Leader' : 'Add Team Leader'}>
        <div className="space-y-4">
          <FormField label="Full Name" value={form.name} onChange={value => setForm(prev => ({ ...prev, name: value }))} />
          <FormField label="Email" type="email" value={form.email} onChange={value => setForm(prev => ({ ...prev, email: value }))} />
          <FormField label="Phone" type="tel" value={form.phone} onChange={value => setForm(prev => ({ ...prev, phone: value }))} />
          <FormField label="Employee ID" value={form.employeeId} onChange={value => setForm(prev => ({ ...prev, employeeId: value }))} />
          <FormField label="Team Name" value={form.teamName} onChange={value => setForm(prev => ({ ...prev, teamName: value }))} />
          <FormField label="Designation" value={form.designation} onChange={value => setForm(prev => ({ ...prev, designation: value }))} />
          <FormField label="Specialization" value={form.specialization} onChange={value => setForm(prev => ({ ...prev, specialization: value }))} />
          <FormField label="Joining Date" type="date" value={form.joiningDate} onChange={value => setForm(prev => ({ ...prev, joiningDate: value }))} />
          <div>
            <label className="mb-1 block text-sm font-semibold text-gray-700">Status</label>
            <select className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm" value={form.status} onChange={event => setForm(prev => ({ ...prev, status: event.target.value as TeamLeaderStatus }))}>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <Button className="flex-1 bg-orange-500 text-white hover:bg-orange-600" disabled={savingLeader} onClick={handleSaveLeader}>
              {savingLeader ? 'Saving...' : editingLeader ? 'Save Changes' : 'Add Team Leader'}
            </Button>
            <Button variant="outline" className="flex-1" disabled={savingLeader} onClick={() => { setAddOpen(false); setEditingLeader(null) }}>Cancel</Button>
          </div>
        </div>
      </Modal>

      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete Team Leader">
        <div className="space-y-4">
          <p className="text-gray-600">Delete <strong>{selectedLeader?.name}</strong> from team leaders?</p>
          <p className="text-xs text-gray-500">
            This removes the leader from Team Leaders and Employees lists. All past payments, sales, and enrollment history will be preserved.
          </p>
          {selectedLeader && selectedLeader.activeMemberCount > 0 && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
              Note: {selectedLeader.activeMemberCount} active team member{selectedLeader.activeMemberCount === 1 ? '' : 's'} under {selectedLeader.name} will become unassigned.
            </p>
          )}
          <div className="flex gap-3 pt-2">
            <Button className="flex-1 bg-red-500 text-white hover:bg-red-600" onClick={handleDeleteLeader}>Yes, Delete</Button>
            <Button variant="outline" className="flex-1" onClick={() => setDeleteOpen(false)}>Cancel</Button>
          </div>
        </div>
      </Modal>

      {/* Assign Manager Modal */}
      <Modal open={assignManagerOpen} onClose={() => { setAssignManagerOpen(false); setAssignManagerLeader(null) }} title="Assign Manager">
        <div className="space-y-4">
          {assignManagerLeader && (
            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
              <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white bg-orange-500">
                {assignManagerLeader.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">{assignManagerLeader.name}</p>
                <p className="text-xs text-gray-500">{assignManagerLeader.teamName} · Team Leader</p>
              </div>
            </div>
          )}
          {managersLoading ? (
            <div className="flex items-center justify-center py-6">
              <AdyapanLoader message="Loading managers" size="sm" />
            </div>
          ) : managers.length === 0 ? (
            <div className="text-center py-6 text-gray-400">
              <Users className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm">No managers found.</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Select a Manager</p>
              {managers.map(manager => (
                <button
                  key={manager.id}
                  onClick={() => handleAssignManager(manager.id)}
                  disabled={assigningManager}
                  className={cn(
                    'w-full flex items-center gap-3 p-3 rounded-xl border transition-colors text-left',
                    assignManagerLeader?.managerId === manager.id
                      ? 'border-orange-300 bg-orange-50'
                      : 'border-gray-200 hover:border-orange-300 hover:bg-orange-50'
                  )}
                >
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                    {manager.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{manager.name}</p>
                    <p className="text-xs text-gray-500 truncate">{manager.email}</p>
                  </div>
                  {assignManagerLeader?.managerId === manager.id && (
                    <span className="text-[10px] font-semibold text-orange-600 bg-orange-100 px-2 py-0.5 rounded-full flex-shrink-0">Current</span>
                  )}
                </button>
              ))}
            </div>
          )}
          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1" onClick={() => { setAssignManagerOpen(false); setAssignManagerLeader(null) }}>Cancel</Button>
          </div>
        </div>
      </Modal>

      {/* Team Leader Call History */}
      {callHistoryLeader && (
        <AnimatePresence>
          <MemberProfile360
            member={{
              id: callHistoryLeader.id,
              name: callHistoryLeader.name,
              email: callHistoryLeader.email,
              phone: callHistoryLeader.phone || '',
              avatar: '',
              role: 'Team Leader',
              dbRole: 'TEAM_LEADER',
              status: callHistoryLeader.status === 'Active' ? 'active' : 'inactive',
              joinedAt: callHistoryLeader.joinedAt,
              targetSales: 0,
              employeeId: callHistoryLeader.employeeId || '',
              designation: callHistoryLeader.designation || 'Team Leader',
              specialization: '',
              employmentType: 'Full Time',
              performance: { revenue: 0, pendingAmount: 0, salesCount: 0, conversionRate: 0, leadsTotal: 0, leadsConverted: 0, studentsAdded: 0 },
            }}
            onClose={() => setCallHistoryLeader(null)}
            initialTab="history"
          />
        </AnimatePresence>
      )}

      {/* Set Revenue Target Modal */}
      <Modal open={targetModalOpen} onClose={() => { setTargetModalOpen(false); setTargetUser(null); setTargetType('monthly') }} title="Set Revenue Target">
        <div className="space-y-4">
          {targetUser && (
            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white ${targetUser.role === 'TEAM_LEADER' ? 'bg-orange-500' : 'bg-blue-500'}`}>
                {targetUser.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">{targetUser.name}</p>
                <p className="text-xs text-gray-500">{targetUser.role === 'TEAM_LEADER' ? 'Team Leader' : 'Team Member'}</p>
              </div>
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Target Type</label>
            <div className="flex gap-2">
              {([{ value: 'monthly', label: 'Monthly' }, { value: '10days', label: '10 Days' }, { value: '15days', label: '15 Days' }] as const).map(opt => (
                <button key={opt.value} type="button" onClick={() => setTargetType(opt.value)}
                  className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium border transition-colors ${targetType === opt.value ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-gray-600 border-gray-200 hover:border-orange-300 hover:text-orange-600'}`}>
                  {opt.label}
                </button>
              ))}
            </div>
            {targetType !== 'monthly' && (
              <p className="text-xs text-orange-600 mt-1.5">A {targetType === '10days' ? '10' : '15'}-day target email will be sent after saving.</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Target Amount (₹)</label>
            <Input
              type="number"
              placeholder="e.g. 500000"
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              min={0}
              autoFocus
            />
            {targetAmount && Number(targetAmount) > 0 && (
              <p className="text-xs text-gray-400 mt-1">Target: {formatCurrency(Number(targetAmount))}</p>
            )}
          </div>
          <div className="flex gap-3 pt-2">
            <Button
              className="flex-1 bg-orange-500 text-white hover:bg-orange-600"
              onClick={handleSaveTarget}
              disabled={!targetAmount || Number(targetAmount) <= 0}
            >
              Save Target
            </Button>
            <Button variant="outline" className="flex-1" onClick={() => { setTargetModalOpen(false); setTargetUser(null); setTargetType('monthly') }}>Cancel</Button>
          </div>
        </div>
      </Modal>

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}

// ─── Team Feedback Widget (for Team Leader Dashboard) ────────────────────────
function TeamFeedbackWidget() {
  const [feedbacks, setFeedbacks] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      try {
        const res = await authFetch('/feedback/team')
        const data = await res.json()
        if (data.success) setFeedbacks(data.feedbacks || [])
      } catch { /* ignore */ }
      finally { setLoading(false) }
    }
    load()
  }, [])

  const avg = feedbacks.length
    ? (feedbacks.reduce((s: number, f: any) => s + f.rating, 0) / feedbacks.length).toFixed(1)
    : null

  const ratingColor = avg
    ? Number(avg) >= 4 ? 'text-green-600' : Number(avg) >= 3 ? 'text-yellow-600' : 'text-red-500'
    : 'text-gray-400'

  if (loading) {
    return (
      <Card className="border border-gray-100 bg-white shadow-sm">
        <CardContent className="p-5 flex justify-center py-8">
          <AdyapanLoader message="Loading" size="sm" />
        </CardContent>
      </Card>
    )
  }

  if (feedbacks.length === 0) return null

  // Group by POC
  const byPoc: Record<string, { count: number; totalRating: number; feedbacks: any[] }> = {}
  feedbacks.forEach((f: any) => {
    const name = f.poc_name || 'Unknown'
    if (!byPoc[name]) byPoc[name] = { count: 0, totalRating: 0, feedbacks: [] }
    byPoc[name].count++
    byPoc[name].totalRating += f.rating
    byPoc[name].feedbacks.push(f)
  })

  return (
    <Card className="border border-gray-100 bg-white shadow-sm">
      <CardHeader className="border-b border-gray-100 pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg font-bold">
            <Star className="h-5 w-5 text-yellow-500 fill-yellow-400" /> Team Feedback
          </CardTitle>
          <div className="flex items-center gap-3">
            {avg && (
              <div className="flex items-center gap-2 bg-yellow-50 border border-yellow-200 rounded-xl px-3 py-1.5">
                <span className={`text-xl font-black ${ratingColor}`}>{avg}</span>
                <div className="flex gap-0.5">
                  {[1,2,3,4,5].map(s => (
                    <Star key={s} className={`w-3.5 h-3.5 ${s <= Math.round(Number(avg)) ? 'text-yellow-400 fill-yellow-400' : 'text-gray-200'}`} />
                  ))}
                </div>
                <span className="text-xs text-gray-500 ml-1">({feedbacks.length})</span>
              </div>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-5">
        {/* Per-member breakdown */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-4">
          {Object.entries(byPoc).sort((a, b) => b[1].count - a[1].count).map(([name, data]) => {
            const memberAvg = (data.totalRating / data.count).toFixed(1)
            return (
              <div key={name} className="bg-gray-50 rounded-xl p-3 border border-gray-100">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-bold text-gray-900 truncate">{name}</span>
                  <span className="text-xs text-gray-400">{data.count} review{data.count > 1 ? 's' : ''}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-lg font-black ${Number(memberAvg) >= 4 ? 'text-green-600' : Number(memberAvg) >= 3 ? 'text-yellow-600' : 'text-red-500'}`}>{memberAvg}</span>
                  <div className="flex gap-0.5">
                    {[1,2,3,4,5].map(s => (
                      <Star key={s} className={`w-3 h-3 ${s <= Math.round(Number(memberAvg)) ? 'text-yellow-400 fill-yellow-400' : 'text-gray-200'}`} />
                    ))}
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {/* Latest feedbacks */}
        <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Recent Feedback</h4>
        <div className="space-y-2">
          {feedbacks.slice(0, 5).map((f: any) => (
            <div key={f.id} className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl border border-gray-100">
              <div className="w-8 h-8 rounded-lg bg-orange-100 flex items-center justify-center text-xs font-bold text-orange-700 flex-shrink-0">
                {f.student_name?.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-gray-900 truncate">{f.student_name}</p>
                  <div className="flex gap-0.5 flex-shrink-0">
                    {[1,2,3,4,5].map((s: number) => (
                      <Star key={s} className={`w-3 h-3 ${s <= f.rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-200'}`} />
                    ))}
                  </div>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">
                  POC: <span className="font-medium text-gray-700">{f.poc_name}</span>
                  <span className="text-gray-300 mx-1">·</span>
                  {f.course_name}
                  <span className="text-gray-300 mx-1">·</span>
                  {new Date(f.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                </p>
                {f.feedback_text && (
                  <p className="text-[11px] text-gray-500 mt-1 italic line-clamp-1">"{f.feedback_text}"</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function TeamLeadDashboard() {
  const [members, setMembers] = useState<TeamMember[]>([])
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<'revenue' | 'salesCount' | 'conversionRate'>('revenue')
  const [addOpen, setAddOpen] = useState(false)
  const [form, setForm] = useState(emptyMemberForm)
  const { toasts, addToast, removeToast } = useToast()

  // ── Sale Ping state ────────────────────────────────────────────────────────
  const [pingOpen, setPingOpen] = useState(false)
  const [pingMemberId, setPingMemberId] = useState('')
  const [pingMemberName, setPingMemberName] = useState('')
  const [pingCourse, setPingCourse] = useState('')
  const [pinging, setPinging] = useState(false)
  const [dashboardMonth, setDashboardMonth] = useState('')
  const [dashboardSummary, setDashboardSummary] = useState({
    teamRevenue: 0,
    teamPendingPayments: 0,
    teamStudents: 0,
    teamEnrollments: 0,
    teamSales: 0,
    middleDropProjected: 0,
    teamProjectedRevenue: 0,
  })
  const [revenueTarget, setRevenueTarget] = useState(0)
  const revenue = { total: dashboardSummary.teamRevenue, growth: 0, chartData: [] as { m: string; v: number }[] }
  const students = { total: dashboardSummary.teamStudents, growth: 0, chartData: [] as { m: string; v: number }[] }
  const sales = { total: dashboardSummary.teamSales, growth: 0, chartData: [] as { m: string; v: number }[] }
  const payments = { pending: dashboardSummary.teamPendingPayments, growth: 0, chartData: [] as { m: string; v: number }[] }
  const projectedRevenue = dashboardSummary.teamProjectedRevenue || (dashboardSummary.teamRevenue + dashboardSummary.teamPendingPayments + dashboardSummary.middleDropProjected)
  const targetPct = revenueTarget > 0 ? Math.round((revenue.total / revenueTarget) * 100) : 0

  useEffect(() => {
    loadLeaderDashboard(dashboardMonth)
    loadMembers()
  }, [dashboardMonth])

  async function loadLeaderDashboard(month?: string) {
    const userId = getAuthUserId()
    if (!userId) return

    try {
      const response = await authFetch(`/team-leader/dashboard${month ? `?month=${month}` : ''}`)
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.message || 'Unable to load team dashboard.')

      // Update summary stats from API response
      if (data.summary) {
        setDashboardSummary({
          teamRevenue: Number(data.summary.teamRevenue || 0),
          teamPendingPayments: Number(data.summary.teamPendingPayments || 0),
          teamStudents: Number(data.summary.teamStudents || 0),
          teamEnrollments: Number(data.summary.teamEnrollments || 0),
          teamSales: Number(data.summary.teamSales || 0),
          middleDropProjected: Number(data.summary.middleDropProjected || 0),
          teamProjectedRevenue: Number(data.summary.teamProjectedRevenue || 0),
        })
      }

      // Set revenue target from API (admin-configured)
      if (data.targetProgress) {
        setRevenueTarget(Number(data.targetProgress.target || 0))
      }

      const leader = data.team?.teamLeader
      const leaderName = typeof leader === 'string' ? leader : leader?.name

      saveProfile({
        name: leaderName || profile.name || TL_PROFILE.name,
        email: typeof leader === 'string' ? profile.email : leader?.email || profile.email,
        phone: typeof leader === 'string' ? profile.phone : leader?.mobile || profile.phone,
        company: data.team?.name || profile.company,
        employeeId: typeof leader === 'string' ? profile.employeeId : leader?.employeeId || profile.employeeId,
        designation: typeof leader === 'string' ? profile.designation : leader?.designation || leader?.specialization || profile.designation,
      })
    } catch {
      // Keep the locally saved profile when the backend is unavailable.
    }
  }

  async function loadMembers() {
    const userId = getAuthUserId()
    if (!userId) return

    try {
      const response = await authFetch('/team-leader/team-members')
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.message || 'Unable to load team members.')

      setMembers((data.teamMembers || []).map((member: any) => ({
        id: member.id,
        name: member.name,
        email: member.email,
        phone: member.mobile || '',
        avatar: '',
        role: member.designation || 'Sales Executive',
        dbRole: member.role || 'SALES_MEMBER',
        status: member.isActive ? 'active' : 'inactive',
        joinedAt: member.joiningDate ? new Date(member.joiningDate) : new Date(),
        targetSales: 10,
        employeeId: member.employeeId || '',
        designation: member.designation || '',
        specialization: member.specialization || '',
        employmentType: (member as any).employmentType || 'Full Time',
        performance: {
          revenue: Number(member.revenue || 0),
          pendingAmount: 0,
          salesCount: Number(member.salesCount || 0),
          conversionRate: Number(member.conversionRate || 0),
          leadsTotal: 0,
          leadsConverted: 0,
          studentsAdded: Number(member.studentsAdded || 0),
        },
      })))
    } catch (err) {
      addToast({ title: 'Unable to load', description: err instanceof Error ? err.message : 'Please try again.', type: 'error' })
    }
  }

  const stats = [
    { title: 'Team Revenue', value: formatCurrency(revenue.total), change: revenue.growth, icon: DollarSign, color: '#f97316', light: 'bg-orange-50 text-orange-500', data: revenue.chartData },
    { title: 'Projected Revenue', value: formatCurrency(projectedRevenue), change: 0, icon: TrendingUp, color: '#3b82f6', light: 'bg-blue-50 text-blue-500', data: [] as { m: string; v: number }[] },
    { title: 'Team Sales', value: sales.total.toString(), change: sales.growth, icon: ShoppingCart, color: '#10b981', light: 'bg-emerald-50 text-emerald-500', data: sales.chartData },
    { title: 'Pending Payments', value: formatCurrency(payments.pending), change: payments.growth, icon: CreditCard, color: '#a855f7', light: 'bg-violet-50 text-violet-500', data: payments.chartData },
  ]

  const activeMembers = members.filter(m => m.status === 'active')
  const leaderboard = [...activeMembers]
    .filter(m => m.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => b.performance[sortBy] - a.performance[sortBy])

  async function handleAddMember() {
    if (!form.name.trim() || !form.email.trim()) {
      addToast({ title: 'Missing details', description: 'Name and email required.', type: 'error' })
      return
    }

    const userId = getAuthUserId()
    if (!userId) {
      addToast({ title: 'Login missing', description: 'Please login again as a real team leader.', type: 'error' })
      return
    }

    try {
      const response = await authFetch('/team-leader/team-members', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          mobile: form.phone.trim(),
          password: form.password.trim() || undefined,
          designation: form.role,
          specialization: form.role,
          isActive: form.status === 'active',
        }),
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.message || 'Unable to add team member.')

      await loadMembers()
      setForm(emptyMemberForm)
      setAddOpen(false)
      addToast({ title: 'Team Member Added', description: `${form.name.trim()} added to your team.`, type: 'success' })
    } catch (err) {
      addToast({ title: 'Unable to add', description: err instanceof Error ? err.message : 'Please try again.', type: 'error' })
    }
  }

  async function handlePingSale() {
    if (!pingMemberId) {
      addToast({ title: 'Select a member', description: 'Choose who made the sale.', type: 'error' })
      return
    }
    setPinging(true)
    try {
      const response = await authFetch('/team-leader/ping-sale', {
        method: 'POST',
        body: JSON.stringify({
          memberId: pingMemberId,
          memberName: pingMemberName,
          course: pingCourse.trim() || 'Course',
        }),
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.message || 'Failed to send ping.')
      setPingOpen(false)
      setPingMemberId('')
      setPingMemberName('')
      setPingCourse('')
      addToast({ title: '🎉 Sale Pinged!', description: `${pingMemberName}'s sale is now live on the display.`, type: 'success' })
    } catch (err) {
      addToast({ title: 'Ping failed', description: err instanceof Error ? err.message : 'Please try again.', type: 'error' })
    } finally {
      setPinging(false)
    }
  }

  const profile = useProfile()

  return (
    <div className="min-h-screen space-y-6 bg-gray-50 p-4 sm:p-6">
      {/* Lead Generation Dedicated Banner for Hemant Raj & Lead Gen Team */}
      {isLeadGenAccount({ ...profile, role: getAuthRole() || undefined }) && (
        <div className="rounded-2xl bg-gradient-to-r from-purple-700 via-purple-600 to-indigo-600 p-5 text-white shadow-xl shadow-purple-500/15 border border-purple-400/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-white/15 backdrop-blur-md flex items-center justify-center flex-shrink-0">
              <Sparkles className="w-6 h-6 text-yellow-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider bg-white/20 px-2 py-0.5 rounded-full">Lead Gen Leader</span>
                <h3 className="text-lg font-bold">You are managing the Lead Generation Team!</h3>
              </div>
              <p className="text-xs text-purple-100 mt-0.5">
                Track all 11 specialists, today&apos;s 50 leads/specialist targets (550 team goal), and live Google Form captures.
              </p>
            </div>
          </div>
          <Link href="/lead-gen/dashboard">
            <Button className="bg-white text-purple-700 hover:bg-purple-50 font-bold px-5 py-2.5 shadow-md flex items-center gap-2 whitespace-nowrap">
              Open Lead Gen Dashboard
              <ArrowLeft className="w-4 h-4 rotate-180" />
            </Button>
          </Link>
        </div>
      )}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">Team Dashboard</h1>
          <p className="mt-0.5 text-sm text-gray-500">Welcome back, {profile.name || TL_PROFILE.name}! Here's your team performance.</p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3 py-2">
            <span className="text-xs font-bold text-gray-500">Month:</span>
            <input
              type="month"
              value={dashboardMonth}
              onChange={e => setDashboardMonth(e.target.value)}
              className="text-sm font-medium text-gray-700 focus:outline-none border-none bg-transparent"
            />
            {dashboardMonth && (
              <button onClick={() => setDashboardMonth('')} className="text-gray-400 hover:text-gray-600 font-bold text-sm">×</button>
            )}
          </div>
          <Button
            className="bg-emerald-500 text-white hover:bg-emerald-600 shadow-sm"
            onClick={() => { setPingMemberId(''); setPingMemberName(''); setPingCourse(''); setPingOpen(true) }}
          >
            <Trophy className="mr-2 h-4 w-4" />
            Sale Recorded
          </Button>
          <Button className="bg-orange-500 text-white hover:bg-orange-600" onClick={() => { setForm(emptyMemberForm); setAddOpen(true) }}>
            <Plus className="mr-2 h-4 w-4" />
            Add Team Member
          </Button>
          <div className="text-right">
            <p className="text-xs text-gray-400">Revenue Target</p>
            <p className="text-sm font-bold text-gray-900">{formatCurrency(revenue.total)} / {revenueTarget > 0 ? formatCurrency(revenueTarget) : 'Not set'}</p>
            <p className="text-xs text-gray-500">{profile.company}</p>
          </div>
          <div className="w-24"><Progress value={targetPct} className="h-2" /></div>
          <Badge className={targetPct >= 80 ? 'border-0 bg-emerald-50 text-emerald-700' : 'border-0 bg-orange-50 text-orange-700'}>{targetPct}%</Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {stats.map((stat, i) => (
          <motion.div key={stat.title} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
            <Card
              className="border border-gray-100 bg-white shadow-sm transition-shadow hover:shadow-md cursor-pointer"
              onClick={() => {
                if (stat.title === 'Team Revenue') window.location.href = '/payments'
                else if (stat.title === 'Projected Revenue') window.location.href = '/students'
                else if (stat.title === 'Team Sales') window.location.href = '/sales'
                else if (stat.title === 'Pending Payments') window.location.href = '/payments'
              }}
            >
              <CardContent className="p-5">
                <div className="mb-2 flex items-start justify-between">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-widest text-gray-400">{stat.title}</p>
                    <p className="mt-1 text-2xl font-bold text-gray-900" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{stat.value}</p>
                  </div>
                  <div className={`${stat.light} rounded-xl p-2`}><stat.icon className="h-4 w-4" /></div>
                </div>
                <div className="mb-3 flex items-center gap-2">
                  <span className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-xs font-semibold ${stat.change > 0 ? 'bg-emerald-50 text-emerald-600' : stat.change < 0 ? 'bg-red-50 text-red-500' : 'bg-gray-50 text-gray-500'}`}>
                    {stat.change >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                    {stat.change > 0 ? '+' : ''}{stat.change.toFixed(1)}%
                  </span>
                  <span className="text-xs text-gray-400">vs last month</span>
                </div>
                <Spark data={stat.data} color={stat.color} />
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* ── Team Feedback Section ── */}
      <TeamFeedbackWidget />

      <Card className="border border-gray-100 bg-white shadow-sm">
        <CardHeader className="border-b border-gray-100 pb-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <CardTitle className="flex items-center gap-2 text-lg font-bold"><Trophy className="h-5 w-5 text-yellow-500" />Team Performance</CardTitle>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative w-full sm:w-48">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
                <Input placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} className="h-8 pl-8 text-xs" />
              </div>
              <div className="flex gap-1">
                {([['revenue', 'Revenue'], ['salesCount', 'Sales'], ['conversionRate', 'Conv.']] as const).map(([key, label]) => (
                  <button key={key} onClick={() => setSortBy(key)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${sortBy === key ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  {['Rank', 'Member', 'Sales', 'Revenue', 'Students', 'Conv. Rate', 'Score'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {leaderboard.map((m, i) => {
                  const score = Math.round(m.performance.revenue / 10000 + m.performance.salesCount * 5 + m.performance.conversionRate * 2)
                  return (
                    <tr key={m.id} className="transition-colors hover:bg-gray-50/50">
                      <td className="px-4 py-3">
                        <span className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${i === 0 ? 'bg-yellow-100 text-yellow-700' : i === 1 ? 'bg-gray-100 text-gray-600' : i === 2 ? 'bg-orange-50 text-orange-600' : 'bg-gray-50 text-gray-400'}`}>#{i + 1}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8"><AvatarImage src={m.avatar} /><AvatarFallback className="bg-orange-100 text-xs font-bold text-orange-700">{m.name.split(' ').map(n => n[0]).join('')}</AvatarFallback></Avatar>
                          <div><p className="text-sm font-semibold text-gray-900">{m.name}</p><p className="text-xs text-gray-400">{m.role}</p></div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm font-semibold text-gray-900">{m.performance.salesCount}</td>
                      <td className="px-4 py-3 text-sm font-semibold text-emerald-600">{formatCurrency(m.performance.revenue)}</td>
                      <td className="px-4 py-3 text-sm text-gray-700">{m.performance.studentsAdded}</td>
                      <td className="px-4 py-3"><span className={`text-xs font-semibold ${m.performance.conversionRate > 20 ? 'text-emerald-600' : 'text-orange-500'}`}>{m.performance.conversionRate}%</span></td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-14"><Progress value={Math.min(score / 2, 100)} className="h-1.5" /></div>
                          <span className="text-xs font-bold text-gray-700">{score}</span>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {leaderboard.length === 0 && <div className="py-12 text-center text-gray-400">No members found</div>}
        </CardContent>
      </Card>

      <SalesRecordsPanel
        title="Recent Team Sales"
        subtitle="Edit or cancel pending team sales before payment verification."
        month={dashboardMonth || undefined}
        limit={10}
        onMutated={async () => {
          await Promise.all([loadLeaderDashboard(dashboardMonth), loadMembers()])
        }}
        viewAllHref="/sales"
      />

      {/* ── Sale Recorded Modal ── */}
      <Modal open={pingOpen} onClose={() => setPingOpen(false)} title="🎯 Sale Recorded">
        <div className="space-y-5">
          <p className="text-sm text-gray-500">Select who made the sale — it will appear live on the display board immediately.</p>

          {/* Member selector */}
          <div>
            <label className="mb-2 block text-sm font-semibold text-gray-700">Team Member</label>
            <div className="grid grid-cols-1 gap-2 max-h-52 overflow-y-auto pr-1">
              {/* TL themselves — always shown first */}
              {(() => {
                const tlId = getAuthUserId() || ''
                const tlName = profile.name || ''
                if (!tlId || !tlName) return null
                return (
                  <button
                    key={tlId}
                    onClick={() => { setPingMemberId(tlId); setPingMemberName(tlName) }}
                    className={`flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-left transition-all ${
                      pingMemberId === tlId
                        ? 'border-emerald-500 bg-emerald-50'
                        : 'border-orange-200 bg-orange-50 hover:border-orange-400'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-xl bg-orange-500 flex items-center justify-center text-sm font-bold text-white flex-shrink-0">
                      {tlName.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate">{tlName}</p>
                      <p className="text-xs text-orange-500 font-medium">Team Leader (You)</p>
                    </div>
                    {pingMemberId === tlId && <span className="text-emerald-500 font-bold text-lg">✓</span>}
                  </button>
                )
              })()}
              {/* Team members */}
              {members.filter(m => m.status === 'active' && !NON_SALES_ROLES.includes(m.dbRole)).map(m => (
                <button
                  key={m.id}
                  onClick={() => { setPingMemberId(m.id); setPingMemberName(m.name) }}
                  className={`flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-left transition-all ${
                    pingMemberId === m.id
                      ? 'border-emerald-500 bg-emerald-50'
                      : 'border-gray-100 bg-white hover:border-orange-200 hover:bg-orange-50'
                  }`}
                >
                  <div className="w-9 h-9 rounded-xl bg-orange-100 flex items-center justify-center text-sm font-bold text-orange-700 flex-shrink-0">
                    {m.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate">{m.name}</p>
                    <p className="text-xs text-gray-400">{m.role}</p>
                  </div>
                  {pingMemberId === m.id && (
                    <span className="text-emerald-500 font-bold text-lg">✓</span>
                  )}
                </button>
              ))}
              {members.filter(m => m.status === 'active' && !NON_SALES_ROLES.includes(m.dbRole)).length === 0 && (
                <p className="text-sm text-gray-400 text-center py-4">No active sales members found.</p>
              )}
            </div>
          </div>

          {/* Course field */}
          <div>
            <label className="mb-1 block text-sm font-semibold text-gray-700">Course <span className="text-gray-400 font-normal">(optional)</span></label>
            <Input
              placeholder="e.g. Data Science, Python Bootcamp..."
              value={pingCourse}
              onChange={e => setPingCourse(e.target.value)}
            />
          </div>

          <div className="flex gap-3 pt-1">
            <Button
              className="flex-1 bg-emerald-500 text-white hover:bg-emerald-600 disabled:opacity-50"
              onClick={handlePingSale}
              disabled={pinging || !pingMemberId}
            >
              {pinging ? (
                <span className="flex items-center gap-2"><span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Sending...</span>
              ) : (
                <span className="flex items-center gap-2"><Trophy className="h-4 w-4" />Ping the Display!</span>
              )}
            </Button>
            <Button variant="outline" className="flex-1" onClick={() => setPingOpen(false)}>Cancel</Button>
          </div>
        </div>
      </Modal>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Team Member">
        <div className="space-y-4">
          <FormField label="Full Name" value={form.name} onChange={value => setForm(prev => ({ ...prev, name: value }))} />
          <FormField label="Email" type="email" value={form.email} onChange={value => setForm(prev => ({ ...prev, email: value }))} />
          <FormField label="Phone" type="tel" value={form.phone} onChange={value => setForm(prev => ({ ...prev, phone: value }))} />
          <FormField label="Employee ID" value={(form as any).employeeId || ''} onChange={value => setForm(prev => ({ ...prev, employeeId: value }))} />
          <div>
            <label className="mb-1 block text-sm font-semibold text-gray-700">Role</label>
            <select className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm" value={form.role} onChange={event => setForm(prev => ({ ...prev, role: event.target.value }))}>
              <option>Community Development Intern</option>
              <option>Inside Sales Specialist</option>
            </select>
          </div>
          <FormField label="Joining Date" type="date" value={(form as any).joiningDate || ''} onChange={value => setForm(prev => ({ ...prev, joiningDate: value }))} />
          <div>
            <label className="mb-1 block text-sm font-semibold text-gray-700">Status</label>
            <select className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm" value={form.status} onChange={event => setForm(prev => ({ ...prev, status: event.target.value as MemberStatus }))}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <Button className="flex-1 bg-orange-500 text-white hover:bg-orange-600" onClick={handleAddMember}>Add Member</Button>
            <Button variant="outline" className="flex-1" onClick={() => setAddOpen(false)}>Cancel</Button>
          </div>
        </div>
      </Modal>

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}

// ─── Export Call Report Button ─────────────────────────────────────────────────
function ExportCallReportButton({ leaderId, teamName }: { leaderId: string; teamName: string }) {
  const [showDashboard, setShowDashboard] = useState(false)

  return (
    <>
      <Button
        size="sm"
        className="bg-teal-600 hover:bg-teal-700 text-white shadow-sm"
        onClick={() => setShowDashboard(true)}
      >
        <BarChart3 className="w-3.5 h-3.5 mr-1.5" /> Call Analytics
      </Button>
      <AnimatePresence>
        {showDashboard && (
          <TeamCallReportDashboard leaderId={leaderId} teamName={teamName} onClose={() => setShowDashboard(false)} />
        )}
      </AnimatePresence>
    </>
  )
}

// ─── Export Individual Member Call History ─────────────────────────────────────
function ExportMemberCallsButton({ memberId, memberName }: { memberId: string; memberName: string }) {
  return <MemberCallAnalyticsV2 memberId={memberId} memberName={memberName} />
}

export default function TeamLeadsPage() {
  const [role, setRole] = React.useState<string | null>(null)

  useEffect(() => {
    setRole(getAuthRole())
  }, [])

  // Still resolving role from localStorage — avoid rendering the wrong view
  if (role === null) return null

  if (role === 'teamlead') return <TeamLeadDashboard />
  if (role === 'admin' || role === 'hr') return <AdminTeamLeaders canEdit={role === 'admin'} />

  // Any other role (teammember, tech, etc.) has no access to this page
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="text-center text-gray-500">
        <p className="text-sm">You do not have permission to view this page.</p>
      </div>
    </div>
  )
}
