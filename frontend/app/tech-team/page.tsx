"use client"

import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Search, Monitor, Mail, Phone, Github, Globe,
  Code, Database, Palette, Server, Shield, Plus,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { getAuthRole } from '@/lib/auth'

interface TechMember {
  id: string
  name: string
  role: string
  email: string
  phone: string
  skills: string[]
  status: 'active' | 'on-leave'
  avatar?: string
  joinedAt: string
}

// Static tech team data (can be connected to DB later)
const TECH_TEAM: TechMember[] = [
  {
    id: 'tl-1',
    name: 'Rupesh Kumar Rupak',
    role: 'Software Developer (Team Leader)',
    email: 'rupesh@adyapan.com',
    phone: '8292244709',
    skills: ['Adyapan.com', 'AdyapanSchool', 'Employee App', 'School App', 'CRM'],
    status: 'active',
    joinedAt: '2024-01-01',
  },
  {
    id: 'tm-1',
    name: 'Vinay Kumar',
    role: 'Frontend Developer',
    email: '',
    phone: '',
    skills: ['Adyapan.com (Completed)', 'CRM (Working)'],
    status: 'active',
    joinedAt: '2024-01-15',
  },
  {
    id: 'tm-2',
    name: 'Gulshan Kumar',
    role: 'App Developer',
    email: '',
    phone: '',
    skills: ['Employee App (Completed)', 'School App (Working)'],
    status: 'active',
    joinedAt: '2024-02-01',
  },
  {
    id: 'tm-3',
    name: 'Kapish',
    role: 'App Developer',
    email: '',
    phone: '',
    skills: ['Employee App (Completed)', 'School App (Working)'],
    status: 'active',
    joinedAt: '2024-02-01',
  },
  {
    id: 'tm-4',
    name: 'Daiwaik',
    role: 'Cyber Security',
    email: '',
    phone: '',
    skills: ['Adyapan.com (Completed)', 'AdyapanSchool (Working)'],
    status: 'active',
    joinedAt: '2024-03-01',
  },
  {
    id: 'tm-5',
    name: 'Saimani',
    role: 'Cyber Security',
    email: '',
    phone: '',
    skills: ['Adyapan.com (Completed)', 'AdyapanSchool (Working)'],
    status: 'active',
    joinedAt: '2024-03-01',
  },
  {
    id: 'tm-6',
    name: 'Sailesh',
    role: 'Documentation',
    email: '',
    phone: '',
    skills: ['Documentation'],
    status: 'active',
    joinedAt: '2024-04-01',
  },
  {
    id: 'tm-7',
    name: 'Jagadeesh Babu',
    role: 'Full Stack Developer',
    email: '',
    phone: '',
    skills: ['AdyapanSchool (Completed)', 'Adyapan.com (Completed)', 'CRM (Working)'],
    status: 'active',
    joinedAt: '2024-04-01',
  },
]

const ROLE_ICONS: Record<string, React.ElementType> = {
  'Software Developer (Team Leader)': Shield,
  'Full Stack Developer': Code,
  'Backend Developer': Server,
  'Frontend Developer': Monitor,
  'App Developer': Globe,
  'UI/UX Designer': Palette,
  'DevOps Engineer': Shield,
  'Database Admin': Database,
  'Cyber Security': Shield,
  'Documentation': Code,
}

