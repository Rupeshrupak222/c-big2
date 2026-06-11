"use client"

import React, { useMemo, useState } from 'react'
import {
  BadgeCheck,
  Briefcase,
  CalendarDays,
  Eye,
  Mail,
  MapPin,
  Phone,
  Search,
  Target,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { Progress } from '@/components/ui/progress'
import { formatCurrency, getInitials } from '@/lib/utils'
import { teamList } from '@/lib/team-data'

type Employee = {
  id: string
  name: string
  role: string
  email: string
  phone: string
  avatar: string
  teamSlug: string
  city: string
  status: 'Active' | 'Training' | 'Needs Review'
  joined: string
  revenue: number
  salesCount: number
  conversionRate: number
  leadsAssigned: number
  leadsConverted: number
  targetAchieved: number
  lastFollowUp: string
  specialization: string
}

const employees: Employee[] = [
  {
    id: 'EMP-101',
    name: 'Raj Patel',
    role: 'Senior Sales Executive',
    email: 'raj.patel@adyapan.com',
    phone: '+91 98765 43210',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop&crop=face',
    teamSlug: 'marvel',
    city: 'Bengaluru',
    status: 'Active',
    joined: '1/15/2024',
    revenue: 675000,
    salesCount: 18,
    conversionRate: 25.2,
    leadsAssigned: 52,
    leadsConverted: 13,
    targetAchieved: 108,
    lastFollowUp: 'Today, 5:30 PM',
    specialization: 'High-ticket course closing',
  },
  {
    id: 'EMP-102',
    name: 'Catherine Francisco',
    role: 'Sales Executive',
    email: 'catherine.f@adyapan.com',
    phone: '+91 98765 43211',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&h=150&fit=crop&crop=face',
    teamSlug: 'marsal',
    city: 'Mumbai',
    status: 'Active',
    joined: '2/1/2024',
    revenue: 425000,
    salesCount: 12,
    conversionRate: 18.5,
    leadsAssigned: 45,
    leadsConverted: 8,
    targetAchieved: 82,
    lastFollowUp: 'Tomorrow, 11:00 AM',
    specialization: 'Demo nurturing',
  },
  {
    id: 'EMP-103',
    name: 'Aman Verma',
    role: 'Admission Counselor',
    email: 'aman.verma@adyapan.com',
    phone: '+91 98765 43212',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&h=150&fit=crop&crop=face',
    teamSlug: 'angry-bird',
    city: 'Delhi',
    status: 'Active',
    joined: '2/12/2024',
    revenue: 515000,
    salesCount: 14,
    conversionRate: 22.4,
    leadsAssigned: 48,
    leadsConverted: 11,
    targetAchieved: 94,
    lastFollowUp: 'Today, 7:00 PM',
    specialization: 'Parent consultation',
  },
  {
    id: 'EMP-104',
    name: 'Priya Nair',
    role: 'Sales Executive',
    email: 'priya.nair@adyapan.com',
    phone: '+91 98765 43213',
    avatar: 'https://images.unsplash.com/photo-1494790108755-2616b332c2c2?w=150&h=150&fit=crop&crop=face',
    teamSlug: 'bazz',
    city: 'Kochi',
    status: 'Needs Review',
    joined: '3/5/2024',
    revenue: 285000,
    salesCount: 8,
    conversionRate: 14.7,
    leadsAssigned: 41,
    leadsConverted: 6,
    targetAchieved: 61,
    lastFollowUp: 'Friday, 4:00 PM',
    specialization: 'Cold lead recovery',
  },
  {
    id: 'EMP-105',
    name: 'Neha Singh',
    role: 'Lead Qualification Specialist',
    email: 'neha.singh@adyapan.com',
    phone: '+91 98765 43214',
    avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&h=150&fit=crop&crop=face',
    teamSlug: 'coex',
    city: 'Pune',
    status: 'Training',
    joined: '4/8/2024',
    revenue: 310000,
    salesCount: 9,
    conversionRate: 16.9,
    leadsAssigned: 39,
    leadsConverted: 7,
    targetAchieved: 72,
    lastFollowUp: 'Today, 3:15 PM',
    specialization: 'Lead qualification',
  },
]

function getTeam(employee: Employee) {
  return teamList.find(team => team.slug === employee.teamSlug) ?? teamList[0]
}

function statusVariant(status: Employee['status']) {
  if (status === 'Active') return 'success'
  if (status === 'Training') return 'warning'
  return 'secondary'
}

import { getAuthRole } from '@/lib/auth'
import { TLTeamMembers } from '@/components/tl'

export default function TeamMembersPage() {
  if (getAuthRole() === 'teamlead') return <TLTeamMembers />
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null)

  const filteredEmployees = useMemo(() => {
    const search = searchQuery.trim().toLowerCase()
    if (!search) return employees

    return employees.filter(employee => {
      const team = getTeam(employee)
      return [
        employee.name,
        employee.role,
        employee.email,
        employee.phone,
        employee.city,
        team.name,
        team.leader,
      ].some(value => value.toLowerCase().includes(search))
    })
  }, [searchQuery])

  const totalRevenue = employees.reduce((sum, employee) => sum + employee.revenue, 0)
  const totalSales = employees.reduce((sum, employee) => sum + employee.salesCount, 0)
  const totalConverted = employees.reduce((sum, employee) => sum + employee.leadsConverted, 0)
  const avgConversion = employees.reduce((sum, employee) => sum + employee.conversionRate, 0) / employees.length

  return (
    <div className="min-h-screen bg-gray-50 p-6 text-gray-900">
      <div className="space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-950">Employee</h1>
            <p className="mt-1 text-sm text-gray-500">Complete employee list with team name, team leader, contact, and sales details.</p>
          </div>
          <div className="relative w-full lg:w-96">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input
              value={searchQuery}
              onChange={event => setSearchQuery(event.target.value)}
              placeholder="Search employee, team, leader, phone..."
              className="pl-10"
            />
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <StatCard icon={Users} label="Total Employees" value={employees.length.toString()} />
          <StatCard icon={Wallet} label="Total Revenue" value={formatCurrency(totalRevenue)} />
          <StatCard icon={TrendingUp} label="Sales Count" value={totalSales.toString()} />
          <StatCard icon={Target} label="Avg. Conversion" value={`${avgConversion.toFixed(1)}%`} />
        </div>

        <Card className="rounded-lg border-gray-200 bg-white shadow-sm">
          <CardHeader className="border-b border-gray-100">
            <CardTitle className="text-xl">Employee List</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left">
                <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Employee</th>
                    <th className="px-5 py-3 font-semibold">Team Name</th>
                    <th className="px-5 py-3 font-semibold">Team Leader</th>
                    <th className="px-5 py-3 font-semibold">Contact</th>
                    <th className="px-5 py-3 font-semibold">Revenue</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredEmployees.map(employee => {
                    const team = getTeam(employee)

                    return (
                      <tr key={employee.id} className="hover:bg-gray-50">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <Avatar className="h-11 w-11">
                              <AvatarImage src={employee.avatar} alt={employee.name} />
                              <AvatarFallback className="bg-orange-100 font-bold text-orange-700">{getInitials(employee.name)}</AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="font-semibold text-gray-950">{employee.name}</p>
                              <p className="text-sm text-gray-500">{employee.role}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4 font-medium text-gray-800">{team.name}</td>
                        <td className="px-5 py-4 text-gray-600">{team.leader}</td>
                        <td className="px-5 py-4">
                          <p className="text-sm font-medium text-gray-800">{employee.phone}</p>
                          <p className="text-xs text-gray-500">{employee.email}</p>
                        </td>
                        <td className="px-5 py-4 font-semibold text-gray-950">{formatCurrency(employee.revenue)}</td>
                        <td className="px-5 py-4">
                          <Badge variant={statusVariant(employee.status)}>{employee.status}</Badge>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <Button size="sm" className="bg-orange-500 text-white shadow-none hover:bg-orange-600" onClick={() => setSelectedEmployee(employee)}>
                            <Eye className="mr-2 h-4 w-4" />
                            View
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {filteredEmployees.length === 0 && (
              <div className="py-12 text-center">
                <UserCheck className="mx-auto h-10 w-10 text-gray-300" />
                <p className="mt-3 text-sm font-medium text-gray-500">No employee found.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Modal open={Boolean(selectedEmployee)} onClose={() => setSelectedEmployee(null)} title="Employee Details">
        {selectedEmployee && (
          <EmployeeDetails employee={selectedEmployee} />
        )}
      </Modal>
    </div>
  )
}

function StatCard({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <Card className="rounded-lg border-gray-200 bg-white shadow-sm">
      <CardContent className="flex items-center gap-4 p-5">
        <div className="rounded-lg bg-orange-50 p-3 text-orange-600">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-medium text-gray-500">{label}</p>
          <p className="mt-1 text-2xl font-bold text-gray-950">{value}</p>
        </div>
      </CardContent>
    </Card>
  )
}

function EmployeeDetails({ employee }: { employee: Employee }) {
  const team = getTeam(employee)

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <Avatar className="h-20 w-20 border-4 border-orange-100">
          <AvatarImage src={employee.avatar} alt={employee.name} />
          <AvatarFallback className="bg-orange-100 text-xl font-bold text-orange-700">{getInitials(employee.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <Badge variant={statusVariant(employee.status)}>{employee.status}</Badge>
          <h3 className="mt-2 text-2xl font-bold text-gray-950">{employee.name}</h3>
          <p className="text-sm text-gray-500">{employee.role}</p>
        </div>
      </div>

      <div className="grid gap-3 text-sm">
        <InfoRow icon={Users} label="Team Name" value={team.name} />
        <InfoRow icon={BadgeCheck} label="Team Leader" value={team.leader} />
        <InfoRow icon={Phone} label="Phone" value={employee.phone} />
        <InfoRow icon={Mail} label="Email" value={employee.email} />
        <InfoRow icon={MapPin} label="Location" value={employee.city} />
        <InfoRow icon={Briefcase} label="Specialization" value={employee.specialization} />
        <InfoRow icon={CalendarDays} label="Joined" value={employee.joined} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <DetailBox label="Revenue" value={formatCurrency(employee.revenue)} />
        <DetailBox label="Sales Count" value={employee.salesCount.toString()} />
        <DetailBox label="Leads Assigned" value={employee.leadsAssigned.toString()} />
        <DetailBox label="Leads Converted" value={employee.leadsConverted.toString()} />
        <DetailBox label="Conversion Rate" value={`${employee.conversionRate}%`} />
        <DetailBox label="Last Follow-up" value={employee.lastFollowUp} />
      </div>

      <div className="rounded-lg border border-gray-200 p-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-gray-700">Target Achieved</p>
          <p className="text-sm font-bold text-orange-600">{employee.targetAchieved}%</p>
        </div>
        <Progress value={employee.targetAchieved} className="mt-3 h-2" />
      </div>
    </div>
  )
}

function InfoRow({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 h-4 w-4 flex-shrink-0 text-orange-500" />
      <div>
        <p className="text-xs font-medium text-gray-400">{label}</p>
        <p className="font-medium text-gray-700">{value}</p>
      </div>
    </div>
  )
}

function DetailBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
      <p className="text-xs font-medium text-gray-500">{label}</p>
      <p className="mt-1 text-lg font-bold text-gray-950">{value}</p>
    </div>
  )
}
