"use client"

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Search, Plus, Target, Users, Phone, PhoneCall, Mail,
  MoreHorizontal, Eye, Edit, Trash2, Upload, FileSpreadsheet,
  FileText, Image as ImageIcon, Send, UserPlus, CheckCircle2,
  XCircle, Clock, X, Download, CalendarClock, UserCheck, Building2, History, GitMerge,
} from 'lucide-react'
import { LeadTimelineModal } from '@/components/leads/lead-timeline-modal'
import { CallResponseModal } from '@/components/leads/call-response-modal'
import { DuplicateLeadsModal } from '@/components/leads/duplicate-leads-modal'
import {
  getSlaBadgeConfig,
  CALL_RESPONSE_OPTIONS,
  getCallResponseMeta,
  recordLeadCallResponse,
} from '@/lib/lead-governance-api'
import { cn } from '@/lib/utils'
import { getAuthRole, getAuthUserId, authFetch } from '@/lib/auth'
import * as XLSX from 'xlsx'
import { createLeadSocket } from '@/lib/socket-client'
import { toast } from '@/components/ui/toast'
import { sanitizeErrorMessage } from '@/lib/api-error'

interface LeadData {
  id: string
  name: string
  email: string | null
  mobile: string
  source: string
  status: string
  collegeName?: string | null
  branchDepartment?: string | null
  yearOfStudy?: string | null
  referralCode?: string | null
  counselorCode?: string | null
  callResponse?: string | null
  lastCallAt?: string | null
  callAttempts?: number
  lastCallNote?: string | null
  leadGen?: { name: string; code: string; teamLeader?: string } | null
  assignedTo?: { id: string; name: string } | null
  team?: { id: string; name?: string; teamLeader?: { id: string; name: string } | null } | null
  courseInterested?: { name: string } | null
  slaStatus?: string
  slaReason?: string | null
  createdAt: string
}

// Map internal source values to human-readable labels for the leads table
function formatLeadSource(source: string): string {
  const sourceLabels: Record<string, string> = {
    google_form: 'Google Forms',
    crm_lead_form: 'CRM Lead Form',
    manual: 'Manual',
    upload: 'Upload',
    excel: 'Excel',
    leaddialer: 'LeadDialer',
  }
  return sourceLabels[source] || source || '—'
}

