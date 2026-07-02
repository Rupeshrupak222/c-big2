"use client"

import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Progress } from '@/components/ui/progress'
import { Modal } from '@/components/ui/modal'
import { ToastContainer, useToast } from '@/components/ui/toast'
import { Search, Plus, Edit, Trash2, Eye, Users, DollarSign, Target, UserCheck, Phone, Mail, X, RefreshCw } from 'lucide-react'
import { TL_MEMBERS } from '@/data/team-lead-data'
import { authFetch, getAuthUserId } from '@/lib/auth'
import { formatCurrency, cn } from '@/lib/utils'

type MemberStatus = 'active' | 'inactive'
interface Member { id: string; name: string; email: string; phone: string; avatar: string; role: string; status: MemberStatus; joinedAt: Date; targetSales: number; performance: { revenue: number; salesCount: number; conversionRate: number; leadsAssigned: number; leadsConverted: number; studentsAdded: number } }

const LEAD_STATUS_CFG: Record<string, { label: string; color: string; dot: string }> = {
  NEW:            { label: 'New',          color: 'bg-blue-100 text-blue-700',    dot: 'bg-blue-500' },
  CONNECTED:      { label: 'Connected',    color: 'bg-teal-100 text-teal-700',    dot: 'bg-teal-500' },
  INTERESTED:     { label: 'Interested',   color: 'bg-purple-100 text-purple-700', dot: 'bg-purple-500' },
  DEMO_SCHEDULED: { label: 'Demo',         color: 'bg-cyan-100 text-cyan-700',    dot: 'bg-cyan-500' },
  CONVERTED:      { label: 'Sale ✓',      color: 'bg-green-100 text-green-700',  dot: 'bg-green-500' },
  LOST:           { label: 'Lost',         color: 'bg-gray-100 text-gray-500',    dot: 'bg-gray-400' },
}

