"use client"

import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { 
  Search, 
  Plus, 
  Filter,
  Target,
  Users,
  TrendingUp,
  DollarSign,
  Phone,
  Mail,
  Calendar,
  MoreHorizontal,
  Eye,
  Edit,
  Trash2,
  MessageSquare
} from 'lucide-react'
import { mockLeads } from '@/data/mock-data'
import { formatCurrency, formatDate, getInitials } from '@/lib/utils'

const leadStatuses = [
  { key: 'new', label: 'New Leads', color: 'from-blue-500 to-indigo-600', count: 0 },
  { key: 'contacted', label: 'Contacted', color: 'from-yellow-500 to-orange-600', count: 0 },
  { key: 'interested', label: 'Interested', color: 'from-purple-500 to-pink-600', count: 0 },
  { key: 'demo_scheduled', label: 'Demo Scheduled', color: 'from-cyan-500 to-blue-600', count: 0 },
  { key: 'negotiation', label: 'Negotiation', color: 'from-orange-500 to-red-600', count: 0 },
  { key: 'converted', label: 'Converted', color: 'from-green-500 to-teal-600', count: 0 },
  { key: 'lost', label: 'Lost', color: 'from-gray-500 to-gray-600', count: 0 }
]

// Calculate counts
leadStatuses.forEach(status => {
  status.count = mockLeads.filter(lead => lead.status === status.key).length
})

const statusColors = {
  new: 'default',
  contacted: 'warning',
  interested: 'secondary',
  demo_scheduled: 'default',
  negotiation: 'warning',
  converted: 'success',
  lost: 'destructive'
} as const

