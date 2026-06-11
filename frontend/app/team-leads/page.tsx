"use client"

import React, { useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { motion } from 'framer-motion'
import {
  Award,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Mail,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  Star,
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
import { Progress } from '@/components/ui/progress'
import { cn, formatCurrency, getInitials } from '@/lib/utils'
import { getTeamBySlug } from '@/lib/team-data'

type TeamMember = {
  id: string
  name: string
  role: string
  email: string
  phone: string
  avatar: string
  location: string
  territory: string
  status: 'On Track' | 'Needs Focus' | 'Top Performer'
  revenue: number
  salesCount: number
  conversionRate: number
  leadsAssigned: number
  leadsConverted: number
  targetAchieved: number
  avgTicket: number
  joined: string
  nextFollowUp: string
  specialty: string
  recentWins: string[]
}

const baseLeader = {
  role: 'Team Leader - Sales',
  avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=160&h=160&fit=crop&crop=face',
  joined: '1/15/2024',
  revenue: 675000,
  salesCount: 18,
  conversionRate: 25.2,
  leadsAssigned: 52,
  leadsConverted: 13,
  targetAchieved: 86,
  activePipeline: 39,
  avgResponseTime: '18 min',
}

const teamMembers: TeamMember[] = [
  {
    id: 'TM-101',
    name: 'Raj Patel',
    role: 'Senior Sales Executive',
    email: 'raj.patel@adyapan.com',
    phone: '+91 98765 43210',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop&crop=face',
    location: 'Bengaluru',
    territory: 'South Zone',
    status: 'Top Performer',
    revenue: 675000,
    salesCount: 18,
    conversionRate: 25.2,
    leadsAssigned: 52,
    leadsConverted: 13,
    targetAchieved: 108,
    avgTicket: 37500,
    joined: '1/15/2024',
    nextFollowUp: 'Today, 5:30 PM',
    specialty: 'High-ticket course closing',
    recentWins: ['Data Science Pro - Riya Sharma', 'Full Stack Web - Arnav Mehta', 'Digital Marketing - Kavya Rao'],
  },
  {
    id: 'TM-102',
    name: 'Catherine Francisco',
    role: 'Sales Executive',
    email: 'catherine.f@adyapan.com',
    phone: '+91 98765 43211',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&h=150&fit=crop&crop=face',
    location: 'Mumbai',
    territory: 'West Zone',
    status: 'On Track',
    revenue: 425000,
    salesCount: 12,
    conversionRate: 18.5,
    leadsAssigned: 45,
    leadsConverted: 8,
    targetAchieved: 82,
    avgTicket: 35417,
    joined: '2/1/2024',
    nextFollowUp: 'Tomorrow, 11:00 AM',
    specialty: 'Demo nurturing',
    recentWins: ['UI UX Design - Meera Joshi', 'MERN Stack - Rahul Sinha'],
  },
  {
    id: 'TM-103',
    name: 'Aman Verma',
    role: 'Admission Counselor',
    email: 'aman.verma@adyapan.com',
    phone: '+91 98765 43212',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&h=150&fit=crop&crop=face',
    location: 'Delhi',
    territory: 'North Zone',
    status: 'On Track',
    revenue: 515000,
    salesCount: 14,
    conversionRate: 22.4,
    leadsAssigned: 48,
    leadsConverted: 11,
    targetAchieved: 94,
    avgTicket: 36786,
    joined: '2/12/2024',
    nextFollowUp: 'Today, 7:00 PM',
    specialty: 'Parent consultation',
    recentWins: ['AI Foundation - Nikhil Gupta', 'Data Analytics - Siya Jain'],
  },
  {
    id: 'TM-104',
    name: 'Priya Nair',
    role: 'Sales Executive',
    email: 'priya.nair@adyapan.com',
    phone: '+91 98765 43213',
    avatar: 'https://images.unsplash.com/photo-1494790108755-2616b332c2c2?w=150&h=150&fit=crop&crop=face',
    location: 'Kochi',
    territory: 'Kerala Desk',
    status: 'Needs Focus',
    revenue: 285000,
    salesCount: 8,
    conversionRate: 14.7,
    leadsAssigned: 41,
    leadsConverted: 6,
    targetAchieved: 61,
    avgTicket: 35625,
    joined: '3/5/2024',
    nextFollowUp: 'Friday, 4:00 PM',
    specialty: 'Cold lead recovery',
    recentWins: ['Digital Marketing - Arjun Menon'],
  },
]

function statusVariant(status: TeamMember['status']) {
  if (status === 'Top Performer') return 'success'
  if (status === 'Needs Focus') return 'warning'
  return 'secondary'
}

export default function TeamLeadsPage() {
  const searchParams = useSearchParams()
  const selectedTeam = getTeamBySlug(searchParams.get('team'))
  const leader = {
    ...baseLeader,
    teamName: selectedTeam.name,
    name: selectedTeam.leader,
    email: selectedTeam.email,
    phone: selectedTeam.phone,
    location: selectedTeam.location,
  }
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState(teamMembers[0].id)

  const filteredMembers = useMemo(() => {
    const search = query.trim().toLowerCase()
    if (!search) return teamMembers

    return teamMembers.filter(member =>
      [member.name, member.role, member.email, member.phone, member.territory, member.location]
        .some(value => value.toLowerCase().includes(search))
    )
  }, [query])

  const selectedMember = teamMembers.find(member => member.id === selectedId) ?? teamMembers[0]
  const totalTeamRevenue = teamMembers.reduce((sum, member) => sum + member.revenue, 0)
  const totalSales = teamMembers.reduce((sum, member) => sum + member.salesCount, 0)
  const totalAssigned = teamMembers.reduce((sum, member) => sum + member.leadsAssigned, 0)
  const totalConverted = teamMembers.reduce((sum, member) => sum + member.leadsConverted, 0)
  const teamConversion = totalAssigned ? ((totalConverted / totalAssigned) * 100).toFixed(1) : '0.0'
  const leaderStats = [
    { label: 'Revenue', value: formatCurrency(leader.revenue), icon: Wallet, tone: 'bg-emerald-50 text-emerald-700 border-emerald-100' },
    { label: 'Sales Count', value: leader.salesCount.toString(), icon: TrendingUp, tone: 'bg-blue-50 text-blue-700 border-blue-100' },
    { label: 'Conversion Rate', value: `${leader.conversionRate}%`, icon: Target, tone: 'bg-violet-50 text-violet-700 border-violet-100' },
    { label: 'Leads Assigned', value: leader.leadsAssigned.toString(), icon: Users, tone: 'bg-orange-50 text-orange-700 border-orange-100' },
    { label: 'Leads Converted', value: leader.leadsConverted.toString(), icon: CheckCircle2, tone: 'bg-cyan-50 text-cyan-700 border-cyan-100' },
    { label: 'Joined', value: leader.joined, icon: CalendarDays, tone: 'bg-slate-50 text-slate-700 border-slate-100' },
  ]

  return (
    <div className="min-h-screen bg-gray-50 p-6 text-gray-900">
      <div className="space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-orange-500 text-white hover:bg-orange-500">{leader.teamName}</Badge>
              <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">
                Active Team
              </Badge>
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-gray-950">{leader.teamName} Dashboard</h1>
            <p className="mt-1 text-sm text-gray-500">Sales command view for team performance, member profiles, and follow-ups.</p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ['Team Revenue', formatCurrency(totalTeamRevenue)],
              ['Team Sales', totalSales.toString()],
              ['Assigned', totalAssigned.toString()],
              ['Converted', `${teamConversion}%`],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border border-gray-200 bg-white px-4 py-3 shadow-sm">
                <p className="text-xs font-medium text-gray-500">{label}</p>
                <p className="mt-1 text-lg font-bold text-gray-950">{value}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
          <Card className="overflow-hidden rounded-lg border-gray-200 bg-white shadow-sm">
            <div className="bg-gray-950 px-6 py-5 text-white">
              <div className="flex items-center gap-4">
                <Avatar className="h-20 w-20 border-4 border-white/15">
                  <AvatarImage src={leader.avatar} alt={leader.name} />
                  <AvatarFallback className="bg-orange-500 text-lg font-bold text-white">
                    {getInitials(leader.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-widest text-orange-300">Team Leader</p>
                  <h2 className="mt-1 truncate text-2xl font-bold">{leader.name}</h2>
                  <p className="text-sm text-gray-300">{leader.role}</p>
                </div>
              </div>
            </div>
            <CardContent className="space-y-5 p-6">
              <div className="grid gap-3 text-sm">
                <div className="flex items-center gap-3 text-gray-600">
                  <Mail className="h-4 w-4 text-orange-500" />
                  <span className="truncate">{leader.email}</span>
                </div>
                <div className="flex items-center gap-3 text-gray-600">
                  <Phone className="h-4 w-4 text-orange-500" />
                  <span>{leader.phone}</span>
                </div>
                <div className="flex items-center gap-3 text-gray-600">
                  <MapPin className="h-4 w-4 text-orange-500" />
                  <span>{leader.location}</span>
                </div>
              </div>

              <div className="rounded-lg border border-orange-100 bg-orange-50 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase text-orange-700">Target Achieved</p>
                    <p className="mt-1 text-2xl font-bold text-gray-950">{leader.targetAchieved}%</p>
                  </div>
                  <Award className="h-9 w-9 text-orange-500" />
                </div>
                <Progress value={leader.targetAchieved} className="mt-3 h-2 bg-orange-100" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-gray-200 p-3">
                  <p className="text-xs text-gray-500">Active Pipeline</p>
                  <p className="mt-1 text-xl font-bold">{leader.activePipeline}</p>
                </div>
                <div className="rounded-lg border border-gray-200 p-3">
                  <p className="text-xs text-gray-500">Avg. Response</p>
                  <p className="mt-1 text-xl font-bold">{leader.avgResponseTime}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {leaderStats.map((stat, index) => {
              const Icon = stat.icon
              return (
                <motion.div
                  key={stat.label}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.04 }}
                >
                  <Card className="h-full rounded-lg border-gray-200 bg-white shadow-sm">
                    <CardContent className="flex items-center gap-4 p-5">
                      <div className={cn('rounded-lg border p-3', stat.tone)}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-500">{stat.label}</p>
                        <p className="mt-1 text-2xl font-bold text-gray-950">{stat.value}</p>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )
            })}
          </div>
        </div>

        <div className="grid gap-6 xl:grid-cols-[1fr_390px]">
          <Card className="rounded-lg border-gray-200 bg-white shadow-sm">
            <CardHeader className="gap-4 border-b border-gray-100 pb-5">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div>
                  <CardTitle className="text-xl">Team Members</CardTitle>
                  <p className="mt-1 text-sm text-gray-500">Member-wise contact, sales, conversion, and target details.</p>
                </div>
                <div className="relative w-full md:w-80">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <Input
                    value={query}
                    onChange={event => setQuery(event.target.value)}
                    placeholder="Search member, phone, city..."
                    className="pl-10"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-gray-100">
                {filteredMembers.map(member => (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => setSelectedId(member.id)}
                    className={cn(
                      'w-full px-5 py-4 text-left transition-colors hover:bg-gray-50',
                      selectedMember.id === member.id && 'bg-orange-50/70'
                    )}
                  >
                    <div className="grid gap-4 lg:grid-cols-[minmax(220px,1.2fr)_repeat(4,minmax(105px,0.7fr))] lg:items-center">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar className="h-12 w-12">
                          <AvatarImage src={member.avatar} alt={member.name} />
                          <AvatarFallback className="bg-gray-900 text-white">{getInitials(member.name)}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate font-semibold text-gray-950">{member.name}</p>
                            <Badge variant={statusVariant(member.status)}>{member.status}</Badge>
                          </div>
                          <p className="truncate text-sm text-gray-500">{member.role}</p>
                        </div>
                      </div>
                      <Metric label="Revenue" value={formatCurrency(member.revenue)} />
                      <Metric label="Sales" value={member.salesCount.toString()} />
                      <Metric label="Conversion" value={`${member.conversionRate}%`} />
                      <Metric label="Contact" value={member.phone} />
                    </div>
                  </button>
                ))}
              </div>

              {filteredMembers.length === 0 && (
                <div className="px-5 py-12 text-center">
                  <Users className="mx-auto h-10 w-10 text-gray-300" />
                  <p className="mt-3 text-sm font-medium text-gray-500">No matching member found.</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-lg border-gray-200 bg-white shadow-sm">
            <CardHeader className="border-b border-gray-100 pb-5">
              <div className="flex items-start gap-4">
                <Avatar className="h-16 w-16 border-4 border-orange-100">
                  <AvatarImage src={selectedMember.avatar} alt={selectedMember.name} />
                  <AvatarFallback className="bg-orange-500 text-white">{getInitials(selectedMember.name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <Badge variant={statusVariant(selectedMember.status)}>{selectedMember.status}</Badge>
                  <CardTitle className="mt-2 truncate text-xl">{selectedMember.name}</CardTitle>
                  <p className="text-sm text-gray-500">{selectedMember.role}</p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-5 p-5">
              <div className="grid gap-3 text-sm">
                <InfoRow icon={Phone} label="Phone" value={selectedMember.phone} />
                <InfoRow icon={Mail} label="Email" value={selectedMember.email} />
                <InfoRow icon={MapPin} label="Location" value={`${selectedMember.location} - ${selectedMember.territory}`} />
                <InfoRow icon={CalendarDays} label="Joined" value={selectedMember.joined} />
                <InfoRow icon={Briefcase} label="Specialty" value={selectedMember.specialty} />
                <InfoRow icon={Clock3} label="Next Follow-up" value={selectedMember.nextFollowUp} />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <DetailBox label="Revenue" value={formatCurrency(selectedMember.revenue)} />
                <DetailBox label="Avg. Ticket" value={formatCurrency(selectedMember.avgTicket)} />
                <DetailBox label="Leads Assigned" value={selectedMember.leadsAssigned.toString()} />
                <DetailBox label="Leads Converted" value={selectedMember.leadsConverted.toString()} />
              </div>

              <div className="rounded-lg border border-gray-200 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-gray-700">Target Progress</p>
                  <p className="text-sm font-bold text-orange-600">{selectedMember.targetAchieved}%</p>
                </div>
                <Progress value={selectedMember.targetAchieved} className="mt-3 h-2" />
              </div>

              <div>
                <p className="mb-3 text-sm font-semibold text-gray-700">Recent Sales Wins</p>
                <div className="space-y-2">
                  {selectedMember.recentWins.map(win => (
                    <div key={win} className="flex items-center gap-2 rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-600">
                      <Star className="h-4 w-4 text-orange-500" />
                      <span>{win}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Button className="bg-orange-500 text-white shadow-none hover:bg-orange-600">
                  <Phone className="mr-2 h-4 w-4" />
                  Call
                </Button>
                <Button variant="outline">
                  <Mail className="mr-2 h-4 w-4" />
                  Email
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <SummaryCard
            icon={ShieldCheck}
            title="Leader Focus"
            value="Daily review at 6 PM"
            description="Review pending follow-ups, high-value demos, and members below 75% target."
          />
          <SummaryCard
            icon={UserCheck}
            title="Best Member"
            value="Raj Patel"
            description="Highest revenue and 108% target achievement this month."
          />
          <SummaryCard
            icon={Target}
            title="Next Goal"
            value={formatCurrency(850000)}
            description={`${leader.teamName} monthly revenue target with 20+ converted leads.`}
          />
        </div>
      </div>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium uppercase tracking-wide text-gray-400">{label}</p>
      <p className="mt-1 truncate text-sm font-semibold text-gray-800">{value}</p>
    </div>
  )
}

function InfoRow({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 h-4 w-4 flex-shrink-0 text-orange-500" />
      <div className="min-w-0">
        <p className="text-xs font-medium text-gray-400">{label}</p>
        <p className="break-words font-medium text-gray-700">{value}</p>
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

function SummaryCard({
  icon: Icon,
  title,
  value,
  description,
}: {
  icon: React.ElementType
  title: string
  value: string
  description: string
}) {
  return (
    <Card className="rounded-lg border-gray-200 bg-white shadow-sm">
      <CardContent className="flex gap-4 p-5">
        <div className="h-11 w-11 flex-shrink-0 rounded-lg bg-gray-950 text-white flex items-center justify-center">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-medium text-gray-500">{title}</p>
          <p className="mt-1 text-lg font-bold text-gray-950">{value}</p>
          <p className="mt-1 text-sm leading-6 text-gray-500">{description}</p>
        </div>
      </CardContent>
    </Card>
  )
}
