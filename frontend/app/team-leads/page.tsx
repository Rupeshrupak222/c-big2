"use client"

import React, { useState } from 'react'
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
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { 
  Search, Plus, Users, TrendingUp, Target, DollarSign,
  MoreHorizontal, Eye, Edit, MessageSquare, Phone, Award, Crown, Star, Download
} from 'lucide-react'
import { mockTeamLeads } from '@/data/mock-data'
import { formatCurrency, formatPercent, getInitials } from '@/lib/utils'
import type { TeamLead } from '@/types'

export default function TeamLeadsPage() {
  const [searchQuery, setSearchQuery] = useState('')
  const [leads, setLeads] = useState(mockTeamLeads)
  const [viewOpen, setViewOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [selected, setSelected] = useState<TeamLead | null>(null)
  const [form, setForm] = useState({ name: '', email: '' })
  const { toasts, addToast, removeToast } = useToast()

  const filteredLeads = leads.filter(lead =>
    lead.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    lead.email.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const totalRevenue = leads.reduce((sum, lead) => sum + lead.revenue, 0)
  const avgConversion = leads.reduce((sum, lead) => sum + lead.conversionRate, 0) / leads.length
  const totalTeamSize = leads.reduce((sum, lead) => sum + lead.teamSize, 0)

  function handlePerformanceReport() {
    const rows = [['Name','Email','Revenue','Team Size','Conversion Rate','Sales This Month','Targets Achieved','Leads Converted']]
    leads.forEach(l => rows.push([l.name,l.email,l.revenue.toString(),l.teamSize.toString(),l.conversionRate.toString(),l.performance.salesThisMonth.toString(),l.performance.targetsAchieved.toString(),l.performance.leadsConverted.toString()]))
    const csv = rows.map(r => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'team-leads-performance.csv'; a.click(); URL.revokeObjectURL(url)
    addToast({ title: 'Report Downloaded', description: 'team-leads-performance.csv saved.', type: 'success' })
  }

  function handleAdd() {
    if (!form.name || !form.email) { addToast({ title: 'Missing fields', type: 'error' }); return }
    const newLead: TeamLead = { id: `TL${Date.now()}`, name: form.name, email: form.email, teamSize: 0, revenue: 0, conversionRate: 0, performance: { salesThisMonth: 0, targetsAchieved: 0, leadsConverted: 0 } }
    setLeads(prev => [newLead, ...prev])
    setAddOpen(false); setForm({ name: '', email: '' })
    addToast({ title: 'Team Lead Added', description: `${form.name} added.`, type: 'success' })
  }

  const stats = [
    { 
      title: 'Total Team Leads', 
      value: mockTeamLeads.length.toString(),
      change: '+2',
      icon: Users,
      color: 'from-blue-500 to-indigo-600'
    },
    { 
      title: 'Total Revenue', 
      value: formatCurrency(totalRevenue),
      change: '+15.3%',
      icon: DollarSign,
      color: 'from-green-500 to-teal-600'
    },
    { 
      title: 'Avg. Conversion', 
      value: `${avgConversion.toFixed(1)}%`,
      change: '+3.2%',
      icon: Target,
      color: 'from-purple-500 to-pink-600'
    },
    { 
      title: 'Team Members', 
      value: totalTeamSize.toString(),
      change: '+8',
      icon: TrendingUp,
      color: 'from-orange-500 to-red-600'
    }
  ]

  return (
    <div className="p-6 space-y-6 min-h-screen bg-gray-50">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Team Leads</h1>
          <p className="text-sm text-gray-500 mt-0.5">Monitor and manage your sales team leads performance.</p>
        </div>
        <div className="flex items-center space-x-3">
          <Button variant="outline" onClick={handlePerformanceReport}><Download className="h-4 w-4 mr-2" />Performance Report</Button>
          <Button className="bg-orange-500 hover:bg-orange-600 text-white" onClick={() => { setForm({ name: '', email: '' }); setAddOpen(true) }}><Plus className="h-4 w-4 mr-2" />Add Team Lead</Button>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { title: 'Total Team Leads', value: leads.length.toString(), change: '+2', icon: Users, color: 'from-blue-500 to-indigo-600' },
          { title: 'Total Revenue', value: formatCurrency(totalRevenue), change: '+15.3%', icon: DollarSign, color: 'from-green-500 to-teal-600' },
          { title: 'Avg. Conversion', value: `${avgConversion.toFixed(1)}%`, change: '+3.2%', icon: Target, color: 'from-purple-500 to-pink-600' },
          { title: 'Team Members', value: totalTeamSize.toString(), change: '+8', icon: TrendingUp, color: 'from-orange-500 to-red-600' },
        ].map((stat, index) => (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card className="border-0 shadow-lg bg-white/50 dark:bg-gray-800/50 backdrop-blur-sm hover:shadow-xl transition-all duration-300">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
                      {stat.title}
                    </p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white mt-2">
                      {stat.value}
                    </p>
                    <Badge variant="success" className="mt-2 text-xs">
                      {stat.change} this month
                    </Badge>
                  </div>
                  <div className={`p-3 rounded-xl bg-gradient-to-br ${stat.color} shadow-lg`}>
                    <stat.icon className="h-6 w-6 text-white" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Search */}
      <Card className="border-0 shadow-lg bg-white/50 dark:bg-gray-800/50 backdrop-blur-sm">
        <CardContent className="p-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input
              placeholder="Search team leads by name or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </CardContent>
      </Card>

      {/* Team Leads Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {filteredLeads.map((lead, index) => (
          <motion.div
            key={lead.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card className="group border-0 shadow-lg bg-white dark:bg-gray-800 hover:shadow-2xl hover:shadow-purple-500/25 transition-all duration-300">
              <CardHeader className="pb-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    <div className="relative">
                      <Avatar className="h-16 w-16 border-4 border-white shadow-lg">
                        <AvatarImage src={lead.avatar} alt={lead.name} />
                        <AvatarFallback className="bg-primary/10 text-primary font-bold text-lg">
                          {getInitials(lead.name)}
                        </AvatarFallback>
                      </Avatar>
                      {index === 0 && (
                        <div className="absolute -top-1 -right-1 w-6 h-6 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-full flex items-center justify-center shadow-lg">
                          <Crown className="h-3 w-3 text-white" />
                        </div>
                      )}
                    </div>
                    
                    <div>
                      <h3 className="text-xl font-bold text-gray-900 dark:text-white group-hover:text-primary transition-colors">
                        {lead.name}
                      </h3>
                      <p className="text-gray-600 dark:text-gray-400">{lead.email}</p>
                      <div className="flex items-center space-x-2 mt-2">
                        <Badge variant="outline" className="text-xs">
                          Team Lead
                        </Badge>
                        {lead.conversionRate > 25 && (
                          <Badge variant="success" className="text-xs flex items-center space-x-1">
                            <Star className="h-3 w-3" />
                            <span>Top Performer</span>
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm" className="opacity-0 group-hover:opacity-100 transition-opacity">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => { setSelected(lead); setViewOpen(true) }}><Eye className="mr-2 h-4 w-4" />View Profile</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => addToast({ title: 'Edit', description: `Editing ${lead.name}.`, type: 'info' })}><Edit className="mr-2 h-4 w-4" />Edit Details</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => addToast({ title: 'Message Sent', description: `Message sent to ${lead.name}.`, type: 'success' })}><MessageSquare className="mr-2 h-4 w-4" />Send Message</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => addToast({ title: 'Calling...', description: lead.email, type: 'info' })}><Phone className="mr-2 h-4 w-4" />Call</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardHeader>

              <CardContent className="space-y-6">
                {/* Performance Metrics */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center p-4 bg-gray-50 dark:bg-gray-700 rounded-xl">
                    <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                      {formatCurrency(lead.revenue)}
                    </div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">Total Revenue</div>
                  </div>
                  <div className="text-center p-4 bg-gray-50 dark:bg-gray-700 rounded-xl">
                    <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                      {lead.teamSize}
                    </div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">Team Members</div>
                  </div>
                </div>

                {/* Conversion Rate */}
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                      Conversion Rate
                    </span>
                    <span className="text-sm font-bold text-primary">
                      {formatPercent(lead.conversionRate)}
                    </span>
                  </div>
                  <Progress value={lead.conversionRate} className="h-3" />
                </div>

                {/* Performance Stats */}
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <div className="text-lg font-bold text-gray-900 dark:text-white">
                      {lead.performance.salesThisMonth}
                    </div>
                    <div className="text-xs text-gray-600 dark:text-gray-400">Sales</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold text-gray-900 dark:text-white">
                      {lead.performance.targetsAchieved}%
                    </div>
                    <div className="text-xs text-gray-600 dark:text-gray-400">Targets</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold text-gray-900 dark:text-white">
                      {lead.performance.leadsConverted}
                    </div>
                    <div className="text-xs text-gray-600 dark:text-gray-400">Converted</div>
                  </div>
                </div>

                {/* Contact Actions */}
                <div className="flex space-x-2 pt-4 border-t border-gray-200 dark:border-gray-700">
                  <Button size="sm" className="flex-1" onClick={() => { setSelected(lead); setViewOpen(true) }}>
                    <Eye className="h-4 w-4 mr-2" />View Details
                  </Button>
                  <Button variant="outline" size="sm" className="flex-1" onClick={() => addToast({ title: 'Message Sent', description: `Message sent to ${lead.name}.`, type: 'success' })}>
                    <MessageSquare className="h-4 w-4 mr-2" />Message
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {filteredLeads.length === 0 && (
        <Card className="border-0 shadow-lg bg-white/50 dark:bg-gray-800/50 backdrop-blur-sm">
          <CardContent className="text-center py-12">
            <Users className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <p className="text-gray-500 dark:text-gray-400">No team leads found matching your criteria</p>
            <Button className="mt-4" onClick={() => setAddOpen(true)}><Plus className="h-4 w-4 mr-2" />Add Team Lead</Button>
          </CardContent>
        </Card>
      )}

      {/* View Modal */}
      <Modal open={viewOpen} onClose={() => setViewOpen(false)} title="Team Lead Profile">
        {selected && (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <Avatar className="h-20 w-20 border-4 border-orange-200"><AvatarImage src={selected.avatar} /><AvatarFallback className="bg-orange-100 text-orange-700 font-bold text-xl">{getInitials(selected.name)}</AvatarFallback></Avatar>
              <div>
                <h3 className="text-2xl font-black text-gray-900">{selected.name}</h3>
                <p className="text-gray-500">{selected.email}</p>
                <Badge variant="outline" className="mt-1">Team Lead</Badge>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[['Revenue', formatCurrency(selected.revenue)],['Team Size', selected.teamSize.toString()],['Sales/Month', selected.performance.salesThisMonth.toString()],['Leads Converted', selected.performance.leadsConverted.toString()],['Targets Achieved', `${selected.performance.targetsAchieved}%`],['Conversion Rate', `${selected.conversionRate}%`]].map(([k,v]) => (
                <div key={k} className="bg-orange-50 border-2 border-orange-100 rounded-xl p-3">
                  <p className="text-xs font-bold text-orange-600 uppercase">{k}</p>
                  <p className="text-xl font-black text-gray-900 mt-0.5">{v}</p>
                </div>
              ))}
            </div>
            <div>
              <div className="flex justify-between mb-2"><span className="font-semibold text-gray-700">Conversion Rate</span><span className="font-black text-orange-600">{selected.conversionRate}%</span></div>
              <Progress value={selected.conversionRate} className="h-3" />
            </div>
            <div className="flex gap-3">
              <Button className="flex-1" onClick={() => { addToast({ title: 'Message Sent', description: `Message sent to ${selected.name}.`, type: 'success' }); setViewOpen(false) }}><MessageSquare className="h-4 w-4 mr-2" />Message</Button>
              <Button variant="outline" className="flex-1" onClick={() => { addToast({ title: 'Calling...', type: 'info' }); setViewOpen(false) }}><Phone className="h-4 w-4 mr-2" />Call</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Team Lead">
        <div className="space-y-4">
          <div><label className="text-sm font-semibold text-gray-700 block mb-1">Full Name</label><Input placeholder="Full name" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} /></div>
          <div><label className="text-sm font-semibold text-gray-700 block mb-1">Email</label><Input type="email" placeholder="Email address" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} /></div>
          <div className="flex gap-3 pt-2">
            <Button className="flex-1" onClick={handleAdd}>Add Team Lead</Button>
            <Button variant="outline" className="flex-1" onClick={() => setAddOpen(false)}>Cancel</Button>
          </div>
        </div>
      </Modal>

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}