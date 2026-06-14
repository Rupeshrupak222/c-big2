"use client"

import React, { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Progress } from '@/components/ui/progress'
import { Modal } from '@/components/ui/modal'
import { ToastContainer, useToast } from '@/components/ui/toast'
import {
  Calendar,
  CreditCard,
  DollarSign,
  Mail,
  Phone,
  Plus,
  Search,
  ShoppingCart,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Trophy,
  UserCheck,
  Users,
} from 'lucide-react'
import { TL_PROFILE, TL_MEMBERS, TL_ANALYTICS } from '@/data/team-lead-data'
import { useProfile } from '@/lib/use-profile'
import { getAuthRole, getAuthUserId } from '@/lib/auth'
import { saveProfile } from '@/lib/profile-store'
import { formatCurrency } from '@/lib/utils'
import { apiUrl } from '@/lib/api-base'

type MemberStatus = 'active' | 'inactive'

type TeamMember = {
  id: string
  name: string
  email: string
  phone: string
  avatar: string
  role: string
  status: MemberStatus
  joinedAt: Date
  targetSales: number
  performance: {
    revenue: number
    salesCount: number
    conversionRate: number
    leadsAssigned: number
    leadsConverted: number
    studentsAdded: number
  }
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
  status: TeamLeaderStatus
  joinedAt: Date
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
  const min = Math.min(...vals)
  const max = Math.max(...vals)
  const r = max - min || 1
  const pts = vals.map((v, i) => ({ x: (i / (vals.length - 1)) * W, y: H - ((v - min) / r) * H * 0.8 - H * 0.1 }))
  const path = pts.reduce((a, p, i) => i === 0 ? `M${p.x},${p.y}` : `${a} C${(pts[i - 1].x + p.x) / 2},${pts[i - 1].y} ${(pts[i - 1].x + p.x) / 2},${p.y} ${p.x},${p.y}`, '')
  const area = `${path} L${W},${H} L0,${H} Z`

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

function AdminTeamLeaders() {
  const [leaders, setLeaders] = useState<TeamLeader[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [selectedLeader, setSelectedLeader] = useState<TeamLeader | null>(null)
  const [form, setForm] = useState(emptyLeaderForm)
  const { toasts, addToast, removeToast } = useToast()

  useEffect(() => {
    loadLeaders()
  }, [])

  async function loadLeaders() {
    try {
      setLoading(true)
      const userId = getAuthUserId()
      if (!userId) throw new Error('Admin login required.')

      const response = await fetch(apiUrl('/admin/team-leaders'), {
        headers: { 'X-User-Id': userId },
      })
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
        status: leader.isActive ? 'Active' : 'Inactive',
        joinedAt: leader.joiningDate ? new Date(leader.joiningDate) : new Date(leader.createdAt),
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

  async function handleAddLeader() {
    if (!form.name.trim() || !form.email.trim()) {
      addToast({ title: 'Missing details', description: 'Name and email required.', type: 'error' })
      return
    }

    try {
      const userId = getAuthUserId()
      if (!userId) throw new Error('Admin login required.')

      const response = await fetch(apiUrl('/admin/team-leaders'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-User-Id': userId },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          mobile: form.phone.trim(),
          password: form.password.trim() || undefined,
          employeeId: form.employeeId.trim() || null,
          designation: form.designation.trim() || 'Sales',
          specialization: form.specialization.trim() || 'Sales',
          joiningDate: form.joiningDate || null,
          teamName: form.teamName.trim(),
          isActive: form.status === 'Active',
        }),
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.message || 'Unable to add team leader.')

      await loadLeaders()
      setForm(emptyLeaderForm)
      setAddOpen(false)
      addToast({ title: 'Team Leader Added', description: `${form.name.trim()} added successfully.`, type: 'success' })
    } catch (err) {
      addToast({ title: 'Unable to add', description: err instanceof Error ? err.message : 'Please try again.', type: 'error' })
    }
  }

  async function handleDeleteLeader() {
    if (!selectedLeader) return

    try {
      const userId = getAuthUserId()
      if (!userId) throw new Error('Admin login required.')

      const response = await fetch(apiUrl(`/admin/team-leaders/${selectedLeader.id}`), {
        method: 'DELETE',
        headers: { 'X-User-Id': userId },
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.message || 'Unable to delete team leader.')

      setLeaders(prev => prev.filter(leader => leader.id !== selectedLeader.id))
      setDeleteOpen(false)
      addToast({ title: 'Team Leader Deleted', description: `${selectedLeader.name} removed.`, type: 'info' })
      setSelectedLeader(null)
    } catch (err) {
      addToast({ title: 'Unable to delete', description: err instanceof Error ? err.message : 'Please try again.', type: 'error' })
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6 text-gray-900">
      <div className="space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-950">Team Leaders</h1>
            <p className="mt-1 text-sm text-gray-500">Manually add, search, and delete team leaders.</p>
          </div>
          <Button className="bg-orange-500 text-white hover:bg-orange-600" onClick={() => { setForm(emptyLeaderForm); setAddOpen(true) }}>
            <Plus className="mr-2 h-4 w-4" />
            Add Team Leader
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Card className="rounded-lg border-gray-200 bg-white shadow-sm">
            <CardContent className="flex items-center gap-4 p-5">
              <div className="rounded-lg bg-orange-50 p-3 text-orange-600"><Users className="h-5 w-5" /></div>
              <div><p className="text-sm font-medium text-gray-500">Total Team Leaders</p><p className="mt-1 text-2xl font-bold text-gray-950">{leaders.length}</p></div>
            </CardContent>
          </Card>
          <Card className="rounded-lg border-gray-200 bg-white shadow-sm">
            <CardContent className="flex items-center gap-4 p-5">
              <div className="rounded-lg bg-emerald-50 p-3 text-emerald-600"><UserCheck className="h-5 w-5" /></div>
              <div><p className="text-sm font-medium text-gray-500">Active</p><p className="mt-1 text-2xl font-bold text-gray-950">{activeLeaders}</p></div>
            </CardContent>
          </Card>
          <Card className="rounded-lg border-gray-200 bg-white shadow-sm">
            <CardContent className="flex items-center gap-4 p-5">
              <div className="rounded-lg bg-blue-50 p-3 text-blue-600"><Target className="h-5 w-5" /></div>
              <div><p className="text-sm font-medium text-gray-500">Teams Assigned</p><p className="mt-1 text-2xl font-bold text-gray-950">{leaders.filter(leader => leader.teamName).length}</p></div>
            </CardContent>
          </Card>
        </div>

        <Card className="rounded-lg border-gray-200 bg-white shadow-sm">
          <CardHeader className="border-b border-gray-100">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <CardTitle className="text-xl">Team Leader List</CardTitle>
              <div className="relative w-full lg:w-96">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search leader, email, team..." className="pl-10" />
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {error && (
              <div className="border-b border-red-100 bg-red-50 px-5 py-3 text-sm font-medium text-red-600">
                {error}
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left">
                <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Team Leader</th>
                    <th className="px-5 py-3 font-semibold">Team Name</th>
                    <th className="px-5 py-3 font-semibold">Contact</th>
                    <th className="px-5 py-3 font-semibold">Joined</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredLeaders.map(leader => (
                    <tr key={leader.id} className="hover:bg-gray-50">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-9 w-9">
                            <AvatarFallback className="bg-orange-50 text-sm font-bold text-orange-700">
                              {leader.name.split(' ').map(name => name[0]).join('')}
                            </AvatarFallback>
                          </Avatar>
                          <div><p className="font-semibold text-gray-950">{leader.name}</p><p className="text-xs text-gray-500">{leader.employeeId || leader.id}</p></div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-medium text-gray-800">{leader.teamName || 'Not assigned'}</p>
                        <p className="text-xs text-gray-500">{leader.specialization || leader.designation || '-'}</p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="flex items-center gap-2 text-sm font-medium text-gray-800"><Mail className="h-3.5 w-3.5 text-gray-400" />{leader.email}</p>
                        <p className="mt-1 flex items-center gap-2 text-xs text-gray-500"><Phone className="h-3.5 w-3.5 text-gray-400" />{leader.phone || 'No phone'}</p>
                      </td>
                      <td className="px-5 py-4 text-sm text-gray-600">
                        <span className="inline-flex items-center gap-2"><Calendar className="h-3.5 w-3.5 text-gray-400" />{leader.joinedAt.toLocaleDateString('en-IN')}</span>
                      </td>
                      <td className="px-5 py-4">
                        <Badge variant={leader.status === 'Active' ? 'success' : 'secondary'}>{leader.status}</Badge>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-red-500 hover:bg-red-50"
                          onClick={() => { setSelectedLeader(leader); setDeleteOpen(true) }}
                        >
                          <Trash2 className="mr-1 h-3.5 w-3.5" />
                          Delete
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {loading && (
              <div className="py-12 text-center">
                <p className="text-sm font-medium text-gray-500">Loading team leaders...</p>
              </div>
            )}

            {!loading && filteredLeaders.length === 0 && (
              <div className="py-12 text-center">
                <UserCheck className="mx-auto h-10 w-10 text-gray-300" />
                <p className="mt-3 text-sm font-medium text-gray-500">No team leader found.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Team Leader">
        <div className="space-y-4">
          <FormField label="Full Name" value={form.name} onChange={value => setForm(prev => ({ ...prev, name: value }))} />
          <FormField label="Email" type="email" value={form.email} onChange={value => setForm(prev => ({ ...prev, email: value }))} />
          <FormField label="Phone" type="tel" value={form.phone} onChange={value => setForm(prev => ({ ...prev, phone: value }))} />
          <FormField label="Employee ID" value={form.employeeId} onChange={value => setForm(prev => ({ ...prev, employeeId: value }))} />
          <FormField label="Login Password" type="password" value={form.password} onChange={value => setForm(prev => ({ ...prev, password: value }))} />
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
            <Button className="flex-1 bg-orange-500 text-white hover:bg-orange-600" onClick={handleAddLeader}>Add Team Leader</Button>
            <Button variant="outline" className="flex-1" onClick={() => setAddOpen(false)}>Cancel</Button>
          </div>
        </div>
      </Modal>

      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete Team Leader">
        <div className="space-y-4">
          <p className="text-gray-600">Delete <strong>{selectedLeader?.name}</strong> from team leaders?</p>
          <p className="text-xs text-gray-400">This removes the leader from this screen.</p>
          <div className="flex gap-3 pt-2">
            <Button className="flex-1 bg-red-500 text-white hover:bg-red-600" onClick={handleDeleteLeader}>Yes, Delete</Button>
            <Button variant="outline" className="flex-1" onClick={() => setDeleteOpen(false)}>Cancel</Button>
          </div>
        </div>
      </Modal>

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}

function TeamLeadDashboard() {
  const [members, setMembers] = useState<TeamMember[]>(TL_MEMBERS)
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<'revenue' | 'salesCount' | 'conversionRate'>('revenue')
  const [addOpen, setAddOpen] = useState(false)
  const [form, setForm] = useState(emptyMemberForm)
  const { toasts, addToast, removeToast } = useToast()
  const { revenue, students, sales, payments } = TL_ANALYTICS
  const targetPct = TL_PROFILE.target > 0 ? Math.round((revenue.total / TL_PROFILE.target) * 100) : 0

  useEffect(() => {
    loadLeaderDashboard()
    loadMembers()
  }, [])

  async function loadLeaderDashboard() {
    const userId = getAuthUserId()
    if (!userId) return

    try {
      const response = await fetch(apiUrl('/team-leader/dashboard'), {
        headers: { 'X-User-Id': userId },
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.message || 'Unable to load team dashboard.')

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
      const response = await fetch(apiUrl('/team-leader/team-members'), {
        headers: { 'X-User-Id': userId },
      })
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
          leadsAssigned: 0,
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
    { title: 'Team Students', value: students.total.toString(), change: students.growth, icon: Users, color: '#3b82f6', light: 'bg-blue-50 text-blue-500', data: students.chartData },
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
      const response = await fetch(apiUrl('/team-leader/team-members'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-User-Id': userId },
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

  const profile = useProfile()

  return (
    <div className="min-h-screen space-y-6 bg-gray-50 p-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">Team Dashboard</h1>
          <p className="mt-0.5 text-sm text-gray-500">Welcome back, {profile.name || TL_PROFILE.name}! Here's your team performance.</p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Button className="bg-orange-500 text-white hover:bg-orange-600" onClick={() => { setForm(emptyMemberForm); setAddOpen(true) }}>
            <Plus className="mr-2 h-4 w-4" />
            Add Team Member
          </Button>
          <div className="text-right">
            <p className="text-xs text-gray-400">Revenue Target</p>
            <p className="text-sm font-bold text-gray-900">{formatCurrency(revenue.total)} / {formatCurrency(TL_PROFILE.target)}</p>
            <p className="text-xs text-gray-500">{profile.company}</p>
          </div>
          <div className="w-24"><Progress value={targetPct} className="h-2" /></div>
          <Badge className={targetPct >= 80 ? 'border-0 bg-emerald-50 text-emerald-700' : 'border-0 bg-orange-50 text-orange-700'}>{targetPct}%</Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {stats.map((stat, i) => (
          <motion.div key={stat.title} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
            <Card className="border border-gray-100 bg-white shadow-sm transition-shadow hover:shadow-md">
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

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Team Member">
        <div className="space-y-4">
          <FormField label="Full Name" value={form.name} onChange={value => setForm(prev => ({ ...prev, name: value }))} />
          <FormField label="Email" type="email" value={form.email} onChange={value => setForm(prev => ({ ...prev, email: value }))} />
          <FormField label="Phone" type="tel" value={form.phone} onChange={value => setForm(prev => ({ ...prev, phone: value }))} />
          <FormField label="Login Password" type="password" value={form.password} onChange={value => setForm(prev => ({ ...prev, password: value }))} />
          <FormField label="Target Sales" type="number" value={form.targetSales} onChange={value => setForm(prev => ({ ...prev, targetSales: value }))} />
          <div>
            <label className="mb-1 block text-sm font-semibold text-gray-700">Role</label>
            <select className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm" value={form.role} onChange={event => setForm(prev => ({ ...prev, role: event.target.value }))}>
              <option>Sales Executive</option>
              <option>Senior Sales Executive</option>
              <option>Junior Sales</option>
            </select>
          </div>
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

export default function TeamLeadsPage() {
  if (getAuthRole() === 'teamlead') return <TeamLeadDashboard />
  return <AdminTeamLeaders />
}
