'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  Target, Download, Search, RefreshCw, Phone, Mail, Building2,
  UserCheck, ArrowLeft, ExternalLink, Copy, Check
} from 'lucide-react'
import { authFetch, getAuthRole } from '@/lib/auth'
import { isLeadGenAccount } from '@/lib/lead-gen'
import { getProfile } from '@/lib/profile-store'
import { Button } from '@/components/ui/button'
import { AdyapanLoader } from '@/components/ui/adyapan-loader'
import { cn } from '@/lib/utils'
import * as XLSX from 'xlsx'
import { createLeadSocket } from '@/lib/socket-client'

interface LeadItem {
  id: string
  name: string
  mobile: string
  email: string | null
  collegeName?: string | null
  branchDepartment?: string | null
  yearOfStudy?: string | null
  courseInterested?: { id: string; name: string } | null
  status: string
  source: string
  referralCode?: string | null
  counselorCode?: string | null
  leadGen?: {
    name: string
    code: string
    teamLeader?: string
  } | null
  createdAt: string
}

function getLeadAttrCode(l: Pick<LeadItem, 'counselorCode' | 'referralCode' | 'source' | 'leadGen'>) {
  return (l.counselorCode || l.leadGen?.code || (l.source !== 'crm_lead_form' ? l.referralCode : null) || '').trim()
}

interface LeadGenMember {
  code: string
  name: string
  email: string
  teamLeader: string
}