export default function TechTeamPage() {
  const role = getAuthRole()

  // Only admin and HR can view this page
  if (role !== 'admin' && role !== 'hr') {
    return (
      <div className="p-8 text-center min-h-screen flex items-center justify-center">
        <div>
          <Shield className="h-16 w-16 text-gray-300 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Access Restricted</h2>
          <p className="text-sm text-gray-500">Only Admin and HR can view the Tech Team details.</p>
        </div>
      </div>
    )
  }

  const [searchQuery, setSearchQuery] = useState('')

  const filteredMembers = TECH_TEAM.filter(m =>
    m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.role.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.skills.some(s => s.toLowerCase().includes(searchQuery.toLowerCase()))
  )

  return (
    <div className="p-5 sm:p-8 space-y-6 min-h-screen max-w-[1400px] mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">Tech Team</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Development and technical team members
          </p>
        </div>
        <Button className="bg-orange-500 hover:bg-orange-600 text-white gap-2 w-fit">
          <Plus className="h-4 w-4" />
          Add Member
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="flex items-center gap-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl px-5 py-4 shadow-sm">
          <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-blue-100 dark:bg-blue-900/40 text-blue-600">
            <Monitor className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">Total</p>
            <p className="text-xl font-bold text-gray-900 dark:text-white">{TECH_TEAM.length}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl px-5 py-4 shadow-sm">
          <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-green-100 dark:bg-green-900/40 text-green-600">
            <Code className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">Active</p>
            <p className="text-xl font-bold text-gray-900 dark:text-white">{TECH_TEAM.filter(m => m.status === 'active').length}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl px-5 py-4 shadow-sm">
          <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-purple-100 dark:bg-purple-900/40 text-purple-600">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">Developers</p>
            <p className="text-xl font-bold text-gray-900 dark:text-white">{TECH_TEAM.filter(m => m.role.includes('Developer')).length}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl px-5 py-4 shadow-sm">
          <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-orange-100 dark:bg-orange-900/40 text-orange-600">
            <Palette className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">Designers</p>
            <p className="text-xl font-bold text-gray-900 dark:text-white">{TECH_TEAM.filter(m => m.role.includes('Designer')).length}</p>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            placeholder="Search by name, role, or skills..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-11 h-11 bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 rounded-xl text-sm"
          />
        </div>
      </div>

      {/* Team Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredMembers.map((member) => {
          const RoleIcon = ROLE_ICONS[member.role] || Code
          const isLeader = member.role.includes('Team Leader')
          return (
            <div key={member.id} className={cn(
              "bg-white dark:bg-gray-900 border rounded-2xl p-6 shadow-sm hover:shadow-md transition-all",
              isLeader ? "border-orange-300 dark:border-orange-700 ring-1 ring-orange-200 dark:ring-orange-800" : "border-gray-200 dark:border-gray-800 hover:border-orange-200 dark:hover:border-orange-800"
            )}>
              {/* Leader badge */}
              {isLeader && (
                <div className="mb-3">
                  <Badge className="bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400 border-0 text-[10px] font-bold uppercase tracking-wide">★ Team Leader</Badge>
                </div>
              )}
              {/* Header */}
              <div className="flex items-start gap-4 mb-4">
                <div className={cn(
                  "w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0 shadow-md",
                  isLeader ? "bg-gradient-to-br from-orange-500 to-red-500 shadow-orange-500/20" : "bg-gradient-to-br from-blue-500 to-indigo-600 shadow-blue-500/20"
                )}>
                  <span className="text-white text-lg font-bold">{member.name.split(' ').map(n => n[0]).join('').slice(0, 2)}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-base font-bold text-gray-900 dark:text-white truncate">{member.name}</h3>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <RoleIcon className="h-3.5 w-3.5 text-gray-400" />
                    <span className="text-xs text-gray-500 dark:text-gray-400">{member.role}</span>
                  </div>
                </div>
                <Badge className={cn(
                  "text-[10px] border-0",
                  member.status === 'active' ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400"
                )}>
                  {member.status === 'active' ? 'Active' : 'On Leave'}
                </Badge>
              </div>

              {/* Contact */}
              <div className="space-y-2 mb-4">
                <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400">
                  <Mail className="h-3.5 w-3.5 text-gray-400" />
                  <span className="truncate">{member.email}</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400">
                  <Phone className="h-3.5 w-3.5 text-gray-400" />
                  <span>{member.phone}</span>
                </div>
              </div>

              {/* Skills */}
              <div className="flex flex-wrap gap-1.5">
                {member.skills.map(skill => (
                  <span key={skill} className="px-2 py-0.5 rounded-md bg-gray-100 dark:bg-gray-800 text-[10px] font-medium text-gray-600 dark:text-gray-400">
                    {skill}
                  </span>
                ))}
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
                <span className="text-[10px] text-gray-400">Joined {new Date(member.joinedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              </div>
            </div>
          )
        })}
      </div>

      {filteredMembers.length === 0 && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-16 text-center shadow-sm">
          <Monitor className="h-12 w-12 text-gray-300 mx-auto mb-3" />
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">No members found</h3>
          <p className="text-sm text-gray-500">Try a different search term</p>
        </div>
      )}
    </div>
  )
}
