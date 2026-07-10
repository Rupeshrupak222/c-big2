"use client"

import React, { useEffect, useMemo, useState } from 'react'
import { Eye, Search, Target, TrendingUp, UserCheck, Users, Wallet } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { formatCurrency } from '@/lib/utils'
import { authFetch, getAuthRole, getAuthUserId } from '@/lib/auth'
import { TLTeamMembers } from '@/components/tl'

type EmployeeApiItem = {
  id: string
  name: string
  role: string
  employeeId?: string | null
  designation?: string | null
  specialization?: string | null
  joiningDate?: string | null
  email: string
  mobile?: string | null
  teamName?: string | null
  teamLeaderName?: string | null
  isActive: boolean
  revenue?: number | string | null
  salesCount?: number | string | null
  conversionRate?: number | string | null
}

type Employee = {
  id: string
  name: string
  role: string
  employeeId: string
  designation: string
  specialization: string
  joiningDate: Date | null
  email: string
  phone: string
  teamName: string
  teamLeader: string
  status: 'Active' | 'Training' | 'Needs Review'
  revenue: number
  salesCount: number
  conversionRate: number
}

function statusVariant(status: Employee['status']) {
  if (status === 'Active') return 'success'
  if (status === 'Training') return 'warning'
  return 'secondary'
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

export default function TeamMembersPage() {
  const role = getAuthRole()
  const [employees, setEmployees] = useState<Employee[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null)

  useEffect(() => {
    if (role === 'teamlead') return // skip fetch for teamlead — they see TLTeamMembers
    let alive = true

    async function loadEmployees() {
      try {
        setLoading(true)
        const userId = getAuthUserId()
        if (!userId) throw new Error('Admin login required.')

        const response = await authFetch('/admin/employees')
        const data = await response.json()
        if (!response.ok || !data.success) throw new Error(data.message || 'Unable to load employees.')

        if (!alive) return
        setEmployees((data.employees || [])
          .map((employee: EmployeeApiItem) => ({
            id: employee.id,
            name: employee.name,
            role: employee.role === 'TEAM_LEADER' ? 'Team Leader' : employee.designation || 'Inside Sales Specialist',
            employeeId: employee.employeeId || '',
            designation: employee.designation || '',
            specialization: employee.specialization || '',
            joiningDate: employee.joiningDate ? new Date(employee.joiningDate) : null,
            email: employee.email,
            phone: employee.mobile || '',
            teamName: employee.teamName || '',
            teamLeader: employee.teamLeaderName || '',
            status: employee.isActive ? 'Active' : 'Needs Review',
            revenue: Number(employee.revenue || 0),
            salesCount: Number(employee.salesCount || 0),
            conversionRate: Number(employee.conversionRate || 0),
          }))
          .sort((a: Employee, b: Employee) => a.name.localeCompare(b.name)))
        setError('')
      } catch (err) {
        if (alive) setError(err instanceof Error ? err.message : 'Unable to load employees.')
      } finally {
        if (alive) setLoading(false)
      }
    }

    loadEmployees()
    return () => {
      alive = false
    }
  }, [])

  const filteredEmployees = useMemo(() => {
    const search = searchQuery.trim().toLowerCase()
    if (!search) return employees

    return employees.filter(employee =>
      [
        employee.name,
        employee.role,
        employee.employeeId,
        employee.designation,
        employee.specialization,
        employee.email,
        employee.phone,
        employee.teamName,
        employee.teamLeader,
      ].some(value => value.toLowerCase().includes(search))
    )
  }, [employees, searchQuery])

  // Pagination
  const [membersPage, setMembersPage] = useState(1)
  const MEMBERS_PER_PAGE = 25
  const membersPageCount = Math.ceil(filteredEmployees.length / MEMBERS_PER_PAGE)
  const paginatedEmployees = filteredEmployees.slice((membersPage - 1) * MEMBERS_PER_PAGE, membersPage * MEMBERS_PER_PAGE)
  useEffect(() => { setMembersPage(1) }, [searchQuery])

  const totalRevenue = employees.reduce((sum, employee) => sum + employee.revenue, 0)
  const totalSales = employees.reduce((sum, employee) => sum + employee.salesCount, 0)
  const avgConversion =
    employees.length > 0
      ? employees.reduce((sum, employee) => sum + employee.conversionRate, 0) / employees.length
      : 0

  if (role === 'teamlead') return <TLTeamMembers />

  return (
    <div className="min-h-screen p-6 text-gray-900">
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

        {error && (
          <div className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            {error}
          </div>
        )}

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
                    <th className="px-5 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {paginatedEmployees.map(employee => (
                    <tr key={employee.id} className="hover:bg-gray-50">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-gray-950">{employee.name}</p>
                        <p className="text-sm text-gray-500">{employee.employeeId || 'No ID'} - {employee.role}</p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-medium text-gray-800">{employee.teamName}</p>
                        <p className="text-xs text-gray-500">{employee.specialization || employee.designation || '-'}</p>
                      </td>
                      <td className="px-5 py-4 text-gray-600">{employee.teamLeader}</td>
                      <td className="px-5 py-4">
                        <p className="text-sm font-medium text-gray-800">{employee.phone}</p>
                        <p className="text-xs text-gray-500">{employee.email}</p>
                      </td>
                      <td className="px-5 py-4 font-semibold text-gray-950">{formatCurrency(employee.revenue)}</td>
                      <td className="px-5 py-4">
                        <Badge variant={statusVariant(employee.status)}>{employee.status}</Badge>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1.5"
                          onClick={() => setSelectedEmployee(employee)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {loading && (
              <div className="py-12 text-center">
                <p className="text-sm font-medium text-gray-500">Loading employees...</p>
              </div>
            )}

            {!loading && filteredEmployees.length === 0 && (
              <div className="py-12 text-center">
                <UserCheck className="mx-auto h-10 w-10 text-gray-300" />
                <p className="mt-3 text-sm font-medium text-gray-500">No employee found.</p>
              </div>
            )}
            {filteredEmployees.length > MEMBERS_PER_PAGE && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 text-xs text-gray-500">
                <span>Showing {(membersPage - 1) * MEMBERS_PER_PAGE + 1} to {Math.min(membersPage * MEMBERS_PER_PAGE, filteredEmployees.length)} of {filteredEmployees.length}</span>
                <div className="flex gap-1">
                  <button className="px-3 py-1.5 rounded-md border border-gray-200 disabled:opacity-50" disabled={membersPage <= 1} onClick={() => setMembersPage(p => p - 1)}>Prev</button>
                  <span className="px-3 py-1.5 text-gray-700 font-medium">{membersPage} / {membersPageCount}</span>
                  <button className="px-3 py-1.5 rounded-md border border-gray-200 disabled:opacity-50" disabled={membersPage >= membersPageCount} onClick={() => setMembersPage(p => p + 1)}>Next</button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Modal
        open={Boolean(selectedEmployee)}
        onClose={() => setSelectedEmployee(null)}
        title="Employee Details"
      >
        {selectedEmployee && (
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-bold text-gray-950">{selectedEmployee.name}</h3>
              <p className="text-sm text-gray-500">{selectedEmployee.employeeId || 'No ID'} - {selectedEmployee.role}</p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ['Team Name', selectedEmployee.teamName || '-'],
                ['Team Leader', selectedEmployee.teamLeader || '-'],
                ['Designation', selectedEmployee.designation || '-'],
                ['Specialization', selectedEmployee.specialization || '-'],
                ['Phone', selectedEmployee.phone || '-'],
                ['Email', selectedEmployee.email || '-'],
                ['Revenue', formatCurrency(selectedEmployee.revenue)],
                ['Sales Count', selectedEmployee.salesCount.toString()],
                ['Conversion', `${selectedEmployee.conversionRate.toFixed(1)}%`],
                ['Joining Date', selectedEmployee.joiningDate ? selectedEmployee.joiningDate.toLocaleDateString('en-IN') : '-'],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg border border-gray-100 bg-gray-50 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">{label}</p>
                  <p className="mt-1 break-words text-sm font-semibold text-gray-800">{value}</p>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-2">
              <Button variant="outline" onClick={() => setSelectedEmployee(null)}>Close</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
