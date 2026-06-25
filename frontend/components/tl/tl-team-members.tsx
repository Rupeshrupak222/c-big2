"use client"

import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Progress } from '@/components/ui/progress'
import { Modal } from '@/components/ui/modal'
import { ToastContainer, useToast } from '@/components/ui/toast'
import { Search, Plus, Edit, Trash2, Eye, Users, DollarSign, Target, UserCheck } from 'lucide-react'
import { TL_MEMBERS } from '@/data/team-lead-data'
import { authFetch, getAuthUserId } from '@/lib/auth'
import { formatCurrency } from '@/lib/utils'

type MemberStatus = 'active' | 'inactive'
interface Member { id: string; name: string; email: string; phone: string; avatar: string; role: string; status: MemberStatus; joinedAt: Date; targetSales: number; performance: { revenue: number; salesCount: number; conversionRate: number; leadsAssigned: number; leadsConverted: number; studentsAdded: number } }

const emptyForm = { name: '', email: '', phone: '', password: '', role: 'Sales Executive', targetSales: '10', status: 'active' as MemberStatus }
export function TLTeamMembers() {
  const [members, setMembers] = useState<Member[]>(TL_MEMBERS)
  const [search, setSearch] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [viewOpen, setViewOpen] = useState(false)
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
          leadsAssigned: 0,
          leadsConverted: 0,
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
                  <Button size="sm" variant="outline" className="flex-1 text-xs" onClick={() => { setSelected(m); setViewOpen(true) }}><Eye className="h-3 w-3 mr-1" />View</Button>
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
      <Modal open={viewOpen} onClose={() => setViewOpen(false)} title="Member Profile">
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-4"><Avatar className="h-16 w-16 border-2 border-orange-200"><AvatarImage src={selected.avatar} /><AvatarFallback className="bg-orange-50 text-orange-700 font-bold text-lg">{selected.name.split(' ').map(n => n[0]).join('')}</AvatarFallback></Avatar><div><h3 className="text-xl font-bold text-gray-900">{selected.name}</h3><p className="text-sm text-gray-500">{selected.email}</p><p className="text-xs text-gray-400">{selected.phone} • {selected.role}</p></div></div>
            <div className="grid grid-cols-3 gap-3">{[['Revenue', formatCurrency(selected.performance.revenue)],['Sales', selected.performance.salesCount.toString()],['Students', selected.performance.studentsAdded.toString()],['Conv. Rate', `${selected.performance.conversionRate}%`],['Leads Assigned', selected.performance.leadsAssigned.toString()],['Converted', selected.performance.leadsConverted.toString()]].map(([k,v]) => (<div key={k} className="bg-gray-50 rounded-lg p-3 text-center"><p className="text-sm font-bold text-gray-900">{v}</p><p className="text-[10px] text-gray-400">{k}</p></div>))}</div>
          </div>
        )}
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
