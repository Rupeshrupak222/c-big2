"use client"

import React, { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Search, Code, Database, Palette, Server, Shield, Globe,
  Layout, Smartphone, Lock, FileText, Users, Mail, Phone,
  CheckCircle2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { AppLayout } from '@/components/layout/app-layout'

// ─── Types ───────────────────────────────────────────────────────────────────
interface TechMember {
  id: string; name: string; role: string; email: string
  phone: string; skills: string[]; status: 'active' | 'on-leave'; joinedAt: string
}

// ─── Static Data ─────────────────────────────────────────────────────────────
const TECH_TEAM: TechMember[] = [
  { id:'tl-1', name:'Rupesh Kumar Rupak', role:'Tech Team Leader', email:'rupeshrupak@adyapan.com', phone:'8292244709', skills:['React','Node.js','Firebase','Supabase','Flutter'], status:'active', joinedAt:'2026-03-09' },
  { id:'tm-1', name:'Vinay Kumar',        role:'Software Developer Intern', email:'vinaykumar@adyapan.com',    phone:'', skills:['Adyapan.com','AdyapanSchool.com','Adyapan CRM'], status:'active', joinedAt:'2026-03-25' },
  { id:'tm-2', name:'Gulshan Kumar',      role:'App Developer',       email:'gushan76542@gmail.com',     phone:'', skills:['Adyapan App (Android)','Adyapan School App (Android)'], status:'active', joinedAt:'2026-03-25' },
  { id:'tm-3', name:'Kapish Bagde',       role:'Java Developer',       email:'kapish@adyapan.com',        phone:'', skills:['Adyapan App (iOS)','Adyapan School App (iOS)'],         status:'active', joinedAt:'2026-02-15' },
  { id:'tm-4', name:'Daiwaik',            role:'Cyber Security',      email:'daiwaik@adyapan.com',       phone:'', skills:['Security Features for All Projects'],                    status:'active', joinedAt:'2024-03-01' },
  { id:'tm-5', name:'Saimani',            role:'Cyber Security',      email:'sathyamani@adyapan.com',    phone:'', skills:['Security Features for All Projects'],                    status:'active', joinedAt:'2024-03-01' },
  { id:'tm-6', name:'Chello Sailesh Sai', role:'Software Developer',  email:'saileshsai@adyapan.com',    phone:'', skills:['Documentation for All Projects'],                        status:'active', joinedAt:'2026-03-25' },
  { id:'tm-7', name:'Jagadeesh Babu',     role:'Full Stack Developer',email:'jagadeeshbabu@adyapan.com', phone:'', skills:['Adyapan.com','AdyapanSchool.com','Adyapan CRM'],         status:'active', joinedAt:'2026-03-25' },
  { id:'tm-8', name:'Poojitha Kunchala',  role:'Data Analyst Intern',   email:'poojitha@adyapan.com',      phone:'', skills:['Data Analysis','Tech'],                                  status:'active', joinedAt:'2026-01-19' },
  { id:'tm-9', name:'Meet Patle',         role:'UI Designer',           email:'meetpatle@adyapan.com',     phone:'', skills:['Adyapan.com','CRM'],                                     status:'active', joinedAt:'2026-03-30' },
  { id:'tm-10',name:'Shweta Yadav',       role:'AI Engineer Intern',    email:'shweta7424@gmail.com',      phone:'', skills:['Tech','AI'],                                             status:'active', joinedAt:'2026-06-18' },
  { id:'tm-11',name:'Ritesh Kumar',       role:'Full Stack Intern',     email:'riteshkr7578@gmail.com',    phone:'', skills:['Full Stack','Web Development'],                          status:'active', joinedAt:'2026-06-25' },
  { id:'tm-12',name:'Rishu Kumar',        role:'Full Stack Intern',     email:'rrishuraj12345678@gmail.com',phone:'', skills:['Full Stack','Web Development'],                         status:'active', joinedAt:'2026-06-25' },
]

const ROLE_ICONS: Record<string, React.ElementType> = {
  'Tech Team Leader': Shield, 'Software Developer (Team Leader)': Shield, 'Full Stack Developer': Code,
  'Frontend Developer': Layout, 'App Developer': Smartphone,
  'Cyber Security': Lock, 'Documentation': FileText, 'Backend Developer': Server,
  'Database Admin': Database, 'UI/UX Designer': Palette, 'UI Designer': Palette,
  'Software Developer Intern': Code, 'Software Developer': Code, 'Java Developer': Code,
  'Data Analyst Intern': Database, 'AI Engineer Intern': Globe, 'Full Stack Intern': Code,
}

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

// ─── Component ───────────────────────────────────────────────────────────────
export default function TeamMembersPage() {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedMember, setSelectedMember] = useState<TechMember | null>(null)

  const filteredMembers = TECH_TEAM.filter(m =>
    m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.role.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.skills.some(s => s.toLowerCase().includes(searchQuery.toLowerCase()))
  )

  return (
    <AppLayout>
      <div className="min-h-screen bg-[#f8f9fb] dark:bg-gray-950 p-4 md:p-6">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Users className="h-6 w-6 text-orange-500" />
            Team Members
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            {TECH_TEAM.length} members in the tech team
          </p>
        </div>

        {/* Search */}
        <div className="relative mb-6 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search by name, role, or skill..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="pl-10 bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
          />
        </div>

        {/* Members Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredMembers.map(member => {
            const RoleIcon = ROLE_ICONS[member.role] || Code
            return (
              <div
                key={member.id}
                onClick={() => setSelectedMember(member)}
                className={cn(
                  "bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5 cursor-pointer transition-all hover:shadow-md hover:border-orange-300",
                  selectedMember?.id === member.id && "ring-2 ring-orange-400 border-orange-400"
                )}
              >
                {/* Name and Role */}
                <div className="flex items-start gap-3 mb-3">
                  <div className="h-10 w-10 rounded-full bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center flex-shrink-0">
                    <RoleIcon className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-gray-900 dark:text-white truncate">{member.name}</h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400">{member.role}</p>
                  </div>
                </div>

                {/* Status */}
                <div className="flex items-center gap-2 mb-3">
                  <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                  <span className="text-xs text-green-600 dark:text-green-400 font-medium capitalize">{member.status}</span>
                  <span className="text-xs text-gray-400 ml-auto">Joined {fmtDate(member.joinedAt)}</span>
                </div>

                {/* Contact */}
                <div className="space-y-1 mb-3">
                  <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                    <Mail className="h-3 w-3" />
                    <span className="truncate">{member.email}</span>
                  </div>
                  {member.phone && (
                    <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                      <Phone className="h-3 w-3" />
                      <span>{member.phone}</span>
                    </div>
                  )}
                </div>

                {/* Skills */}
                <div className="flex flex-wrap gap-1.5">
                  {member.skills.map(skill => (
                    <Badge
                      key={skill}
                      variant="secondary"
                      className="text-[10px] px-2 py-0.5 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300"
                    >
                      {skill}
                    </Badge>
                  ))}
                </div>
              </div>
            )
          })}
        </div>

        {filteredMembers.length === 0 && (
          <div className="text-center py-12 text-gray-400">
            <Users className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p>No team members found matching &quot;{searchQuery}&quot;</p>
          </div>
        )}
      </div>
    </AppLayout>
  )
}
