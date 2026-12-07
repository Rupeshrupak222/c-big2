'use client'

import { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Target, Download, ExternalLink, Search,
  CheckCircle2, RefreshCw, ArrowRight,
  FileSpreadsheet, UserPlus, Phone, PhoneCall, Mail, Building2, UserCheck, History, GitMerge, Clock
} from 'lucide-react'
import { LeadTimelineModal } from '@/components/leads/lead-timeline-modal'
import { CallResponseModal } from '@/components/leads/call-response-modal'
import { DuplicateLeadsModal } from '@/components/leads/duplicate-leads-modal'
import { getSlaBadgeConfig, CALL_RESPONSE_OPTIONS, getCallResponseMeta } from '@/lib/lead-governance-api'
import { authFetch } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import { AdyapanLoader } from '@/components/ui/adyapan-loader'
import { cn } from '@/lib/utils'
import * as XLSX from 'xlsx'
import { createLeadSocket } from '@/lib/socket-client'

interface LeadGenMember {
  code: string
  name: string
  email: string
  teamLeader?: string | null
  teamLeaderCode?: string | null
  isTeamLeader?: boolean
}

interface Lead {
  id: string
  name: string
  email: string | null
  mobile: string
  source: string
  status: string
  collegeName: string | null
  branchDepartment?: string | null
  yearOfStudy?: string | null
  referralCode?: string | null
  counselorCode?: string | null
  callResponse?: string | null
  lastCallAt?: string | null
  callAttempts?: number
  lastCallNote?: string | null
  leadGen?: {
    code: string
    name: string
    email?: string | null
    teamLeader?: string | null
  } | null
  slaStatus?: string
  slaReason?: string | null
  createdAt: string
  assignedTo?: {
    id: string
    name: string
    email: string
  } | null
  team?: {
    id: string
    name: string
    teamLeader?: {
      id: string
      name: string
      email: string
    } | null
  } | null
  courseInterested?: {
    id: string
    name: string
  } | null
}

interface TeamLeader {
  id: string
  name: string
  email: string
  teamId: string
  teamName: string
  memberCount?: number
}