const emptyForm = { name: '', email: '', phone: '', password: '', role: 'Sales Executive', targetSales: '10', status: 'active' as MemberStatus }
export function TLTeamMembers() {
  const [members, setMembers] = useState<Member[]>(TL_MEMBERS)
  const [search, setSearch] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [viewOpen, setViewOpen] = useState(false)
  const [viewTab, setViewTab] = useState<'overview'|'leads'|'history'>('overview')
  const [viewLeads, setViewLeads] = useState<any[]>([])
  const [viewLeadStats, setViewLeadStats] = useState({ total:0, connected:0, interested:0, demoScheduled:0, converted:0, lost:0 })
  const [viewLeadsLoading, setViewLeadsLoading] = useState(false)
  const [viewLeadFilter, setViewLeadFilter] = useState('all')
  const [viewLeadSearch, setViewLeadSearch] = useState('')
  const [updatingLeadId, setUpdatingLeadId] = useState<string|null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [selected, setSelected] = useState<Member | null>(null)
  const [form, setForm] = useState(emptyForm)
  const { toasts, addToast, removeToast } = useToast()

  useEffect(() => {
    loadMembers()
  }, [])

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
        status: member.isActive ? 'active' : 'inactive',
        joinedAt: member.joiningDate ? new Date(member.joiningDate) : new Date(),
        targetSales: 10,
        performance: {
          revenue: Number(member.revenue || 0),
          salesCount: Number(member.salesCount || 0),
          conversionRate: Number(member.conversionRate || 0),
          leadsAssigned: Number(member.leadsTotal || 0),
          leadsConverted: Number(member.leadsConverted || 0),
          studentsAdded: Number(member.studentsAdded || 0),
        },
      })))
    } catch (err) {
      addToast({ title: 'Unable to load', description: err instanceof Error ? err.message : 'Please try again.', type: 'error' })
    }
  }

  const filtered = members.filter(m => m.name.toLowerCase().includes(search.toLowerCase()) || m.email.toLowerCase().includes(search.toLowerCase()))

  async function handleAdd() {
    if (!form.name || !form.email) { addToast({ title: 'Error', description: 'Name and email required.', type: 'error' }); return }
    const userId = getAuthUserId()
    if (!userId) { addToast({ title: 'Login missing', description: 'Please login again as a real team leader.', type: 'error' }); return }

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
      setAddOpen(false)
      setForm(emptyForm)
      addToast({ title: 'Member Added', description: `${form.name} added to your team.`, type: 'success' })
    } catch (err) {
      addToast({ title: 'Unable to add', description: err instanceof Error ? err.message : 'Please try again.', type: 'error' })
    }
  }

  function openEdit(m: Member) { setSelected(m); setForm({ name: m.name, email: m.email, phone: m.phone, password: '', role: m.role, targetSales: m.targetSales.toString(), status: m.status }); setEditOpen(true) }

  async function handleEdit() {
    if (!selected) return
    const userId = getAuthUserId()
    if (!userId) { addToast({ title: 'Login missing', description: 'Please login again as a real team leader.', type: 'error' }); return }

    try {
      const response = await authFetch(`/team-leader/team-members/${selected.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: form.name.trim(),
          mobile: form.phone.trim(),
          designation: form.role,
          specialization: form.role,
          isActive: form.status === 'active',
        }),
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.message || 'Unable to update team member.')

      await loadMembers()
      setEditOpen(false)
      addToast({ title: 'Updated', description: `${form.name} saved.`, type: 'success' })
    } catch (err) {
      addToast({ title: 'Unable to update', description: err instanceof Error ? err.message : 'Please try again.', type: 'error' })
    }
  }

  async function handleDelete() {
    if (!selected) return
    const userId = getAuthUserId()
    if (!userId) { addToast({ title: 'Login missing', description: 'Please login again as a real team leader.', type: 'error' }); return }

    try {
      const response = await authFetch(`/team-leader/team-members/${selected.id}`, {
        method: 'DELETE',
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.message || 'Unable to remove team member.')

      setMembers(prev => prev.filter(m => m.id !== selected.id)); setDeleteOpen(false)
      addToast({ title: 'Removed', description: `${selected.name} removed from your team.`, type: 'info' })
    } catch (err) {
      addToast({ title: 'Unable to remove', description: err instanceof Error ? err.message : 'Please try again.', type: 'error' })
    }
  }

  const activeCount = members.filter(m => m.status === 'active').length
  const totalRev = members.reduce((s, m) => s + m.performance.revenue, 0)

  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null)

  async function fetchMemberLeads(memberId: string) {
    setViewLeadsLoading(true)
    try {
      const res = await authFetch(`/team-leader/members/${memberId}/leads`)
      if (!res.ok) { console.error('Member leads fetch failed:', res.status); return }
      const data = await res.json()
      if (data.success) {
        setViewLeads(data.leads || [])
        setViewLeadStats(data.stats || viewLeadStats)
        setLastRefreshed(new Date())
      }
    } catch (e) { console.error('Member leads exception:', e) }
    finally { setViewLeadsLoading(false) }
  }

  // Auto-refresh every 2 minutes when view modal is open
  useEffect(() => {
    if (!viewOpen || !selected) return
    const interval = setInterval(() => {
      fetchMemberLeads(selected.id)
    }, 2 * 60 * 1000) // 2 minutes
    return () => clearInterval(interval)
  }, [viewOpen, selected?.id])

  async function updateLeadStatus(memberId: string, leadId: string, status: string) {
    const prev = viewLeads.find(l => l.id === leadId)?.status
    setViewLeads(p => p.map(l => l.id === leadId ? { ...l, status } : l))
    setUpdatingLeadId(leadId)
    try {
      await authFetch(`/team-leader/members/${memberId}/leads/${leadId}`, {
        method: 'PATCH', body: JSON.stringify({ status }),
      })
      setViewLeadStats(s => {
        const n = { ...s }
        if (prev === 'CONNECTED') n.connected = Math.max(0, n.connected - 1)
        if (prev === 'INTERESTED') n.interested = Math.max(0, n.interested - 1)
        if (prev === 'CONVERTED') n.converted = Math.max(0, n.converted - 1)
        if (status === 'CONNECTED') n.connected += 1
        if (status === 'INTERESTED') n.interested += 1
        if (status === 'CONVERTED') n.converted += 1
        return n
      })
    } catch { setViewLeads(p => p.map(l => l.id === leadId ? { ...l, status: prev } : l)) }
    finally { setUpdatingLeadId(null) }
  }

  function MemberView({ member }: { member: Member }) {
    return (
      <div className="-mx-6 -mb-6">
        {/* Header */}
        <div className="bg-gradient-to-br from-orange-500 to-orange-600 px-6 py-5 text-white">
          <div className="flex items-center gap-4 mb-4">
            <Avatar className="h-14 w-14 border-2 border-white/30">
              <AvatarImage src={member.avatar} />
              <AvatarFallback className="bg-white/20 text-white font-bold text-lg">{member.name.split(' ').map(n=>n[0]).join('')}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <h3 className="text-lg font-bold text-white truncate">{member.name}</h3>
              <p className="text-orange-100 text-sm">{member.email}</p>
              <p className="text-orange-200 text-xs">{member.phone} • {member.role}</p>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {[
              { label: 'Leads', value: viewLeadStats.total || member.performance.leadsAssigned },
              { label: 'Connected', value: viewLeadStats.connected },
              { label: 'Interested', value: viewLeadStats.interested },
              { label: 'Converted', value: viewLeadStats.converted || member.performance.leadsConverted },
            ].map(s => (
              <div key={s.label} className="bg-white/15 rounded-xl p-2 text-center">
                <p className="text-base font-bold leading-none">{s.value}</p>
                <p className="text-[10px] text-orange-200 mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-100">
          {(['overview','leads','history'] as const).map(tab => (
            <button key={tab} onClick={() => {
              setViewTab(tab as any)
              if ((tab === 'leads' || tab === 'history') && viewLeads.length === 0) fetchMemberLeads(member.id)
            }}
              className={cn('flex-1 py-3 text-xs sm:text-sm font-semibold transition-colors border-b-2',
                viewTab === tab ? 'border-orange-500 text-orange-600' : 'border-transparent text-gray-500 hover:text-gray-800')}>
              {tab === 'overview' ? 'Overview' : tab === 'leads' ? `Leads${viewLeadStats.total ? ` (${viewLeadStats.total})` : ''}` : 'History'}
            </button>
          ))}
        </div>

        {/* Overview */}
        {viewTab === 'overview' && (
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-3 gap-3">
              {[['Revenue', formatCurrency(member.performance.revenue)],['Sales', member.performance.salesCount.toString()],['Students', member.performance.studentsAdded.toString()],['Conv. Rate', `${member.performance.conversionRate}%`],['Leads', (viewLeadStats.total || member.performance.leadsAssigned).toString()],['Converted', (viewLeadStats.converted || member.performance.leadsConverted).toString()]].map(([k,v]) => (
                <div key={k} className="bg-gray-50 rounded-xl p-3 text-center">
                  <p className="text-sm font-bold text-gray-900">{v}</p>
                  <p className="text-[10px] text-gray-400 mt-0.5">{k}</p>
                </div>
              ))}
            </div>
            <button onClick={() => { setViewTab('leads'); if (viewLeads.length === 0) fetchMemberLeads(member.id) }}
              className="w-full bg-orange-500 hover:bg-orange-600 text-white rounded-xl py-3 font-semibold text-sm flex items-center justify-center gap-2 transition-colors">
              <Target className="w-4 h-4" /> View Leads &amp; Call History
            </button>
          </div>
        )}

        {/* Leads tab */}
        {viewTab === 'leads' && (
          <div>
            <div className="grid grid-cols-5 gap-px bg-gray-100 border-b">
              {[['Total', viewLeadStats.total,'text-gray-700'],['Connected', viewLeadStats.connected,'text-teal-600'],['Interested', viewLeadStats.interested,'text-purple-600'],['Demo', viewLeadStats.demoScheduled,'text-cyan-600'],['Converted', viewLeadStats.converted,'text-green-600']].map(([l,v,c]) => (
                <div key={String(l)} className="bg-white py-3 text-center">
                  <p className={cn('text-base font-bold', String(c))}>{v}</p>
                  <p className="text-[10px] text-gray-400 mt-0.5">{l}</p>
                </div>
              ))}
            </div>
            <div className="p-3 border-b space-y-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                <input value={viewLeadSearch} onChange={e => setViewLeadSearch(e.target.value)} placeholder="Search name or phone..."
                  className="w-full pl-8 pr-3 py-2 text-xs border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400 bg-gray-50" />
              </div>
              <div className="flex gap-1.5 overflow-x-auto" style={{scrollbarWidth:'none'}}>
                {['all','NEW','CONNECTED','INTERESTED','DEMO_SCHEDULED','CONVERTED','LOST'].map(s => (
                  <button key={s} onClick={() => setViewLeadFilter(s)}
                    className={cn('px-2.5 py-1 rounded-lg text-[10px] font-semibold whitespace-nowrap flex-shrink-0',
                      viewLeadFilter === s ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200')}>
                    {s === 'all' ? 'All' : (LEAD_STATUS_CFG[s]?.label || s)}
                  </button>
                ))}
              </div>
            </div>
            {viewLeadsLoading && <div className="flex items-center justify-center py-10"><div className="w-6 h-6 border-2 border-orange-400 border-t-transparent rounded-full animate-spin" /></div>}
            {/* Day-wise grouped leads */}
            {!viewLeadsLoading && (() => {
              const filtered = viewLeads.filter(l =>
                (!viewLeadSearch || l.name?.toLowerCase().includes(viewLeadSearch.toLowerCase()) || l.mobile?.includes(viewLeadSearch)) &&
                (viewLeadFilter === 'all' || l.status === viewLeadFilter)
              )
              if (filtered.length === 0) return <div className="flex flex-col items-center py-10 text-gray-400"><Target className="w-8 h-8 mb-2 opacity-30" /><p className="text-sm">No leads found</p></div>
              // Group by date (updatedAt)
              const grouped: Record<string, any[]> = {}
              filtered.forEach(l => {
                const d = l.updatedAt ? new Date(l.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Unknown'
                grouped[d] = grouped[d] || []
                grouped[d].push(l)
              })
              return (
                <div className="overflow-y-auto max-h-96">
                  {Object.entries(grouped).map(([date, dayLeads]) => (
                    <div key={date}>
                      <div className="px-4 py-2 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
                        <p className="text-xs font-bold text-gray-500">{date}</p>
                        <span className="text-[10px] text-gray-400">{dayLeads.length} leads</span>
                      </div>
                      {dayLeads.map(lead => {
                        const cfg = LEAD_STATUS_CFG[lead.status] || LEAD_STATUS_CFG.NEW
                        return (
                          <div key={lead.id} className="px-4 py-3 border-b border-gray-50 hover:bg-gray-50">
                            <div className="flex items-center gap-3">
                              <span className={cn('w-2 h-2 rounded-full block flex-shrink-0', cfg.dot)} />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-sm font-semibold text-gray-900 truncate">{lead.name || 'Unknown'}</p>
                                  <Badge className={cn('text-[9px] border-0 flex-shrink-0', cfg.color)}>{cfg.label}</Badge>
                                </div>
                                <span className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                                  <Phone className="w-3 h-3" />{lead.mobile || '—'}
                                  {lead.source && <span className="text-gray-300">•</span>}
                                  {lead.source && <span className="text-gray-400">{lead.source}</span>}
                                </span>
                              </div>
                              <div className="flex-shrink-0">
                                {updatingLeadId === lead.id
                                  ? <div className="w-4 h-4 border-2 border-orange-400 border-t-transparent rounded-full animate-spin" />
                                  : <select value={lead.status} onChange={e => updateLeadStatus(member.id, lead.id, e.target.value)}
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
                  ))}
                </div>
              )
            })()}
          </div>
        )}
        {/* History tab — day-wise call summary */}
        {viewTab === 'history' && (
          <div className="flex flex-col overflow-hidden" style={{maxHeight:'480px'}}>
            {/* Refresh bar */}
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-100 bg-gray-50 flex-shrink-0">
              <p className="text-xs text-gray-400">
                {lastRefreshed ? `Updated ${lastRefreshed.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` : 'Auto-refreshes every 10 min'}
              </p>
              <button onClick={() => selected && fetchMemberLeads(selected.id)} disabled={viewLeadsLoading}
                className="flex items-center gap-1.5 text-xs text-orange-500 hover:text-orange-600 font-medium disabled:opacity-50">
                <RefreshCw className={cn('w-3.5 h-3.5', viewLeadsLoading && 'animate-spin')} />Refresh
              </button>
            </div>

            {viewLeadsLoading && <div className="flex items-center justify-center py-12"><div className="w-6 h-6 border-2 border-orange-400 border-t-transparent rounded-full animate-spin" /></div>}

            {!viewLeadsLoading && viewLeads.length > 0 && (() => {
              // Build sorted list of unique dates
              const dayMap: Record<string, { dials: number; connected: number; sales: number; interested: number; talkTimeSeconds: number; leads: any[]; dateObj: Date }> = {}
              viewLeads.forEach(l => {
                const d = new Date(l.createdAt)
                const key = d.toISOString().slice(0, 10)
                if (!dayMap[key]) dayMap[key] = { dials: 0, connected: 0, sales: 0, interested: 0, talkTimeSeconds: 0, leads: [], dateObj: d }
                dayMap[key].dials += 1
                dayMap[key].leads.push(l)
                dayMap[key].talkTimeSeconds += (l.callDuration || 0)
                if (['CONNECTED','INTERESTED','DEMO_SCHEDULED','CONVERTED'].includes(l.status)) dayMap[key].connected += 1
                if (['INTERESTED','DEMO_SCHEDULED','CONVERTED'].includes(l.status)) dayMap[key].interested += 1
                if (l.status === 'CONVERTED') dayMap[key].sales += 1
              })
              const sortedDays = Object.keys(dayMap).sort((a, b) => b.localeCompare(a))
              const [historyDayIdx, setHistoryDayIdx] = React.useState(0)
              const currentKey = sortedDays[historyDayIdx]
              const day = dayMap[currentKey]
              const isToday = currentKey === new Date().toISOString().slice(0, 10)
              const dayLabel = isToday ? 'Today' : day.dateObj.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

              return (
                <div className="flex flex-col overflow-hidden flex-1">
                  {/* Day navigator */}
                  <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100 flex-shrink-0">
                    <button onClick={() => setHistoryDayIdx(i => Math.min(i + 1, sortedDays.length - 1))}
                      disabled={historyDayIdx >= sortedDays.length - 1}
                      className="flex items-center gap-1 text-sm font-bold text-orange-500 disabled:text-gray-300 hover:text-orange-600">
                      ◀ Prev
                    </button>
                    <span className="text-base font-bold text-gray-900">{dayLabel}</span>
                    <button onClick={() => setHistoryDayIdx(i => Math.max(i - 1, 0))}
                      disabled={historyDayIdx === 0}
                      className="flex items-center gap-1 text-sm font-bold text-orange-500 disabled:text-gray-300 hover:text-orange-600">
                      Next ▶
                    </button>
                  </div>

                  {/* Day stats */}
                  <div className="px-5 py-4 flex-shrink-0">
                    <div className="grid grid-cols-3 gap-3 mb-2">
                      <div className="bg-gray-50 rounded-xl p-3 text-center">
                        <p className="text-2xl font-bold text-gray-900">{day.dials}</p>
                        <p className="text-xs text-gray-400 mt-0.5">Calls</p>
                      </div>
                      <div className="bg-gray-50 rounded-xl p-3 text-center">
                        <p className="text-2xl font-bold text-teal-600">
                          {day.talkTimeSeconds > 0
                            ? `${Math.floor(day.talkTimeSeconds / 60)}m ${day.talkTimeSeconds % 60}s`
                            : `${day.connected}`}
                        </p>
                        <p className="text-xs text-gray-400 mt-0.5">{day.talkTimeSeconds > 0 ? 'Talk Time' : 'Connected'}</p>
                      </div>
                      <div className="bg-gray-50 rounded-xl p-3 text-center">
                        <p className="text-2xl font-bold text-orange-500">
                          {day.talkTimeSeconds > 0
                            ? (() => {
                                // Gap time = time between first and last call minus talk time
                                const sorted = [...day.leads].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
                                if (sorted.length < 2) return '0m'
                                const first = new Date(sorted[0].createdAt).getTime()
                                const last = new Date(sorted[sorted.length - 1].createdAt).getTime()
                                const totalSpanSec = Math.floor((last - first) / 1000)
                                const gapSec = Math.max(0, totalSpanSec - day.talkTimeSeconds)
                                const h = Math.floor(gapSec / 3600)
                                const m = Math.floor((gapSec % 3600) / 60)
                                const s = gapSec % 60
                                return h > 0 ? `${h}h ${m}m` : `${m}m ${s}s`
                              })()
                            : `${day.sales}`}
                        </p>
                        <p className="text-xs text-gray-400 mt-0.5">{day.talkTimeSeconds > 0 ? 'Gap Time' : 'Sales'}</p>
                      </div>
                    </div>
                    <p className="text-xs text-gray-400 text-center">
                      {day.talkTimeSeconds > 0
                        ? `Ø Avg/call: ${day.dials > 0 ? Math.round(day.talkTimeSeconds / day.dials) : 0}s · ${day.connected} Connected`
                        : `${day.interested} Interested · ${Math.round(day.connected / Math.max(day.dials, 1) * 100)}% connect rate`}
                    </p>
                  </div>

                  {/* Call records list */}
                  <div className="border-t border-gray-100 flex-shrink-0 px-4 pt-3 pb-1">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Call Records · {dayLabel}</p>
                  </div>
                  <div className="overflow-y-auto flex-1">
                    {day.leads.map(lead => {
                      const cfg = LEAD_STATUS_CFG[lead.status] || LEAD_STATUS_CFG.NEW
                      const t = new Date(lead.createdAt)
                      const dur = lead.callDuration || 0
                      const durLabel = dur > 0 ? (dur >= 60 ? `${Math.floor(dur / 60)}m ${dur % 60}s` : `${dur}s`) : ''
                      return (
                        <div key={lead.id} className="mx-4 mb-2 bg-white border border-gray-100 rounded-2xl p-3 shadow-sm">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-bold text-gray-900 truncate">
                                {lead.name && lead.name !== 'Unknown' ? lead.name : 'Unknown Lead'}
                              </p>
                              <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-1">
                                <Phone className="w-3 h-3 flex-shrink-0" />{lead.mobile || '—'}
                                {durLabel && <><span className="text-gray-300">·</span><span className="text-teal-600 font-medium">{durLabel}</span></>}
                                {lead.source && lead.source !== 'leaddialer' && (
                                  <><span className="text-gray-300">·</span><span className="capitalize">{lead.source}</span></>
                                )}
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

            {!viewLeadsLoading && viewLeads.length === 0 && (
              <div className="flex flex-col items-center py-12 text-gray-400">
                <Target className="w-8 h-8 mb-2 opacity-30" />
                <p className="text-sm">No call history available</p>
              </div>
            )}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 space-y-6 min-h-screen">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">Team Members</h1><p className="text-sm text-gray-500 mt-0.5">Manage your team members and track performance.</p></div>
        <Button className="bg-orange-500 hover:bg-orange-600 text-white flex-shrink-0" onClick={() => { setForm(emptyForm); setAddOpen(true) }}><Plus className="h-4 w-4 mr-2" />Add Team Member</Button>
      </div>

      {/* Mini stats */}
      <div className="grid grid-cols-4 gap-4">
        {[{ l: 'Active', v: activeCount, i: Users, c: 'bg-blue-50 text-blue-500' }, { l: 'Revenue', v: formatCurrency(totalRev), i: DollarSign, c: 'bg-emerald-50 text-emerald-500' }, { l: 'Total Sales', v: members.reduce((s, m) => s + m.performance.salesCount, 0), i: Target, c: 'bg-orange-50 text-orange-500' }, { l: 'Total', v: members.length, i: UserCheck, c: 'bg-violet-50 text-violet-500' }].map((s, i) => (
          <Card key={i} className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900"><CardContent className="p-4 flex items-center gap-3"><div className={`${s.c} p-2 rounded-lg`}><s.i className="h-4 w-4" /></div><div><p className="text-lg font-bold text-gray-900">{s.v}</p><p className="text-xs text-gray-400">{s.l}</p></div></CardContent></Card>
        ))}
      </div>

      <div className="relative max-w-sm"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><Input placeholder="Search members..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" /></div>

      {/* Cards grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((m, i) => (
          <motion.div key={m.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
            <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:shadow-md transition-shadow">
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-11 w-11 border-2 border-orange-100"><AvatarImage src={m.avatar} /><AvatarFallback className="bg-orange-50 text-orange-700 font-bold text-sm">{m.name.split(' ').map(n => n[0]).join('')}</AvatarFallback></Avatar>
                    <div><p className="font-semibold text-gray-900 text-sm">{m.name}</p><p className="text-xs text-gray-400">{m.role}</p><p className="text-[10px] text-gray-400">{m.email}</p></div>
                  </div>
                  <Badge className={m.status === 'active' ? 'bg-emerald-50 text-emerald-700 border-0 text-[10px]' : 'bg-gray-100 text-gray-500 border-0 text-[10px]'}>{m.status}</Badge>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center mb-4">
                  <div className="bg-gray-50 rounded-lg p-2"><p className="text-sm font-bold text-gray-900">{m.performance.salesCount}</p><p className="text-[10px] text-gray-400">Sales</p></div>
                  <div className="bg-gray-50 rounded-lg p-2"><p className="text-sm font-bold text-emerald-600">{formatCurrency(m.performance.revenue)}</p><p className="text-[10px] text-gray-400">Revenue</p></div>
                  <div className="bg-gray-50 rounded-lg p-2"><p className="text-sm font-bold text-blue-600">{m.performance.conversionRate}%</p><p className="text-[10px] text-gray-400">Conv.</p></div>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" className="flex-1 text-xs" onClick={() => { setSelected(m); setViewTab('overview'); setViewLeads([]); setViewLeadStats({ total:0,connected:0,interested:0,demoScheduled:0,converted:0,lost:0 }); setViewLeadFilter('all'); setViewLeadSearch(''); setLastRefreshed(null); setViewOpen(true); fetchMemberLeads(m.id) }}><Eye className="h-3 w-3 mr-1" />View</Button>
                  <Button size="sm" variant="outline" className="flex-1 text-xs" onClick={() => openEdit(m)}><Edit className="h-3 w-3 mr-1" />Edit</Button>
                  <Button size="sm" variant="outline" className="flex-1 text-xs text-red-500 hover:bg-red-50" onClick={() => { setSelected(m); setDeleteOpen(true) }}><Trash2 className="h-3 w-3 mr-1" />Delete</Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Add */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Team Member">
        <div className="space-y-4">
          {[['Full Name','name','text'],['Email','email','email'],['Phone','phone','tel'],['Password','password','password'],['Target Sales','targetSales','number']].map(([l,f,t]) => (
            <div key={f}><label className="text-sm font-semibold text-gray-700 block mb-1">{l}</label><Input type={t} value={(form as any)[f]} onChange={e => setForm(p => ({ ...p, [f]: e.target.value }))} /></div>
          ))}
          <div><label className="text-sm font-semibold text-gray-700 block mb-1">Role</label><select className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm" value={form.role} onChange={e => setForm(p => ({ ...p, role: e.target.value }))}><option>Sales Executive</option><option>Senior Sales Executive</option><option>Junior Sales</option></select></div>
          <div><label className="text-sm font-semibold text-gray-700 block mb-1">Status</label><select className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm" value={form.status} onChange={e => setForm(p => ({ ...p, status: e.target.value as MemberStatus }))}><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
          <div className="flex gap-3 pt-2"><Button className="flex-1 bg-orange-500 hover:bg-orange-600 text-white" onClick={handleAdd}>Add Member</Button><Button variant="outline" className="flex-1" onClick={() => setAddOpen(false)}>Cancel</Button></div>
        </div>
      </Modal>

      {/* Edit */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Member">
        <div className="space-y-4">
          {[['Full Name','name','text'],['Phone','phone','tel'],['Target Sales','targetSales','number']].map(([l,f,t]) => (
            <div key={f}><label className="text-sm font-semibold text-gray-700 block mb-1">{l}</label><Input type={t} value={(form as any)[f]} onChange={e => setForm(p => ({ ...p, [f]: e.target.value }))} /></div>
          ))}
          <div><label className="text-sm font-semibold text-gray-700 block mb-1">Status</label><select className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm" value={form.status} onChange={e => setForm(p => ({ ...p, status: e.target.value as MemberStatus }))}><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
          <p className="text-xs text-gray-400 italic">Role and team assignment cannot be changed.</p>
          <div className="flex gap-3 pt-2"><Button className="flex-1 bg-orange-500 hover:bg-orange-600 text-white" onClick={handleEdit}>Save</Button><Button variant="outline" className="flex-1" onClick={() => setEditOpen(false)}>Cancel</Button></div>
        </div>
      </Modal>

      {/* View */}
      <Modal open={viewOpen} onClose={() => { setViewOpen(false); setViewTab('overview'); setViewLeads([]); setViewLeadStats({ total:0,connected:0,interested:0,demoScheduled:0,converted:0,lost:0 }) }} title="Member Profile">
        {selected && <MemberView member={selected} />}
      </Modal>

      {/* Delete */}
      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Remove Team Member">
        <div className="space-y-4">
          <p className="text-gray-600">Are you sure you want to remove <strong>{selected?.name}</strong> from your team?</p>
          <p className="text-xs text-gray-400">This is a soft delete. Their data will be preserved.</p>
          <div className="flex gap-3 pt-2"><Button className="flex-1 bg-red-500 hover:bg-red-600 text-white" onClick={handleDelete}>Yes, Remove</Button><Button variant="outline" className="flex-1" onClick={() => setDeleteOpen(false)}>Cancel</Button></div>
        </div>
      </Modal>

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}
