'use client'

import React, { useEffect, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Users, Mail, Phone, Calendar, RefreshCw, ArrowLeft,
  DollarSign, ShoppingCart, TrendingUp, ChevronRight, Target,
  X, Search, CreditCard, UserCheck, BarChart3,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { authFetch } from '@/lib/auth'
import { formatCurrency, cn, getInitials, formatDate } from '@/lib/utils'
import { AdyapanLoader } from '@/components/ui/adyapan-loader'
import { MemberCallAnalyticsV2 } from '@/components/admin/member-call-analytics'

const NON_SALES_ROLES = ['TECH', 'TECH_LEAD', 'HR', 'OPERATIONAL_HEAD']

// ─── Lead status config ──────────────────────────────────────────────────────
const LEAD_STATUS_CONFIG: Record<string, { label: string; color: string; dot: string }> = {
  NEW:            { label: 'New',          color: 'bg-blue-100 text-blue-700',    dot: 'bg-blue-500' },
  CONNECTED:      { label: 'Connected',    color: 'bg-teal-100 text-teal-700',    dot: 'bg-teal-500' },
  INTERESTED:     { label: 'Interested',   color: 'bg-purple-100 text-purple-700', dot: 'bg-purple-500' },
  DEMO_SCHEDULED: { label: 'Demo',         color: 'bg-cyan-100 text-cyan-700',    dot: 'bg-cyan-500' },
  CONVERTED:      { label: 'Converted ✓', color: 'bg-green-100 text-green-700',  dot: 'bg-green-500' },
  LOST:           { label: 'Lost',         color: 'bg-gray-100 text-gray-500',    dot: 'bg-gray-400' },
}

type TeamMember = {
  id: string
  name: string
  email: string
  phone: string
  avatar: string
  role: string
  dbRole: string
  status: 'active' | 'inactive'
  joinedAt: Date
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

type TeamLeader = {
  id: string
  name: string
  email: string
  mobile: string
  employeeId: string
  designation: string
  joiningDate: string
  teamId: string
  teamName: string
  memberCount: number
  revenue: number
  sales: number
}

// Avatar colors for team leaders
const AVATAR_COLORS = [
  'from-orange-400 to-orange-600',
  'from-blue-400 to-blue-600',
  'from-emerald-400 to-emerald-600',
  'from-purple-400 to-purple-600',
  'from-rose-400 to-rose-600',
  'from-indigo-400 to-indigo-600',
  'from-teal-400 to-teal-600',
  'from-amber-400 to-amber-600',
]

function getAvatarColor(index: number) {
  return AVATAR_COLORS[index % AVATAR_COLORS.length]
}


// ─── 360° Member Profile Panel (same as admin) ──────────────────────────────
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

  useEffect(() => { fetchLeads() }, [])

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
      } catch {}
    }
    fetchPerf()
  }, [member.id])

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
          {/* OVERVIEW */}
          {(activeTab === 'overview' || (isNonSales && activeTab !== 'history')) && (
            <div className="p-5 space-y-4">
              <div className="bg-gray-50 rounded-2xl p-4 space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-3">Contact</h3>
                <div className="flex items-center gap-3 text-sm text-gray-700"><Mail className="w-4 h-4 text-gray-400 flex-shrink-0" /><span className="truncate">{member.email}</span></div>
                <div className="flex items-center gap-3 text-sm text-gray-700"><Phone className="w-4 h-4 text-gray-400 flex-shrink-0" /><span>{member.phone || '—'}</span></div>
                <div className="flex items-center gap-3 text-sm text-gray-700"><Calendar className="w-4 h-4 text-gray-400 flex-shrink-0" /><span>Joined {member.joinedAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span></div>
              </div>
              <div>
                <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-3">Performance</h3>
                {!isNonSales ? (
                  <div className="grid grid-cols-3 gap-3">
                    {salesStats.map(s => (
                      <div key={s.label} className={cn('rounded-xl p-3 text-center', s.bg)}>
                        <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center mx-auto mb-1.5', s.bg)}><s.icon className={cn('w-4 h-4', s.color)} /></div>
                        <p className="text-lg font-bold text-gray-900 leading-none">{s.value}</p>
                        <p className="text-[10px] text-gray-500 mt-0.5 font-medium">{s.label}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="bg-blue-50 rounded-xl p-4"><p className="text-xs font-semibold text-blue-500 uppercase mb-1">Department</p><p className="text-sm font-bold text-blue-800">{member.dbRole === 'HR' ? 'HR' : 'Technology'}</p></div>
                    <div className="bg-indigo-50 rounded-xl p-4"><p className="text-xs font-semibold text-indigo-500 uppercase mb-1">Role</p><p className="text-sm font-bold text-indigo-800">{member.designation || member.role || '—'}</p></div>
                  </div>
                )}
              </div>
              {!isNonSales && member.performance.leadsTotal > 0 && (
                <div className="bg-gray-50 rounded-2xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400">Conversion Rate</h3>
                    <span className="text-lg font-bold text-gray-900">{member.performance.conversionRate}%</span>
                  </div>
                  <Progress value={member.performance.conversionRate} className="h-2" />
                  <p className="text-xs text-gray-500 mt-1.5">{member.performance.leadsConverted} converted out of {member.performance.leadsTotal} leads</p>
                </div>
              )}
            </div>
          )}

          {/* LEADS TAB */}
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
              {!leadsLoading && leadsError && <div className="p-4 text-sm text-red-500 text-center">{leadsError}</div>}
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
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* HISTORY TAB */}
          {activeTab === 'history' && (!isNonSales || member.dbRole === 'HR') && (() => {
            if (leadsLoading) return <div className="flex items-center justify-center py-12"><AdyapanLoader message="Loading" size="sm" /></div>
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
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-100 bg-gray-50 flex-shrink-0">
                  <p className="text-xs text-gray-400">Updated {new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</p>
                  <div className="flex items-center gap-3">
                    <MemberCallAnalyticsV2 memberId={member.id} memberName={member.name} />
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


// ─── Team Members View (shown when a leader card is clicked - View Details) ──
function TeamMembersView({
  leader,
  onBack,
  targets,
  onSetTarget,
}: {
  leader: TeamLeader
  onBack: () => void
  targets: Record<string, number>
  onSetTarget: (user: { id: string; name: string; role: string }) => void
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
          setMembers((data.teamMembers || []).map((m: any) => ({
            id: m.id,
            name: m.name,
            email: m.email,
            phone: m.mobile || '',
            avatar: '',
            role: m.designation || 'Sales Executive',
            dbRole: m.role || 'SALES_MEMBER',
            status: (m.isActive ? 'active' : 'inactive') as 'active' | 'inactive',
            joinedAt: m.joiningDate ? new Date(m.joiningDate) : new Date(),
            targetSales: 10,
            employeeId: m.employeeId || '',
            designation: m.designation || '',
            specialization: m.specialization || '',
            employmentType: m.employmentType || 'Full Time',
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
    <div className="space-y-6">
      {/* Back */}
      <button onClick={onBack} className="flex items-center gap-2 text-sm text-gray-500 hover:text-orange-500 transition-colors">
        <ArrowLeft className="w-4 h-4" />
        Back to Team Leaders
      </button>

      {/* Team header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{leader.name}'s Team</h1>
          <p className="mt-1 text-sm text-gray-500">{leader.teamName} · {members.length} members</p>
        </div>
        <div className="relative w-64">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search members..." className="pl-10" />
        </div>
      </div>

      {/* Loading */}
      {loading && <div className="flex items-center justify-center py-20"><AdyapanLoader message="Loading members" /></div>}

      {/* Error */}
      {!loading && error && <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-3 text-sm text-red-600">{error}</div>}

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
                className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 transition-all duration-200 hover:shadow-md hover:border-orange-200"
              >
                {/* Avatar & Status */}
                <div className="flex items-start justify-between mb-4">
                  <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center text-white text-sm font-bold shadow-md", isNonSales ? "bg-gradient-to-br from-blue-500 to-indigo-600 shadow-blue-500/20" : "bg-gradient-to-br from-orange-400 to-orange-600 shadow-orange-500/20")}>
                    {initials}
                  </div>
                  <Badge variant={member.status === 'active' ? 'success' : 'secondary'} className="text-[10px]">
                    {member.status}
                  </Badge>
                </div>

                {/* Name & Role */}
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">{member.name}</h3>
                <p className="text-xs text-gray-500 mt-0.5">{member.designation || member.role}</p>

                {/* Stats for sales members */}
                {!isNonSales && (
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

                {/* View Calls History */}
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

                {/* Set Target */}
                {!NON_SALES_ROLES.includes(member.dbRole) && (
                  <button
                    onClick={() => onSetTarget({ id: member.id, name: member.name, role: 'SALES_MEMBER' })}
                    className="w-full mt-2 text-xs font-semibold text-purple-600 border border-purple-200 rounded-lg py-1.5 hover:bg-purple-50 transition-colors flex items-center justify-center gap-1"
                  >
                    <Target className="w-3 h-3" /> {targets[member.id] ? `Target: ${formatCurrency(targets[member.id])}` : 'Set Target'}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* MemberProfile360 History Panel */}
      <AnimatePresence>
        {selected && selectedTab === 'history' && (
          <MemberProfile360 member={selected} onClose={() => { setSelected(null); setSelectedTab('overview') }} initialTab="history" />
        )}
      </AnimatePresence>

      {/* MemberProfile360 Overview Panel */}
      <AnimatePresence>
        {selected && selectedTab === 'overview' && (
          <MemberProfile360 member={selected} onClose={() => { setSelected(null); setSelectedTab('overview') }} initialTab="overview" />
        )}
      </AnimatePresence>
    </div>
  )
}


// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ManagerTeamLeadersPage() {
  const [teamLeaders, setTeamLeaders] = useState<TeamLeader[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedTL, setSelectedTL] = useState<TeamLeader | null>(null)
  const [callHistoryMember, setCallHistoryMember] = useState<TeamMember | null>(null)

  // Revenue Target state
  const [targetModalOpen, setTargetModalOpen] = useState(false)
  const [targetUser, setTargetUser] = useState<{ id: string; name: string; role: string } | null>(null)
  const [targetAmount, setTargetAmount] = useState('')
  const [targets, setTargets] = useState<Record<string, number>>({})
  const [savingTarget, setSavingTarget] = useState(false)

  async function loadTeamLeaders() {
    setLoading(true)
    setError('')
    try {
      const res = await authFetch('/manager/team-leaders')
      const json = await res.json()
      if (!res.ok || !json.success) throw new Error(json.message || 'Failed to load team leaders')
      setTeamLeaders((json.teamLeaders ?? json.data?.teamLeaders ?? []).map((tl: any) => ({
        id: tl.id,
        name: tl.name || '',
        email: tl.email || '',
        mobile: tl.mobile || '',
        employeeId: tl.employeeId || '',
        designation: tl.designation || '',
        joiningDate: tl.joiningDate || '',
        teamId: tl.teamId || '',
        teamName: tl.teamName || '',
        memberCount: tl.memberCount ?? 0,
        revenue: tl.revenue ?? 0,
        sales: tl.sales ?? 0,
      })))
    } catch (err: any) {
      setError(err.message || 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  async function loadTargets() {
    try {
      const month = new Date().getMonth() + 1
      const year = new Date().getFullYear()
      const res = await authFetch(`/manager/revenue-targets?month=${month}&year=${year}`)
      const data = await res.json()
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
    if (isNaN(amount) || amount <= 0) return
    setSavingTarget(true)
    try {
      const month = new Date().getMonth() + 1
      const year = new Date().getFullYear()
      const res = await authFetch('/manager/revenue-targets', {
        method: 'POST',
        body: JSON.stringify({ userId: targetUser.id, amount, month, year }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to save target')
      setTargets(prev => ({ ...prev, [targetUser.id]: amount }))
      setTargetModalOpen(false)
      setTargetUser(null)
      setTargetAmount('')
    } catch (err) {
      console.error('Failed to save target:', err)
    } finally {
      setSavingTarget(false)
    }
  }

  function openSetTarget(user: { id: string; name: string; role: string }) {
    setTargetUser(user)
    setTargetAmount(targets[user.id] ? String(targets[user.id]) : '')
    setTargetModalOpen(true)
  }

  useEffect(() => {
    loadTeamLeaders()
    loadTargets()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <AdyapanLoader message="Loading team leaders" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
          <button onClick={loadTeamLeaders} className="ml-3 text-orange-500 underline text-xs">Retry</button>
        </div>
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      <AnimatePresence mode="wait">
        {selectedTL ? (
          <TeamMembersView
            key="members"
            leader={selectedTL}
            onBack={() => setSelectedTL(null)}
            targets={targets}
            onSetTarget={openSetTarget}
          />
        ) : (
          <motion.div
            key="list"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-6"
          >
            {/* Header */}
            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Team Leaders</h1>
                <p className="text-sm text-gray-500 mt-1">{teamLeaders.length} team leader{teamLeaders.length !== 1 ? 's' : ''} under your management</p>
              </div>
              <button onClick={loadTeamLeaders} disabled={loading} className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:border-orange-300 hover:text-orange-600 transition-all disabled:opacity-50">
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Refresh
              </button>
            </motion.div>

            {/* Team Leader Cards */}
            {teamLeaders.length === 0 ? (
              <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-8 text-center">
                <Users className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                <p className="text-sm text-gray-500">No team leaders found.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {teamLeaders.map((tl, i) => {
                  const initials = getInitials(tl.name)
                  const convRate = tl.sales > 0 ? Math.round((tl.sales / Math.max(tl.sales, 1)) * 100) : 0

                  return (
                    <motion.div
                      key={tl.id}
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.06 }}
                      className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl overflow-hidden hover:shadow-lg transition-all group"
                    >
                      {/* Colored top bar */}
                      <div className={cn('h-1.5 bg-gradient-to-r', getAvatarColor(i))} />

                      <div className="p-5">
                        {/* Header */}
                        <div className="flex items-start gap-4">
                          <div className={cn(
                            'w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0 bg-gradient-to-br shadow-lg',
                            getAvatarColor(i)
                          )}>
                            <span className="text-lg font-bold text-white">{initials}</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <h3 className="text-base font-bold text-gray-900 dark:text-white truncate">{tl.name}</h3>
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-700">
                                Active
                              </span>
                            </div>
                            <p className="text-xs text-orange-600 font-medium mt-0.5">{tl.designation || 'Team Leader'}</p>
                            <span className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 bg-orange-50 dark:bg-orange-900/20 text-orange-600 rounded-lg text-xs font-semibold">
                              <Users className="w-3 h-3" />
                              {tl.teamName}
                            </span>
                          </div>
                        </div>

                        {/* Contact */}
                        <div className="mt-4 space-y-2">
                          <div className="flex items-center gap-2 text-xs text-gray-500">
                            <Mail className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                            <span className="truncate">{tl.email}</span>
                          </div>
                          {tl.mobile && (
                            <div className="flex items-center gap-2 text-xs text-gray-500">
                              <Phone className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                              <span>{tl.mobile}</span>
                            </div>
                          )}
                          {tl.joiningDate && (
                            <div className="flex items-center gap-2 text-xs text-gray-500">
                              <Calendar className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                              <span>Joined {formatDate(tl.joiningDate)}</span>
                            </div>
                          )}
                        </div>

                        {/* Stats */}
                        <div className="grid grid-cols-3 gap-3 mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
                          <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-xl p-3 text-center">
                            <DollarSign className="w-4 h-4 text-emerald-500 mx-auto mb-1" />
                            <p className="text-sm font-bold text-gray-900 dark:text-white">{formatCurrency(tl.revenue)}</p>
                            <p className="text-[10px] text-gray-500 mt-0.5">Revenue</p>
                          </div>
                          <div className="bg-indigo-50 dark:bg-indigo-900/20 rounded-xl p-3 text-center">
                            <ShoppingCart className="w-4 h-4 text-indigo-500 mx-auto mb-1" />
                            <p className="text-sm font-bold text-gray-900 dark:text-white">{tl.sales}</p>
                            <p className="text-[10px] text-gray-500 mt-0.5">Sales</p>
                          </div>
                          <div className="bg-orange-50 dark:bg-orange-900/20 rounded-xl p-3 text-center">
                            <TrendingUp className="w-4 h-4 text-orange-500 mx-auto mb-1" />
                            <p className="text-sm font-bold text-gray-900 dark:text-white">{convRate}%</p>
                            <p className="text-[10px] text-gray-500 mt-0.5">Conv%</p>
                          </div>
                        </div>

                        {/* Actions — View Details button */}
                        <div className="flex gap-2 mt-4 pt-3 border-t border-gray-100 dark:border-gray-800">
                          <div className="flex-1" onClick={(e) => e.stopPropagation()}>
                            <MemberCallAnalyticsV2 memberId={tl.id} memberName={tl.name} />
                          </div>
                          <button
                            onClick={() => setSelectedTL(tl)}
                            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-3 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-semibold transition-colors"
                          >
                            View Details
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* View Calls History button */}
                        <button
                          onClick={() => setCallHistoryMember({
                            id: tl.id,
                            name: tl.name,
                            email: tl.email,
                            phone: tl.mobile || '',
                            avatar: '',
                            role: 'Team Leader',
                            dbRole: 'TEAM_LEADER',
                            status: 'active',
                            joinedAt: tl.joiningDate ? new Date(tl.joiningDate) : new Date(),
                            targetSales: 0,
                            employeeId: tl.employeeId || '',
                            designation: tl.designation || 'Team Leader',
                            specialization: '',
                            employmentType: 'Full Time',
                            performance: { revenue: tl.revenue, pendingAmount: 0, salesCount: tl.sales, conversionRate: 0, leadsTotal: 0, leadsConverted: 0, studentsAdded: 0 },
                          })}
                          className="w-full mt-2 text-xs font-semibold text-teal-600 border border-teal-200 rounded-lg py-1.5 hover:bg-teal-50 transition-colors flex items-center justify-center gap-1"
                        >
                          <Phone className="w-3 h-3" /> View Calls History
                        </button>

                        {/* Set Target button */}
                        <button
                          onClick={() => openSetTarget({ id: tl.id, name: tl.name, role: 'TEAM_LEADER' })}
                          className="w-full mt-2 text-xs font-semibold text-purple-600 border border-purple-200 rounded-lg py-1.5 hover:bg-purple-50 transition-colors flex items-center justify-center gap-1"
                        >
                          <Target className="w-3 h-3" /> {targets[tl.id] ? `Target: ${formatCurrency(targets[tl.id])}` : 'Set Target'}
                        </button>

                        {/* Member count */}
                        <div className="mt-3 text-center">
                          <span className="text-xs text-gray-400">{tl.memberCount} team member{tl.memberCount !== 1 ? 's' : ''}</span>
                        </div>
                      </div>
                    </motion.div>
                  )
                })}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Call History Panel for TL */}
      <AnimatePresence>
        {callHistoryMember && (
          <MemberProfile360
            member={callHistoryMember}
            onClose={() => setCallHistoryMember(null)}
            initialTab="history"
          />
        )}
      </AnimatePresence>

      {/* Set Target Modal */}
      {targetModalOpen && targetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setTargetModalOpen(false)} />
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative z-10 w-full max-w-sm bg-white rounded-2xl shadow-2xl p-6"
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-gray-900">Set Revenue Target</h2>
              <button onClick={() => setTargetModalOpen(false)} className="p-1 rounded-lg hover:bg-gray-100">
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            <p className="text-sm text-gray-600 mb-4">
              Set monthly revenue target for <strong>{targetUser.name}</strong>. An email notification will be sent.
            </p>
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-semibold text-gray-700">Target Amount (₹)</label>
                <input
                  type="number"
                  value={targetAmount}
                  onChange={e => setTargetAmount(e.target.value)}
                  placeholder="e.g. 50000"
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-400"
                />
              </div>
              <div className="flex gap-3">
                <Button
                  className="flex-1 bg-orange-500 text-white hover:bg-orange-600"
                  onClick={handleSaveTarget}
                  disabled={savingTarget || !targetAmount}
                >
                  {savingTarget ? 'Saving...' : 'Save & Send Email'}
                </Button>
                <Button variant="outline" className="flex-1" onClick={() => setTargetModalOpen(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  )
}