const STATUS_CONFIG: Record<string, { label: string; badgeClass: string }> = {
  NEW: { label: 'New', badgeClass: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400' },
  CONNECTED: { label: 'Connected', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400' },
  INTERESTED: { label: 'Interested', badgeClass: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-900/30 dark:text-purple-400' },
  DEMO_SCHEDULED: { label: 'Demo', badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-900/30 dark:text-cyan-400' },
  CONVERTED: { label: 'Converted', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400' },
  LOST: { label: 'Lost', badgeClass: 'bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-800 dark:text-gray-400' },
}

export default function ManagerLeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([])
  const [teamLeaders, setTeamLeaders] = useState<TeamLeader[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [responseFilter, setResponseFilter] = useState('all')
  const [dateFilter, setDateFilter] = useState('')
  const [selectedTlFilter, setSelectedTlFilter] = useState('all')
  const [leadGenFilter, setLeadGenFilter] = useState('all')
  const [leadGenList, setLeadGenList] = useState<LeadGenMember[]>([])
  const [selectedLeadIds, setSelectedLeadIds] = useState<Set<string>>(new Set())
  const [slaOnly, setSlaOnly] = useState(false)
  const [timelineLead, setTimelineLead] = useState<Lead | null>(null)
  const [callResponseTarget, setCallResponseTarget] = useState<{ lead: Lead; initialResponse?: string } | null>(null)
  const [showDuplicatesModal, setShowDuplicatesModal] = useState(false)

  // Distribution Modal
  const [showDistributeModal, setShowDistributeModal] = useState(false)
  const [distributeTargetTl, setDistributeTargetTl] = useState('')
  const [distributeCount, setDistributeCount] = useState('10')
  const [distributing, setDistributing] = useState(false)
  const [actionSuccess, setActionSuccess] = useState('')

  // Export Modal
  const [showExportModal, setShowExportModal] = useState(false)
  const [exportTargetTl, setExportTargetTl] = useState('all')

  // Master Google Sheet Configuration
  const [sheetUrl, setSheetUrl] = useState('')
  const [showSheetModal, setShowSheetModal] = useState(false)
  const [tempSheetInput, setTempSheetInput] = useState('')

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('crm_master_google_sheet_url') || ''
      // Discard invalid placeholder URL that had the form ID
      if (saved && !saved.includes('1prwkUy-_VynK1HTDf-XSTNBYCjJJnucAqhe_6eY0Nsk')) {
        setSheetUrl(saved)
        setTempSheetInput(saved)
      } else {
        localStorage.removeItem('crm_master_google_sheet_url')
      }
    }
  }, [])

  function handleOpenMasterSheet() {
    if (sheetUrl && sheetUrl.startsWith('https://docs.google.com/spreadsheets')) {
      window.open(sheetUrl, '_blank')
    } else {
      setShowSheetModal(true)
    }
  }

  function handleSaveSheetUrl() {
    const trimmed = tempSheetInput.trim()
    if (!trimmed) {
      alert('Please enter a Google Sheet URL')
      return
    }
    if (!trimmed.includes('docs.google.com/spreadsheets')) {
      alert('Please enter a valid Google Sheets URL (must start with https://docs.google.com/spreadsheets/...)')
      return
    }
    setSheetUrl(trimmed)
    localStorage.setItem('crm_master_google_sheet_url', trimmed)
    setShowSheetModal(false)
    window.open(trimmed, '_blank')
  }

  // Load Team Leaders managed by this manager
  async function loadTeamLeaders() {
    try {
      const res = await authFetch('/manager/team-leaders')
      const json = await res.json()
      if (json.success && json.teamLeaders) {
        setTeamLeaders(json.teamLeaders)
      }
    } catch (err) {
      console.error('Failed to load team leaders:', err)
    }
  }

  // Load leads
  async function loadLeads() {
    setLoading(true)
    setActionSuccess('')
    try {
      const params = new URLSearchParams()
      if (dateFilter) params.append('date', dateFilter)
      if (statusFilter && statusFilter !== 'all') params.append('status', statusFilter)
      if (search) params.append('search', search)
      if (leadGenFilter && leadGenFilter !== 'all') params.append('referralCode', leadGenFilter)

      const res = await authFetch(`/manager/leads?${params.toString()}`)
      const json = await res.json()
      if (json.success) {
        setLeads(json.leads || [])
        if (json.leadGenList && Array.isArray(json.leadGenList) && json.leadGenList.length > 0) {
          setLeadGenList(json.leadGenList)
        }
      }
    } catch (err) {
      console.error('Failed to load manager leads:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadTeamLeaders()
  }, [])

  useEffect(() => {
    loadLeads()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateFilter, statusFilter, leadGenFilter])

  // Real-time live update stream via Socket.IO — receives new Google Form leads instantly without page refresh
  const [isLiveConnected, setIsLiveConnected] = useState(false)
  useEffect(() => {
    let socket: any = null
    try {
      socket = createLeadSocket()

      socket.on('connect', () => {
        setIsLiveConnected(true)
        console.log('⚡ [Socket.IO] Connected to live lead stream')
      })

      socket.on('disconnect', () => {
        setIsLiveConnected(false)
      })

      socket.on('NEW_LEAD', (newLead: Lead) => {
        console.log('🟢 [Socket.IO] Real-time lead received:', newLead)
        // Automatically insert into table if not already present
        setLeads(prev => {
          if (prev.some(l => l.id === newLead.id)) return prev
          return [newLead, ...prev]
        })
        // Notification banner
        const studentName = newLead.name || 'New Student'
        const studentPhone = newLead.mobile ? ` (${newLead.mobile})` : ''
        const courseName = newLead.courseInterested?.name ? ` — ${newLead.courseInterested.name}` : ''
        setActionSuccess(`🔔 New Google Form Lead: ${studentName}${studentPhone}${courseName}`)
        setTimeout(() => {
          setActionSuccess(prev => prev.includes('New Google Form Lead') ? '' : prev)
        }, 8000)
      })

      socket.on('LEAD_UPDATED', (updatedLead: Lead) => {
        if (!updatedLead?.id) return
        setLeads(prev => prev.map(l => (l.id === updatedLead.id ? { ...l, ...updatedLead } : l)))
      })
    } catch (e) {
      console.error('[Socket.IO Leads Stream Error]:', e)
    }

    return () => {
      if (socket) socket.disconnect()
    }
  }, [])

  // Filtered leads
  const filteredLeads = useMemo(() => {
    return leads.filter(l => {
      if (slaOnly && l.slaStatus !== 'BREACHED' && l.slaStatus !== 'AT_RISK') return false
      if (responseFilter === '__pending__') {
        if (l.callResponse) return false
      } else if (responseFilter !== 'all') {
        const key = getCallResponseMeta(l.callResponse)?.key || l.callResponse || ''
        if (key !== responseFilter) return false
      }
      // TL filter
      if (selectedTlFilter === 'unassigned') {
        if (l.team || l.assignedTo) return false
      } else if (selectedTlFilter !== 'all') {
        const tlId = l.team?.teamLeader?.id || l.assignedTo?.id
        if (tlId !== selectedTlFilter) return false
      }

      // Lead Gen employee filter
      if (leadGenFilter !== 'all') {
        const ref = (l.counselorCode || l.leadGen?.code || (l.source !== 'crm_lead_form' ? l.referralCode : '') || '').toLowerCase()
        if (!ref.includes(leadGenFilter.toLowerCase())) return false
      }

      // Search filter
      if (!search.trim()) return true
      const q = search.toLowerCase()
      const name = (l.name || '').toLowerCase()
      const mobile = (l.mobile || '').toLowerCase()
      const email = (l.email || '').toLowerCase()
      const college = (l.collegeName || '').toLowerCase()
      const refCode = (l.counselorCode || l.referralCode || l.leadGen?.code || l.leadGen?.name || '').toLowerCase()
      return name.includes(q) || mobile.includes(q) || email.includes(q) || college.includes(q) || refCode.includes(q)
    })
  }, [leads, selectedTlFilter, leadGenFilter, responseFilter, search, slaOnly])

  // Stats
  const stats = useMemo(() => {
    const unassignedCount = leads.filter(l => !l.team && !l.assignedTo).length
    const googleFormsCount = leads.filter(l => l.source === 'google_form' || l.source === 'crm_lead_form').length
    const assignedCount = leads.filter(l => l.team || l.assignedTo).length
    const slaAlertCount = leads.filter(l => l.slaStatus === 'BREACHED' || l.slaStatus === 'AT_RISK').length
    const pendingCallCount = leads.filter(l => (l.team || l.assignedTo) && !l.callResponse).length
    const responseCounts: Record<string, number> = {}
    for (const opt of CALL_RESPONSE_OPTIONS) responseCounts[opt.key] = 0
    for (const l of leads) {
      const k = getCallResponseMeta(l.callResponse)?.key
      if (k) responseCounts[k] = (responseCounts[k] || 0) + 1
    }
    return {
      total: leads.length,
      unassigned: unassignedCount,
      assigned: assignedCount,
      googleForms: googleFormsCount,
      slaAlerts: slaAlertCount,
      pendingCalls: pendingCallCount,
      responseCounts,
    }
  }, [leads])

  // Toggle selection
  function toggleSelectLead(id: string) {
    setSelectedLeadIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleSelectAll() {
    if (selectedLeadIds.size === filteredLeads.length) {
      setSelectedLeadIds(new Set())
    } else {
      setSelectedLeadIds(new Set(filteredLeads.map(l => l.id)))
    }
  }

  // Assign leads (either selected or N unassigned leads)
  async function handleAssignLeads(targetTlId: string, leadIdsToAssign: string[]) {
    if (!targetTlId) {
      alert('Please select a Team Leader')
      return
    }
    if (leadIdsToAssign.length === 0) {
      alert('No leads selected to assign')
      return
    }

    setDistributing(true)
    try {
      const res = await authFetch('/manager/leads/assign', {
        method: 'POST',
        body: JSON.stringify({
          teamLeaderId: targetTlId,
          leadIds: leadIdsToAssign,
        }),
      })
      const json = await res.json()
      if (json.success) {
        const targetTl = teamLeaders.find(tl => tl.id === targetTlId)
        setActionSuccess(`Assigned ${json.assignedCount || leadIdsToAssign.length} leads to ${targetTl?.name || 'Team Leader'}!`)
        setSelectedLeadIds(new Set())
        setShowDistributeModal(false)
        await loadLeads()
      } else {
        alert(json.message || 'Failed to assign leads')
      }
    } catch (err: any) {
      alert(err.message || 'Error assigning leads')
    } finally {
      setDistributing(false)
    }
  }

  // Quick Distribute N Unassigned Leads
  async function handleQuickDistribute() {
    const count = parseInt(distributeCount, 10)
    if (isNaN(count) || count <= 0) {
      alert('Please enter a valid count of leads to distribute')
      return
    }
    const unassigned = leads.filter(l => !l.team && !l.assignedTo)
    if (unassigned.length === 0) {
      alert('There are no unassigned leads left to distribute!')
      return
    }
    const slice = unassigned.slice(0, count).map(l => l.id)
    await handleAssignLeads(distributeTargetTl, slice)
  }

  // Export to Excel Spreadsheet
  function handleExportExcel(targetTlId: string) {
    let toExport = filteredLeads
    let tlName = 'All_Leads'

    if (targetTlId === 'unassigned') {
      toExport = leads.filter(l => !l.team && !l.assignedTo)
      tlName = 'Unassigned_Leads'
    } else if (targetTlId !== 'all') {
      const tl = teamLeaders.find(t => t.id === targetTlId)
      tlName = tl ? `Team_${tl.name.replace(/\s+/g, '_')}` : 'Team_Leads'
      toExport = leads.filter(l => {
        const currentTlId = l.team?.teamLeader?.id || l.assignedTo?.id
        return currentTlId === targetTlId
      })
    }

    if (toExport.length === 0) {
      alert('No leads found for this export selection')
      return
    }

    const rows = toExport.map((l, index) => ({
      'S.No': index + 1,
      'Student Name': l.name || '',
      'Mobile Number': l.mobile || '',
      'Email Address': l.email || '',
      'College Name': l.collegeName || '',
      'Course / Domain': l.courseInterested?.name || '',
      'Branch / Department': l.branchDepartment || '',
      'Year of Study': l.yearOfStudy || '',
      'Lead Status': l.status || 'NEW',
      'Call Response': getCallResponseMeta(l.callResponse)?.label || 'Pending Call',
      'Call Attempts': l.callAttempts ?? 0,
      'Last Called At': l.lastCallAt ? new Date(l.lastCallAt).toLocaleString('en-IN') : '',
      'Last Call Note': l.lastCallNote || '',
      'Assigned Team Leader': l.team?.teamLeader?.name || l.assignedTo?.name || 'Unassigned',
      'Team Name': l.team?.name || '',
      'Lead Source': l.source === 'crm_lead_form' ? 'CRM Lead Form' : l.source === 'google_form' ? 'Google Forms' : l.source,
      'Lead Gen Employee': l.leadGen?.name || (l.counselorCode || (l.source !== 'crm_lead_form' ? l.referralCode : '') || 'Direct'),
      'Counselor Code': l.counselorCode || '',
      'Referral Code': l.referralCode || '',
      'Submitted Date': l.createdAt ? new Date(l.createdAt).toLocaleDateString() : '',
    }))

    const worksheet = XLSX.utils.json_to_sheet(rows)
    // Format column widths
    worksheet['!cols'] = [
      { wch: 6 },  // S.No
      { wch: 22 }, // Name
      { wch: 15 }, // Mobile
      { wch: 26 }, // Email
      { wch: 24 }, // College
      { wch: 24 }, // Course
      { wch: 18 }, // Branch
      { wch: 14 }, // Year
      { wch: 14 }, // Status
      { wch: 18 }, // Call Response
      { wch: 13 }, // Attempts
      { wch: 20 }, // Last Called At
      { wch: 28 }, // Last Call Note
      { wch: 20 }, // TL
      { wch: 18 }, // Team
      { wch: 16 }, // Source
      { wch: 24 }, // Lead Gen Employee
      { wch: 16 }, // Counselor Code
      { wch: 14 }, // Referral Code
      { wch: 14 }, // Date
    ]

    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Assigned Leads')
    const dateStr = new Date().toISOString().slice(0, 10)
    XLSX.writeFile(workbook, `Adyapan_${tlName}_${dateStr}.xlsx`)
    setShowExportModal(false)
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-orange-500/10 flex items-center justify-center text-orange-500 font-bold">
              <Target className="w-5 h-5" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Manager Leads Hub</h1>
            {isLiveConnected && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Live
              </span>
            )}
          </div>
          <p className="text-sm text-gray-500 mt-1">
            Review incoming student responses, distribute to Team Leaders, and export clean sheets.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Open Master Google Sheet */}
          <button
            type="button"
            onClick={handleOpenMasterSheet}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 transition-colors shadow-sm cursor-pointer"
            title="Open Master Google Spreadsheet on Google Drive"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            {sheetUrl ? 'Master Google Sheet' : 'Link Google Sheet'}
            <ExternalLink className="w-3 h-3 opacity-60 ml-0.5" />
          </button>

          {/* Duplicate Detector Button */}
          <Button
            onClick={() => setShowDuplicatesModal(true)}
            variant="outline"
            size="sm"
            className="gap-2 rounded-xl border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            <GitMerge className="w-4 h-4 text-purple-600" />
            Duplicates
          </Button>

          {/* Export to Excel */}
          <Button
            onClick={() => setShowExportModal(true)}
            variant="outline"
            size="sm"
            className="gap-2 rounded-xl border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            <Download className="w-4 h-4 text-orange-500" />
            Export Sheet
          </Button>

          {/* Quick Distribute Button */}
          <Button
            onClick={() => setShowDistributeModal(true)}
            size="sm"
            className="gap-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white shadow-sm shadow-orange-500/20"
          >
            <UserPlus className="w-4 h-4" />
            Distribute to Sales TL
          </Button>
        </div>
      </div>

      {/* Success Notice */}
      <AnimatePresence>
        {actionSuccess && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="flex items-center justify-between p-3.5 bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-700 dark:text-emerald-400 text-sm font-medium"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              <span>{actionSuccess}</span>
            </div>
            <button onClick={() => setActionSuccess('')} className="text-xs text-emerald-600 hover:underline">Dismiss</button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 shadow-sm">
          <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Unassigned Pool</p>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-bold text-orange-600">{stats.unassigned}</span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 dark:bg-orange-950/40">Ready to Assign</span>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 shadow-sm">
          <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Assigned to TLs</p>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-bold text-blue-600">{stats.assigned}</span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 dark:bg-blue-950/40">In Progress</span>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 shadow-sm">
          <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Google Forms Leads</p>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-bold text-emerald-600">{stats.googleForms}</span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40">Live Captured</span>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 shadow-sm">
          <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Total Leads Managed</p>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-bold text-gray-900 dark:text-white">{stats.total}</span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 dark:bg-gray-800">All Sources</span>
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 shadow-sm space-y-3.5">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by student name, college, email, or mobile..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 focus:bg-white dark:focus:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Team Leader Filter */}
            <select
              value={selectedTlFilter}
              onChange={e => setSelectedTlFilter(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-orange-500 font-medium"
            >
              <option value="all">All Team Leaders</option>
              <option value="unassigned">⚡ Unassigned Only</option>
              {teamLeaders.map(tl => (
                <option key={tl.id} value={tl.id}>
                  {tl.name} ({tl.teamName})
                </option>
              ))}
            </select>

            {/* Lead Gen Filter */}
            <select
              value={leadGenFilter}
              onChange={e => setLeadGenFilter(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-orange-500 font-medium text-gray-700 dark:text-gray-200"
            >
              <option value="all">All Lead Gen ({leadGenList.length})</option>
              {leadGenList.map(lg => (
                <option key={lg.code} value={lg.code}>
                  {lg.name} ({lg.code})
                </option>
              ))}
            </select>

            {/* Call Response Filter */}
            <select
              value={responseFilter}
              onChange={e => setResponseFilter(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-orange-500 font-medium text-gray-700 dark:text-gray-200"
            >
              <option value="all">All Call Responses</option>
              <option value="__pending__">Pending First Call ({stats.pendingCalls})</option>
              {CALL_RESPONSE_OPTIONS.map(opt => (
                <option key={opt.key} value={opt.key}>
                  {opt.label} ({stats.responseCounts[opt.key] || 0})
                </option>
              ))}
            </select>

            {/* Date Filter */}
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={dateFilter}
                onChange={e => setDateFilter(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
              {dateFilter && (
                <button
                  onClick={() => setDateFilter('')}
                  className="text-xs text-orange-500 font-semibold hover:underline"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Refresh */}
            <Button
              onClick={() => loadLeads()}
              variant="ghost"
              size="sm"
              className="w-8 h-8 p-0 rounded-xl text-gray-500 hover:text-gray-900"
              title="Refresh leads"
            >
              <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
            </Button>
          </div>
        </div>

        {/* Status Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pt-1">
          {['all', 'UNASSIGNED', 'ASSIGNED', 'NEW', 'CONNECTED', 'INTERESTED', 'DEMO_SCHEDULED', 'CONVERTED', 'LOST'].map(s => {
            const active = statusFilter === s
            const label = s === 'all' ? 'All Leads'
              : s === 'UNASSIGNED' ? '⚡ Unassigned'
                : s === 'ASSIGNED' ? '✓ Assigned'
                  : STATUS_CONFIG[s]?.label || s
            return (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={cn(
                  'px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex-shrink-0',
                  active
                    ? 'bg-orange-500 text-white shadow-sm shadow-orange-500/20'
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
                )}
              >
                {label}
              </button>
            )
          })}
          <button
            type="button"
            onClick={() => setSlaOnly(v => !v)}
            className={cn(
              'px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex-shrink-0 inline-flex items-center gap-1.5 border',
              slaOnly
                ? 'bg-red-600 text-white border-red-600'
                : 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/30 dark:text-red-300 dark:border-red-800'
            )}
          >
            <Clock className="w-3.5 h-3.5" />
            Stale / SLA ({stats.slaAlerts})
          </button>
        </div>

        {/* Call Response Breakdown Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pt-1 border-t border-gray-100 dark:border-gray-800">
          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mr-1 flex-shrink-0">Response:</span>
          <button
            type="button"
            onClick={() => setResponseFilter('all')}
            className={cn(
              'px-2.5 py-1 text-[11px] font-semibold rounded-full border flex-shrink-0 transition-all',
              responseFilter === 'all'
                ? 'bg-gray-900 text-white border-gray-900 dark:bg-white dark:text-gray-900'
                : 'bg-gray-50 text-gray-600 border-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-700'
            )}
          >
            All ({leads.length})
          </button>
          <button
            type="button"
            onClick={() => setResponseFilter(responseFilter === '__pending__' ? 'all' : '__pending__')}
            className={cn(
              'px-2.5 py-1 text-[11px] font-semibold rounded-full border flex-shrink-0 transition-all',
              responseFilter === '__pending__'
                ? 'bg-amber-600 text-white border-amber-600'
                : 'bg-amber-50/70 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-800'
            )}
          >
            Pending Call ({stats.pendingCalls})
          </button>
          {CALL_RESPONSE_OPTIONS.map(opt => {
            const active = responseFilter === opt.key
            const cnt = stats.responseCounts[opt.key] || 0
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setResponseFilter(active ? 'all' : opt.key)}
                className={cn(
                  'px-2.5 py-1 text-[11px] font-semibold rounded-full border flex-shrink-0 transition-all',
                  active ? 'ring-2 ring-orange-500 ' + opt.badgeClass : opt.badgeClass
                )}
              >
                {opt.label} ({cnt})
              </button>
            )
          })}
        </div>
      </div>

      {/* Floating Selected Action Bar */}
      <AnimatePresence>
        {selectedLeadIds.size > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 15 }}
            className="sticky top-4 z-20 bg-gray-900 text-white px-5 py-3 rounded-2xl shadow-xl flex items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-full bg-orange-500 text-white flex items-center justify-center text-xs font-bold">
                {selectedLeadIds.size}
              </span>
              <span className="text-sm font-medium">leads selected</span>
            </div>

            <div className="flex items-center gap-2">
              <select
                id="floating-tl-select"
                className="px-3 py-1.5 text-xs rounded-xl bg-gray-800 border border-gray-700 text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                defaultValue=""
              >
                <option value="" disabled>Select Sales Team Leader...</option>
                {teamLeaders.map(tl => (
                  <option key={tl.id} value={tl.id}>{tl.name} ({tl.teamName})</option>
                ))}
              </select>

              <Button
                onClick={() => {
                  const sel = document.getElementById('floating-tl-select') as HTMLSelectElement
                  if (!sel || !sel.value) {
                    alert('Please choose a Team Leader from the dropdown')
                    return
                  }
                  handleAssignLeads(sel.value, Array.from(selectedLeadIds))
                }}
                disabled={distributing}
                size="sm"
                className="bg-orange-500 hover:bg-orange-600 text-white text-xs rounded-xl"
              >
                {distributing ? 'Assigning...' : 'Assign Selected'}
              </Button>

              <button
                onClick={() => setSelectedLeadIds(new Set())}
                className="text-xs text-gray-400 hover:text-white px-2 py-1"
              >
                Cancel
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Leads Table */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-16 text-center">
            <AdyapanLoader message="Loading leads for manager..." />
          </div>
        ) : filteredLeads.length === 0 ? (
          <div className="p-16 text-center">
            <div className="w-16 h-16 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center mx-auto mb-4">
              <Target className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-base font-bold text-gray-900 dark:text-white">No leads match your filters</h3>
            <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
              {dateFilter ? `No leads found for date ${dateFilter}. Try clearing the date or selecting another filter.` : 'New student responses will appear here automatically.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 text-gray-500 uppercase font-semibold">
                  <th className="p-4 w-10">
                    <input
                      type="checkbox"
                      checked={selectedLeadIds.size === filteredLeads.length && filteredLeads.length > 0}
                      onChange={toggleSelectAll}
                      className="rounded border-gray-300 text-orange-500 focus:ring-orange-500 cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-3">Student Name</th>
                  <th className="py-3 px-3">Contact</th>
                  <th className="py-3 px-3">College & Branch</th>
                  <th className="py-3 px-3">Course / Domain</th>
                  <th className="py-3 px-3">Source & Lead Gen</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Call Response</th>
                  <th className="py-3 px-3">Assigned TL</th>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {filteredLeads.map(lead => {
                  const isSelected = selectedLeadIds.has(lead.id)
                  const assignedTlName = lead.team?.teamLeader?.name || lead.assignedTo?.name
                  const teamName = lead.team?.name
                  const isGoogleForm = lead.source === 'google_form'
                  const slaBadge = getSlaBadgeConfig(lead.slaStatus, lead.slaReason)

                  return (
                    <tr
                      key={lead.id}
                      className={cn(
                        'hover:bg-gray-50/70 dark:hover:bg-gray-800/40 transition-colors',
                        isSelected && 'bg-orange-50/40 dark:bg-orange-950/20'
                      )}
                    >
                      <td className="p-4">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectLead(lead.id)}
                          className="rounded border-gray-300 text-orange-500 focus:ring-orange-500 cursor-pointer"
                        />
                      </td>

                      {/* Student Name */}
                      <td className="py-3 px-3 font-semibold text-gray-900 dark:text-white">
                        <div className="flex items-center gap-2">
                          <span>{lead.name || 'Unnamed Student'}</span>
                        </div>
                      </td>

                      {/* Contact */}
                      <td className="py-3 px-3">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5 font-medium text-gray-800 dark:text-gray-200">
                            <Phone className="w-3 h-3 text-gray-400" />
                            <span>{lead.mobile || '—'}</span>
                          </div>
                          {lead.email && (
                            <div className="flex items-center gap-1.5 text-gray-500 text-[11px]">
                              <Mail className="w-3 h-3 text-gray-400" />
                              <span className="truncate max-w-[150px]">{lead.email}</span>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* College & Branch */}
                      <td className="py-3 px-3">
                        <div>
                          <div className="font-medium text-gray-800 dark:text-gray-200 flex items-center gap-1">
                            <Building2 className="w-3 h-3 text-gray-400" />
                            <span>{lead.collegeName || '—'}</span>
                          </div>
                          {(lead.branchDepartment || lead.yearOfStudy) && (
                            <span className="text-[10px] text-gray-500">
                              {[lead.branchDepartment, lead.yearOfStudy].filter(Boolean).join(' • ')}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Course */}
                      <td className="py-3 px-3">
                        <span className="font-medium text-gray-700 dark:text-gray-300">
                          {lead.courseInterested?.name || '—'}
                        </span>
                      </td>

                      {/* Source & Lead Gen */}
                      <td className="py-3 px-3">
                        <div className="space-y-1">
                          <div>
                            {isGoogleForm ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-900/30 dark:text-purple-300">
                                Google Forms
                              </span>
                            ) : (
                              <span className="text-gray-500 text-[11px] capitalize">{lead.source || 'Direct'}</span>
                            )}
                          </div>
                          {lead.referralCode ? (
                            <div className="inline-flex items-center gap-1 text-[11px] text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-900/30 px-2 py-0.5 rounded-md border border-blue-200 dark:border-blue-800 font-medium">
                              <UserCheck className="w-3 h-3 flex-shrink-0 text-blue-600 dark:text-blue-400" />
                              <span className="truncate max-w-[130px]" title={lead.leadGen?.name || lead.referralCode}>
                                {lead.leadGen?.name ? lead.leadGen.name.split(' ')[0] : lead.referralCode}
                              </span>
                              <span className="text-[9px] text-blue-500 font-mono font-bold">({lead.leadGen?.code || lead.referralCode})</span>
                            </div>
                          ) : (
                            <span className="text-[10px] text-gray-400 block">Direct / No Code</span>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-3">
                        <div className="flex flex-col items-start gap-1">
                          <span className={cn(
                            'px-2 py-0.5 rounded-full text-[10px] font-bold border',
                            STATUS_CONFIG[lead.status]?.badgeClass || 'bg-gray-50 text-gray-600 border-gray-200'
                          )}>
                            {STATUS_CONFIG[lead.status]?.label || lead.status}
                          </span>
                          {slaBadge && (
                            <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-semibold border inline-flex items-center gap-1', slaBadge.className)}>
                              <Clock className="w-2.5 h-2.5" />
                              {slaBadge.label}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Call Response */}
                      <td className="py-3 px-3">
                        {(() => {
                          const respMeta = getCallResponseMeta(lead.callResponse)
                          return (
                            <div className="space-y-1 min-w-[140px]">
                              {respMeta ? (
                                <span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border', respMeta.badgeClass)}>
                                  {respMeta.label}
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 text-gray-500 border border-gray-200 dark:bg-gray-800 dark:text-gray-400">
                                  Pending Call
                                </span>
                              )}
                              {(Number(lead.callAttempts || 0) > 0 || lead.lastCallNote) && (
                                <div className="text-[10px] text-gray-500 truncate max-w-[165px]" title={lead.lastCallNote || undefined}>
                                  {Number(lead.callAttempts || 0) > 0 ? `${lead.callAttempts} call${Number(lead.callAttempts) === 1 ? '' : 's'}` : ''}
                                  {lead.lastCallAt ? ` · ${new Date(lead.lastCallAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` : ''}
                                  {lead.lastCallNote ? ` · ${lead.lastCallNote}` : ''}
                                </div>
                              )}
                            </div>
                          )
                        })()}
                      </td>

                      {/* Assigned TL */}
                      <td className="py-3 px-3">
                        {assignedTlName ? (
                          <div>
                            <span className="font-semibold text-gray-900 dark:text-white">{assignedTlName}</span>
                            {teamName && <p className="text-[10px] text-gray-500">{teamName}</p>}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-md">
                            ⚡ Unassigned
                          </span>
                        )}
                      </td>

                      {/* Date */}
                      <td className="py-3 px-3 text-gray-500 text-[11px]">
                        {lead.createdAt ? new Date(lead.createdAt).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setCallResponseTarget({ lead, initialResponse: lead.callResponse || undefined })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/30 dark:text-emerald-300"
                            title="Log call response"
                          >
                            <PhoneCall className="w-3.5 h-3.5" />
                            Response
                          </button>
                          <button
                            type="button"
                            onClick={() => setTimelineLead(lead)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-orange-50 text-orange-700 hover:bg-orange-100 dark:bg-orange-950/30 dark:text-orange-300"
                          >
                            <History className="w-3.5 h-3.5" />
                            Timeline
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL 1: Distribute Leads to Team Leader */}
      <AnimatePresence>
        {showDistributeModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-orange-100 dark:bg-orange-950/40 text-orange-600 flex items-center justify-center">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-gray-900 dark:text-white">Distribute to Sales Team Leader</h3>
                  <p className="text-xs text-gray-500">Assign unassigned leads directly to a Sales Team Leader.</p>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                    Select Sales Team Leader
                  </label>
                  <select
                    value={distributeTargetTl}
                    onChange={e => setDistributeTargetTl(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  >
                    <option value="">-- Choose Sales Team Leader --</option>
                    {teamLeaders.map(tl => (
                      <option key={tl.id} value={tl.id}>
                        {tl.name} — {tl.teamName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                    How many leads to assign?
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={stats.unassigned}
                    value={distributeCount}
                    onChange={e => setDistributeCount(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                  <p className="text-[11px] text-gray-500 mt-1">
                    Available in unassigned pool: <strong className="text-orange-600">{stats.unassigned}</strong> leads
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <Button
                  onClick={() => setShowDistributeModal(false)}
                  variant="ghost"
                  size="sm"
                  className="rounded-xl"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleQuickDistribute}
                  disabled={distributing || !distributeTargetTl || stats.unassigned === 0}
                  size="sm"
                  className="rounded-xl bg-orange-500 hover:bg-orange-600 text-white gap-2"
                >
                  {distributing ? 'Distributing...' : 'Assign Leads Now'}
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 2: Export Clean Sheet for Team Leader */}
      <AnimatePresence>
        {showExportModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-gray-900 dark:text-white">Export Formatted Sheet</h3>
                  <p className="text-xs text-gray-500">Download a pre-formatted Excel spreadsheet for any Team Leader.</p>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                    Choose Target Team Leader Sheet
                  </label>
                  <select
                    value={exportTargetTl}
                    onChange={e => setExportTargetTl(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  >
                    <option value="all">All Filtered Leads (Full View)</option>
                    <option value="unassigned">Unassigned Leads Only</option>
                    {teamLeaders.map(tl => (
                      <option key={tl.id} value={tl.id}>
                        {tl.name} — {tl.teamName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <Button
                  onClick={() => setShowExportModal(false)}
                  variant="ghost"
                  size="sm"
                  className="rounded-xl"
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => handleExportExcel(exportTargetTl)}
                  size="sm"
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white gap-2 shadow-sm shadow-emerald-600/20"
                >
                  <Download className="w-4 h-4" />
                  Download .xlsx Sheet
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 3: Configure Master Google Sheet */}
      <AnimatePresence>
        {showSheetModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-gray-900 dark:text-white">Link Master Google Sheet</h3>
                  <p className="text-xs text-gray-500">Connect your Google Form response spreadsheet.</p>
                </div>
              </div>

              <div className="space-y-3.5 text-xs text-gray-600 dark:text-gray-300">
                <div className="bg-gray-50 dark:bg-gray-800/60 p-3.5 rounded-2xl border border-gray-200/60 dark:border-gray-700 space-y-2">
                  <p className="font-semibold text-gray-900 dark:text-white text-xs">How to get your Master Sheet link (10 seconds):</p>
                  <ol className="list-decimal list-inside space-y-1 text-gray-600 dark:text-gray-400">
                    <li>
                      <a
                        href="https://docs.google.com/forms/d/1prwkUy-_VynK1HTDf-XSTNBYCjJJnucAqhe_6eY0Nsk/edit#responses"
                        target="_blank"
                        rel="noreferrer"
                        className="text-orange-600 font-semibold hover:underline inline-flex items-center gap-1"
                      >
                        Open your Google Form <ExternalLink className="w-3 h-3" />
                      </a>
                    </li>
                    <li>Click the <strong>Responses</strong> tab at the top.</li>
                    <li>Click the green <strong>Link to Sheets</strong> icon (Create spreadsheet).</li>
                    <li>Copy the URL of the created spreadsheet from your browser bar.</li>
                  </ol>
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                    Paste Google Sheet URL
                  </label>
                  <input
                    type="url"
                    placeholder="https://docs.google.com/spreadsheets/d/..."
                    value={tempSheetInput}
                    onChange={e => setTempSheetInput(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  onClick={() => setShowSheetModal(false)}
                  variant="ghost"
                  size="sm"
                  className="rounded-xl"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSaveSheetUrl}
                  size="sm"
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white gap-2 shadow-sm shadow-emerald-600/20"
                >
                  Save & Open Sheet
                  <ExternalLink className="w-4 h-4" />
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <LeadTimelineModal
        leadId={timelineLead?.id || null}
        leadName={timelineLead?.name}
        open={Boolean(timelineLead)}
        onClose={() => setTimelineLead(null)}
        onUpdated={() => { void loadLeads() }}
      />

      <CallResponseModal
        lead={callResponseTarget?.lead || null}
        initialResponse={callResponseTarget?.initialResponse}
        open={Boolean(callResponseTarget)}
        onClose={() => setCallResponseTarget(null)}
        onSaved={(updatedLead) => {
          if (updatedLead?.id) {
            setLeads(prev => prev.map(l => (l.id === updatedLead.id ? { ...l, ...updatedLead } : l)))
          } else {
            void loadLeads()
          }
        }}
      />

      <DuplicateLeadsModal
        open={showDuplicatesModal}
        onClose={() => setShowDuplicatesModal(false)}
        onMerged={() => { void loadLeads() }}
      />
    </div>
  )
}