export default function LeadGenLeadsPage() {
  const [leads, setLeads] = useState<LeadItem[]>([])
  const [leadGenList, setLeadGenList] = useState<LeadGenMember[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [employeeFilter, setEmployeeFilter] = useState('all')
  const [dateFilter, setDateFilter] = useState('')
  const [copiedCode, setCopiedCode] = useState<string | null>(null)

  async function loadLeads() {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (dateFilter) params.append('date', dateFilter)
      if (search) params.append('search', search)
      if (employeeFilter && employeeFilter !== 'all') params.append('employeeCode', employeeFilter)

      const res = await authFetch(`/lead-gen/leads?${params.toString()}`)
      const json = await res.json()
      if (json.success) {
        setLeads(json.leads || [])
        if (json.leadGenList) setLeadGenList(json.leadGenList)
      }
    } catch (err) {
      console.error('Failed to load lead-gen leads:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        const urlParams = new URLSearchParams(window.location.search)
        const qEmp = urlParams.get('employee') || urlParams.get('code')
        if (qEmp) {
          setEmployeeFilter(qEmp)
          return
        }
      }
      const profile = getProfile()
      const role = getAuthRole()
      const code = profile?.employeeId || profile?.internCode || ''
      if (code && role === 'teammember' && isLeadGenAccount({ ...profile, role })) {
        setEmployeeFilter(code)
      }
    } catch {}
  }, [])

  useEffect(() => {
    loadLeads()
  }, [dateFilter, employeeFilter])

  // Real-time socket
  useEffect(() => {
    let socket: any = null
    try {
      socket = createLeadSocket()
      socket.on('NEW_LEAD', (newLead: LeadItem) => {
        setLeads(prev => {
          if (prev.some(l => l.id === newLead.id)) return prev
          return [newLead, ...prev]
        })
      })
    } catch (err) {
      console.warn('[Socket.IO] Real-time setup skipped:', err)
    }
    return () => {
      if (socket) socket.disconnect()
    }
  }, [])

  // Filtered leads
  const filteredLeads = useMemo(() => {
    return leads.filter(l => {
      const attrCode = getLeadAttrCode(l).toUpperCase()
      if (employeeFilter === '__direct__') {
        if (attrCode || l.leadGen) return false
      } else if (employeeFilter !== 'all') {
        if (!attrCode.includes(employeeFilter.toUpperCase())) return false
      }
      if (!search.trim()) return true
      const q = search.toLowerCase()
      const name = (l.name || '').toLowerCase()
      const mobile = (l.mobile || '').toLowerCase()
      const college = (l.collegeName || '').toLowerCase()
      const emp = (l.leadGen?.name || attrCode || '').toLowerCase()
      return name.includes(q) || mobile.includes(q) || college.includes(q) || emp.includes(q)
    })
  }, [leads, employeeFilter, search])

  // Export to Excel
  function handleExportExcel() {
    if (filteredLeads.length === 0) {
      alert('No leads to export')
      return
    }

    const rows = filteredLeads.map((l, index) => ({
      'S.No': index + 1,
      'Student Name': l.name || '',
      'Mobile Number': l.mobile || '',
      'Email Address': l.email || '',
      'College Name': l.collegeName || '',
      'Course Interested': l.courseInterested?.name || '',
      'Branch': l.branchDepartment || '',
      'Year of Study': l.yearOfStudy || '',
      'Status': l.status || 'NEW',
      'Lead Gen Employee': l.leadGen?.name || (getLeadAttrCode(l) ? getLeadAttrCode(l) : (l.source === 'crm_lead_form' ? 'Direct Lead Form' : 'Direct Google Form')),
      'Employee ID': l.leadGen?.code || getLeadAttrCode(l) || '',
      'Student Referral Code': l.source === 'crm_lead_form' ? (l.referralCode || '') : '',
      'Team Leader': l.leadGen?.teamLeader || 'Lead Gen TL',
      'Submitted Date': l.createdAt ? new Date(l.createdAt).toLocaleDateString() : '',
    }))

    const worksheet = XLSX.utils.json_to_sheet(rows)
    worksheet['!cols'] = [
      { wch: 6 },
      { wch: 22 },
      { wch: 15 },
      { wch: 26 },
      { wch: 26 },
      { wch: 22 },
      { wch: 16 },
      { wch: 12 },
      { wch: 12 },
      { wch: 24 },
      { wch: 14 },
      { wch: 16 },
      { wch: 14 },
    ]

    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Lead Gen Leads')
    const dateStr = new Date().toISOString().slice(0, 10)
    XLSX.writeFile(workbook, `Adyapan_LeadGen_Report_${dateStr}.xlsx`)
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Link href="/lead-gen/dashboard">
              <Button variant="ghost" size="sm" className="w-8 h-8 p-0 rounded-xl">
                <ArrowLeft className="w-4 h-4 text-gray-500" />
              </Button>
            </Link>
            <div className="w-9 h-9 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-600 font-bold">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Lead Generation Feed</h1>
              <p className="text-xs text-gray-500 mt-0.5">
                Full history of student leads attributed to Lead Generation specialists.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            onClick={handleExportExcel}
            variant="outline"
            size="sm"
            className="gap-2 rounded-xl border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-300"
          >
            <Download className="w-4 h-4 text-purple-600" />
            Export to Excel
          </Button>

          <Button
            onClick={() => loadLeads()}
            variant="ghost"
            size="sm"
            className="w-8 h-8 p-0 rounded-xl text-gray-500"
            title="Refresh"
          >
            <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
          </Button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 shadow-sm space-y-3.5">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by student name, college, email, phone, or employee..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Filter by Lead Gen Member */}
            <select
              value={employeeFilter}
              onChange={e => setEmployeeFilter(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 font-medium focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="all">All Lead Gen Employees ({leadGenList.length})</option>
              <option value="__direct__">Direct Form (No Counselor Code)</option>
              {leadGenList.map(m => (
                <option key={m.code} value={m.code}>
                  {m.name} ({m.code})
                </option>
              ))}
            </select>

            {/* Date Filter */}
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={dateFilter}
                onChange={e => setDateFilter(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
              {dateFilter && (
                <button
                  onClick={() => setDateFilter('')}
                  className="text-xs text-purple-600 font-semibold hover:underline"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Leads Table */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-16 text-center">
            <AdyapanLoader message="Loading leads feed..." />
          </div>
        ) : filteredLeads.length === 0 ? (
          <div className="p-16 text-center text-gray-400">
            <Target className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <h3 className="text-base font-bold text-gray-900 dark:text-white">No leads match your filter</h3>
            <p className="text-xs text-gray-500 mt-1">Try clearing the date filter or searching for a different employee.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-gray-100 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-800/50 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                  <th className="py-3 px-3">Student Name</th>
                  <th className="py-3 px-3">Contact</th>
                  <th className="py-3 px-3">College & Branch</th>
                  <th className="py-3 px-3">Course</th>
                  <th className="py-3 px-3">Generated By (Employee)</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {filteredLeads.map(lead => (
                  <tr key={lead.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition-colors">
                    <td className="py-3 px-3">
                      <p className="font-semibold text-gray-900 dark:text-white">{lead.name || 'Anonymous'}</p>
                      {lead.email && <span className="text-[10px] text-gray-400">{lead.email}</span>}
                    </td>

                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1 font-mono text-gray-700 dark:text-gray-300">
                        <Phone className="w-3 h-3 text-gray-400" />
                        <span>{lead.mobile || '—'}</span>
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1 text-gray-700 dark:text-gray-300">
                        <Building2 className="w-3 h-3 text-gray-400" />
                        <span className="truncate max-w-[170px]">{lead.collegeName || '—'}</span>
                      </div>
                      {(lead.branchDepartment || lead.yearOfStudy) && (
                        <span className="text-[10px] text-gray-400">
                          {[lead.branchDepartment, lead.yearOfStudy].filter(Boolean).join(' • ')}
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3 text-gray-700 dark:text-gray-300 font-medium">
                      {lead.courseInterested?.name || 'General Inquiry'}
                    </td>

                    {/* Generated By */}
                    <td className="py-3 px-3">
                      {getLeadAttrCode(lead) ? (
                        <div className="space-y-0.5">
                          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-900/30 dark:text-purple-300">
                            <UserCheck className="w-3 h-3 text-purple-600" />
                            <span>{lead.leadGen?.name || getLeadAttrCode(lead)}</span>
                            <span className="text-[9px] font-mono font-bold opacity-70">({lead.leadGen?.code || getLeadAttrCode(lead)})</span>
                          </div>
                          {lead.source === 'crm_lead_form' && lead.referralCode && (
                            <div className="text-[10px] text-gray-400 font-mono">Ref: {lead.referralCode}</div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-0.5">
                          <span className="text-gray-400 text-[10px]">
                            {lead.source === 'crm_lead_form' ? 'Direct Lead Form' : 'Direct Google Form'}
                          </span>
                          {lead.source === 'crm_lead_form' && lead.referralCode && (
                            <div className="text-[10px] text-gray-400 font-mono">Ref: {lead.referralCode}</div>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                        {lead.status || 'NEW'}
                      </span>
                    </td>

                    <td className="py-3 px-3 text-right text-gray-400">
                      {lead.createdAt ? new Date(lead.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