export default function LeadsPage() {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedStatus, setSelectedStatus] = useState<string>('all')

  const filteredLeads = mockLeads.filter(lead => {
    const matchesSearch = lead.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         lead.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         lead.course.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesStatus = selectedStatus === 'all' || lead.status === selectedStatus
    return matchesSearch && matchesStatus
  })

  const stats = [
    { 
      title: 'Total Leads', 
      value: mockLeads.length.toString(),
      change: '0',
      icon: Target,
      color: 'from-blue-500 to-indigo-600'
    },
    { 
      title: 'Hot Leads', 
      value: mockLeads.filter(l => ['demo_scheduled', 'negotiation'].includes(l.status)).length.toString(),
      change: '0',
      icon: TrendingUp,
      color: 'from-orange-500 to-red-600'
    },
    { 
      title: 'Conversion Rate', 
      value: '0%',
      change: '0%',
      icon: Users,
      color: 'from-green-500 to-teal-600'
    },
    { 
      title: 'Pipeline Value', 
      value: formatCurrency(mockLeads.reduce((sum, l) => sum + l.value, 0)),
      change: formatCurrency(0),
      icon: DollarSign,
      color: 'from-purple-500 to-pink-600'
    }
  ]

  return (
    <div className="p-6 space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-gray-900 to-gray-600 dark:from-white dark:to-gray-300 bg-clip-text text-transparent">
            Leads Management
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Track and manage your sales pipeline with our Kanban board.
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <Button variant="outline">
            <Filter className="h-4 w-4 mr-2" />
            Filter
          </Button>
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Add Lead
          </Button>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, index) => (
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

      {/* Search and Filter */}
      <Card className="border-0 shadow-lg bg-white/50 dark:bg-gray-800/50 backdrop-blur-sm">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                placeholder="Search leads by name, email, or course..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Kanban Board */}
      <div className="overflow-x-auto pb-2">
        <div className="grid min-w-[1120px] grid-cols-7 gap-4 xl:gap-6">
          {leadStatuses.map((status, columnIndex) => (
            <motion.div
              key={status.key}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: columnIndex * 0.1 }}
              className="flex flex-col"
            >
            <Card className="border-0 shadow-lg bg-white/50 dark:bg-gray-800/50 backdrop-blur-sm mb-4">
              <CardHeader className="pb-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div className={`w-3 h-3 rounded-full bg-gradient-to-r ${status.color}`} />
                    <CardTitle className="text-sm font-semibold">
                      {status.label}
                    </CardTitle>
                  </div>
                  <Badge variant="outline" className="text-xs">
                    {status.count}
                  </Badge>
                </div>
              </CardHeader>
            </Card>

            {/* Lead Cards */}
            <div className="space-y-3 flex-1">
              {mockLeads
                .filter(lead => lead.status === status.key)
                .map((lead, cardIndex) => (
                  <motion.div
                    key={lead.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: (columnIndex * 0.1) + (cardIndex * 0.05) }}
                  >
                    <Card className="group border-0 shadow-md hover:shadow-lg bg-white dark:bg-gray-800 transition-all duration-300 cursor-pointer">
                      <CardContent className="p-4">
                        <div className="space-y-3">
                          {/* Lead Header */}
                          <div className="flex items-start justify-between">
                            <div className="flex items-center space-x-3">
                              <Avatar className="h-8 w-8">
                                <AvatarFallback className="bg-primary/10 text-primary text-xs font-medium">
                                  {getInitials(lead.name)}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <p className="font-semibold text-sm text-gray-900 dark:text-gray-100">
                                  {lead.name}
                                </p>
                                <p className="text-xs text-gray-500 dark:text-gray-400">
                                  {lead.source}
                                </p>
                              </div>
                            </div>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="sm" className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <MoreHorizontal className="h-3 w-3" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem>
                                  <Eye className="mr-2 h-3 w-3" />
                                  View
                                </DropdownMenuItem>
                                <DropdownMenuItem>
                                  <Edit className="mr-2 h-3 w-3" />
                                  Edit
                                </DropdownMenuItem>
                                <DropdownMenuItem>
                                  <MessageSquare className="mr-2 h-3 w-3" />
                                  Message
                                </DropdownMenuItem>
                                <DropdownMenuItem className="text-red-600">
                                  <Trash2 className="mr-2 h-3 w-3" />
                                  Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>

                          {/* Course Interest */}
                          <div>
                            <Badge variant="outline" className="text-xs">
                              {lead.course}
                            </Badge>
                          </div>

                          {/* Lead Value */}
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-gray-600 dark:text-gray-400">
                              Value:
                            </span>
                            <span className="font-semibold text-primary">
                              {formatCurrency(lead.value)}
                            </span>
                          </div>

                          {/* Contact Info */}
                          <div className="space-y-1">
                            <div className="flex items-center space-x-2 text-xs text-gray-600 dark:text-gray-400">
                              <Mail className="h-3 w-3" />
                              <span className="truncate">{lead.email}</span>
                            </div>
                            <div className="flex items-center space-x-2 text-xs text-gray-600 dark:text-gray-400">
                              <Phone className="h-3 w-3" />
                              <span>{lead.phone}</span>
                            </div>
                          </div>

                          {/* Notes */}
                          {lead.notes && (
                            <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-2">
                              <p className="text-xs text-gray-600 dark:text-gray-400">
                                {lead.notes}
                              </p>
                            </div>
                          )}

                          {/* Footer */}
                          <div className="flex items-center justify-between pt-2 border-t border-gray-200 dark:border-gray-700">
                            <div className="flex items-center space-x-2 text-xs text-gray-500 dark:text-gray-400">
                              <Calendar className="h-3 w-3" />
                              <span>{formatDate(lead.createdAt)}</span>
                            </div>
                            
                            {lead.lastContact && (
                              <div className="text-xs text-green-600 dark:text-green-400">
                                Last: {formatDate(lead.lastContact)}
                              </div>
                            )}
                          </div>

                          {/* Quick Actions */}
                          <div className="flex space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button size="sm" variant="outline" className="flex-1 h-7 text-xs">
                              <Phone className="h-3 w-3 mr-1" />
                              Call
                            </Button>
                            <Button size="sm" variant="outline" className="flex-1 h-7 text-xs">
                              <Mail className="h-3 w-3 mr-1" />
                              Email
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              
              {/* Add New Lead in Column */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: columnIndex * 0.1 + 0.3 }}
              >
                <Card className="border-2 border-dashed border-gray-300 dark:border-gray-600 hover:border-primary transition-colors cursor-pointer">
                  <CardContent className="p-4 text-center">
                    <Plus className="h-6 w-6 mx-auto text-gray-400 mb-2" />
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Add lead to {status.label}
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  )
}
