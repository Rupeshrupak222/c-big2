"use client"

import React, { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import {
  Briefcase,
  Calendar,
  Code,
  CreditCard,
  Database,
  ExternalLink,
  FileText,
  Globe,
  Mail,
  MapPin,
  Monitor,
  Palette,
  Phone,
  Search,
  Server,
  Shield,
  User,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { getAuthRole } from '@/lib/auth'
import { HRDataState, HRStatus, formatCurrency, formatDate, initials } from '@/components/hr/hr-ui'
import { useHrData } from '@/lib/use-hr-data'
import type { Employee, EmployeeDocument } from '@/types/hr'

type EmployeesPayload = { success: boolean; employees: Employee[] }
type DocumentsPayload = { success: boolean; documents: EmployeeDocument[] }

const TECH_KEYWORDS = [
  'app',
  'backend',
  'crm',
  'cyber',
  'database',
  'design',
  'developer',
  'development',
  'documentation',
  'frontend',
  'full stack',
  'it',
  'software',
  'tech',
  'ui',
  'ux',
]

const ROLE_ICONS: Record<string, React.ElementType> = {
  'Software Developer': Code,
  'Full Stack Developer': Code,
  'Backend Developer': Server,
  'Frontend Developer': Monitor,
  'App Developer': Globe,
  'UI/UX Designer': Palette,
  'DevOps Engineer': Shield,
  'Database Admin': Database,
  'Cyber Security': Shield,
  Documentation: FileText,
}

function roleLabel(member: Employee) {
  return member.designation || member.specialization || (member.role === 'TEAM_LEADER' ? 'Team Leader' : 'Team Member')
}

function employeeSearchText(member: Employee) {
  return [
    member.name,
    member.email,
    member.mobile,
    member.employeeId || '',
    member.designation || '',
    member.specialization || '',
    member.department,
    member.teamName,
    member.reportingManager,
    member.notes,
  ].join(' ').toLowerCase()
}

function isTechEmployee(member: Employee) {
  const text = employeeSearchText(member)
  return TECH_KEYWORDS.some(keyword => text.includes(keyword))
}

function memberSkills(member: Employee) {
  return [
    member.department,
    member.specialization,
    member.teamName,
    member.designation,
  ].filter(Boolean) as string[]
}

function documentTypeClass(type: string) {
  const normalized = type.toLowerCase()
  if (normalized.includes('identity')) return 'bg-purple-50 text-purple-700 dark:bg-purple-950/30 dark:text-purple-300'
  if (normalized.includes('resume')) return 'bg-green-50 text-green-700 dark:bg-green-950/30 dark:text-green-300'
  if (normalized.includes('offer')) return 'bg-orange-50 text-orange-700 dark:bg-orange-950/30 dark:text-orange-300'
  if (normalized.includes('education')) return 'bg-blue-50 text-blue-700 dark:bg-blue-950/30 dark:text-blue-300'
  return 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
}

export default function TechTeamPage() {
  const role = getAuthRole()

  if (role !== 'admin' && role !== 'hr') {
    return (
      <div className="flex min-h-screen items-center justify-center p-8 text-center">
        <div>
          <Shield className="mx-auto mb-4 h-16 w-16 text-gray-300" />
          <h2 className="mb-2 text-xl font-bold text-gray-900 dark:text-white">Access Restricted</h2>
          <p className="text-sm text-gray-500">Only Admin and HR can view the Tech Team details.</p>
        </div>
      </div>
    )
  }

  return <TechTeamContent />
}

function TechTeamContent() {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedMember, setSelectedMember] = useState<Employee | null>(null)
  const employeesData = useHrData<EmployeesPayload>('/employees', { success: true, employees: [] })
  const documentsData = useHrData<DocumentsPayload>('/documents', { success: true, documents: [] })

  const techMembers = useMemo(() => {
    const activeEmployees = employeesData.data.employees.filter(member => member.isActive)
    const matched = activeEmployees.filter(isTechEmployee)
    return (matched.length ? matched : activeEmployees).sort((a, b) => {
      if (a.role !== b.role) return a.role === 'TEAM_LEADER' ? -1 : 1
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
    })
  }, [employeesData.data.employees])

  const documentsByUser = useMemo(() => {
    const map = new Map<string, EmployeeDocument[]>()
    for (const document of documentsData.data.documents) {
      map.set(document.userId, [...(map.get(document.userId) || []), document])
    }
    return map
  }, [documentsData.data.documents])

  const filteredMembers = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase()
    if (!needle) return techMembers
    return techMembers.filter(member => {
      const documentText = (documentsByUser.get(member.id) || [])
        .map(document => [document.name, document.documentType, document.status, document.notes || ''].join(' '))
        .join(' ')
        .toLowerCase()
      return employeeSearchText(member).includes(needle) || documentText.includes(needle)
    })
  }, [documentsByUser, searchQuery, techMembers])

  const selectedDocuments = selectedMember ? documentsByUser.get(selectedMember.id) || [] : []
  const isLoading = employeesData.loading || documentsData.loading
  const error = employeesData.error || documentsData.error

  return (
    <div className="mx-auto min-h-screen max-w-[1400px] space-y-6 p-5 sm:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Tech Team</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Live HR profiles with employee documents</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Monitor} label="Total" value={techMembers.length} tone="bg-blue-100 text-blue-600 dark:bg-blue-900/40" />
        <StatCard icon={Code} label="Active" value={techMembers.filter(member => member.isActive).length} tone="bg-green-100 text-green-600 dark:bg-green-900/40" />
        <StatCard icon={Database} label="Developers" value={techMembers.filter(member => roleLabel(member).toLowerCase().includes('developer')).length} tone="bg-purple-100 text-purple-600 dark:bg-purple-900/40" />
        <StatCard icon={Palette} label="Designers" value={techMembers.filter(member => roleLabel(member).toLowerCase().includes('design')).length} tone="bg-orange-100 text-orange-600 dark:bg-orange-900/40" />
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            placeholder="Search by name, role, employee ID, document, or skills..."
            value={searchQuery}
            onChange={event => setSearchQuery(event.target.value)}
            className="h-11 rounded-xl border-gray-200 bg-gray-50 pl-11 text-sm dark:border-gray-700 dark:bg-gray-800"
          />
        </div>
      </div>

      <HRDataState
        loading={isLoading}
        error={error}
        empty={filteredMembers.length === 0}
        emptyLabel={techMembers.length ? 'No members match this search.' : 'No HR employee profiles found.'}
        onRetry={() => {
          void employeesData.reload()
          void documentsData.reload()
        }}
      >
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredMembers.map(member => {
            const label = roleLabel(member)
            const RoleIcon = ROLE_ICONS[label] || Code
            const isLeader = member.role === 'TEAM_LEADER'
            const documents = documentsByUser.get(member.id) || []
            return (
              <button
                key={member.id}
                type="button"
                onClick={() => setSelectedMember(member)}
                className={cn(
                  'min-h-[188px] rounded-2xl border bg-white p-6 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-orange-300 dark:bg-gray-900',
                  isLeader
                    ? 'border-orange-300 ring-1 ring-orange-200 dark:border-orange-700 dark:ring-orange-800'
                    : 'border-gray-200 hover:border-orange-200 dark:border-gray-800 dark:hover:border-orange-800',
                )}
              >
                {isLeader && (
                  <div className="mb-3">
                    <Badge className="border-0 bg-orange-100 text-[10px] font-bold uppercase tracking-wide text-orange-700 dark:bg-orange-900/30 dark:text-orange-400">Team Leader</Badge>
                  </div>
                )}

                <div className="mb-4 flex items-start gap-4">
                  <div
                    className={cn(
                      'flex h-14 w-14 shrink-0 items-center justify-center rounded-xl shadow-md',
                      isLeader ? 'bg-gradient-to-br from-orange-500 to-red-500 shadow-orange-500/20' : 'bg-gradient-to-br from-blue-500 to-indigo-600 shadow-blue-500/20',
                    )}
                  >
                    <span className="text-lg font-bold text-white">{initials(member.name)}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-base font-bold text-gray-900 dark:text-white">{member.name}</h3>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <RoleIcon className="h-3.5 w-3.5 text-gray-400" />
                      <span className="truncate text-xs text-gray-500 dark:text-gray-400">{label}</span>
                    </div>
                  </div>
                  <Badge className="border-0 bg-green-100 text-[10px] text-green-700 dark:bg-green-900/30 dark:text-green-400">Active</Badge>
                </div>

                <div className="mb-4 space-y-2">
                  <ContactLine icon={Mail} value={member.email} />
                  <ContactLine icon={Phone} value={member.mobile} />
                  <ContactLine icon={FileText} value={`${documents.length} document${documents.length === 1 ? '' : 's'}`} />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {memberSkills(member).slice(0, 4).map(skill => (
                    <span key={skill} className="rounded-md bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-400">
                      {skill}
                    </span>
                  ))}
                </div>

                <div className="mt-4 border-t border-gray-100 pt-4 dark:border-gray-800">
                  <span className="text-[10px] text-gray-400">Joined {formatDate(member.joiningDate)}</span>
                </div>
              </button>
            )
          })}
        </div>
      </HRDataState>

      <Modal open={Boolean(selectedMember)} onClose={() => setSelectedMember(null)} title="Employee Profile" size="xl">
        {selectedMember && (
          <div className="space-y-6">
            <div className="flex flex-col gap-4 rounded-2xl bg-orange-50 p-4 dark:bg-orange-950/20 sm:flex-row sm:items-center">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-orange-100 text-2xl font-bold text-orange-700 dark:bg-orange-900 dark:text-orange-300">
                {initials(selectedMember.name)}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">{selectedMember.name}</h2>
                <p className="text-sm text-gray-500">{roleLabel(selectedMember)} · {selectedMember.employeeId || 'No employee ID'}</p>
                <div className="mt-2"><HRStatus value={selectedMember.isActive ? 'ACTIVE' : 'INACTIVE'} /></div>
              </div>
              <Button asChild size="sm" variant="outline">
                <a href={`/hr/employees?search=${encodeURIComponent(selectedMember.name)}`}>Open in HR</a>
              </Button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Section title="Contact" icon={<Mail className="h-4 w-4 text-blue-500" />}>
                <DetailRow label="Email" value={selectedMember.email} />
                <DetailRow label="Mobile" value={selectedMember.mobile} />
              </Section>

              <Section title="Employment" icon={<Briefcase className="h-4 w-4 text-orange-500" />}>
                <DetailRow label="Department" value={selectedMember.department} />
                <DetailRow label="Designation" value={selectedMember.designation || 'Team Member'} />
                <DetailRow label="Specialization" value={selectedMember.specialization} />
                <DetailRow label="Joining Date" value={formatDate(selectedMember.joiningDate)} />
                <DetailRow label="Employment Type" value={selectedMember.employmentType.replace(/_/g, ' ')} />
              </Section>

              <Section title="Team" icon={<User className="h-4 w-4 text-purple-500" />}>
                <DetailRow label="Team" value={selectedMember.teamName || 'Unassigned'} />
                <DetailRow label="Reporting Manager" value={selectedMember.reportingManager || 'No manager'} />
                <DetailRow label="Role" value={selectedMember.role === 'TEAM_LEADER' ? 'Team Leader' : 'Team Member'} />
              </Section>

              <Section title="Personal" icon={<Calendar className="h-4 w-4 text-pink-500" />}>
                <DetailRow label="Date of Birth" value={formatDate(selectedMember.dateOfBirth)} />
                <DetailRow label="Gender" value={selectedMember.gender || '-'} />
              </Section>

              <Section title="Address" icon={<MapPin className="h-4 w-4 text-green-500" />} className="sm:col-span-2">
                <p className="whitespace-pre-line text-sm text-gray-700 dark:text-gray-300">{selectedMember.address || '-'}</p>
              </Section>

              <Section title="Emergency Contact" icon={<Phone className="h-4 w-4 text-red-500" />}>
                <DetailRow label="Name" value={selectedMember.emergencyContactName || '-'} />
                <DetailRow label="Phone" value={selectedMember.emergencyContactPhone || '-'} />
              </Section>

              <Section title="Payroll" icon={<CreditCard className="h-4 w-4 text-emerald-500" />}>
                <DetailRow label="Base Salary" value={formatCurrency(selectedMember.baseSalary)} />
                <DetailRow label="Bank" value={selectedMember.bankName || '-'} />
                <DetailRow label="Account" value={selectedMember.bankAccountNumber || '-'} />
                <DetailRow label="IFSC" value={selectedMember.bankIfsc || '-'} />
                <DetailRow label="PAN" value={selectedMember.panNumber || '-'} />
                <DetailRow label="UAN" value={selectedMember.uanNumber || '-'} />
              </Section>

              <Section title="Documents" icon={<FileText className="h-4 w-4 text-sky-500" />} className="sm:col-span-2">
                {selectedDocuments.length ? (
                  <div className="space-y-2">
                    {selectedDocuments.map(document => (
                      <div key={document.id} className="flex flex-col gap-3 rounded-xl border border-gray-100 bg-white p-3 dark:border-gray-800 dark:bg-gray-950 sm:flex-row sm:items-center">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-gray-900 dark:text-gray-100">{document.name}</p>
                          <div className="mt-1 flex flex-wrap gap-2">
                            <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold', documentTypeClass(document.documentType))}>{document.documentType}</span>
                            <span className="text-[10px] text-gray-400">Issued {formatDate(document.issuedAt)}</span>
                            <span className="text-[10px] text-gray-400">Expires {formatDate(document.expiresAt)}</span>
                          </div>
                          {document.notes && <p className="mt-1 text-xs text-gray-500">{document.notes}</p>}
                        </div>
                        <div className="flex items-center gap-2">
                          <HRStatus value={document.status} />
                          <Button asChild size="sm" variant="outline">
                            <a href={document.fileUrl} target="_blank" rel="noreferrer">
                              Open <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                            </a>
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">No documents uploaded in HR yet.</p>
                )}
              </Section>

              {selectedMember.notes && (
                <Section title="Notes" icon={<User className="h-4 w-4 text-gray-400" />} className="sm:col-span-2">
                  <p className="whitespace-pre-line text-sm text-gray-600 dark:text-gray-400">{selectedMember.notes}</p>
                </Section>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

function StatCard({ icon: Icon, label, value, tone }: { icon: React.ElementType; label: string; value: number; tone: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-5 py-4 shadow-sm dark:border-gray-800 dark:bg-gray-900">
      <div className={cn('flex h-11 w-11 items-center justify-center rounded-xl', tone)}>
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <p className="text-[11px] font-medium uppercase tracking-wide text-gray-500">{label}</p>
        <p className="text-xl font-bold text-gray-900 dark:text-white">{value}</p>
      </div>
    </div>
  )
}

function ContactLine({ icon: Icon, value }: { icon: React.ElementType; value: string }) {
  return (
    <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400">
      <Icon className="h-3.5 w-3.5 shrink-0 text-gray-400" />
      <span className="truncate">{value || '-'}</span>
    </div>
  )
}

function Section({ title, icon, children, className = '' }: { title: string; icon: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-2xl border border-gray-100 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-900/60', className)}>
      <div className="mb-3 flex items-center gap-2">
        {icon}
        <p className="text-xs font-bold uppercase tracking-wide text-gray-500">{title}</p>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  )
}

function DetailRow({ label, value }: { label: string; value: string | number | null | undefined }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="shrink-0 text-xs text-gray-400">{label}</span>
      <span className="text-right text-xs font-semibold text-gray-800 dark:text-gray-200">{value || '-'}</span>
    </div>
  )
}
