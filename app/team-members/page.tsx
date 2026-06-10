"use client"

import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Progress } from '@/components/ui/progress'
import { Modal } from '@/components/ui/modal'
import { ToastContainer, useToast } from '@/components/ui/toast'
import { Search, Plus, Users, TrendingUp, Target, DollarSign, UserCheck, Download, MessageSquare, Phone } from 'lucide-react'
import { mockTeamMembers } from '@/data/mock-data'
import { formatCurrency, formatPercent, getInitials } from '@/lib/utils'
import type { TeamMember } from '@/types'

export default function TeamMembersPage() {
  const [searchQuery, setSearchQuery] = useState('')
  const [members, setMembers] = useState(mockTeamMembers)
  const [addOpen, setAddOpen] = useState(false)
  const [viewOpen, setViewOpen] = useState(false)
  const [selected, setSelected] = useState<TeamMember | null>(null)
  const [form, setForm] = useState({ name: '', email: '', role: '' })
  const { toasts, addToast, removeToast } = useToast()

  const filteredMembers = members.filter(m =>
    m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.email.toLowerCase().includes(searchQuery.toLowerCase())
  )

  function handleAdd() {
    if (!form.name || !form.email) { addToast({ title: 'Missing fields', type: 'error' }); return }
    const newMember: TeamMember = {
      id: `TM${Date.now()}`, name: form.name, email: form.email, role: form.role || 'Sales Executive',
      teamLead: 'TL001', performance: { revenue: 0, salesCount: 0, conversionRate: 0, leadsAssigned: 0, leadsConverted: 0 },
      joinedAt: new Date()
    }
    setMembers(prev => [newMember, ...prev])
    setAddOpen(false); setForm({ name: '', email: '', role: '' })
    addToast({ title: 'Member Added', description: `${form.name} added.`, type: 'success' })
  }

  function handlePerformanceReview() {
    const rows = [['Name','Email','Role','Revenue','Sales','Conversion Rate','Leads Assigned','Leads Converted']]
    members.forEach(m => rows.push([m.name, m.email, m.role, m.performance.revenue.toString(), m.performance.salesCount.toString(), m.performance.conversionRate.toString(), m.performance.leadsAssigned.toString(), m.performance.leadsConverted.toString()]))
    const csv = rows.map(r => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'team-members-review.csv'; a.click(); URL.revokeObjectURL(url)
    addToast({ title: 'Review Downloaded', description: 'team-members-review.csv saved.', type: 'success' })
  }

  const stats = [
    { title: 'Total Members', value: members.length.toString(), change: '+5', icon: Users, color: 'from-blue-500 to-indigo-600' },
    { title: 'Total Revenue', value: formatCurrency(members.reduce((s, m) => s + m.performance.revenue, 0)), change: '+12.3%', icon: DollarSign, color: 'from-green-500 to-teal-600' },
    { title: 'Avg. Conversion', value: `${(members.reduce((s, m) => s + m.performance.conversionRate, 0) / Math.max(members.length, 1)).toFixed(1)}%`, change: '+2.8%', icon: Target, color: 'from-purple-500 to-pink-600' },
    { title: 'Active Members', value: members.length.toString(), change: '+3', icon: UserCheck, color: 'from-orange-500 to-red-600' },
  ]

  return (
    <div className="p-6 space-y-6 min-h-screen bg-gray-50">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Team Members</h1>
          <p className="text-sm text-gray-500 mt-0.5">Monitor individual team member performance and metrics.</p>
        </div>
        <div className="flex items-center space-x-3">
          <Button variant="outline" onClick={handlePerformanceReview}><Download className="h-4 w-4 mr-2" />Performance Review</Button>
          <Button className="bg-orange-500 hover:bg-orange-600 text-white" onClick={() => { setForm({ name: '', email: '', role: '' }); setAddOpen(true) }}><Plus className="h-4 w-4 mr-2" />Add Member</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, i) => (
          <motion.div key={stat.title} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
            <Card className="border-0 shadow-lg bg-white/50 hover:shadow-xl transition-all">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">{stat.title}</p>
                    <p className="text-2xl font-bold text-gray-900 mt-2">{stat.value}</p>
                    <Badge variant="success" className="mt-2 text-xs">{stat.change} this month</Badge>
                  </div>
                  <div className={`p-3 rounded-xl bg-gradient-to-br ${stat.color} shadow-lg`}><stat.icon className="h-6 w-6 text-white" /></div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <Card className="border-0 shadow-lg bg-white/50">
        <CardContent className="p-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input placeholder="Search team members..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pl-10" />
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredMembers.map((member, i) => (
          <motion.div key={member.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
            <Card className="border-0 shadow-lg bg-white hover:shadow-xl transition-all duration-300 cursor-pointer" onClick={() => { setSelected(member); setViewOpen(true) }}>
              <CardContent className="p-6">
                <div className="text-center space-y-4">
                  <Avatar className="h-20 w-20 mx-auto border-4 border-orange-200 shadow-lg">
                    <AvatarImage src={member.avatar} /><AvatarFallback className="bg-orange-100 text-orange-700 font-bold text-xl">{getInitials(member.name)}</AvatarFallback>
                  </Avatar>
                  <div>
                    <h3 className="text-lg font-bold text-gray-900">{member.name}</h3>
                    <p className="text-gray-600">{member.role}</p>
                    <p className="text-sm text-gray-500">{member.email}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-center">
                    <div className="p-3 bg-gray-50 rounded-lg"><div className="text-lg font-bold text-green-600">{formatCurrency(member.performance.revenue)}</div><div className="text-xs text-gray-600">Revenue</div></div>
                    <div className="p-3 bg-gray-50 rounded-lg"><div className="text-lg font-bold text-blue-600">{member.performance.salesCount}</div><div className="text-xs text-gray-600">Sales</div></div>
                  </div>
                  <div>
                    <div className="flex justify-between mb-2"><span className="text-sm text-gray-600">Conversion</span><span className="text-sm font-bold text-orange-600">{formatPercent(member.performance.conversionRate)}</span></div>
                    <Progress value={member.performance.conversionRate} className="h-2" />
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs text-gray-600">
                    <div>Leads: {member.performance.leadsAssigned}</div>
                    <div>Converted: {member.performance.leadsConverted}</div>
                  </div>
                  <div className="flex gap-2" onClick={e => e.stopPropagation()}>
                    <Button size="sm" className="flex-1" onClick={() => addToast({ title: 'Message Sent', description: `Message sent to ${member.name}.`, type: 'success' })}><MessageSquare className="h-3 w-3 mr-1" />Message</Button>
                    <Button size="sm" variant="outline" className="flex-1" onClick={() => addToast({ title: 'Calling...', description: member.email, type: 'info' })}><Phone className="h-3 w-3 mr-1" />Call</Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* View Modal */}
      <Modal open={viewOpen} onClose={() => setViewOpen(false)} title="Team Member Profile">
        {selected && (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <Avatar className="h-20 w-20 border-4 border-orange-200"><AvatarImage src={selected.avatar} /><AvatarFallback className="bg-orange-100 text-orange-700 font-bold text-xl">{getInitials(selected.name)}</AvatarFallback></Avatar>
              <div><h3 className="text-2xl font-black text-gray-900">{selected.name}</h3><p className="text-gray-600 font-semibold">{selected.role}</p><p className="text-gray-500 text-sm">{selected.email}</p></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[['Revenue', formatCurrency(selected.performance.revenue)],['Sales Count', selected.performance.salesCount.toString()],['Conversion Rate', `${selected.performance.conversionRate}%`],['Leads Assigned', selected.performance.leadsAssigned.toString()],['Leads Converted', selected.performance.leadsConverted.toString()],['Joined', selected.joinedAt.toLocaleDateString()]].map(([k,v]) => (
                <div key={k} className="bg-orange-50 border-2 border-orange-100 rounded-xl p-3"><p className="text-xs font-bold text-orange-600 uppercase">{k}</p><p className="text-xl font-black text-gray-900 mt-0.5">{v}</p></div>
              ))}
            </div>
            <div><div className="flex justify-between mb-2"><span className="font-semibold">Conversion Rate</span><span className="font-black text-orange-600">{selected.performance.conversionRate}%</span></div><Progress value={selected.performance.conversionRate} className="h-3" /></div>
            <div className="flex gap-3">
              <Button className="flex-1" onClick={() => { addToast({ title: 'Message Sent', type: 'success' }); setViewOpen(false) }}><MessageSquare className="h-4 w-4 mr-2" />Message</Button>
              <Button variant="outline" className="flex-1" onClick={() => { addToast({ title: 'Calling...', type: 'info' }); setViewOpen(false) }}><Phone className="h-4 w-4 mr-2" />Call</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Team Member">
        <div className="space-y-4">
          {[['Full Name','name','text','Full name'],['Email','email','email','Email address'],['Role','role','text','e.g. Sales Executive']].map(([label, field, type, placeholder]) => (
            <div key={field}><label className="text-sm font-semibold text-gray-700 block mb-1">{label}</label><Input type={type} placeholder={placeholder as string} value={(form as any)[field]} onChange={e => setForm(p => ({ ...p, [field]: e.target.value }))} /></div>
          ))}
          <div className="flex gap-3 pt-2">
            <Button className="flex-1" onClick={handleAdd}>Add Member</Button>
            <Button variant="outline" className="flex-1" onClick={() => setAddOpen(false)}>Cancel</Button>
          </div>
        </div>
      </Modal>

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}
