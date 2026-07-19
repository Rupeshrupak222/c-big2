'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { RefreshCw, Search, Users, CheckCircle2, Clock, XCircle, Calendar } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { authFetch } from '@/lib/auth'

type OnboardStatus = 'PENDING' | 'JOINED' | 'COMING_LATER' | 'NOT_JOINING' | 'IN_PROGRESS'

interface Candidate {
  id: string
  name: string
  email: string
  phone: string
  role: string
  department: string
  joining_date: string
  status: OnboardStatus
  location: string
  employment_type: string
  salary: string
  created_at: string
}

const STATUS_CFG: Record<OnboardStatus, { label: string; color: string; icon: React.ElementType }> = {
  PENDING:      { label: 'Pending',      color: 'bg-yellow-100 text-yellow-700', icon: Clock },
  JOINED:       { label: 'Joined',       color: 'bg-green-100 text-green-700',   icon: CheckCircle2 },
  COMING_LATER: { label: 'Coming Later', color: 'bg-blue-100 text-blue-700',     icon: Calendar },
  IN_PROGRESS:  { label: 'In Progress',  color: 'bg-purple-100 text-purple-700', icon: Clock },
  NOT_JOINING:  { label: 'Not Joining',  color: 'bg-red-100 text-red-700',       icon: XCircle },
}

export default function AdminOnboardingPage() {
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')

  const fetchCandidates = useCallback(async () => {
    setLoading(true)
    try {
      const res = await authFetch('/hr/onboarding')
      const data = await res.json()
      if (data.success) setCandidates(data.candidates || [])
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { fetchCandidates() }, [fetchCandidates])

  const [visibleSalaries, setVisibleSalaries] = useState<Set<string>>(new Set())

  const filtered = candidates.filter(c => {
    const matchesSearch = !search || c.name.toLowerCase().includes(search.toLowerCase()) || c.email.toLowerCase().includes(search.toLowerCase()) || c.role.toLowerCase().includes(search.toLowerCase())
    const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter
    return matchesSearch && matchesStatus
  })

  const counts = {
    total: candidates.length,
    joined: candidates.filter(c => c.status === 'JOINED').length,
    pending: candidates.filter(c => c.status === 'PENDING').length,
    inProgress: candidates.filter(c => c.status === 'IN_PROGRESS').length,
    comingLater: candidates.filter(c => c.status === 'COMING_LATER').length,
    notJoining: candidates.filter(c => c.status === 'NOT_JOINING').length,
  }

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Onboarding Candidates</h1>
          <p className="text-sm text-gray-500 mt-0.5">View candidates added by HR for onboarding.</p>
        </div>
        <Button variant="outline" onClick={fetchCandidates} className="gap-1.5">
          <RefreshCw className="w-4 h-4" /> Refresh
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total', value: counts.total, color: 'text-gray-900 border-gray-200' },
          { label: 'Joined', value: counts.joined, color: 'text-green-700 border-green-200' },
          { label: 'Pending', value: counts.pending, color: 'text-yellow-700 border-yellow-200' },
          { label: 'Coming Later', value: counts.comingLater, color: 'text-blue-700 border-blue-200' },
          { label: 'In Progress', value: counts.inProgress, color: 'text-purple-700 border-purple-200' },
          { label: 'Not Joining', value: counts.notJoining, color: 'text-red-700 border-red-200' },
        ].map(s => (
          <div key={s.label} className={`border rounded-xl p-3 text-center bg-white ${s.color}`}>
            <p className="text-2xl font-bold">{s.value}</p>
            <p className="text-[10px] font-medium uppercase tracking-wide mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, email, role..." className="pl-9 h-9" />
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="h-9 border border-gray-200 rounded-lg px-3 text-sm">
          <option value="ALL">All Status</option>
          <option value="PENDING">Pending</option>
          <option value="JOINED">Joined</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="COMING_LATER">Coming Later</option>
          <option value="NOT_JOINING">Not Joining</option>
        </select>
      </div>

      {/* Table */}
      {loading && <div className="flex justify-center py-12"><div className="w-6 h-6 border-2 border-orange-400 border-t-transparent rounded-full animate-spin" /></div>}
      {!loading && filtered.length === 0 && (
        <div className="text-center py-12 text-gray-400">
          <Users className="w-10 h-10 mx-auto mb-2 opacity-30" />
          <p className="text-sm">No candidates found.</p>
        </div>
      )}
      {!loading && filtered.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-gray-50 border-b">
                <tr>
                  {['Name', 'Email', 'Phone', 'Role', 'Department', 'Joining Date', 'Type', 'Salary', 'Status'].map(h => (
                    <th key={h} className="px-4 py-3 text-[10px] font-bold text-gray-500 uppercase">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map(c => {
                  const cfg = STATUS_CFG[c.status] || STATUS_CFG.PENDING
                  return (
                    <tr key={c.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm font-semibold text-gray-900">{c.name}</td>
                      <td className="px-4 py-3 text-xs text-gray-600">{c.email}</td>
                      <td className="px-4 py-3 text-xs text-gray-600">{c.phone}</td>
                      <td className="px-4 py-3 text-xs text-gray-600">{c.role}</td>
                      <td className="px-4 py-3 text-xs text-gray-600">{c.department}</td>
                      <td className="px-4 py-3 text-xs text-gray-600">{c.joining_date ? new Date(c.joining_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}</td>
                      <td className="px-4 py-3 text-xs text-gray-600">{c.employment_type}</td>
                      <td className="px-4 py-3 text-xs text-gray-600 cursor-pointer select-none" onClick={() => setVisibleSalaries(prev => { const n = new Set(prev); n.has(c.id) ? n.delete(c.id) : n.add(c.id); return n })}>{visibleSalaries.has(c.id) ? (c.salary ? `₹${Number(c.salary).toLocaleString()}` : '—') : '****'}</td>
                      <td className="px-4 py-3"><Badge className={`text-[10px] border-0 ${cfg.color}`}>{cfg.label}</Badge></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
