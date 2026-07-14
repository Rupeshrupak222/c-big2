'use client'

import React, { useState, useEffect } from 'react'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import {
  Search, Mail, Phone, Plus, Eye, Edit2, Trash2, Code,
  Shield, Layout, Smartphone, Lock, FileText, Server, Database, Palette, RefreshCw,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { authFetch, getAuthRole } from '@/lib/auth'

interface TechMember {
  id: string
  name: string
  role: string
  email: string
  mobile: string
  employeeId?: string | null
  designation?: string | null
  specialization?: string | null
  joiningDate?: string | null
  isActive: boolean
}

const ROLE_ICONS: Record<string, React.ElementType> = {
  'Tech Team Leader': Shield, 'Full Stack Developer': Code, 'Frontend Developer': Layout,
  'App Developer': Smartphone, 'Cyber Security': Lock, 'Documentation': FileText,
  'Backend Developer': Server, 'Database Admin': Database, 'UI/UX Designer': Palette,
  'UI Designer': Palette, 'Software Developer': Code, 'Java Developer': Code,
  'Data Analyst Intern': Database, 'AI Engineer Intern': Code,
  'Software Developer Intern': Code, 'Full Stack Intern': Code,
}

export default function TechTeamMembersPage() {
  const role = getAuthRole()
  const isLeader = role === 'tech_lead' || role === 'admin' || role === 'superadmin'

  const [members, setMembers] = useState<TechMember[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selectedMember, setSelectedMember] = useState<TechMember | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [editingMember, setEditingMember] = useState<TechMember | null>(null)
  const [form, setForm] = useState({ name: '', role: '', email: '', phone: '', skills: '', joinedAt: '', password: '' })
  const [saving, setSaving] = useState(false)

  async function loadMembers() {
    setLoading(true)
    try {
      const res = await authFetch('/tech-leader/team-members')
      const data = await res.json()
      if (data.success) {
        setMembers(data.teamMembers || [])
      }
    } catch (e) {
      console.error('Failed to load tech team members:', e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadMembers() }, [])

  const filtered = members.filter(m =>
    m.name.toLowerCase().includes(search.toLowerCase()) ||
    (m.designation || '').toLowerCase().includes(search.toLowerCase()) ||
    (m.specialization || '').toLowerCase().includes(search.toLowerCase())
  )

  async function handleAdd() {
    if (!form.name || !form.email) return
    setSaving(true)
    try {
      const res = await authFetch('/tech-leader/team-members', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          mobile: form.phone.trim() || undefined,
          designation: form.role.trim() || 'Software Developer',
          specialization: form.skills.trim() || null,
          joiningDate: form.joinedAt || undefined,
          password: form.password.trim() || undefined,
          isActive: true,
        }),
      })
      const data = await res.json()
      if (data.success) {
        await loadMembers()
        setAddOpen(false)
        setForm({ name: '', role: '', email: '', phone: '', skills: '', joinedAt: '', password: '' })
      } else {
        alert(data.message || 'Failed to add member. Please check the details and try again.')
      }
    } catch (e: any) {
      console.error('Failed to add member:', e)
      alert(e.message || 'Failed to add member. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  async function handleEdit() {
    if (!editingMember || !form.name) return
    setSaving(true)
    try {
      const res = await authFetch(`/tech-leader/team-members/${editingMember.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: form.name.trim(),
          mobile: form.phone.trim() || undefined,
          designation: form.role.trim() || undefined,
          specialization: form.skills.trim() || undefined,
          isActive: true,
        }),
      })
      const data = await res.json()
      if (data.success) {
        await loadMembers()
        setEditOpen(false)
        setEditingMember(null)
      }
    } catch (e) {
      console.error('Failed to update member:', e)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!editingMember) return
    setSaving(true)
    try {
      const res = await authFetch(`/tech-leader/team-members/${editingMember.id}`, {
        method: 'DELETE',
      })
      const data = await res.json()
      if (data.success) {
        await loadMembers()
        setDeleteOpen(false)
        setEditingMember(null)
      }
    } catch (e) {
      console.error('Failed to delete member:', e)
    } finally {
      setSaving(false)
    }
  }

  function openEdit(m: TechMember) {
    setEditingMember(m)
    setForm({
      name: m.name,
      role: m.designation || '',
      email: m.email,
      phone: m.mobile || '',
      skills: m.specialization || '',
      joinedAt: m.joiningDate ? new Date(m.joiningDate).toISOString().slice(0, 10) : '',
      password: '',
    })
    setEditOpen(true)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="p-5 sm:p-8 space-y-6 min-h-screen max-w-[1400px] mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white uppercase tracking-tight">
            Team Members
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">{members.length} members in the tech team</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" className="h-10 w-10 rounded-xl" onClick={loadMembers} title="Refresh">
            <RefreshCw className="h-4 w-4" />
          </Button>
          {isLeader && (
            <Button
              className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl px-4 h-10 text-sm font-semibold"
              onClick={() => { setForm({ name: '', role: '', email: '', phone: '', skills: '', joinedAt: new Date().toISOString().slice(0, 10), password: '' }); setAddOpen(true) }}
            >
              <Plus className="h-4 w-4 mr-1.5" />Add Member
            </Button>
          )}
          <div className="relative w-48 sm:w-64">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input
              placeholder="Search..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 h-10 bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 rounded-xl text-sm"
            />
          </div>
        </div>
      </div>

      {/* Members Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {filtered.map(member => {
          const displayRole = member.designation || (member.role === 'TECH_LEAD' ? 'Tech Team Leader' : 'Software Developer')
          const RI = ROLE_ICONS[displayRole] || Code
          const isL = member.role === 'TECH_LEAD'
          const initials = member.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()

          return (
            <div
              key={member.id}
              className={cn(
                'bg-white dark:bg-gray-900 border rounded-2xl p-5 shadow-sm hover:shadow-md transition-all',
                isL ? 'border-orange-300 ring-2 ring-orange-100' : 'border-gray-200 dark:border-gray-800'
              )}
            >
              {isL && (
                <Badge className="bg-orange-100 text-orange-700 border-0 text-[10px] font-bold uppercase mb-3">
                  ★ Team Leader
                </Badge>
              )}

              <div className="flex items-center gap-3 mb-3">
                <div className={cn(
                  'w-12 h-12 rounded-xl flex items-center justify-center shadow-md flex-shrink-0',
                  isL ? 'bg-gradient-to-br from-orange-500 to-red-500' : 'bg-gradient-to-br from-blue-500 to-indigo-600'
                )}>
                  <span className="text-white text-base font-bold">{initials}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-gray-900 dark:text-white truncate">{member.name}</h3>
                  <p className="text-[11px] text-gray-500 flex items-center gap-1">
                    <RI className="h-3 w-3 flex-shrink-0" /><span className="truncate">{displayRole}</span>
                  </p>
                </div>
              </div>

              {member.email && (
                <p className="flex items-center gap-1.5 text-[11px] text-gray-500 mb-2 truncate">
                  <Mail className="h-3 w-3 text-gray-400 flex-shrink-0" />{member.email}
                </p>
              )}

              {member.specialization && (
                <div className="flex flex-wrap gap-1 mb-3">
                  {member.specialization.split(',').slice(0, 3).map(s => (
                    <span key={s.trim()} className="px-2 py-0.5 rounded-md bg-gray-100 dark:bg-gray-800 text-[10px] font-medium text-gray-600 dark:text-gray-400">{s.trim()}</span>
                  ))}
                </div>
              )}

              <div className="pt-3 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between">
                <span className="text-[10px] text-gray-400">
                  {member.joiningDate ? `Joined ${new Date(member.joiningDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}
                </span>
                {isLeader ? (
                  <div className="flex items-center gap-1">
                    <button onClick={() => setSelectedMember(member)} className="p-1.5 rounded-lg text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors" title="View"><Eye className="w-3.5 h-3.5" /></button>
                    {!isL && (
                      <>
                        <button onClick={() => openEdit(member)} className="p-1.5 rounded-lg text-orange-500 hover:bg-orange-50 dark:hover:bg-orange-900/20 transition-colors" title="Edit"><Edit2 className="w-3.5 h-3.5" /></button>
                        <button onClick={() => { setEditingMember(member); setDeleteOpen(true) }} className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button>
                      </>
                    )}
                  </div>
                ) : (
                  <button onClick={() => setSelectedMember(member)} className="text-[10px] text-blue-500 font-medium hover:underline">
                    View Details →
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {filtered.length === 0 && !loading && (
        <div className="flex flex-col items-center justify-center py-16 text-gray-400">
          <Code className="w-12 h-12 mb-3 opacity-30" />
          <p className="text-sm font-medium">No team members found</p>
        </div>
      )}

      {/* View Member Modal */}
      {selectedMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setSelectedMember(null)} />
          <div className="relative bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl shadow-2xl w-full max-w-md max-h-[85vh] overflow-y-auto">
            <div className="p-6 space-y-4">
              <div className="flex items-start gap-4">
                <div className={cn(
                  'w-14 h-14 rounded-xl flex items-center justify-center shadow-lg flex-shrink-0',
                  selectedMember.role === 'TECH_LEAD' ? 'bg-gradient-to-br from-orange-500 to-red-500' : 'bg-gradient-to-br from-blue-500 to-indigo-600'
                )}>
                  <span className="text-white text-lg font-bold">
                    {selectedMember.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="text-lg font-bold text-gray-900 dark:text-white">{selectedMember.name}</h2>
                  <p className="text-sm text-gray-500">{selectedMember.designation || selectedMember.role}</p>
                  <Badge className={cn('mt-1.5 text-[10px] border-0',
                    selectedMember.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700')}>
                    {selectedMember.isActive ? '● Active' : '● Inactive'}
                  </Badge>
                </div>
                <button onClick={() => setSelectedMember(null)} className="text-gray-400 hover:text-gray-600 text-xl leading-none p-1">×</button>
              </div>

              <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4 space-y-2">
                <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Contact</h4>
                <div className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                  <Mail className="w-4 h-4 text-gray-400" />{selectedMember.email}
                </div>
                {selectedMember.mobile && selectedMember.mobile !== '0000000000' && (
                  <div className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                    <Phone className="w-4 h-4 text-gray-400" />{selectedMember.mobile}
                  </div>
                )}
                {selectedMember.joiningDate && (
                  <div className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                    <span className="text-gray-400 text-xs">📅</span>
                    Joined {new Date(selectedMember.joiningDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </div>
                )}
                {selectedMember.employeeId && (
                  <div className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                    <span className="text-gray-400 text-xs">🪪</span>
                    ID: {selectedMember.employeeId}
                  </div>
                )}
              </div>

              {selectedMember.specialization && (
                <div>
                  <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Skills & Projects</h4>
                  <div className="flex flex-wrap gap-2">
                    {selectedMember.specialization.split(',').map(s => (
                      <span key={s.trim()} className="px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/20 text-xs font-medium text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">{s.trim()}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Member Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Tech Team Member">
        <div className="space-y-4">
          {[['Full Name', 'name', 'text'], ['Role / Designation', 'role', 'text'], ['Email', 'email', 'email'], ['Phone', 'phone', 'tel'], ['Skills (comma-separated)', 'skills', 'text'], ['Joining Date', 'joinedAt', 'date'], ['Password (optional)', 'password', 'password']].map(([l, f, t]) => (
            <div key={f}><label className="text-sm font-semibold text-gray-700 dark:text-gray-300 block mb-1">{l}</label><Input type={t} value={(form as any)[f]} onChange={e => setForm(p => ({ ...p, [f]: e.target.value }))} placeholder={String(l)} /></div>
          ))}
          <div className="flex gap-3 pt-2">
            <Button className="flex-1 bg-orange-500 hover:bg-orange-600 text-white" onClick={handleAdd} disabled={saving}>
              {saving ? <RefreshCw className="w-4 h-4 animate-spin mr-1" /> : null}Add Member
            </Button>
            <Button variant="outline" className="flex-1" onClick={() => setAddOpen(false)}>Cancel</Button>
          </div>
        </div>
      </Modal>

      {/* Edit Member Modal */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Tech Team Member">
        <div className="space-y-4">
          {[['Full Name', 'name', 'text'], ['Role / Designation', 'role', 'text'], ['Phone', 'phone', 'tel'], ['Skills (comma-separated)', 'skills', 'text']].map(([l, f, t]) => (
            <div key={f}><label className="text-sm font-semibold text-gray-700 dark:text-gray-300 block mb-1">{l}</label><Input type={t} value={(form as any)[f]} onChange={e => setForm(p => ({ ...p, [f]: e.target.value }))} placeholder={String(l)} /></div>
          ))}
          <div className="flex gap-3 pt-2">
            <Button className="flex-1 bg-orange-500 hover:bg-orange-600 text-white" onClick={handleEdit} disabled={saving}>
              {saving ? <RefreshCw className="w-4 h-4 animate-spin mr-1" /> : null}Save Changes
            </Button>
            <Button variant="outline" className="flex-1" onClick={() => setEditOpen(false)}>Cancel</Button>
          </div>
        </div>
      </Modal>

      {/* Delete Member Modal */}
      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Remove Tech Team Member">
        <div className="space-y-4">
          <p className="text-gray-600 dark:text-gray-400">Are you sure you want to remove <strong>{editingMember?.name}</strong> from the tech team?</p>
          <p className="text-xs text-gray-400">The member will be deactivated. Their data will be preserved.</p>
          <div className="flex gap-3 pt-2">
            <Button className="flex-1 bg-red-500 hover:bg-red-600 text-white" onClick={handleDelete} disabled={saving}>
              {saving ? <RefreshCw className="w-4 h-4 animate-spin mr-1" /> : null}Yes, Remove
            </Button>
            <Button variant="outline" className="flex-1" onClick={() => setDeleteOpen(false)}>Cancel</Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