interface TeamMember {
  id: string
  name: string
  email: string
  role: string
}

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  NEW: { label: 'New', color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' },
  CONNECTED: { label: 'Connected', color: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400' },
  INTERESTED: { label: 'Interested', color: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' },
  DEMO_SCHEDULED: { label: 'Demo', color: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400' },
  CONVERTED: { label: 'Converted', color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' },
  LOST: { label: 'Lost', color: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400' },
}

export default function LeadsPage() {
  const role = getAuthRole()
  const isAdmin = role === 'admin' || role === 'superadmin'
  const isTeamLead = role === 'teamlead'
  const isTeamMember = role === 'teammember'

  // Current user's own ID — needed for team leader to detect "held by me" leads
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setCurrentUserId(getAuthUserId())
    }
  }, [])

  const [leads, setLeads] = useState<LeadData[]>([])
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [responseFilter, setResponseFilter] = useState('all')
  const [dateFilter, setDateFilter] = useState('')
  const [callResponseTarget, setCallResponseTarget] = useState<{ lead: LeadData; initialResponse?: string } | null>(null)
  const [updatingResponseId, setUpdatingResponseId] = useState<string | null>(null)

  // Upload to self (admin portal / team lead portal)
  const [showUploadSelf, setShowUploadSelf] = useState(false)
  const [uploadingSelf, setUploadingSelf] = useState(false)
  const selfFileRef = useRef<HTMLInputElement>(null)
  const [selfFileName, setSelfFileName] = useState('')
  const [selfFileData, setSelfFileData] = useState<File | null>(null)

  // Send directly to team lead / team member
  const [showSendDirect, setShowSendDirect] = useState(false)
  const [sendingDirect, setSendingDirect] = useState(false)
  const directFileRef = useRef<HTMLInputElement>(null)
  const [directFileName, setDirectFileName] = useState('')
  const [directFileData, setDirectFileData] = useState<File | null>(null)
  const [directTarget, setDirectTarget] = useState('')

  // Schedule Callback modal
  const [callbackLead, setCallbackLead] = useState<LeadData | null>(null)
  const [callbackDate, setCallbackDate] = useState('')
  const [callbackTime, setCallbackTime] = useState('')
  const [callbackNote, setCallbackNote] = useState('')
  const [callbackSaving, setCallbackSaving] = useState(false)

  function openCallbackModal(lead: LeadData) {
    const d = new Date(Date.now() + 60 * 60 * 1000)
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    const hh = String(d.getHours()).padStart(2, '0')
    const mm = String(d.getMinutes()).padStart(2, '0')
    setCallbackLead(lead)
    setCallbackDate(`${y}-${m}-${day}`)
    setCallbackTime(`${hh}:${mm}`)
    setCallbackNote('')
  }

  async function handleSaveCallback() {
    if (!callbackLead || !callbackDate || !callbackTime) {
      toast.warning('Please select a date and time for the callback.')
      return
    }
    const parsed = new Date(`${callbackDate}T${callbackTime}:00`)
    if (isNaN(parsed.getTime())) {
      toast.warning('Please enter a valid date and time.')
      return
    }
    setCallbackSaving(true)
    try {
      const res = await authFetch('/callbacks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadId: callbackLead.id,
          scheduledAt: parsed.toISOString(),
          note: callbackNote || undefined,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(sanitizeErrorMessage(json.message, 'Failed to schedule callback.'))
      window.dispatchEvent(new Event('callbacks-updated'))
      setCallbackLead(null)
      toast.success('Callback reminder scheduled.')
    } catch (err: any) {
      toast.error(sanitizeErrorMessage(err, 'Failed to schedule callback.'))
    } finally {
      setCallbackSaving(false)
    }
  }

  // Distribute from existing leads
  const [showDistribute, setShowDistribute] = useState(false)
  const [distributeCount, setDistributeCount] = useState('')
  const [distributeTarget, setDistributeTarget] = useState('')
  const [distributing, setDistributing] = useState(false)

  // Selective checkbox / single-lead assignment (Admin -> Sales TL, Sales TL -> Sales Employee)
  const canAssignLeads = isAdmin || isTeamLead
  const [leadGenFilter, setLeadGenFilter] = useState('all')
  const [selectedLeadIds, setSelectedLeadIds] = useState<Set<string>>(new Set())
  const [bulkAssignTarget, setBulkAssignTarget] = useState('')
  const [assigningSelected, setAssigningSelected] = useState(false)
  const [assignLeadModal, setAssignLeadModal] = useState<LeadData | null>(null)
  const [singleAssignTarget, setSingleAssignTarget] = useState('')
  const [assignNotice, setAssignNotice] = useState('')

  // View/Edit/Timeline/Duplicates
  const [viewLead, setViewLead] = useState<LeadData | null>(null)
  const [editLead, setEditLead] = useState<LeadData | null>(null)
  const [editForm, setEditForm] = useState({ name: '', mobile: '', email: '', status: '', source: '' })
  const [slaOnly, setSlaOnly] = useState(false)
  const [timelineLead, setTimelineLead] = useState<LeadData | null>(null)
  const [showDuplicatesModal, setShowDuplicatesModal] = useState(false)

  // Fetch leads
  const reloadLeads = useCallback(async () => {
    try {
      const endpoint = isAdmin ? '/admin/leads' : isTeamMember ? '/sales/my-leads' : '/team-leader/leads'
      const dateParam = dateFilter ? `${endpoint.includes('?') ? '&' : '?'}date=${dateFilter}` : ''
      const res = await authFetch(`${endpoint}${dateParam}`)
      const data = await res.json()
      if (data.success) setLeads(data.leads || [])
      else if (Array.isArray(data)) setLeads(data)
    } catch (err) {
      console.error('Failed to fetch leads:', err)
    } finally {
      setLoading(false)
    }
  }, [isAdmin, isTeamMember, dateFilter])

  useEffect(() => {
    void reloadLeads()
  }, [reloadLeads])

  // Real-time lead updates via Socket.IO — no page refresh needed
  const [isLiveConnected, setIsLiveConnected] = useState(false)
  useEffect(() => {
    let socket: any = null
    try {
      socket = createLeadSocket()
      socket.on('connect', () => setIsLiveConnected(true))
      socket.on('disconnect', () => setIsLiveConnected(false))
      socket.on('NEW_LEAD', (newLead: any) => {
        setLeads(prev => {
          if (prev.some(l => l.id === newLead.id)) return prev
          return [newLead, ...prev]
        })
      })
      socket.on('LEAD_UPDATED', (updatedLead: any) => {
        if (!updatedLead?.id) return
        setLeads(prev => prev.map(l => (l.id === updatedLead.id ? { ...l, ...updatedLead } : l)))
      })
    } catch (e) {
      console.error('[Socket.IO Leads Error]:', e)
    }
    return () => {
      if (socket) socket.disconnect()
    }
  }, [])

  // Fetch assignable people
  useEffect(() => {
    async function fetchMembers() {
      try {
        if (isAdmin) {
          const res = await authFetch('/admin/team-leaders?salesOnly=true')
          const data = await res.json()
          if (Array.isArray(data)) setTeamMembers(data.map((tl: any) => ({ id: tl.id, name: `${tl.name}${tl.teamName ? ` (${tl.teamName})` : ''}`, email: tl.email, role: 'TEAM_LEADER' })))
          else if (data.success && data.teamLeaders) setTeamMembers(data.teamLeaders.map((tl: any) => ({ id: tl.id, name: `${tl.name}${tl.teamName ? ` (${tl.teamName})` : ''}`, email: tl.email, role: 'TEAM_LEADER' })))
        } else if (isTeamLead) {
          const res = await authFetch('/team-leader/team-members')
          const data = await res.json()
          const members = data.success ? (data.members || data.teamMembers || []) : (Array.isArray(data) ? data : [])
          setTeamMembers(members.map((m: any) => ({ id: m.id, name: m.name, email: m.email, role: 'SALES_MEMBER' })))
        }
      } catch (err) {
        console.error('Failed to fetch team members:', err)
      }
    }
    fetchMembers()
  }, [isAdmin, isTeamLead])

  const leadGenOptions = useMemo(() => {
    const map = new Map<string, string>()
    for (const l of leads) {
      const code = l.leadGen?.code || l.referralCode
      if (code) {
        map.set(code.toUpperCase(), l.leadGen?.name ? `${l.leadGen.name} (${code.toUpperCase()})` : code.toUpperCase())
      }
    }
    return Array.from(map.entries()).map(([code, label]) => ({ code, label })).sort((a, b) => a.label.localeCompare(b.label))
  }, [leads])

  const filteredLeads = useMemo(() => {
    const filtered = leads.filter(lead => {
      if (slaOnly && lead.slaStatus !== 'BREACHED' && lead.slaStatus !== 'AT_RISK') return false
      const q = searchQuery.trim().toLowerCase()
      const matchesSearch = q === '' ||
        lead.name.toLowerCase().includes(q) ||
        (lead.email || '').toLowerCase().includes(q) ||
        lead.mobile.toLowerCase().includes(q) ||
        (lead.collegeName || '').toLowerCase().includes(q) ||
        (lead.referralCode || '').toLowerCase().includes(q) ||
        (lead.leadGen?.name || '').toLowerCase().includes(q)
      const matchesStatus = statusFilter === 'all' || lead.status === statusFilter
      let matchesResponse = true
      if (responseFilter === '__pending__') {
        matchesResponse = !lead.callResponse
      } else if (responseFilter !== 'all') {
        matchesResponse = (getCallResponseMeta(lead.callResponse)?.key || lead.callResponse || '') === responseFilter
      }
      let matchesLeadGen = true
      if (leadGenFilter === '__direct__') {
        matchesLeadGen = !lead.referralCode && !lead.leadGen
      } else if (leadGenFilter !== 'all') {
        const code = (lead.leadGen?.code || lead.referralCode || '').toUpperCase()
        matchesLeadGen = code === leadGenFilter.toUpperCase()
      }
      return matchesSearch && matchesStatus && matchesResponse && matchesLeadGen
    })
    // Sort: unassigned (or still "With Me" for Sales TL) first, already forwarded last
    return [...filtered].sort((a, b) => {
      if (isTeamLead) {
        const aForwarded = a.assignedTo && a.assignedTo.id !== currentUserId ? 1 : 0
        const bForwarded = b.assignedTo && b.assignedTo.id !== currentUserId ? 1 : 0
        return aForwarded - bForwarded
      }
      const aAssigned = a.assignedTo ? 1 : 0
      const bAssigned = b.assignedTo ? 1 : 0
      return aAssigned - bAssigned
    })
  }, [leads, searchQuery, statusFilter, responseFilter, leadGenFilter, isTeamLead, currentUserId, slaOnly])

  async function handleQuickCallResponse(lead: LeadData, responseKey: string) {
    if (!responseKey) return
    const meta = getCallResponseMeta(responseKey)
    if (!meta) return
    if (meta.requiresCallback || meta.requiresNote) {
      setCallResponseTarget({ lead, initialResponse: meta.key })
      return
    }
    setUpdatingResponseId(lead.id)
    try {
      const res = await recordLeadCallResponse(lead.id, { callResponse: meta.key })
      if (res?.lead) {
        setLeads(prev => prev.map(l => (l.id === lead.id ? { ...l, ...res.lead } : l)))
      }
      toast.success(`Response updated: ${meta.label}`)
    } catch (err) {
      toast.error(sanitizeErrorMessage(err, 'Failed to save call response.'))
    } finally {
      setUpdatingResponseId(null)
    }
  }

  // Pagination
  const [leadsPage, setLeadsPage] = useState(1)
  const LEADS_PER_PAGE = 25
  const leadsPageCount = Math.ceil(filteredLeads.length / LEADS_PER_PAGE)
  const paginatedLeads = useMemo(() => {
    const start = (leadsPage - 1) * LEADS_PER_PAGE
    return filteredLeads.slice(start, start + LEADS_PER_PAGE)
  }, [filteredLeads, leadsPage])

  // Reset page when filters change
  useEffect(() => { setLeadsPage(1) }, [searchQuery, statusFilter, responseFilter, leadGenFilter])

  // Parse text content (CSV/TSV/TXT) to lead data
  function parseTextContent(text: string) {
    const lines = text.split(/\r?\n/).filter(l => l.trim())
    if (lines.length === 0) return []
    const firstLine = lines[0].toLowerCase()
    const isCSV = firstLine.includes(',') && (firstLine.includes('name') || firstLine.includes('mobile') || firstLine.includes('phone'))
    const isTSV = firstLine.includes('\t') && (firstLine.includes('name') || firstLine.includes('mobile') || firstLine.includes('phone'))

    if (isCSV || isTSV) {
      const sep = isTSV ? '\t' : ','
      const headers = lines[0].split(sep).map(h => h.trim().toLowerCase())
      const nameIdx = headers.findIndex(h => h.includes('name'))
      const mobileIdx = headers.findIndex(h => h.includes('mobile') || h.includes('phone') || h.includes('contact'))
      const emailIdx = headers.findIndex(h => h.includes('email') || h.includes('mail'))
      const sourceIdx = headers.findIndex(h => h.includes('source'))
      return lines.slice(1).map(line => {
        const cols = line.split(sep).map(c => c.trim().replace(/^["']|["']$/g, ''))
        return { name: cols[nameIdx] || 'Unknown', mobile: String(cols[mobileIdx] || ''), email: cols[emailIdx] || undefined, source: cols[sourceIdx] || 'upload' }
      }).filter(l => l.mobile || l.name !== 'Unknown')
    }

    return lines.map(line => {
      const parts = line.split(/[,\-\t|]/).map(p => p.trim())
      const mobile = parts.find(p => /^\+?\d[\d\s\-]{7,}$/.test(p)) || ''
      const email = parts.find(p => /\S+@\S+\.\S+/.test(p)) || undefined
      const name = parts.find(p => p !== mobile && p !== email && p.length > 1) || 'Unknown'
      return { name, mobile, email, source: 'upload' }
    }).filter(l => l.mobile || l.name !== 'Unknown')
  }

  // Parse Excel file (xlsx/xls) using XLSX library
  function parseExcelFile(buffer: ArrayBuffer) {
    const workbook = XLSX.read(buffer, { type: 'array' })
    const sheetName = workbook.SheetNames[0]
    const sheet = workbook.Sheets[sheetName]
    const rows: any[] = XLSX.utils.sheet_to_json(sheet, { defval: '' })
    if (rows.length === 0) return []

    return rows.map(row => {
      // Try to find columns by common header names (case-insensitive)
      const keys = Object.keys(row)
      const nameKey = keys.find(k => /name/i.test(k)) || keys[0]
      const mobileKey = keys.find(k => /mobile|phone|contact|number/i.test(k)) || keys[1]
      const emailKey = keys.find(k => /email|mail/i.test(k))
      const sourceKey = keys.find(k => /source|platform|channel/i.test(k))

      return {
        name: String(row[nameKey] || 'Unknown').trim(),
        mobile: String(row[mobileKey] || '').trim(),
        email: emailKey ? String(row[emailKey] || '').trim() || undefined : undefined,
        source: sourceKey ? String(row[sourceKey] || 'excel').trim() : 'excel',
      }
    }).filter(l => l.mobile || l.name !== 'Unknown')
  }

  // Parse any file to lead data
  async function parseFile(file: File) {
    const ext = file.name.split('.').pop()?.toLowerCase()
    if (ext === 'xlsx' || ext === 'xls') {
      const buffer = await file.arrayBuffer()
      return parseExcelFile(buffer)
    }
    const text = await file.text()
    return parseTextContent(text)
  }

  // Feature 1: Upload leads to own portal
  async function handleUploadToSelf() {
    if (!selfFileData) return
    setUploadingSelf(true)
    try {
      const parsed = await parseFile(selfFileData)
      if (parsed.length === 0) {
        toast.warning('No valid leads found in file. Make sure it has columns like Name, Mobile/Phone.')
        setUploadingSelf(false)
        return
      }
      const endpoint = isAdmin ? '/admin/leads' : '/team-leader/leads'
      const res = await authFetch(endpoint, { method: 'POST', body: JSON.stringify({ leads: parsed }) })
      const data = await res.json().catch(() => ({}))
      if (data.success) {
        setLeads(prev => [...(data.leads || []), ...prev])
        setShowUploadSelf(false)
        setSelfFileData(null)
        setSelfFileName('')
        toast.success(`Uploaded ${(data.leads || []).length} lead(s) successfully.`)
      } else {
        toast.error(sanitizeErrorMessage(data.message, 'Upload failed. Please try again.'))
      }
    } catch (err) {
      console.error('Upload failed:', err)
      toast.error(sanitizeErrorMessage(err, 'Upload failed. Check your connection.'))
    }
    finally { setUploadingSelf(false) }
  }

  // Feature 2: Upload file and send directly to a Team Lead / Team Member
  async function handleSendDirect() {
    if (!directFileData || !directTarget) return
    setSendingDirect(true)
    try {
      const parsed = await parseFile(directFileData)
      if (parsed.length === 0) {
        toast.warning('No valid leads found in file. Make sure it has columns like Name, Mobile/Phone.')
        setSendingDirect(false)
        return
      }
      // Create leads
      const endpoint = isAdmin ? '/admin/leads' : '/team-leader/leads'
      const res = await authFetch(endpoint, { method: 'POST', body: JSON.stringify({ leads: parsed }) })
      const data = await res.json().catch(() => ({}))
      if (data.success && data.leads?.length > 0) {
        // Assign them immediately
        const leadIds = data.leads.map((l: any) => l.id)
        const assignEndpoint = isAdmin ? '/admin/leads/assign' : '/team-leader/leads/assign'
        const assignBody = isAdmin ? { leadIds, teamLeaderId: directTarget } : { leadIds, memberId: directTarget }
        await authFetch(assignEndpoint, { method: 'POST', body: JSON.stringify(assignBody) })
        const member = teamMembers.find(m => m.id === directTarget)
        const withAssignee = data.leads.map((l: any) => ({ ...l, assignedTo: member ? { id: member.id, name: member.name } : null }))
        setLeads(prev => [...withAssignee, ...prev])
        setShowSendDirect(false)
        setDirectFileData(null)
        setDirectFileName('')
        setDirectTarget('')
        toast.success(`Uploaded and assigned ${data.leads.length} lead(s).`)
      } else {
        toast.error(sanitizeErrorMessage(data.message, 'Failed to upload leads.'))
      }
    } catch (err) {
      console.error('Send failed:', err)
      toast.error(sanitizeErrorMessage(err, 'Failed to send leads. Check your connection.'))
    }
    finally { setSendingDirect(false) }
  }

  // Feature 3: Distribute N leads from existing pool to a Team Lead / Team Member
  async function handleDistribute() {
    const count = parseInt(distributeCount)
    if (!count || count <= 0 || !distributeTarget) return
    setDistributing(true)
    try {
      // Admin: distribute truly unassigned leads
      // Team Leader: distribute leads that are still held by them (assignedTo = self), not yet forwarded to a member
      const available = isTeamLead
        ? leads.filter(l => !l.assignedTo || l.assignedTo.id === currentUserId)
        : leads.filter(l => !l.assignedTo)

      const toAssign = available.slice(0, count)
      if (toAssign.length === 0) {
        toast.warning(isTeamLead
          ? 'No leads available to distribute. All your leads are already assigned to team members.'
          : 'No unassigned leads available to distribute. All leads are already assigned.')
        setDistributing(false)
        return
      }
      const leadIds = toAssign.map(l => l.id)
      const assignEndpoint = isAdmin ? '/admin/leads/assign' : '/team-leader/leads/assign'
      const assignBody = isAdmin ? { leadIds, teamLeaderId: distributeTarget } : { leadIds, memberId: distributeTarget }
      const res = await authFetch(assignEndpoint, { method: 'POST', body: JSON.stringify(assignBody) })
      const data = await res.json().catch(() => ({}))
      if (data.success) {
        const member = teamMembers.find(m => m.id === distributeTarget)
        setLeads(prev => prev.map(l =>
          leadIds.includes(l.id) ? { ...l, assignedTo: member ? { id: member.id, name: member.name } : l.assignedTo } : l
        ))
        setDistributeCount('')
        setDistributeTarget('')
        toast.success(`Distributed ${leadIds.length} lead(s) to ${member?.name || 'assignee'}.`)
      } else {
        toast.error(sanitizeErrorMessage(data.message, 'Failed to distribute leads.'))
      }
    } catch (err) {
      console.error('Distribute failed:', err)
      toast.error(sanitizeErrorMessage(err, 'Failed to distribute leads.'))
    }
    finally { setDistributing(false) }
  }

  function toggleSelectLead(id: string) {
    setSelectedLeadIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleSelectPage() {
    const pageIds = paginatedLeads.map(l => l.id)
    const allSelected = pageIds.length > 0 && pageIds.every(id => selectedLeadIds.has(id))
    setSelectedLeadIds(prev => {
      const next = new Set(prev)
      if (allSelected) {
        pageIds.forEach(id => next.delete(id))
      } else {
        pageIds.forEach(id => next.add(id))
      }
      return next
    })
  }

  async function handleAssignSpecificLeads(leadIds: string[], targetId: string) {
    if (!leadIds.length || !targetId) return false
    setAssigningSelected(true)
    try {
      const assignEndpoint = isAdmin ? '/admin/leads/assign' : '/team-leader/leads/assign'
      const assignBody = isAdmin ? { leadIds, teamLeaderId: targetId } : { leadIds, memberId: targetId }
      const res = await authFetch(assignEndpoint, { method: 'POST', body: JSON.stringify(assignBody) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) {
        toast.error(sanitizeErrorMessage(data.message, 'Failed to assign leads.'))
        return false
      }
      const member = teamMembers.find(m => m.id === targetId)
      setLeads(prev => prev.map(l =>
        leadIds.includes(l.id) ? { ...l, assignedTo: member ? { id: member.id, name: member.name } : l.assignedTo } : l
      ))
      const notice = `Assigned ${data.updatedCount ?? leadIds.length} lead(s) to ${member?.name || 'selected assignee'}.`
      setAssignNotice(notice)
      toast.success(notice)
      setTimeout(() => setAssignNotice(''), 4000)
      return true
    } catch (err) {
      console.error('Assign specific leads failed:', err)
      toast.error(sanitizeErrorMessage(err, 'Failed to assign leads. Please try again.'))
      return false
    } finally {
      setAssigningSelected(false)
    }
  }

  async function handleDeleteLead(id: string) {
    if (!isAdmin) return
    if (!confirm('Are you sure you want to delete this lead?')) return
    try {
      await authFetch(`/admin/leads/${id}`, { method: 'DELETE' })
      setLeads(prev => prev.filter(l => l.id !== id))
    } catch (err) { console.error('Delete failed:', err) }
  }

  function openEdit(lead: LeadData) {
    setEditLead(lead)
    setEditForm({ name: lead.name, mobile: lead.mobile, email: lead.email || '', status: lead.status, source: lead.source })
  }

  async function handleSaveEdit() {
    if (!editLead) return
    try {
      let endpoint = ''
      if (isAdmin) endpoint = `/admin/leads/${editLead.id}`
      else if (isTeamLead) endpoint = `/team-leader/leads/${editLead.id}`
      else endpoint = `/sales/leads/${editLead.id}`

      const res = await authFetch(endpoint, {
        method: 'PATCH',
        body: JSON.stringify({ name: editForm.name, mobile: editForm.mobile, email: editForm.email || null, status: editForm.status, source: editForm.source }),
      })
      const data = await res.json().catch(() => ({}))
      if (data.success) {
        setLeads(prev => prev.map(l => l.id === editLead.id ? { ...l, ...data.lead, name: editForm.name, mobile: editForm.mobile, email: editForm.email || null, status: editForm.status, source: editForm.source } : l))
        setEditLead(null)
        toast.success('Lead updated successfully.')
      } else {
        toast.error(sanitizeErrorMessage(data.message, 'Failed to update lead.'))
      }
    } catch (err) {
      console.error('Edit failed:', err)
      toast.error(sanitizeErrorMessage(err, 'Failed to update lead. Check connection.'))
    }
  }

  const stats = [
    { label: 'Total Leads', value: leads.length, icon: Target, color: 'text-blue-600 bg-blue-100 dark:bg-blue-900/40' },
    // For team leader: "With Me" = leads still held by them, not forwarded to a member yet
    // For admin: "Unassigned" = leads not assigned to anyone
    ...(isTeamLead ? [
      { label: 'With Me', value: leads.filter(l => !l.assignedTo || l.assignedTo.id === currentUserId).length, icon: Plus, color: 'text-yellow-600 bg-yellow-100 dark:bg-yellow-900/40' },
      { label: 'Sent to Members', value: leads.filter(l => l.assignedTo && l.assignedTo.id !== currentUserId).length, icon: UserPlus, color: 'text-purple-600 bg-purple-100 dark:bg-purple-900/40' },
    ] : [
      { label: 'Unassigned', value: leads.filter(l => !l.assignedTo).length, icon: Plus, color: 'text-yellow-600 bg-yellow-100 dark:bg-yellow-900/40' },
      { label: 'Assigned', value: leads.filter(l => l.assignedTo).length, icon: UserPlus, color: 'text-purple-600 bg-purple-100 dark:bg-purple-900/40' },
    ]),
    { label: 'Converted', value: leads.filter(l => l.status === 'CONVERTED').length, icon: CheckCircle2, color: 'text-green-600 bg-green-100 dark:bg-green-900/40' },
  ]

  return (
    <div className="p-5 sm:p-8 space-y-6 min-h-screen max-w-[1400px] mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">Lead Management</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {isAdmin ? 'Upload and distribute leads to Team Leaders' : isTeamMember ? 'View and manage your assigned leads' : 'Manage and distribute leads to Team Members'}
          </p>
        </div>
        {isAdmin && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowDuplicatesModal(true)}
            className="gap-2 rounded-xl self-start sm:self-auto"
          >
            <GitMerge className="w-4 h-4 text-purple-600" />
            Duplicate Detector
          </Button>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl px-5 py-4 shadow-sm">
            <div className={cn("w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0", stat.color)}>
              <stat.icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">{stat.label}</p>
              <p className="text-xl font-bold text-gray-900 dark:text-white mt-0.5">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Action Cards — Two main features (Admin & Team Lead only) */}
      {!isTeamMember && (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Card 1: Upload leads to own portal */}
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm flex flex-col">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center flex-shrink-0 shadow-md shadow-blue-500/20">
              <Download className="w-6 h-6 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-base font-bold text-gray-900 dark:text-white">Upload Leads to Portal</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Import leads into your dashboard for later distribution</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-4 pl-16">
            <Badge className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 border-0 text-[10px] px-2 py-0.5"><FileSpreadsheet className="h-3 w-3 mr-1" />Excel / CSV</Badge>
            <Badge className="bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 border-0 text-[10px] px-2 py-0.5"><FileText className="h-3 w-3 mr-1" />Text / PDF</Badge>
            <Badge className="bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 border-0 text-[10px] px-2 py-0.5"><ImageIcon className="h-3 w-3 mr-1" />Images</Badge>
          </div>
          <div className="mt-auto pt-5">
            <Button
              className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white gap-2 rounded-xl font-semibold shadow-sm"
              onClick={() => setShowUploadSelf(true)}
            >
              <Upload className="h-4 w-4" />
              Upload File to My Portal
            </Button>
          </div>
        </div>

        {/* Card 2: Send file directly to team lead/member */}
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm flex flex-col">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-orange-500 to-red-500 flex items-center justify-center flex-shrink-0 shadow-md shadow-orange-500/20">
              <Send className="w-6 h-6 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-base font-bold text-gray-900 dark:text-white">
                Send Leads to {isAdmin ? 'Team Leader' : 'Team Member'}
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Upload a file → select who to send → done</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-4 pl-16">
            <Badge className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 border-0 text-[10px] px-2 py-0.5"><FileSpreadsheet className="h-3 w-3 mr-1" />Excel / CSV</Badge>
            <Badge className="bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 border-0 text-[10px] px-2 py-0.5"><FileText className="h-3 w-3 mr-1" />Text / PDF</Badge>
            <Badge className="bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 border-0 text-[10px] px-2 py-0.5"><ImageIcon className="h-3 w-3 mr-1" />Images</Badge>
          </div>
          <div className="mt-auto pt-5">
            <Button
              className="w-full h-11 bg-orange-500 hover:bg-orange-600 text-white gap-2 rounded-xl font-semibold shadow-sm"
              onClick={() => setShowSendDirect(true)}
            >
              <Upload className="h-4 w-4" />
              Upload & Send to {isAdmin ? 'Team Leader' : 'Team Member'}
            </Button>
          </div>
        </div>
      </div>
      )}

      {/* Distribute section — send N leads from existing pool (Admin & Team Lead only) */}
      {!isTeamMember && leads.length > 0 && (
        <div className="bg-gradient-to-r from-purple-50 to-indigo-50 dark:from-purple-950/20 dark:to-indigo-950/20 border border-purple-200 dark:border-purple-800/50 rounded-2xl p-6 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center gap-5">
            <div className="flex items-center gap-4 flex-1">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center flex-shrink-0 shadow-md shadow-purple-500/20">
                <Users className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">Distribute Existing Leads</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {isTeamLead
                    ? `Send leads from your pool to a Team Member (${leads.filter(l => !l.assignedTo || l.assignedTo.id === currentUserId).length} available with you)`
                    : `Send a specific number of leads from your portal to a Team Leader`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 flex-wrap pl-16 lg:pl-0">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide">Count</label>
                <Input
                  type="number"
                  placeholder="e.g. 50"
                  value={distributeCount}
                  onChange={(e) => setDistributeCount(e.target.value)}
                  className="w-24 h-10 text-sm font-medium"
                  min={1}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide">
                  {isAdmin ? 'Team Leader' : 'Team Member'}
                </label>
                <select
                  value={distributeTarget}
                  onChange={(e) => setDistributeTarget(e.target.value)}
                  className="h-10 px-3 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white min-w-[180px]"
                >
                  <option value="">— Select —</option>
                  {teamMembers.map(m => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] text-transparent">.</label>
                <Button
                  className="bg-purple-600 hover:bg-purple-700 text-white gap-2 h-10 px-5 rounded-xl font-semibold shadow-sm"
                  onClick={handleDistribute}
                  disabled={distributing || !distributeCount || !distributeTarget}
                >
                  {distributing ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Send className="h-4 w-4" />}
                  Send Leads
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search + Filters */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            placeholder="Search by name, email, or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-11 h-11 bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 rounded-xl text-sm"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => { setDateFilter(e.target.value); setLoading(true) }}
            max={new Date().toISOString().slice(0, 10)}
            className="h-11 px-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-700 dark:text-gray-300"
          />
          {dateFilter && (
            <button onClick={() => { setDateFilter(''); setLoading(true) }} className="text-xs text-orange-500 font-semibold hover:text-orange-700">Clear</button>
          )}
          <select
            value={leadGenFilter}
            onChange={(e) => setLeadGenFilter(e.target.value)}
            className="h-11 px-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-700 dark:text-gray-300"
          >
            <option value="all">All Sources / Lead Gen</option>
            <option value="__direct__">Direct / Without Referral Code</option>
            {leadGenOptions.map(opt => (
              <option key={opt.code} value={opt.code}>{opt.label}</option>
            ))}
          </select>
          <select
            value={responseFilter}
            onChange={(e) => setResponseFilter(e.target.value)}
            className="h-11 px-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-700 dark:text-gray-300"
          >
            <option value="all">All Call Responses</option>
            <option value="__pending__">Pending First Call</option>
            {CALL_RESPONSE_OPTIONS.map(opt => (
              <option key={opt.key} value={opt.key}>{opt.label}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          {['all', 'NEW', 'CONNECTED', 'INTERESTED', 'DEMO_SCHEDULED', 'CONVERTED', 'LOST'].map(s => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={cn(
                "px-4 py-2 rounded-lg text-xs font-semibold transition-all",
                statusFilter === s
                  ? "bg-orange-500 text-white shadow-sm shadow-orange-500/20"
                  : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"
              )}
            >
              {s === 'all' ? 'All' : (STATUS_CONFIG[s]?.label || s)}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSlaOnly(v => !v)}
            className={cn(
              "px-4 py-2 rounded-lg text-xs font-semibold transition-all inline-flex items-center gap-1.5 border",
              slaOnly
                ? "bg-red-600 text-white border-red-600"
                : "bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800"
            )}
          >
            <Clock className="h-3.5 w-3.5" />
            SLA Alerts ({leads.filter(l => l.slaStatus === 'BREACHED' || l.slaStatus === 'AT_RISK').length})
          </button>
        </div>
      </div>

      {assignNotice && (
        <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
          <span>{assignNotice}</span>
          <button onClick={() => setAssignNotice('')} className="hover:underline ml-3">Dismiss</button>
        </div>
      )}

      {/* Floating Bulk Selection Bar for Admin / Sales TL */}
      {canAssignLeads && selectedLeadIds.size > 0 && (
        <div className="sticky top-4 z-20 bg-gray-900 text-white px-5 py-3 rounded-2xl shadow-xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-full bg-orange-500 text-white flex items-center justify-center text-xs font-bold">
              {selectedLeadIds.size}
            </span>
            <span className="text-sm font-medium">lead(s) selected</span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={bulkAssignTarget}
              onChange={(e) => setBulkAssignTarget(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-xl bg-gray-800 border border-gray-700 text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
            >
              <option value="">Choose {isAdmin ? 'Sales Team Leader' : 'Sales Employee'}...</option>
              {teamMembers.map(m => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
            <Button
              size="sm"
              className="bg-orange-500 hover:bg-orange-600 text-white text-xs rounded-xl"
              disabled={assigningSelected || !bulkAssignTarget}
              onClick={async () => {
                const ok = await handleAssignSpecificLeads(Array.from(selectedLeadIds), bulkAssignTarget)
                if (ok) {
                  setSelectedLeadIds(new Set())
                  setBulkAssignTarget('')
                }
              }}
            >
              {assigningSelected ? 'Assigning...' : 'Assign Selected'}
            </Button>
            <button
              onClick={() => { setSelectedLeadIds(new Set()); setBulkAssignTarget('') }}
              className="text-xs text-gray-400 hover:text-white px-2 py-1"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Leads table */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-16 text-center">
            <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-sm text-gray-500">Loading leads...</p>
          </div>
        ) : filteredLeads.length === 0 ? (
          <div className="p-16 text-center">
            <div className="w-16 h-16 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center mx-auto mb-4">
              <Target className="h-8 w-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">
              {isTeamMember ? 'No leads assigned yet' : 'No leads yet'}
            </h3>
            <p className="text-sm text-gray-500 max-w-xs mx-auto">
              {isTeamMember ? 'Your Team Leader will assign leads to you. Check back later.' : 'Use the upload buttons above to import lead data into your portal'}
            </p>
          </div>
        ) : (
          <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50">
                  {canAssignLeads && (
                    <th className="px-3 py-3 text-center w-10">
                      <input
                        type="checkbox"
                        checked={paginatedLeads.length > 0 && paginatedLeads.every(l => selectedLeadIds.has(l.id))}
                        onChange={toggleSelectPage}
                        className="rounded border-gray-300 text-orange-500 focus:ring-orange-500"
                        title="Select all leads on this page"
                      />
                    </th>
                  )}
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Name</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Contact</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Source / Lead Gen</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Call Response</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Assigned To</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Assigned By</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Date</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedLeads.map(lead => {
                  const st = STATUS_CONFIG[lead.status] || STATUS_CONFIG.NEW
                  const isChecked = selectedLeadIds.has(lead.id)
                  return (
                    <tr key={lead.id} className={cn("border-b border-gray-50 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors", isChecked && "bg-orange-50/40 dark:bg-orange-950/10")}>
                      {canAssignLeads && (
                        <td className="px-3 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelectLead(lead.id)}
                            className="rounded border-gray-300 text-orange-500 focus:ring-orange-500"
                          />
                        </td>
                      )}
                      <td className="px-4 py-3">
                        <div className="font-medium text-gray-900 dark:text-white">{lead.name}</div>
                        {(lead.collegeName || lead.courseInterested?.name) && (
                          <div className="text-[11px] text-gray-400 flex items-center gap-1 mt-0.5 truncate max-w-[200px]">
                            {lead.collegeName && <><Building2 className="h-3 w-3 flex-shrink-0" /><span>{lead.collegeName}</span></>}
                            {lead.collegeName && lead.courseInterested?.name && <span>·</span>}
                            {lead.courseInterested?.name && <span>{lead.courseInterested.name}</span>}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs text-gray-600 dark:text-gray-400">
                          {lead.mobile && <div className="flex items-center gap-1"><Phone className="h-3 w-3" />{lead.mobile}</div>}
                          {lead.email && <div className="flex items-center gap-1 mt-0.5"><Mail className="h-3 w-3" />{lead.email}</div>}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="text-gray-600 dark:text-gray-300 font-medium">{formatLeadSource(lead.source)}</div>
                        {(lead.leadGen || lead.referralCode) && (
                          <span className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-900/30 dark:text-purple-300 text-[10px] font-semibold">
                            <UserCheck className="h-2.5 w-2.5" />
                            {lead.leadGen?.name || lead.referralCode}
                            {(lead.leadGen?.code || lead.referralCode) ? ` (${lead.leadGen?.code || lead.referralCode})` : ''}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col items-start gap-1">
                          <Badge className={cn("text-[10px] border-0", st.color)}>{st.label}</Badge>
                          {(() => {
                            const sla = getSlaBadgeConfig(lead.slaStatus, lead.slaReason)
                            return sla ? (
                              <span className={cn("px-1.5 py-0.5 rounded border text-[10px] font-semibold inline-flex items-center gap-1", sla.className)}>
                                <Clock className="w-2.5 h-2.5" />
                                {sla.label}
                              </span>
                            ) : null
                          })()}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {(() => {
                          const respMeta = getCallResponseMeta(lead.callResponse)
                          const respKey = respMeta?.key || ''
                          const isSavingResp = updatingResponseId === lead.id
                          return (
                            <div className="space-y-1 min-w-[155px]">
                              <div className="flex items-center gap-1.5">
                                <select
                                  value={respKey}
                                  disabled={isSavingResp}
                                  onChange={(e) => handleQuickCallResponse(lead, e.target.value)}
                                  className={cn(
                                    'h-7 px-2 text-[11px] font-semibold rounded-lg border focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer',
                                    respMeta ? respMeta.badgeClass : 'bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700'
                                  )}
                                >
                                  <option value="">Pending Call...</option>
                                  {CALL_RESPONSE_OPTIONS.map(opt => (
                                    <option key={opt.key} value={opt.key}>{opt.label}</option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => setCallResponseTarget({ lead, initialResponse: respKey || undefined })}
                                  className="p-1 rounded-md text-gray-400 hover:text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-950/30"
                                  title="Add note / schedule callback with response"
                                >
                                  <PhoneCall className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              {(Number(lead.callAttempts || 0) > 0 || lead.lastCallNote) && (
                                <div className="text-[10px] text-gray-500 dark:text-gray-400 truncate max-w-[180px]" title={lead.lastCallNote || undefined}>
                                  {Number(lead.callAttempts || 0) > 0 ? `${lead.callAttempts} call${Number(lead.callAttempts) === 1 ? '' : 's'}` : ''}
                                  {lead.lastCallAt ? ` · ${new Date(lead.lastCallAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` : ''}
                                  {lead.lastCallNote ? ` · ${lead.lastCallNote}` : ''}
                                </div>
                              )}
                            </div>
                          )
                        })()}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-400">
                        {lead.assignedTo ? (
                          <span className={cn(
                            "inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium",
                            isTeamLead && lead.assignedTo.id === currentUserId
                              ? "bg-yellow-50 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-400"
                              : "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400"
                          )}>
                            <UserPlus className="h-3 w-3" />
                            {isTeamLead && lead.assignedTo.id === currentUserId ? 'With Me' : lead.assignedTo.name}
                          </span>
                        ) : (
                          <span className="text-gray-400 italic">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-400">
                        {lead.team?.teamLeader ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 font-medium">
                            <Users className="h-3 w-3" />{lead.team.teamLeader.name}
                          </span>
                        ) : lead.assignedTo ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-400 font-medium">
                            <Users className="h-3 w-3" />Admin
                          </span>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-400">{lead.createdAt ? new Date(lead.createdAt).toLocaleDateString() : '—'}</td>
                      <td className="px-4 py-3 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800">
                              <MoreHorizontal className="h-4 w-4" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-52">
                            <DropdownMenuItem onClick={() => setViewLead(lead)}><Eye className="mr-2 h-4 w-4" />View</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setCallResponseTarget({ lead, initialResponse: lead.callResponse || undefined })}><PhoneCall className="mr-2 h-4 w-4 text-emerald-600" />Log Call Response</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setTimelineLead(lead)}><History className="mr-2 h-4 w-4 text-orange-500" />Timeline &amp; Call Notes</DropdownMenuItem>
                            {canAssignLeads && (
                              <DropdownMenuItem onClick={() => { setAssignLeadModal(lead); setSingleAssignTarget(lead.assignedTo?.id || '') }}>
                                <UserPlus className="mr-2 h-4 w-4 text-purple-600" />
                                {isAdmin ? 'Assign to Team Leader' : 'Assign to Sales Employee'}
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem onClick={() => openCallbackModal(lead)}><CalendarClock className="mr-2 h-4 w-4 text-orange-500" />Schedule Callback</DropdownMenuItem>
                            {!isTeamMember && <DropdownMenuItem onClick={() => openEdit(lead)}><Edit className="mr-2 h-4 w-4" />Edit</DropdownMenuItem>}
                            {isAdmin && <DropdownMenuItem className="text-red-600" onClick={() => handleDeleteLead(lead.id)}><Trash2 className="mr-2 h-4 w-4" />Delete</DropdownMenuItem>}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {/* Pagination */}
          {filteredLeads.length > LEADS_PER_PAGE && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 text-xs text-gray-500">
              <span>Showing {Math.min((leadsPage - 1) * LEADS_PER_PAGE + 1, filteredLeads.length)} to {Math.min(leadsPage * LEADS_PER_PAGE, filteredLeads.length)} of {filteredLeads.length}</span>
              <div className="flex gap-1">
                <button className="px-3 py-1.5 rounded-md border border-gray-200 disabled:opacity-50" disabled={leadsPage <= 1} onClick={() => setLeadsPage(p => p - 1)}>Prev</button>
                <span className="px-3 py-1.5 text-gray-700 font-medium">{leadsPage} / {leadsPageCount}</span>
                <button className="px-3 py-1.5 rounded-md border border-gray-200 disabled:opacity-50" disabled={leadsPage >= leadsPageCount} onClick={() => setLeadsPage(p => p + 1)}>Next</button>
              </div>
            </div>
          )}
          </>
        )}
      </div>

      {/* Modal: Upload to own portal */}
      {showUploadSelf && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowUploadSelf(false)} />
          <div className="relative bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">Upload Leads to Portal</h3>
              <button onClick={() => setShowUploadSelf(false)} className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm text-gray-500 mb-4">Select a file (Excel, CSV, Text, Image, PDF) containing lead data.</p>

            <input ref={selfFileRef} type="file" className="hidden" accept=".csv,.tsv,.txt,.xlsx,.xls,.pdf,.png,.jpg,.jpeg,.webp"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) { setSelfFileData(f); setSelfFileName(f.name) } }}
            />

            <div
              onClick={() => selfFileRef.current?.click()}
              className="border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-xl p-8 text-center cursor-pointer hover:border-blue-400 dark:hover:border-blue-600 transition-colors"
            >
              {selfFileName ? (
                <div className="flex items-center justify-center gap-2">
                  <FileSpreadsheet className="h-6 w-6 text-blue-500" />
                  <span className="text-sm font-medium text-gray-900 dark:text-white">{selfFileName}</span>
                </div>
              ) : (
                <>
                  <Upload className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                  <p className="text-sm text-gray-500">Click to select file</p>
                  <p className="text-[10px] text-gray-400 mt-1">Excel, CSV, Text, PDF, Images</p>
                </>
              )}
            </div>

            <div className="flex justify-end gap-2 mt-5">
              <Button variant="outline" onClick={() => { setShowUploadSelf(false); setSelfFileData(null); setSelfFileName('') }}>Cancel</Button>
              <Button
                className="bg-blue-600 hover:bg-blue-700 text-white gap-2"
                onClick={handleUploadToSelf}
                disabled={uploadingSelf || !selfFileData}
              >
                {uploadingSelf ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Upload className="h-4 w-4" />}
                {uploadingSelf ? 'Uploading...' : 'Upload to Portal'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Send file directly to team lead / team member */}
      {showSendDirect && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowSendDirect(false)} />
          <div className="relative bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                Send Leads to {isAdmin ? 'Team Leader' : 'Team Member'}
              </h3>
              <button onClick={() => setShowSendDirect(false)} className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800">
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Step 1: Select file */}
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Step 1: Select File</p>
            <input ref={directFileRef} type="file" className="hidden" accept=".csv,.tsv,.txt,.xlsx,.xls,.pdf,.png,.jpg,.jpeg,.webp"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) { setDirectFileData(f); setDirectFileName(f.name) } }}
            />
            <div
              onClick={() => directFileRef.current?.click()}
              className="border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-xl p-6 text-center cursor-pointer hover:border-orange-400 dark:hover:border-orange-600 transition-colors mb-4"
            >
              {directFileName ? (
                <div className="flex items-center justify-center gap-2">
                  <FileSpreadsheet className="h-5 w-5 text-orange-500" />
                  <span className="text-sm font-medium text-gray-900 dark:text-white">{directFileName}</span>
                </div>
              ) : (
                <>
                  <Upload className="h-6 w-6 text-gray-400 mx-auto mb-1" />
                  <p className="text-sm text-gray-500">Click to select file</p>
                </>
              )}
            </div>

            {/* Step 2: Select who to send */}
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
              Step 2: Select {isAdmin ? 'Team Leader' : 'Team Member'}
            </p>
            <select
              value={directTarget}
              onChange={(e) => setDirectTarget(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white mb-5"
            >
              <option value="">— {isAdmin ? 'Choose Team Leader' : 'Choose Team Member'} —</option>
              {teamMembers.map(m => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => { setShowSendDirect(false); setDirectFileData(null); setDirectFileName(''); setDirectTarget('') }}>Cancel</Button>
              <Button
                className="bg-orange-500 hover:bg-orange-600 text-white gap-2"
                onClick={handleSendDirect}
                disabled={sendingDirect || !directFileData || !directTarget}
              >
                {sendingDirect ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Send className="h-4 w-4" />}
                {sendingDirect ? 'Sending...' : `Send to ${teamMembers.find(m => m.id === directTarget)?.name || (isAdmin ? 'Team Leader' : 'Team Member')}`}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* View Lead Modal */}
      {viewLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setViewLead(null)} />
          <div className="relative bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">Lead Details</h3>
              <button onClick={() => setViewLead(null)} className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[10px] font-semibold text-gray-400 uppercase">Name</p>
                  <p className="text-sm font-medium text-gray-900 dark:text-white mt-0.5">{viewLead.name}</p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold text-gray-400 uppercase">Status</p>
                  <Badge className={cn("text-[10px] border-0 mt-0.5", (STATUS_CONFIG[viewLead.status] || STATUS_CONFIG.NEW).color)}>
                    {(STATUS_CONFIG[viewLead.status] || STATUS_CONFIG.NEW).label}
                  </Badge>
                </div>
                <div>
                  <p className="text-[10px] font-semibold text-gray-400 uppercase">Mobile</p>
                  <p className="text-sm text-gray-700 dark:text-gray-300 mt-0.5">{viewLead.mobile || '—'}</p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold text-gray-400 uppercase">Email</p>
                  <p className="text-sm text-gray-700 dark:text-gray-300 mt-0.5">{viewLead.email || '—'}</p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold text-gray-400 uppercase">Source</p>
                  <p className="text-sm text-gray-700 dark:text-gray-300 mt-0.5">{formatLeadSource(viewLead.source)}</p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold text-gray-400 uppercase">Generated By (Lead Gen)</p>
                  <p className="text-sm text-purple-600 font-medium mt-0.5">
                    {viewLead.leadGen?.name ? `${viewLead.leadGen.name} (${viewLead.leadGen.code})` : (viewLead.referralCode || '—')}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold text-gray-400 uppercase">College / Branch</p>
                  <p className="text-sm text-gray-700 dark:text-gray-300 mt-0.5">
                    {[viewLead.collegeName, viewLead.branchDepartment, viewLead.yearOfStudy].filter(Boolean).join(' · ') || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold text-gray-400 uppercase">Course Interested</p>
                  <p className="text-sm text-gray-700 dark:text-gray-300 mt-0.5">{viewLead.courseInterested?.name || '—'}</p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold text-gray-400 uppercase">Assigned To</p>
                  <p className="text-sm text-gray-700 dark:text-gray-300 mt-0.5">{viewLead.assignedTo?.name || 'Unassigned'}</p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold text-gray-400 uppercase">Assigned By (Team)</p>
                  <p className="text-sm text-gray-700 dark:text-gray-300 mt-0.5">{viewLead.team?.teamLeader?.name || (viewLead.assignedTo ? 'Admin' : '—')}</p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold text-gray-400 uppercase">Created</p>
                  <p className="text-sm text-gray-700 dark:text-gray-300 mt-0.5">{viewLead.createdAt ? new Date(viewLead.createdAt).toLocaleDateString() : '—'}</p>
                </div>
              </div>
            </div>
            <div className="flex justify-end mt-5">
              <Button variant="outline" onClick={() => setViewLead(null)}>Close</Button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Lead Modal */}
      {editLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setEditLead(null)} />
          <div className="relative bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">Edit Lead</h3>
              <button onClick={() => setEditLead(null)} className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-[10px] font-semibold text-gray-500 uppercase">Name</label>
                <input value={editForm.name} onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))} className="w-full mt-1 px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white" />
              </div>
              <div>
                <label className="text-[10px] font-semibold text-gray-500 uppercase">Mobile</label>
                <input value={editForm.mobile} onChange={e => setEditForm(f => ({ ...f, mobile: e.target.value }))} className="w-full mt-1 px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white" />
              </div>
              <div>
                <label className="text-[10px] font-semibold text-gray-500 uppercase">Email</label>
                <input value={editForm.email} onChange={e => setEditForm(f => ({ ...f, email: e.target.value }))} className="w-full mt-1 px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white" />
              </div>
              <div>
                <label className="text-[10px] font-semibold text-gray-500 uppercase">Status</label>
                <select value={editForm.status} onChange={e => setEditForm(f => ({ ...f, status: e.target.value }))} className="w-full mt-1 px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white">
                  {Object.entries(STATUS_CONFIG).map(([key, val]) => (
                    <option key={key} value={key}>{val.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] font-semibold text-gray-500 uppercase">Source</label>
                <input value={editForm.source} onChange={e => setEditForm(f => ({ ...f, source: e.target.value }))} className="w-full mt-1 px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white" />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <Button variant="outline" onClick={() => setEditLead(null)}>Cancel</Button>
              <Button className="bg-orange-500 hover:bg-orange-600 text-white" onClick={handleSaveEdit}>Save Changes</Button>
            </div>
          </div>
        </div>
      )}

      {/* Single Lead Assignment Modal */}
      {assignLeadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setAssignLeadModal(null)} />
          <div className="relative bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                {isAdmin ? 'Assign Lead to Team Leader' : 'Assign Lead to Sales Employee'}
              </h3>
              <button onClick={() => setAssignLeadModal(null)} className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-gray-500 mb-4">
              Student: <strong className="text-gray-900 dark:text-white">{assignLeadModal.name}</strong> ({assignLeadModal.mobile})
            </p>
            <label className="text-[10px] font-semibold text-gray-500 uppercase">
              Select {isAdmin ? 'Sales Team Leader' : 'Sales Employee'}
            </label>
            <select
              value={singleAssignTarget}
              onChange={(e) => setSingleAssignTarget(e.target.value)}
              className="w-full mt-1.5 h-10 px-3 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white mb-5"
            >
              <option value="">— Select Assignee —</option>
              {teamMembers.map(m => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAssignLeadModal(null)}>Cancel</Button>
              <Button
                className="bg-orange-500 hover:bg-orange-600 text-white"
                disabled={assigningSelected || !singleAssignTarget}
                onClick={async () => {
                  const ok = await handleAssignSpecificLeads([assignLeadModal.id], singleAssignTarget)
                  if (ok) {
                    setAssignLeadModal(null)
                    setSingleAssignTarget('')
                  }
                }}
              >
                {assigningSelected ? 'Assigning...' : 'Assign Lead'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Schedule Callback Modal */}
      {callbackLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setCallbackLead(null)} />
          <div className="relative bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <CalendarClock className="h-5 w-5 text-orange-500" />
                Schedule Callback
              </h3>
              <button onClick={() => setCallbackLead(null)} className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">
              Lead: <span className="font-semibold text-gray-900 dark:text-white">{callbackLead.name}</span> ({callbackLead.mobile})
            </p>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-semibold text-gray-500 uppercase">Date</label>
                  <input type="date" value={callbackDate} onChange={e => setCallbackDate(e.target.value)} className="w-full mt-1 px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white" />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-500 uppercase">Time</label>
                  <input type="time" value={callbackTime} onChange={e => setCallbackTime(e.target.value)} className="w-full mt-1 px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white" />
                </div>
              </div>
              <div>
                <label className="text-[10px] font-semibold text-gray-500 uppercase">Note (optional)</label>
                <textarea rows={3} value={callbackNote} onChange={e => setCallbackNote(e.target.value)} placeholder="e.g. Call back after 5 PM regarding Data Science fee" className="w-full mt-1 px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white resize-none" />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <Button variant="outline" onClick={() => setCallbackLead(null)}>Cancel</Button>
              <Button className="bg-orange-500 hover:bg-orange-600 text-white" disabled={callbackSaving} onClick={handleSaveCallback}>
                {callbackSaving ? 'Saving...' : 'Schedule Callback'}
              </Button>
            </div>
          </div>
        </div>
      )}
      <LeadTimelineModal
        leadId={timelineLead?.id || null}
        leadName={timelineLead?.name}
        open={Boolean(timelineLead)}
        onClose={() => setTimelineLead(null)}
        onUpdated={() => { void reloadLeads() }}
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
            void reloadLeads()
          }
          toast.success('Call response saved.')
        }}
      />

      <DuplicateLeadsModal
        open={showDuplicatesModal}
        onClose={() => setShowDuplicatesModal(false)}
        onMerged={() => { void reloadLeads() }}
      />
    </div>
  )
}
