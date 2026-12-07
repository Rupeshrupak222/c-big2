'use client'

import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import * as XLSX from 'xlsx'
import {
  UserCheck, Shield, Clock, AlertTriangle, CheckCircle2, XCircle,
  RotateCcw, Plus, Search, RefreshCw, Key, History, Calendar,
  Building2, GraduationCap, Phone, Mail, User, Sparkles, Copy,
  Check, ArrowRight, Ban, Award, ChevronRight, AlertCircle,
  FileSpreadsheet, Upload, Download, FileText, Trash2, Briefcase,
  Layers,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import {
  fetchInternPoolSummary,
  fetchInternPoolCredentials,
  initializeInternPool,
  allocateInternCredential,
  reclaimInternCredential,
  revokeInternAssignment,
  extendInternAssignment,
  resetInternPassword,
  fetchInternAssignmentHistory,
  fetchBulkUploadHistory,
  bulkValidateInternCredentials,
  bulkAllocateInternCredentials,
  bulkRevokeInternAssignments,
  bulkReclaimInternCredentials,
  convertInternToEmployee,
  createAdditionalInternSlots,
  ConvertedEmployeeResponse,
  InternPoolSummary,
  InternCredentialSlot,
  InternAssignmentRecord,
  AllocateInternPayload,
  BulkInternInputRow,
  BulkValidateResult,
  BulkUploadHistoryBatch,
} from '@/lib/admin-api'
import { authFetch } from '@/lib/auth'
import { toast } from '@/components/ui/toast'
import { FieldError } from '@/components/ui/form-field'
import { extractFieldErrors, sanitizeErrorMessage } from '@/lib/api-error'
import {
  focusFirstInvalidField,
  hasFieldErrors,
  inputErrorClass,
  normalizeMobile10,
  validateEmail,
  validateMobile,
  validateNumber,
  validateRequired,
} from '@/lib/validation'
import { cn } from '@/lib/utils'
import { isLeadGenAccount } from '@/lib/lead-gen'

export default function InternCredentialPoolPage() {
  const router = useRouter()
  const [reloadKey, setReloadKey] = useState(0)

  const handleReloadComponent = useCallback(() => {
    router.refresh()
    setReloadKey(k => k + 1)
  }, [router])

  return (
    <InternCredentialPoolContent
      key={reloadKey}
      onReloadComponent={handleReloadComponent}
      isReloaded={reloadKey > 0}
    />
  )
}

function InternCredentialPoolContent({
  onReloadComponent,
  isReloaded,
}: {
  onReloadComponent: () => void
  isReloaded: boolean
}) {
  const [summary, setSummary] = useState<InternPoolSummary>({
    totalCredentials: 50,
    available: 50,
    active: 0,
    expiringSoon: 0,
    expired: 0,
    revoked: 0,
  })
  const [credentials, setCredentials] = useState<InternCredentialSlot[]>([])
  const [teamLeaders, setTeamLeaders] = useState<Array<{
    id: string
    name: string
    email: string
    teamName?: string
    role?: string
    designation?: string
    isLeadGen?: boolean
    isActive?: boolean
  }>>([])
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [feedbackMessage, setFeedbackMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // Modals state
  const [allocateOpen, setAllocateOpen] = useState(false)
  const [selectedSlotForAllocation, setSelectedSlotForAllocation] = useState<string>('')
  const [allocationResult, setAllocationResult] = useState<{
    id?: string
    internCode: string
    loginEmail: string
    systemEmail?: string
    internEmail?: string
    temporaryPassword: string
    assignmentCode?: string
    internName: string
    college: string
    internRole?: 'SALES' | 'LEAD_GEN'
    internRoleLabel?: string
    isLeadGen?: boolean
    expiresAt: string
    validityDays: number
  } | null>(null)

  // Reset password state
  const [resetResult, setResetResult] = useState<{
    internCode: string
    temporaryPassword: string
  } | null>(null)

  // Extend modal state
  const [extendModal, setExtendModal] = useState<{
    open: boolean
    assignmentId: string
    internCode: string
    internName: string
    currentExpiresAt?: string
    days: number
    reason: string
  }>({ open: false, assignmentId: '', internCode: '', internName: '', currentExpiresAt: '', days: 7, reason: '' })

  // Reclaim modal state
  const [reclaimModal, setReclaimModal] = useState<{
    open: boolean
    credentialId: string
    internCode: string
    reason: string
  }>({ open: false, credentialId: '', internCode: '', reason: '' })

  // Revoke modal state
  const [revokeModal, setRevokeModal] = useState<{
    open: boolean
    assignmentId: string
    internCode: string
    internName: string
    reason: string
  }>({ open: false, assignmentId: '', internCode: '', internName: '', reason: '' })

  // Bulk selection state
  const [selectedCodes, setSelectedCodes] = useState<string[]>([])
  const [bulkRevokeModalOpen, setBulkRevokeModalOpen] = useState(false)
  const [bulkRevokeReason, setBulkRevokeReason] = useState('')
  const [bulkReclaimModalOpen, setBulkReclaimModalOpen] = useState(false)
  const [bulkDeleteRevokedModalOpen, setBulkDeleteRevokedModalOpen] = useState(false)

  // History modal state
  const [historyModal, setHistoryModal] = useState<{
    open: boolean
    internCode: string
    loading: boolean
    assignments: InternAssignmentRecord[]
  }>({ open: false, internCode: '', loading: false, assignments: [] })

  // Convert to Employee modal state
  const [convertModal, setConvertModal] = useState<{
    open: boolean
    assignmentId: string
    credentialId: string
    internCode: string
    internName: string
    internEmail: string
    internPhone: string
    college: string
    department: string
    teamLeaderId: string
    teamId: string
    teamName: string
    name: string
    email: string
    mobile: string
    role: string
    designation: string
    empDepartment: string
    employeeId: string
    baseSalary: string
    employmentType: string
    joiningDate: string
    transferLeads: boolean
  }>({
    open: false,
    assignmentId: '',
    credentialId: '',
    internCode: '',
    internName: '',
    internEmail: '',
    internPhone: '',
    college: '',
    department: '',
    teamLeaderId: '',
    teamId: '',
    teamName: '',
    name: '',
    email: '',
    mobile: '',
    role: 'SALES_MEMBER',
    designation: 'Inside Sales Specialist',
    empDepartment: 'Sales',
    employeeId: '',
    baseSalary: '25000',
    employmentType: 'FULL_TIME',
    joiningDate: new Date().toISOString().split('T')[0],
    transferLeads: true,
  })

  // Conversion Success Result Modal
  const [conversionResult, setConversionResult] = useState<{
    open: boolean
    employee: any
    releasedSlot: { internCode: string; status: string }
  }>({
    open: false,
    employee: null,
    releasedSlot: { internCode: '', status: '' },
  })
  const [convertMobileError, setConvertMobileError] = useState('')
  const [convertErrors, setConvertErrors] = useState<Record<string, string>>({})
  const convertFormRef = useRef<HTMLDivElement>(null)
  const [allocErrors, setAllocErrors] = useState<Record<string, string>>({})
  const allocFormRef = useRef<HTMLFormElement>(null)

  // Create Slots Modal state
  const [createSlotsModal, setCreateSlotsModal] = useState<{
    open: boolean
    count: number
    loading: boolean
  }>({ open: false, count: 10, loading: false })

  // Allocation form state
  const [allocForm, setAllocForm] = useState<AllocateInternPayload>({
    internCode: '',
    internName: '',
    internEmail: '',
    internPhone: '',
    college: '',
    department: '',
    internRole: 'SALES',
    teamLeaderId: '',
    notes: '',
  })

  // Bulk Upload state
  const [bulkModalOpen, setBulkModalOpen] = useState(false)
  const [bulkMaximized, setBulkMaximized] = useState(false)
  const [bulkStep, setBulkStep] = useState<'upload' | 'preview' | 'success'>('upload')
  const [bulkFileName, setBulkFileName] = useState('')
  const [bulkValidation, setBulkValidation] = useState<BulkValidateResult | null>(null)
  const [bulkAllocated, setBulkAllocated] = useState<any[] | null>(null)
  const [bulkDefaultRole, setBulkDefaultRole] = useState<'SALES' | 'LEAD_GEN'>('SALES')
  const [bulkDefaultTL, setBulkDefaultTL] = useState<string>('')
  const [bulkLoading, setBulkLoading] = useState(false)
  const [bulkInputRows, setBulkInputRows] = useState<BulkInternInputRow[]>([])
  const [bulkHeaderHints, setBulkHeaderHints] = useState<Array<{ fieldLabel: string; excelHeader: string; type: 'auto' | 'missing' }>>([])
  const [bulkPreviewFilter, setBulkPreviewFilter] = useState<'ALL' | 'ISSUES' | 'VALID'>('ALL')
  const [bulkHistoryOpen, setBulkHistoryOpen] = useState(false)
  const [bulkHistoryLoading, setBulkHistoryLoading] = useState(false)
  const [bulkHistoryBatches, setBulkHistoryBatches] = useState<BulkUploadHistoryBatch[]>([])
  const [expandedBatchId, setExpandedBatchId] = useState<string | null>(null)
  const bulkFileInputRef = useRef<HTMLInputElement>(null)

  function getTeamLeadersForRole(role: 'SALES' | 'LEAD_GEN') {
    const activeTLs = teamLeaders.filter(tl => tl.isActive !== false)
    const pool = activeTLs.length > 0 ? activeTLs : teamLeaders
    const matched = pool.filter(tl => {
      const leadGen = Boolean(tl.isLeadGen) || isLeadGenAccount({ role: tl.role, email: tl.email, designation: tl.designation, teamName: tl.teamName })
      return role === 'LEAD_GEN' ? leadGen : !leadGen
    })
    return matched.length > 0 ? matched : pool
  }

  function formatRoleLabel(item: { isLeadGen?: boolean; internRole?: string; internRoleLabel?: string } | null | undefined) {
    const isLeadGen = Boolean(item?.isLeadGen || item?.internRole === 'LEAD_GEN')
    return isLeadGen ? 'Lead Gen Trainee' : 'Sales Trainee'
  }

  function downloadBulkTemplate() {
    const salesTL = getTeamLeadersForRole('SALES')[0]?.name || 'Sales Team Leader'
    const leadGenTL = getTeamLeadersForRole('LEAD_GEN')[0]?.name || 'Lead Gen Team Leader'
    const templateData = [
      {
        'Trainee Full Name': 'Aakash Verma',
        'Personal Email': 'aakash.verma@gmail.com',
        'Mobile Number': '9876543210',
        'College Name': 'IIT Madras',
        'Department': 'Computer Science',
        'Role': 'Sales',
        'Team Leader': salesTL,
      },
      {
        'Trainee Full Name': 'Priya Sharma',
        'Personal Email': 'priya.sharma@gmail.com',
        'Mobile Number': '9812345678',
        'College Name': 'Delhi University',
        'Department': 'Marketing & Growth',
        'Role': 'Lead Gen',
        'Team Leader': leadGenTL,
      },
    ]

    const worksheet = XLSX.utils.json_to_sheet(templateData)
    worksheet['!cols'] = [
      { wch: 22 },
      { wch: 30 },
      { wch: 16 },
      { wch: 24 },
      { wch: 20 },
      { wch: 14 },
      { wch: 24 },
    ]

    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Trainees')
    XLSX.writeFile(workbook, 'Trainee_Bulk_Upload_Template.xlsx')
  }

  async function handleBulkFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setBulkFileName(file.name)
    setBulkLoading(true)

    try {
      const data = await file.arrayBuffer()
      const workbook = XLSX.read(data, { type: 'array' })
      const firstSheetName = workbook.SheetNames[0]
      const worksheet = workbook.Sheets[firstSheetName]
      const rawRows: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' })

      // Filter out completely blank rows
      const validDataRows = rawRows.filter(r =>
        Object.values(r).some(v => v !== null && v !== undefined && String(v).trim() !== '')
      )

      if (validDataRows.length === 0) {
        showMessage('error', 'The uploaded spreadsheet has no data rows.')
        setBulkLoading(false)
        return
      }

      const rawHeaders = Object.keys(validDataRows[0] || {})
      const normalizedHeaderMap = new Map<string, string>()
      for (const h of rawHeaders) {
        normalizedHeaderMap.set(h.trim().toLowerCase().replace(/[^a-z0-9]/g, ''), h)
      }

      const editDistance = (a: string, b: string): number => {
        if (!a) return b.length
        if (!b) return a.length
        const m = a.length
        const n = b.length
        let prev = Array.from({ length: n + 1 }, (_, j) => j)
        for (let i = 1; i <= m; i++) {
          const curr = [i]
          for (let j = 1; j <= n; j++) {
            curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
          }
          prev = curr
        }
        return prev[n]
      }

      const detectedHeaderHints: Array<{ fieldLabel: string; excelHeader: string; type: 'auto' | 'missing' }> = []
      const recordedHintFields = new Set<string>()

      const resolveColumnKey = (
        fieldLabel: string,
        exactTargets: string[],
        substringFallbacks: string[],
        isRequiredField = false
      ): string | null => {
        for (const target of exactTargets) {
          const cleanTarget = target.toLowerCase().replace(/[^a-z0-9]/g, '')
          const match = normalizedHeaderMap.get(cleanTarget)
          if (match) return match
        }
        for (const h of rawHeaders) {
          const cleanKey = h.trim().toLowerCase().replace(/[^a-z0-9]/g, '')
          for (const sub of substringFallbacks) {
            if (cleanKey.includes(sub.toLowerCase().replace(/[^a-z0-9]/g, ''))) {
              return h
            }
          }
        }
        // Pass 3: Fuzzy header match (1–2 character typo)
        let bestHeader: string | null = null
        let bestDist = Infinity
        for (const h of rawHeaders) {
          const cleanKey = h.trim().toLowerCase().replace(/[^a-z0-9]/g, '')
          if (cleanKey.length < 4) continue
          for (const target of exactTargets) {
            const cleanTarget = target.toLowerCase().replace(/[^a-z0-9]/g, '')
            if (cleanTarget.length < 5) continue
            const dist = editDistance(cleanKey, cleanTarget)
            if (dist <= 2 && dist < bestDist) {
              bestDist = dist
              bestHeader = h
            }
          }
        }
        if (bestHeader) {
          if (!recordedHintFields.has(fieldLabel)) {
            recordedHintFields.add(fieldLabel)
            detectedHeaderHints.push({ fieldLabel, excelHeader: bestHeader, type: 'auto' })
          }
          return bestHeader
        }
        if (isRequiredField && !recordedHintFields.has(fieldLabel)) {
          recordedHintFields.add(fieldLabel)
          detectedHeaderHints.push({ fieldLabel, excelHeader: '', type: 'missing' })
        }
        return null
      }

      const colKeys = {
        internName: resolveColumnKey(
          'Trainee Name',
          ['Trainee Full Name', 'Trainee Name', 'Trainees Name', 'Intern Full Name', 'Full Name', 'Intern Name', 'Name', 'Candidate Name', 'Student Name', 'Applicant Name', 'Interns Name', 'Fullname', 'Person Name'],
          ['traineename', 'internname', 'fullname', 'candidatename', 'studentname', 'name'],
          true
        ),
        internEmail: resolveColumnKey(
          'Personal Email',
          ['Personal Email', 'Trainee Email', 'Intern Email', 'Email', 'Email Address', 'Email ID', 'Email Id', 'EmailId', 'Mail ID', 'Mail Id', 'MailId', 'Mail', 'Personal Mail', 'Student Email', 'Candidate Email', 'E-mail', 'E-mail ID'],
          ['email', 'mail'],
          true
        ),
        internPhone: resolveColumnKey(
          'Mobile Number',
          ['Mobile Number', 'Phone Number', 'Phone', 'Mobile', 'Contact', 'Contact Number', 'Contact No', 'Mobile No', 'Phone No', 'WhatsApp Number', 'Whatsapp', 'Cell', 'Telephone'],
          ['phone', 'mobile', 'contact', 'cell']
        ),
        collegeName: resolveColumnKey(
          'College Name',
          ['College Name', 'College', 'University', 'Institution', 'Institute', 'Campus', 'School', 'College / University', 'Org', 'Organization'],
          ['college', 'university', 'institute', 'institution', 'campus'],
          true
        ),
        department: resolveColumnKey(
          'Department',
          ['Department', 'Stream', 'Branch', 'Course', 'Domain', 'Specialization', 'Dept'],
          ['dept', 'stream', 'branch', 'course', 'specialization']
        ),
        internRole: resolveColumnKey(
          'Role',
          ['Role', 'Trainee Role', 'Intern Role', 'CRM Role', 'Track', 'CRM Department', 'Allocation Role'],
          ['traineerole', 'internrole', 'crmrole', 'track']
        ),
        teamLeader: resolveColumnKey(
          'Team Leader',
          ['Team Leader', 'Reporting Team Leader', 'Team Lead', 'Assigned Team Leader', 'Assigned TL', 'TL Name', 'TL Email', 'TL'],
          ['teamleader', 'teamlead', 'reportingtl']
        ),
      }

      const mappedRows: BulkInternInputRow[] = validDataRows.map(r => ({
        internName: colKeys.internName ? String(r[colKeys.internName] || '').trim() : '',
        internEmail: colKeys.internEmail ? String(r[colKeys.internEmail] || '').trim() : '',
        internPhone: colKeys.internPhone ? String(r[colKeys.internPhone] || '').trim() : '',
        collegeName: colKeys.collegeName ? String(r[colKeys.collegeName] || '').trim() : '',
        department: colKeys.department ? String(r[colKeys.department] || '').trim() : '',
        internRole: colKeys.internRole ? String(r[colKeys.internRole] || '').trim() : '',
        teamLeader: colKeys.teamLeader ? String(r[colKeys.teamLeader] || '').trim() : '',
      }))

      const validationRes = await bulkValidateInternCredentials(mappedRows, {
        defaultTeamLeaderId: bulkDefaultTL || undefined,
        defaultInternRole: bulkDefaultRole,
      })
      setBulkInputRows(mappedRows)
      setBulkHeaderHints(detectedHeaderHints)
      setBulkPreviewFilter('ALL')
      setBulkValidation(validationRes)
      setBulkStep('preview')
    } catch (err: any) {
      showMessage('error', sanitizeErrorMessage(err, 'Failed to parse Excel file.'))
    } finally {
      setBulkLoading(false)
      if (bulkFileInputRef.current) bulkFileInputRef.current.value = ''
    }
  }

  async function revalidateBulkRows(nextRows: BulkInternInputRow[]) {
    setBulkLoading(true)
    try {
      const validationRes = await bulkValidateInternCredentials(nextRows, {
        defaultTeamLeaderId: bulkDefaultTL || undefined,
        defaultInternRole: bulkDefaultRole,
      })
      setBulkInputRows(nextRows)
      setBulkValidation(validationRes)
    } catch (err: any) {
      showMessage('error', sanitizeErrorMessage(err, 'Failed to re-validate rows.'))
    } finally {
      setBulkLoading(false)
    }
  }

  async function handleApplyRowFix(rowIndex: number, patch: Partial<BulkInternInputRow>) {
    if (rowIndex < 0 || rowIndex >= bulkInputRows.length) return
    const nextRows = bulkInputRows.map((row, idx) => (idx === rowIndex ? { ...row, ...patch } : row))
    await revalidateBulkRows(nextRows)
  }

  const applicableHintsCount = useMemo(() => {
    if (!bulkValidation?.rows) return 0
    let count = 0
    for (const row of bulkValidation.rows) {
      if (row.hints?.roleHint && row.hints.roleHint.distance > 0) count++
      const tlHints = row.hints?.teamLeaderHints || []
      if (tlHints.length > 0 && !tlHints[0].trackConflict && tlHints[0].distance !== null && tlHints[0].distance <= 2) {
        count++
      }
      if (row.hints?.emailHint) count++
    }
    return count
  }, [bulkValidation])

  async function handleApplyAllNearestHints() {
    if (!bulkValidation?.rows || bulkInputRows.length === 0) return
    let applied = 0
    const nextRows = bulkInputRows.map((row, idx) => {
      const validated = bulkValidation.rows[idx]
      if (!validated?.hints) return row
      const patch: Partial<BulkInternInputRow> = {}
      if (validated.hints.roleHint && validated.hints.roleHint.distance > 0) {
        patch.internRole = validated.hints.roleHint.value
        patch.role = undefined
        applied++
      }
      const tlHints = validated.hints.teamLeaderHints || []
      if (tlHints.length > 0 && !tlHints[0].trackConflict && tlHints[0].distance !== null && tlHints[0].distance <= 2) {
        patch.teamLeader = tlHints[0].name
        patch.teamLeaderId = tlHints[0].teamLeaderId
        applied++
      }
      if (validated.hints.emailHint) {
        patch.internEmail = validated.hints.emailHint.suggestedEmail
        applied++
      }
      return Object.keys(patch).length > 0 ? { ...row, ...patch } : row
    })
    if (applied === 0) return
    await revalidateBulkRows(nextRows)
    showMessage('success', `Applied ${applied} nearest-match suggestion${applied === 1 ? '' : 's'}.`)
  }

  async function handleConfirmBulkAllocation() {
    if (!bulkValidation || bulkValidation.validCount === 0) return
    setBulkLoading(true)

    try {
      const validInterns: BulkInternInputRow[] = bulkValidation.rows
        .filter(r => r.valid)
        .map(r => ({
          internName: r.internName,
          internEmail: r.internEmail,
          internPhone: r.internPhone,
          collegeName: r.collegeName,
          department: r.department,
          internRole: r.internRole,
          teamLeaderId: r.teamLeaderId || undefined,
          teamLeader: r.rawTeamLeader || undefined,
        }))

      const res = await bulkAllocateInternCredentials({
        interns: validInterns,
        defaultTeamLeaderId: bulkDefaultTL || undefined,
        defaultInternRole: bulkDefaultRole,
        fileName: bulkFileName || undefined,
      })

      setBulkAllocated(res.credentials)
      setBulkStep('success')
      showMessage('success', `Allocated ${res.allocatedCount} trainee credentials successfully!`)
      await loadData()
    } catch (err: any) {
      showMessage('error', sanitizeErrorMessage(err, 'Bulk allocation failed.'))
    } finally {
      setBulkLoading(false)
    }
  }

  async function openBulkHistoryModal() {
    setBulkHistoryOpen(true)
    setBulkHistoryLoading(true)
    try {
      const res = await fetchBulkUploadHistory(5)
      if (res?.success && Array.isArray(res.batches)) {
        setBulkHistoryBatches(res.batches)
        setExpandedBatchId(res.batches[0]?.id || null)
      } else {
        setBulkHistoryBatches([])
      }
    } catch (err: any) {
      showMessage('error', sanitizeErrorMessage(err, 'Failed to load bulk upload history.'))
    } finally {
      setBulkHistoryLoading(false)
    }
  }

  function handleDownloadHistoryBatchExcel(batch: BulkUploadHistoryBatch) {
    if (!batch.rows || batch.rows.length === 0) {
      showMessage('warning', 'This batch has no row details to export.')
      return
    }
    const portalUrl = `${typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'}/login`
    const exportRows = batch.rows.map(r => ({
      'Slot Code': r.internCode,
      'Login Email': r.loginEmail,
      'Temporary Password': r.temporaryPassword || r.passwordStatus || 'Not stored (use Reset Password)',
      'Trainee Role': formatRoleLabel(r),
      'Team Leader': r.teamLeaderName || '',
      'Team': r.teamName || '',
      'Trainee Name': r.internName,
      'Personal Email': r.internEmail,
      'Mobile Number': r.internMobile || '',
      'College / University': r.college || '',
      'Department': r.department || '',
      'Status': r.status || 'ALLOCATED',
      'Allocated Date': r.allocatedAt ? new Date(r.allocatedAt).toLocaleDateString() : new Date(batch.allocatedAt).toLocaleDateString(),
      'Expires Date': r.expiresAt ? new Date(r.expiresAt).toLocaleDateString() : (batch.expiresAt ? new Date(batch.expiresAt).toLocaleDateString() : ''),
      'Login Portal': portalUrl,
      'Password Note': 'Temporary password shown while first login is pending; automatically masked once trainee updates password or slot is reclaimed.',
    }))

    const ws = XLSX.utils.json_to_sheet(exportRows)
    ws['!cols'] = [
      { wch: 12 }, { wch: 28 }, { wch: 24 }, { wch: 18 }, { wch: 22 }, { wch: 22 },
      { wch: 24 }, { wch: 30 }, { wch: 16 }, { wch: 26 }, { wch: 20 },
      { wch: 14 }, { wch: 15 }, { wch: 15 }, { wch: 32 }, { wch: 52 },
    ]
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Batch Trainees')
    const baseName = (batch.fileName || `Bulk_Batch_${batch.slotRange}`)
      .replace(/\.(xlsx|xls|csv)$/i, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
    const dateTag = new Date(batch.allocatedAt).toISOString().split('T')[0]
    XLSX.writeFile(wb, `${baseName}_${dateTag}.xlsx`)
  }

  function handleDownloadCredentialsExcel() {
    if (!bulkAllocated || bulkAllocated.length === 0) return

    const exportRows = bulkAllocated.map(c => ({
      'Slot Code': c.internCode,
      'Trainee Role': formatRoleLabel(c),
      'Team Leader': c.teamLeaderName || '',
      'Initial Login Email': c.loginEmail || c.systemEmail,
      'Temporary Password': c.temporaryPassword,
      'Trainee Name': c.internName,
      'Personal Email': c.internEmail,
      'Mobile Number': c.internMobile || '',
      'College / University': c.college || '',
      'Valid Starts': new Date(c.allocatedAt).toLocaleDateString(),
      'Valid Expires': new Date(c.expiresAt).toLocaleDateString(),
      'Email Delivery': c.emailDelivery?.sent ? (c.emailDelivery.mock ? 'Logged in Mock Mode' : 'Dispatched to Personal Email') : 'Not Dispatched',
      'Login Portal': `${typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'}/login`,
      'Instructions': 'Login with Initial Login Email & Temp Password -> Reset Password -> Subsequent logins continue using the same Login Email.',
    }))

    const worksheet = XLSX.utils.json_to_sheet(exportRows)
    worksheet['!cols'] = [
      { wch: 14 },
      { wch: 18 },
      { wch: 22 },
      { wch: 32 },
      { wch: 18 },
      { wch: 22 },
      { wch: 30 },
      { wch: 16 },
      { wch: 24 },
      { wch: 15 },
      { wch: 15 },
      { wch: 28 },
      { wch: 32 },
      { wch: 45 },
    ]

    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Credentials')
    const today = new Date().toISOString().split('T')[0]
    XLSX.writeFile(workbook, `Adyapan_Trainee_Credentials_${today}.xlsx`)
  }

  function handleCopyAllBulkCredentials() {
    if (!bulkAllocated || bulkAllocated.length === 0) return

    const text = bulkAllocated.map((c, i) =>
      `[${i + 1}] Slot: ${c.internCode}
Name: ${c.internName}
Generated Login Email: ${c.loginEmail || c.systemEmail}
Temporary Password: ${c.temporaryPassword}
Personal Email: ${c.internEmail}
Valid Until: ${new Date(c.expiresAt).toLocaleDateString()}
Portal: ${typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'}/login
Note: Change password on first login; subsequent sign-ins continue using your Login Email (${c.loginEmail || c.systemEmail}).
----------------------------------------`
    ).join('\n')

    handleCopy(text, 'bulkAll')
  }

  const reloadNotifiedRef = useRef(false)

  // Load Data
  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [sumRes, credRes] = await Promise.allSettled([
        fetchInternPoolSummary(),
        fetchInternPoolCredentials({ status: statusFilter, search: searchQuery }),
      ])

      const errors: string[] = []
      if (sumRes.status === 'fulfilled' && sumRes.value?.success && sumRes.value.summary) {
        setSummary(sumRes.value.summary)
      } else if (sumRes.status === 'rejected') {
        errors.push(sanitizeErrorMessage(sumRes.reason, 'Failed to load summary'))
      }

      if (credRes.status === 'fulfilled' && credRes.value?.success && Array.isArray(credRes.value.credentials)) {
        setCredentials(credRes.value.credentials)
      } else if (credRes.status === 'rejected') {
        errors.push(sanitizeErrorMessage(credRes.reason, 'Failed to load trainees'))
      }

      if (errors.length > 0) {
        setFeedbackMessage({ type: 'error', text: errors[0] })
      } else if (isReloaded && !reloadNotifiedRef.current) {
        reloadNotifiedRef.current = true
        toast.success('Trainees view refreshed')
      }
    } catch (err: any) {
      setFeedbackMessage({ type: 'error', text: err.message || 'Failed to load trainees data' })
    } finally {
      setLoading(false)
    }
  }, [statusFilter, searchQuery, isReloaded])

  // Load Team Leaders for allocation dropdown
  useEffect(() => {
    async function fetchTLs() {
      try {
        const res = await authFetch('/admin/team-leaders')
        const data = await res.json().catch(() => ({}))
        if (data.teamLeaders && Array.isArray(data.teamLeaders)) {
          setTeamLeaders(data.teamLeaders)
        }
      } catch {
        // non-blocking
      }
    }
    fetchTLs()
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  function showMessage(type: 'success' | 'error' | 'warning' | 'info', text: string) {
    const clean = sanitizeErrorMessage(text, text)
    if (type === 'success') toast.success(clean)
    else if (type === 'error') toast.error(clean)
    else if (type === 'warning') toast.warning(clean)
    else toast.info(clean)
    if (type === 'success' || type === 'error') {
      setFeedbackMessage({ type, text: clean })
      setTimeout(() => setFeedbackMessage(null), 6000)
    }
  }

  function handleCopy(text: string, key: string) {
    navigator.clipboard.writeText(text)
    setCopiedKey(key)
    setTimeout(() => setCopiedKey(null), 2500)
  }

  // Pool Initialization
  async function handleInitialize() {
    if (!confirm('Initialize or sync the 50 reusable Trainee Credential slots (INT-001 through INT-050)? This operation is safe and idempotent.')) {
      return
    }
    setActionLoading(true)
    try {
      const res = await initializeInternPool()
      showMessage('success', res.message || `Successfully initialized ${res.total} credential slots.`)
      await loadData()
    } catch (err: any) {
      showMessage('error', err.message || 'Failed to initialize pool')
    } finally {
      setActionLoading(false)
    }
  }

  // Filtered credentials by status tab and search query
  const filteredCredentials = useMemo(() => {
    return credentials.filter(slot => {
      const st = slot.computedStatus || (slot as any).poolStatus || 'AVAILABLE'
      // Match status tab
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'ACTIVE' && st !== 'ACTIVE') return false
        if (statusFilter === 'EXPIRING_SOON' && st !== 'EXPIRING_SOON') return false
        if (statusFilter === 'AVAILABLE' && st !== 'AVAILABLE') return false
        if (statusFilter === 'EXPIRED' && st !== 'EXPIRED') return false
        if (statusFilter === 'REVOKED' && st !== 'REVOKED') return false
      }
      // Match search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim()
        const code = (slot.internCode || '').toLowerCase()
        const name = (slot.currentAssignment?.internName || '').toLowerCase()
        const college = (slot.currentAssignment?.college || (slot.currentAssignment as any)?.collegeName || '').toLowerCase()
        const email = (slot.currentAssignment?.internEmail || slot.email || '').toLowerCase()
        if (!code.includes(q) && !name.includes(q) && !college.includes(q) && !email.includes(q)) {
          return false
        }
      }
      return true
    })
  }, [credentials, statusFilter, searchQuery])

  // Visible slots in the current view
  const visibleSlots = useMemo(() => {
    return filteredCredentials.map(s => s.internCode)
  }, [filteredCredentials])

  // Group current credentials by status
  const slotsByStatus = useMemo(() => {
    const revoked: string[] = []
    const active: string[] = []
    const available: string[] = []
    const other: string[] = []
    for (const s of credentials) {
      const st = s.computedStatus || (s as any).poolStatus || 'AVAILABLE'
      if (st === 'REVOKED') revoked.push(s.internCode)
      else if (st === 'ACTIVE' || st === 'EXPIRING_SOON') active.push(s.internCode)
      else if (st === 'AVAILABLE') available.push(s.internCode)
      else other.push(s.internCode)
    }
    return { revoked, active, available, other }
  }, [credentials])

  // Selected slots breakdown
  const selectedBreakdown = useMemo(() => {
    const selectedSet = new Set(selectedCodes)
    const selectedRevoked = slotsByStatus.revoked.filter(c => selectedSet.has(c))
    const selectedActive = slotsByStatus.active.filter(c => selectedSet.has(c))
    const selectedAvailable = slotsByStatus.available.filter(c => selectedSet.has(c))
    return {
      revoked: selectedRevoked,
      active: selectedActive,
      available: selectedAvailable,
      total: selectedCodes.length,
    }
  }, [selectedCodes, slotsByStatus])

  // Master Checkbox State for current view
  const isAllVisibleSelected = visibleSlots.length > 0 && visibleSlots.every(code => selectedCodes.includes(code))
  const isSomeVisibleSelected = visibleSlots.some(code => selectedCodes.includes(code)) && !isAllVisibleSelected

  // Ref to control indeterminate checkbox state
  const masterCheckboxRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (masterCheckboxRef.current) {
      masterCheckboxRef.current.indeterminate = isSomeVisibleSelected
    }
  }, [isSomeVisibleSelected])

  function toggleSelectAll() {
    if (isAllVisibleSelected) {
      // Deselect all slots in current view
      setSelectedCodes(prev => prev.filter(c => !visibleSlots.includes(c)))
    } else {
      // Select all slots in current view
      setSelectedCodes(prev => Array.from(new Set([...prev, ...visibleSlots])))
    }
  }

  function toggleSelectSlot(code: string) {
    setSelectedCodes(prev =>
      prev.includes(code) ? prev.filter(c => c !== code) : [...prev, code]
    )
  }

  // Submit Bulk Delete Revoked (Choice A: Clear revoked intern assignments and reset slots to Available)
  async function submitBulkDeleteRevoked() {
    const targetCodes = selectedBreakdown.revoked.length > 0 ? selectedBreakdown.revoked : selectedCodes
    if (targetCodes.length === 0) return
    setActionLoading(true)
    try {
      const res = await bulkReclaimInternCredentials({
        internCodes: targetCodes,
        reason: 'Revoked trainee cleared and slot returned to available pool',
      })
      setBulkDeleteRevokedModalOpen(false)
      setSelectedCodes([])
      showMessage('success', `Deleted ${res.count} revoked trainee(s) and returned slot(s) to Available.`)
      await loadData()
    } catch (err: any) {
      showMessage('error', err.message || 'Failed to delete revoked slots')
    } finally {
      setActionLoading(false)
    }
  }

  // Submit Bulk Revoke
  async function submitBulkRevoke() {
    if (selectedCodes.length === 0) return
    setActionLoading(true)
    try {
      const res = await bulkRevokeInternAssignments({
        internCodes: selectedCodes,
        reason: bulkRevokeReason || 'Bulk revoked by administrator',
      })
      setBulkRevokeModalOpen(false)
      setSelectedCodes([])
      setBulkRevokeReason('')
      showMessage('success', res.message || `Revoked ${res.count} trainees.`)
      await loadData()
    } catch (err: any) {
      showMessage('error', err.message || 'Failed to bulk revoke trainees')
    } finally {
      setActionLoading(false)
    }
  }

  // Submit Bulk Reclaim
  async function submitBulkReclaim() {
    if (selectedCodes.length === 0) return
    setActionLoading(true)
    try {
      const res = await bulkReclaimInternCredentials({
        internCodes: selectedCodes,
      })
      setBulkReclaimModalOpen(false)
      setSelectedCodes([])
      showMessage('success', res.message || `Reclaimed ${res.count} slots for reuse.`)
      await loadData()
    } catch (err: any) {
      showMessage('error', err.message || 'Failed to bulk reclaim slots')
    } finally {
      setActionLoading(false)
    }
  }

  // Open Allocate Modal
  function openAllocate(slotCode?: string) {
    const targetCode = slotCode || credentials.find(c => (c.computedStatus || (c as any).poolStatus || 'AVAILABLE') === 'AVAILABLE')?.internCode || 'INT-001'
    const defaultRole: 'SALES' | 'LEAD_GEN' = 'SALES'
    const matchingTLs = getTeamLeadersForRole(defaultRole)
    setSelectedSlotForAllocation(targetCode)
    setAllocErrors({})
    setAllocForm({
      internCode: targetCode,
      internName: '',
      internEmail: '',
      internPhone: '',
      college: '',
      department: '',
      internRole: defaultRole,
      teamLeaderId: matchingTLs[0]?.id || teamLeaders[0]?.id || '',
      notes: '',
    })
    setAllocateOpen(true)
  }

  // Submit Allocation
  async function submitAllocation(e: React.FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    const nameErr = validateRequired(allocForm.internName, 'Trainee full name')
    if (nameErr) errs.internName = nameErr
    const emailErr = validateEmail(allocForm.internEmail)
    if (emailErr) errs.internEmail = emailErr
    if (allocForm.internPhone && allocForm.internPhone.trim()) {
      const phoneErr = validateMobile(allocForm.internPhone, { required: false, label: 'Mobile number' })
      if (phoneErr) errs.internPhone = phoneErr
    }
    const collegeErr = validateRequired(allocForm.college, 'College / University')
    if (collegeErr) errs.college = collegeErr
    if (!allocForm.teamLeaderId) errs.teamLeaderId = 'Please select a Team Leader.'

    if (hasFieldErrors(errs)) {
      setAllocErrors(errs)
      focusFirstInvalidField(errs, allocFormRef.current)
      toast.warning('Please fix the highlighted fields before allocating.', 'Validation Required')
      return
    }
    setAllocErrors({})
    setActionLoading(true)
    try {
      const res = await allocateInternCredential({
        ...allocForm,
        internPhone: allocForm.internPhone ? normalizeMobile10(allocForm.internPhone) : '',
      })
      setAllocateOpen(false)
      setAllocationResult(res.credential)
      showMessage('success', `Assigned ${allocForm.internCode} to ${allocForm.internName} for 17 days!`)
      await loadData()
    } catch (err: any) {
      const clean = sanitizeErrorMessage(err, 'Failed to allocate credential.')
      const mapped = extractFieldErrors(err)
      if (hasFieldErrors(mapped)) {
        setAllocErrors(mapped)
        focusFirstInvalidField(mapped, allocFormRef.current)
      }
      showMessage('error', clean)
    } finally {
      setActionLoading(false)
    }
  }

  // Submit Reclaim
  async function submitReclaim() {
    setActionLoading(true)
    try {
      const res = await reclaimInternCredential(reclaimModal.credentialId, reclaimModal.reason)
      setReclaimModal({ open: false, credentialId: '', internCode: '', reason: '' })
      showMessage('success', res.message || `Slot ${res.internCode} reclaimed and ready for reuse.`)
      await loadData()
    } catch (err: any) {
      showMessage('error', err.message || 'Failed to reclaim credential')
    } finally {
      setActionLoading(false)
    }
  }

  // Submit Revoke
  async function submitRevoke() {
    setActionLoading(true)
    try {
      const res = await revokeInternAssignment(revokeModal.assignmentId, revokeModal.reason)
      setRevokeModal({ open: false, assignmentId: '', internCode: '', internName: '', reason: '' })
      showMessage('success', res.message || 'Trainee access revoked successfully.')
      await loadData()
    } catch (err: any) {
      showMessage('error', err.message || 'Failed to revoke assignment')
    } finally {
      setActionLoading(false)
    }
  }

  // Submit Extend
  async function submitExtend() {
    setActionLoading(true)
    try {
      const res = await extendInternAssignment(extendModal.assignmentId, extendModal.days, extendModal.reason)
      setExtendModal({ open: false, assignmentId: '', internCode: '', internName: '', days: 7, reason: '' })
      const expDate = (res as any)?.newExpiresAt || (res as any)?.expiresAt
      const codeName = (res as any)?.assignmentCode || extendModal.internCode
      showMessage('success', `Extended ${codeName} validity to ${expDate ? new Date(expDate).toLocaleDateString() : 'new date'}.`)
      await loadData()
    } catch (err: any) {
      showMessage('error', err.message || 'Failed to extend assignment')
    } finally {
      setActionLoading(false)
    }
  }

  // Convert Intern to Employee Handlers
  function openConvertModal(slot: InternCredentialSlot) {
    const assignment = slot.currentAssignment || (slot as any).activeAssignment || (slot as any).latestAssignment
    if (!assignment) {
      showMessage('error', 'No trainee assignment found on this slot.')
      return
    }

    const internName = assignment.internName || ''
    const personalEmail = assignment.internEmail || ''
    const phone = assignment.internPhone || (assignment as any).internMobile || ''
    const today = new Date().toISOString().split('T')[0]
    const autoEmpId = `ADY-EMP-${Math.floor(1000 + Math.random() * 9000)}`

    // Generate suggested work email e.g. name@adyapan.com or personal email
    const cleanName = internName.toLowerCase().replace(/[^a-z0-9]/g, '')
    const suggestedEmail = cleanName ? `${cleanName}@adyapan.com` : personalEmail

    const slotIsLeadGen = Boolean(
      slot.isLeadGen ||
      slot.internRole === 'LEAD_GEN' ||
      assignment.isLeadGen ||
      assignment.internRole === 'LEAD_GEN' ||
      isLeadGenAccount({
        designation: slot.designation,
        specialization: slot.specialization,
        teamName: assignment.team?.name || (assignment as any)?.teamName,
      }),
    )

    setConvertMobileError('')
    setConvertErrors({})
    setConvertModal({
      open: true,
      assignmentId: assignment.id,
      credentialId: slot.id,
      internCode: slot.internCode,
      internName: internName,
      internEmail: personalEmail,
      internPhone: phone,
      college: assignment.college || (assignment as any).collegeName || '',
      department: assignment.department || '',
      teamLeaderId: assignment.teamLeaderId || (assignment.teamLeader?.id || ''),
      teamId: assignment.teamId || '',
      teamName: assignment.team?.name || (assignment as any).teamName || '',
      // Form fields prefilled based on intern's CRM track
      name: internName,
      email: suggestedEmail,
      mobile: phone,
      role: slotIsLeadGen ? 'LEAD_GEN_EMPLOYEE' : 'SALES_MEMBER',
      designation: slotIsLeadGen ? 'Lead Gen Specialist' : 'Inside Sales Specialist',
      empDepartment: slotIsLeadGen ? 'Lead Generation' : (assignment.department || 'Sales'),
      employeeId: autoEmpId,
      baseSalary: '25000',
      employmentType: 'FULL_TIME',
      joiningDate: today,
      transferLeads: true,
    })
  }

  async function submitConvertModal() {
    const errs: Record<string, string> = {}
    const nameErr = validateRequired(convertModal.name, 'Full employee name')
    if (nameErr) errs.name = nameErr
    const emailErr = validateEmail(convertModal.email)
    if (emailErr) errs.email = emailErr
    const mobileErr = validateMobile(convertModal.mobile, { label: 'Contact Mobile Number' })
    if (mobileErr) errs.mobile = mobileErr
    const empIdErr = validateRequired(convertModal.employeeId, 'Employee ID')
    if (empIdErr) errs.employeeId = empIdErr
    const salaryErr = validateNumber(convertModal.baseSalary, { label: 'Monthly Base Salary', min: 0 })
    if (salaryErr) errs.baseSalary = salaryErr

    if (hasFieldErrors(errs)) {
      setConvertErrors(errs)
      setConvertMobileError(errs.mobile || '')
      focusFirstInvalidField(errs, convertFormRef.current)
      toast.warning('Please correct the highlighted fields before confirming conversion.', 'Validation Required')
      return
    }

    const cleanedMobile = normalizeMobile10(convertModal.mobile)
    setConvertMobileError('')
    setConvertErrors({})
    setActionLoading(true)
    try {
      const res = await convertInternToEmployee(convertModal.assignmentId, {
        employeeData: {
          name: convertModal.name.trim(),
          email: convertModal.email.trim().toLowerCase(),
          mobile: cleanedMobile,
          role: convertModal.role,
          designation: convertModal.designation.trim(),
          department: convertModal.empDepartment.trim(),
          employeeId: convertModal.employeeId.trim(),
          baseSalary: convertModal.baseSalary ? Number(convertModal.baseSalary) : 0,
          employmentType: convertModal.employmentType,
          joiningDate: convertModal.joiningDate,
          teamId: convertModal.teamId || undefined,
        },
        transferLeads: convertModal.transferLeads,
      })

      setConvertModal(prev => ({ ...prev, open: false }))
      setConversionResult({
        open: true,
        employee: res.employee,
        releasedSlot: res.releasedSlot,
      })
      showMessage('success', `Successfully converted ${res.employee.name} into full-time Employee (${res.employee.employeeId})! Slot ${res.releasedSlot.internCode} is now Available.`)
      await loadData()
    } catch (err: any) {
      const clean = sanitizeErrorMessage(err, 'Failed to convert trainee to employee.')
      const mapped = extractFieldErrors(err)
      if (hasFieldErrors(mapped)) {
        setConvertErrors(mapped)
        if (mapped.mobile) setConvertMobileError(mapped.mobile)
        focusFirstInvalidField(mapped, convertFormRef.current)
      }
      showMessage('error', clean)
    } finally {
      setActionLoading(false)
    }
  }

  // Create Additional Intern Slots Handler
  async function submitCreateSlots() {
    if (!createSlotsModal.count || createSlotsModal.count < 1) {
      showMessage('error', 'Please specify at least 1 slot to create.')
      return
    }
    setCreateSlotsModal(prev => ({ ...prev, loading: true }))
    try {
      const res = await createAdditionalInternSlots(createSlotsModal.count)
      setCreateSlotsModal({ open: false, count: 10, loading: false })
      showMessage('success', res.message || `Created ${res.createdCount} new slots (${res.startCode} to ${res.endCode})! Total pool capacity: ${res.newTotalCapacity}`)
      await loadData()
    } catch (err: any) {
      showMessage('error', err.message || 'Failed to create trainee slots')
      setCreateSlotsModal(prev => ({ ...prev, loading: false }))
    }
  }

  // Handle Reset Password
  async function handleResetPassword(credentialId: string, internCode: string) {
    if (!confirm(`Generate a new temporary password for ${internCode}? The trainee will be required to change it on their next login.`)) {
      return
    }
    setActionLoading(true)
    try {
      const res = await resetInternPassword(credentialId)
      setResetResult({
        internCode: res.internCode,
        temporaryPassword: res.temporaryPassword,
      })
      showMessage('success', `Temporary password reset for ${internCode}.`)
      await loadData()
    } catch (err: any) {
      showMessage('error', err.message || 'Failed to reset password')
    } finally {
      setActionLoading(false)
    }
  }

  // View History
  async function openHistory(credentialId: string, internCode: string) {
    setHistoryModal({ open: true, internCode, loading: true, assignments: [] })
    try {
      const res = await fetchInternAssignmentHistory(credentialId)
      setHistoryModal({ open: true, internCode, loading: false, assignments: res.assignments || [] })
    } catch (err: any) {
      setHistoryModal(prev => ({ ...prev, loading: false }))
      showMessage('error', err.message || 'Failed to load assignment history')
    }
  }

  const availableSlotsList = useMemo(() => {
    return credentials.filter(c => (c.computedStatus || (c as any).poolStatus || 'AVAILABLE') === 'AVAILABLE')
  }, [credentials])

  const statusBadge = (status: string, days?: number | null) => {
    switch (status) {
      case 'AVAILABLE':
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800"><CheckCircle2 className="w-3 h-3" /> Available</span>
      case 'ACTIVE':
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-200 dark:border-blue-800"><UserCheck className="w-3 h-3" /> Active</span>
      case 'EXPIRING_SOON':
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 border border-amber-200 dark:border-amber-800 animate-pulse"><Clock className="w-3 h-3" /> Expiring Soon</span>
      case 'EXPIRED':
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 border border-gray-200 dark:border-gray-700"><Clock className="w-3 h-3" /> Expired</span>
      case 'REVOKED':
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-400 border border-red-200 dark:border-red-800"><Ban className="w-3 h-3" /> Revoked</span>
      default:
        return <span className="text-xs text-gray-500">{status}</span>
    }
  }

  return (
    <div className="space-y-6 p-4 sm:p-6 max-w-7xl mx-auto">
      {/* Toast Feedback */}
      {feedbackMessage && (
        <div className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-xl text-sm font-medium border ${
          feedbackMessage.type === 'success'
            ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800'
            : 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950 dark:text-red-300 dark:border-red-800'
        }`}>
          {feedbackMessage.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertCircle className="w-4 h-4 text-red-600" />}
          <span>{feedbackMessage.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-gray-200 dark:border-gray-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400">
              <UserCheck className="w-6 h-6" />
            </span>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
                Trainees
              </h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {summary.totalCredentials || 50} Reusable trainee credentials (INT-001 – {summary.maxInternCode || `INT-${String(summary.totalCredentials || 50).padStart(3, '0')}`}) with 17-day isolated validity windows.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={onReloadComponent}
            disabled={loading}
            title="Refresh and reload the Trainees view"
            className="rounded-xl border-gray-200 dark:border-gray-800"
          >
            <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={openBulkHistoryModal}
            title="View and download the last 5 bulk Excel upload batches"
            className="rounded-xl border-indigo-200 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-800 dark:text-indigo-400 dark:hover:bg-indigo-950/40"
          >
            <History className="w-4 h-4 mr-1.5" />
            Upload History (5)
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleInitialize}
            disabled={actionLoading}
            className="rounded-xl border-orange-200 text-orange-700 hover:bg-orange-50 dark:border-orange-800 dark:text-orange-400 dark:hover:bg-orange-950/50"
          >
            <Sparkles className="w-4 h-4 mr-1.5" />
            Initialize 50 Slots
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setCreateSlotsModal({ open: true, count: 10, loading: false })}
            disabled={actionLoading}
            className="rounded-xl border-purple-300 text-purple-700 hover:bg-purple-50 dark:border-purple-800 dark:text-purple-400 dark:hover:bg-purple-950/40"
          >
            <Layers className="w-4 h-4 mr-1.5 text-purple-600 dark:text-purple-400" />
            + Add Trainee Slots
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setBulkStep('upload')
              setBulkFileName('')
              setBulkValidation(null)
              setBulkAllocated(null)
              setBulkInputRows([])
              setBulkHeaderHints([])
              setBulkModalOpen(true)
            }}
            disabled={availableSlotsList.length === 0}
            className="rounded-xl border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
          >
            <FileSpreadsheet className="w-4 h-4 mr-1.5" />
            Bulk Upload (Excel)
          </Button>

          <Button
            size="sm"
            onClick={() => openAllocate()}
            disabled={availableSlotsList.length === 0}
            className="rounded-xl bg-orange-500 hover:bg-orange-600 text-white shadow-md shadow-orange-500/20"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Allocate Credential
          </Button>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 shadow-sm">
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Total Slots</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{summary.totalCredentials}</p>
          <p className="text-[11px] text-gray-400 mt-0.5">Fixed capacity</p>
        </div>

        <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/60 shadow-sm">
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">Available</p>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{summary.available}</p>
          <p className="text-[11px] text-emerald-600/80 mt-0.5">Ready for assign</p>
        </div>

        <div className="p-4 rounded-2xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-800/60 shadow-sm">
          <p className="text-xs font-medium text-blue-700 dark:text-blue-400 uppercase tracking-wider">Active Trainees</p>
          <p className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">{summary.active}</p>
          <p className="text-[11px] text-blue-600/80 mt-0.5">Currently working</p>
        </div>

        <div className="p-4 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/60 shadow-sm">
          <p className="text-xs font-medium text-amber-700 dark:text-amber-400 uppercase tracking-wider">Expiring Soon</p>
          <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">{summary.expiringSoon}</p>
          <p className="text-[11px] text-amber-600/80 mt-0.5">≤ 3 days left</p>
        </div>

        <div className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 shadow-sm">
          <p className="text-xs font-medium text-gray-600 dark:text-gray-400 uppercase tracking-wider">Expired</p>
          <p className="text-2xl font-bold text-gray-700 dark:text-gray-300 mt-1">{summary.expired}</p>
          <p className="text-[11px] text-gray-400 mt-0.5">Needs reclaim</p>
        </div>

        <div className="p-4 rounded-2xl bg-red-50/50 dark:bg-red-950/20 border border-red-200/60 dark:border-red-800/60 shadow-sm">
          <p className="text-xs font-medium text-red-700 dark:text-red-400 uppercase tracking-wider">Revoked</p>
          <p className="text-2xl font-bold text-red-600 dark:text-red-400 mt-1">{summary.revoked}</p>
          <p className="text-[11px] text-red-600/80 mt-0.5">Terminated early</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-white dark:bg-gray-900 p-3 sm:p-4 rounded-2xl border border-gray-200 dark:border-gray-800">
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto scrollbar-hide py-1">
          {[
            { id: 'ALL', label: 'All Slots', count: summary.totalCredentials },
            { id: 'AVAILABLE', label: 'Available', count: summary.available },
            { id: 'ACTIVE', label: 'Active', count: summary.active },
            { id: 'EXPIRING_SOON', label: 'Expiring Soon', count: summary.expiringSoon },
            { id: 'EXPIRED', label: 'Expired', count: summary.expired },
            { id: 'REVOKED', label: 'Revoked', count: summary.revoked },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all ${
                statusFilter === tab.id
                  ? 'bg-orange-500 text-white shadow-sm shadow-orange-500/20'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
              }`}
            >
              {tab.label} ({tab.count})
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search code, name, college..."
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 focus:outline-none focus:ring-2 focus:ring-orange-500 text-gray-900 dark:text-white"
          />
        </div>
      </div>

      {/* Floating Bulk Action Bar */}
      {selectedCodes.length > 0 && (
        <div className="sticky top-4 z-20 mb-4 p-3.5 bg-gray-900 text-white dark:bg-gray-800 rounded-2xl shadow-xl flex items-center justify-between border border-gray-700 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center gap-3">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-500 font-bold text-xs text-white">
              {selectedCodes.length}
            </span>
            <div>
              <p className="text-xs font-semibold text-white">
                {selectedCodes.length} trainee slot{selectedCodes.length > 1 ? 's' : ''} selected
                {selectedBreakdown.revoked.length > 0 && (
                  <span className="ml-1.5 text-red-400 font-normal">({selectedBreakdown.revoked.length} revoked)</span>
                )}
                {selectedBreakdown.active.length > 0 && (
                  <span className="ml-1.5 text-blue-400 font-normal">({selectedBreakdown.active.length} active)</span>
                )}
              </p>
              <p className="text-[10px] text-gray-400 truncate max-w-xs sm:max-w-md">
                {selectedCodes.join(', ')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSelectedCodes([])}
              className="h-8 text-xs text-gray-400 hover:text-white"
            >
              Clear
            </Button>

            {/* Delete Revoked (Choice A) */}
            {(selectedBreakdown.revoked.length > 0 || statusFilter === 'REVOKED') && (
              <Button
                size="sm"
                onClick={() => setBulkDeleteRevokedModalOpen(true)}
                className="h-8 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-sm"
              >
                <Trash2 className="w-3.5 h-3.5 mr-1" />
                Delete Revoked ({selectedBreakdown.revoked.length || selectedCodes.length})
              </Button>
            )}

            {/* Revoke Selected (if active slots are selected) */}
            {(selectedBreakdown.active.length > 0 || statusFilter === 'ACTIVE') && (
              <Button
                size="sm"
                onClick={() => setBulkRevokeModalOpen(true)}
                className="h-8 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-sm"
              >
                <Ban className="w-3.5 h-3.5 mr-1" />
                Revoke Selected ({selectedBreakdown.active.length || selectedCodes.length})
              </Button>
            )}

            <Button
              size="sm"
              onClick={() => setBulkReclaimModalOpen(true)}
              className="h-8 px-3 rounded-xl bg-gray-700 hover:bg-gray-600 text-white text-xs font-semibold border border-gray-600 shadow-sm"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1 text-orange-400" />
              Reclaim & Reset ({selectedCodes.length})
            </Button>
          </div>
        </div>
      )}

      {/* 50 Slots Table */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50/75 dark:bg-gray-800/50 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider border-b border-gray-200 dark:border-gray-800">
              <tr>
                <th className="w-10 px-3 py-3.5 text-center">
                  <input
                    ref={masterCheckboxRef}
                    type="checkbox"
                    checked={isAllVisibleSelected}
                    onChange={toggleSelectAll}
                    title={
                      statusFilter === 'REVOKED'
                        ? 'Select all revoked trainee slots'
                        : statusFilter === 'ACTIVE'
                        ? 'Select all active trainee slots'
                        : statusFilter === 'AVAILABLE'
                        ? 'Select all available trainee slots'
                        : 'Select all visible trainee slots'
                    }
                    className="w-4 h-4 rounded border-gray-300 text-orange-600 focus:ring-orange-500 cursor-pointer"
                  />
                </th>
                <th className="px-4 py-3.5">Slot ID</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Assigned Trainee</th>
                <th className="px-4 py-3.5">College & Dept</th>
                <th className="px-4 py-3.5">Assigned TL</th>
                <th className="px-4 py-3.5">17-Day Validity</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {loading && credentials.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-gray-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-orange-500" />
                    Loading trainee credentials...
                  </td>
                </tr>
              ) : filteredCredentials.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center">
                    {credentials.length === 0 ? (
                      <>
                        <p className="text-gray-500 dark:text-gray-400 font-medium">No credentials found.</p>
                        <p className="text-xs text-gray-400 mt-1">Click "Initialize 50 Slots" above to generate the pool.</p>
                        <Button
                          size="sm"
                          onClick={handleInitialize}
                          className="mt-3 bg-orange-500 hover:bg-orange-600 text-white rounded-xl"
                        >
                          <Sparkles className="w-4 h-4 mr-1.5" /> Initialize Pool Now
                        </Button>
                      </>
                    ) : (
                      <>
                        <p className="text-gray-500 dark:text-gray-400 font-medium">
                          No {statusFilter !== 'ALL' ? statusFilter.toLowerCase().replace('_', ' ') : ''} credentials found.
                        </p>
                        <p className="text-xs text-gray-400 mt-1">Try switching to "All Slots" or clearing your search.</p>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => { setStatusFilter('ALL'); setSearchQuery('') }}
                          className="mt-3 rounded-xl text-xs"
                        >
                          Show All Slots
                        </Button>
                      </>
                    )}
                  </td>
                </tr>
              ) : (
                filteredCredentials.map(slot => {
                  const isAvailable = (slot.computedStatus || (slot as any).poolStatus || 'AVAILABLE') === 'AVAILABLE'
                  const assignment = isAvailable ? null : slot.currentAssignment
                  const isActive = (slot.computedStatus || (slot as any).poolStatus) === 'ACTIVE' || (slot.computedStatus || (slot as any).poolStatus) === 'EXPIRING_SOON'

                  return (
                    <tr
                      key={slot.id}
                      className={`hover:bg-gray-50/80 dark:hover:bg-gray-800/40 transition-colors ${
                        selectedCodes.includes(slot.internCode) ? 'bg-orange-50/40 dark:bg-orange-950/20' : ''
                      }`}
                    >
                      {/* Selection Checkbox */}
                      <td className="w-10 px-3 py-3.5 text-center">
                        <input
                          type="checkbox"
                          checked={selectedCodes.includes(slot.internCode)}
                          onChange={() => toggleSelectSlot(slot.internCode)}
                          className="w-4 h-4 rounded border-gray-300 text-orange-600 focus:ring-orange-500 cursor-pointer"
                        />
                      </td>

                      {/* Slot Code & System Login ID */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-mono font-bold text-xs text-orange-600 dark:text-orange-400 select-all">
                            {slot.email || (slot as any).systemEmail || `intern${(slot.internCode || '').replace(/\D/g, '').padStart(3, '0')}@adyapan.com`}
                          </span>
                          <span className="text-[10px] text-gray-400 font-mono mt-0.5">
                            Slot: {slot.internCode}
                          </span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          {statusBadge(slot.computedStatus || (slot as any).poolStatus || 'AVAILABLE', slot.daysRemaining)}
                          {assignment && (
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                slot.isLeadGen || slot.internRole === 'LEAD_GEN'
                                  ? 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800'
                                  : 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800'
                              }`}
                            >
                              {formatRoleLabel(slot)}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Assigned Intern */}
                      <td className="px-4 py-3.5">
                        {assignment ? (
                          <div className="min-w-[180px]">
                            <p className="font-semibold text-gray-900 dark:text-white leading-tight">
                              {assignment.internName}
                            </p>
                            <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                              <Mail className="w-3 h-3 flex-shrink-0" />
                              <span className="truncate max-w-[160px]">{assignment.internEmail}</span>
                            </div>
                            {(assignment.internPhone || (assignment as any).internMobile) && (
                              <div className="flex items-center gap-1.5 text-[11px] text-gray-400 mt-0.5">
                                <Phone className="w-2.5 h-2.5 flex-shrink-0" />
                                <span>{assignment.internPhone || (assignment as any).internMobile}</span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400 italic">Unassigned slot</span>
                        )}
                      </td>

                      {/* College & Dept */}
                      <td className="px-4 py-3.5">
                        {assignment ? (
                          <div className="min-w-[150px]">
                            <div className="flex items-center gap-1 text-xs font-medium text-gray-800 dark:text-gray-200">
                              <GraduationCap className="w-3.5 h-3.5 text-orange-500 flex-shrink-0" />
                              <span className="truncate max-w-[150px]">{assignment.college || (assignment as any).collegeName || '—'}</span>
                            </div>
                            {assignment.department && (
                              <p className="text-[11px] text-gray-400 mt-0.5 truncate max-w-[150px]">
                                {assignment.department}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                      </td>

                      {/* Team Leader */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {(assignment?.teamLeader?.name || (assignment as any)?.teamLeaderName) ? (
                          <div>
                            <p className="text-xs font-medium text-gray-900 dark:text-white">
                              {assignment?.teamLeader?.name || (assignment as any)?.teamLeaderName}
                            </p>
                            {(assignment?.team?.name || (assignment as any)?.teamName) && (
                              <p className="text-[11px] text-gray-400">
                                {assignment?.team?.name || (assignment as any)?.teamName}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                      </td>

                      {/* Validity */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {assignment ? (
                          <div>
                            {isActive ? (
                              <div className="flex items-center gap-1.5">
                                <span className={`text-xs font-bold ${
                                  slot.computedStatus === 'EXPIRING_SOON' ? 'text-amber-600' : 'text-blue-600 dark:text-blue-400'
                                }`}>
                                  {slot.daysRemaining ?? 0}d {((slot.hoursRemaining ?? 0) % 24)}h left
                                </span>
                              </div>
                            ) : (
                              <span className="text-xs text-gray-400">
                                {assignment.status === 'EXPIRED' ? 'Expired' : assignment.status}
                              </span>
                            )}
                            <p className="text-[10px] text-gray-400 mt-0.5">
                              Exp: {new Date(assignment.expiresAt).toLocaleDateString()}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">17 days on assign</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3.5 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {isAvailable ? (
                            <Button
                              size="sm"
                              onClick={() => openAllocate(slot.internCode)}
                              className="h-8 px-3 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold"
                            >
                              <Plus className="w-3.5 h-3.5 mr-1" />
                              Allocate
                            </Button>
                          ) : (
                            <>
                              {/* Convert to Employee Button */}
                              {assignment && (
                                <Button
                                  size="sm"
                                  onClick={() => openConvertModal(slot)}
                                  title="Promote and convert this trainee into a permanent full-time employee"
                                  className="h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm flex items-center gap-1"
                                >
                                  <Award className="w-3.5 h-3.5 text-emerald-100" />
                                  <span>Convert</span>
                                </Button>
                              )}

                              {/* Reclaim / Delete Revoked Slot */}
                              {(slot.computedStatus || (slot as any).poolStatus) === 'REVOKED' ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setReclaimModal({
                                    open: true,
                                    credentialId: slot.id,
                                    internCode: slot.internCode,
                                    reason: 'Revoked trainee deleted and slot returned to available',
                                  })}
                                  title="Delete revoked trainee and release slot back to Available"
                                  className="h-8 px-2.5 rounded-lg border-red-200 dark:border-red-900/60 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                                >
                                  <Trash2 className="w-3.5 h-3.5 mr-1 text-red-500" />
                                  Delete Revoked
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setReclaimModal({
                                    open: true,
                                    credentialId: slot.id,
                                    internCode: slot.internCode,
                                    reason: '',
                                  })}
                                  title="Reclaim credential, rotate password, and release slot for new trainee"
                                  className="h-8 px-2.5 rounded-lg border-gray-200 dark:border-gray-700 text-xs text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                                >
                                  <RotateCcw className="w-3.5 h-3.5 mr-1 text-orange-500" />
                                  Reclaim
                                </Button>
                              )}

                              {/* Extend (if active) */}
                              {isActive && assignment && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setExtendModal({
                                    open: true,
                                    assignmentId: assignment.id,
                                    internCode: slot.internCode,
                                    internName: assignment.internName,
                                    currentExpiresAt: assignment.expiresAt,
                                    days: 7,
                                    reason: '',
                                  })}
                                  title="Extend validity beyond 17 days"
                                  className="h-8 px-2 rounded-lg border-blue-200 text-blue-600 hover:bg-blue-50 dark:border-blue-800 dark:hover:bg-blue-950/40 text-xs"
                                >
                                  +Days
                                </Button>
                              )}

                              {/* Revoke (if active) */}
                              {isActive && assignment && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setRevokeModal({
                                    open: true,
                                    assignmentId: assignment.id,
                                    internCode: slot.internCode,
                                    internName: assignment.internName,
                                    reason: '',
                                  })}
                                  title="Immediately revoke access"
                                  className="h-8 w-8 p-0 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg"
                                >
                                  <Ban className="w-3.5 h-3.5" />
                                </Button>
                              )}

                              {/* Reset Temporary Password */}
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleResetPassword(slot.id, slot.internCode)}
                                title="Reset Temporary Password"
                                className="h-8 w-8 p-0 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg"
                              >
                                <Key className="w-3.5 h-3.5" />
                              </Button>
                            </>
                          )}

                          {/* View History */}
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => openHistory(slot.id, slot.internCode)}
                            title="View Assignment History"
                            className="h-8 w-8 p-0 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg"
                          >
                            <History className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL 1: Allocate Credential */}
      <Modal
        open={allocateOpen}
        onClose={() => setAllocateOpen(false)}
        title={`Allocate Reusable Credential (${allocForm.internCode || 'INT-001'})`}
        size="md"
      >
        <form ref={allocFormRef} onSubmit={submitAllocation} noValidate className="space-y-4 p-5 sm:p-6">
          <div className="p-3 bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-800 rounded-xl text-xs text-orange-800 dark:text-orange-300">
            <p className="font-semibold flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" /> 17-Day Fixed Access Period
            </p>
            <p className="mt-1">
              Access starts immediately upon allocation. A secure temporary password will be generated. The trainee will use the standard Employee Portal login and must change their password on first sign-in.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Select Credential Slot *
              </label>
              <select
                value={allocForm.internCode}
                onChange={e => setAllocForm(prev => ({ ...prev, internCode: e.target.value }))}
                className="w-full text-xs font-mono font-bold p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              >
                {credentials
                  .filter(c => (c.computedStatus || (c as any).poolStatus || 'AVAILABLE') === 'AVAILABLE' || c.internCode === allocForm.internCode)
                  .map(c => (
                    <option key={c.id} value={c.internCode}>
                      {c.internCode} {((c.computedStatus || (c as any).poolStatus || 'AVAILABLE') === 'AVAILABLE') ? '(Available)' : ''}
                    </option>
                  ))}
              </select>
            </div>

            <div data-field="internRole">
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Trainee Role *
              </label>
              <select
                name="internRole"
                value={allocForm.internRole || 'SALES'}
                onChange={e => {
                  const nextRole = e.target.value === 'LEAD_GEN' ? 'LEAD_GEN' : 'SALES'
                  const roleTLs = getTeamLeadersForRole(nextRole)
                  setAllocForm(prev => ({
                    ...prev,
                    internRole: nextRole,
                    teamLeaderId: roleTLs[0]?.id || '',
                  }))
                  setAllocErrors(prev => ({ ...prev, teamLeaderId: '' }))
                }}
                className="w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-semibold"
              >
                <option value="SALES">Sales Trainee</option>
                <option value="LEAD_GEN">Lead Gen Trainee</option>
              </select>
            </div>

            <div data-field="teamLeaderId">
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Assign Team Leader *
              </label>
              <select
                name="teamLeaderId"
                aria-invalid={Boolean(allocErrors.teamLeaderId)}
                value={allocForm.teamLeaderId}
                onChange={e => {
                  setAllocForm(prev => ({ ...prev, teamLeaderId: e.target.value }))
                  setAllocErrors(prev => ({ ...prev, teamLeaderId: '' }))
                }}
                className={cn('w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white', inputErrorClass(Boolean(allocErrors.teamLeaderId)))}
              >
                <option value="">Select Team Leader</option>
                {getTeamLeadersForRole(allocForm.internRole || 'SALES').map(tl => (
                  <option key={tl.id} value={tl.id}>
                    {tl.name} ({tl.teamName || (allocForm.internRole === 'LEAD_GEN' ? 'Lead Generation' : 'Sales Team')})
                  </option>
                ))}
              </select>
              <FieldError message={allocErrors.teamLeaderId} />
            </div>
          </div>

          <div data-field="internName">
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Trainee Full Name *
            </label>
            <input
              name="internName"
              type="text"
              aria-invalid={Boolean(allocErrors.internName)}
              placeholder="e.g. Rahul Sharma"
              value={allocForm.internName}
              onChange={e => {
                setAllocForm(prev => ({ ...prev, internName: e.target.value }))
                setAllocErrors(prev => ({ ...prev, internName: '' }))
              }}
              className={cn('w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white', inputErrorClass(Boolean(allocErrors.internName)))}
            />
            <FieldError message={allocErrors.internName} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div data-field="internEmail">
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Personal Email *
              </label>
              <input
                name="internEmail"
                type="email"
                aria-invalid={Boolean(allocErrors.internEmail)}
                placeholder="rahul@gmail.com"
                value={allocForm.internEmail}
                onChange={e => {
                  setAllocForm(prev => ({ ...prev, internEmail: e.target.value }))
                  setAllocErrors(prev => ({ ...prev, internEmail: '' }))
                }}
                className={cn('w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white', inputErrorClass(Boolean(allocErrors.internEmail)))}
              />
              <FieldError message={allocErrors.internEmail} />
            </div>

            <div data-field="internPhone">
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Mobile Number
              </label>
              <input
                name="internPhone"
                type="tel"
                inputMode="numeric"
                aria-invalid={Boolean(allocErrors.internPhone)}
                placeholder="9876543210"
                value={allocForm.internPhone || ''}
                onChange={e => {
                  setAllocForm(prev => ({ ...prev, internPhone: e.target.value }))
                  setAllocErrors(prev => ({ ...prev, internPhone: '' }))
                }}
                className={cn('w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white', inputErrorClass(Boolean(allocErrors.internPhone)))}
              />
              <FieldError message={allocErrors.internPhone} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div data-field="college">
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                College / University *
              </label>
              <input
                name="college"
                type="text"
                aria-invalid={Boolean(allocErrors.college)}
                placeholder="e.g. IIT Delhi, Christ Univ"
                value={allocForm.college}
                onChange={e => {
                  setAllocForm(prev => ({ ...prev, college: e.target.value }))
                  setAllocErrors(prev => ({ ...prev, college: '' }))
                }}
                className={cn('w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white', inputErrorClass(Boolean(allocErrors.college)))}
              />
              <FieldError message={allocErrors.college} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Department / Stream
              </label>
              <input
                type="text"
                placeholder="e.g. B.Tech CSE, MBA Sales"
                value={allocForm.department || ''}
                onChange={e => setAllocForm(prev => ({ ...prev, department: e.target.value }))}
                className="w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Batch / Notes (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Winter 2026 Batch"
              value={allocForm.notes || ''}
              onChange={e => setAllocForm(prev => ({ ...prev, notes: e.target.value }))}
              className="w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-200 dark:border-gray-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAllocateOpen(false)}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={actionLoading}
              className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl shadow-md shadow-orange-500/20"
            >
              {actionLoading ? 'Allocating...' : 'Confirm Allocation (17 Days)'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL 2: Allocation Credentials Generated */}
      <Modal
        open={Boolean(allocationResult)}
        onClose={() => setAllocationResult(null)}
        title="Temporary Credentials Generated"
        size="md"
      >
        {allocationResult && (
          <div className="p-5 sm:p-6 space-y-4">
            <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-800 dark:text-emerald-300">
              <p className="font-semibold flex items-center gap-1.5 text-sm">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Allocation Successful!
              </p>
              <p className="mt-1">
                Share these temporary login credentials with <strong>{allocationResult.internName}</strong>. Valid for 17 days until <strong>{new Date(allocationResult.expiresAt).toLocaleDateString()}</strong>.
              </p>
            </div>

            <div className="space-y-3 bg-gray-50 dark:bg-gray-800/60 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
              <div>
                <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                  Generated Login Email (Initial Sign-In)
                </p>
                <div className="flex items-center justify-between mt-1 bg-white dark:bg-gray-900 p-2.5 rounded-lg border border-gray-200 dark:border-gray-700">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-gray-900 dark:text-white select-all">
                      {allocationResult.loginEmail || allocationResult.systemEmail}
                    </span>
                    <span className="font-mono text-[10px] text-orange-600 bg-orange-50 dark:bg-orange-950/40 px-1.5 py-0.5 rounded border border-orange-200 dark:border-orange-800">
                      {allocationResult.internCode}
                    </span>
                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                      allocationResult.isLeadGen || allocationResult.internRole === 'LEAD_GEN'
                        ? 'text-purple-700 bg-purple-50 border-purple-200 dark:text-purple-300 dark:bg-purple-950/40 dark:border-purple-800'
                        : 'text-sky-700 bg-sky-50 border-sky-200 dark:text-sky-300 dark:bg-sky-950/40 dark:border-sky-800'
                    }`}>
                      {formatRoleLabel(allocationResult)}
                    </span>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleCopy(allocationResult.loginEmail || allocationResult.systemEmail || '', 'email')}
                    className="h-7 px-2 text-xs"
                  >
                    {copiedKey === 'email' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </Button>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Temporary Password</p>
                <div className="flex items-center justify-between mt-1 bg-white dark:bg-gray-900 p-2.5 rounded-lg border border-gray-200 dark:border-gray-700">
                  <span className="font-mono text-sm font-bold text-orange-600 dark:text-orange-400 select-all">
                    {allocationResult.temporaryPassword}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleCopy(allocationResult.temporaryPassword, 'pass')}
                    className="h-7 px-2 text-xs"
                  >
                    {copiedKey === 'pass' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </Button>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Assigned Trainee Personal Email</p>
                <div className="flex items-center justify-between mt-1 bg-gray-50 dark:bg-gray-800/50 p-2 rounded-lg border border-gray-200 dark:border-gray-700">
                  <span className="text-xs text-gray-700 dark:text-gray-300">
                    {allocationResult.internName} ({allocationResult.internEmail})
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleCopy(allocationResult.internEmail || '', 'internEmail')}
                    className="h-7 px-2 text-xs"
                  >
                    {copiedKey === 'internEmail' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </Button>
                </div>
              </div>

              <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl text-[11px] text-amber-800 dark:text-amber-300 space-y-1">
                <p className="font-semibold text-amber-900 dark:text-amber-200">📌 Login & Password Change Workflow:</p>
                <p>1. <strong>Sign-in ID:</strong> Trainee logs in with <code>{allocationResult.loginEmail || allocationResult.systemEmail}</code> and the Temporary Password above.</p>
                <p>2. <strong>Password Reset:</strong> The system prompts them to set their permanent password on first sign-in.</p>
                <p>3. <strong>Login ID:</strong> Their login ID permanently remains <code>{allocationResult.loginEmail || allocationResult.systemEmail}</code> for all subsequent sign-ins.</p>
              </div>

              {/* Email Delivery Status */}
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  Welcome credentials email dispatched to <strong>{allocationResult.internEmail}</strong>
                  {(allocationResult as any).emailDelivery?.mock && ' (Logged in Mock Mode)'}.
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                size="sm"
                onClick={() => {
                  const clip = `Adyapan CRM — Trainee Login Credentials:
Generated Login Email: ${allocationResult.loginEmail || allocationResult.systemEmail}
Slot Code: ${allocationResult.internCode}
Temporary Password: ${allocationResult.temporaryPassword}
Assigned Trainee: ${allocationResult.internName} (${allocationResult.internEmail})
Login Portal: ${typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'}/login
Valid for: 17 Days (Expires: ${new Date(allocationResult.expiresAt).toLocaleDateString()})

Important Instructions:
1. Go to the login portal and sign in using the Login ID ({allocationResult.loginEmail || allocationResult.systemEmail}) and Temporary Password.
2. You will be required to set your own permanent password immediately upon first sign-in.
3. Your login ID remains {allocationResult.loginEmail || allocationResult.systemEmail} for all subsequent sign-ins.`
                  handleCopy(clip, 'all')
                }}
                className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl"
              >
                {copiedKey === 'all' ? <Check className="w-4 h-4 mr-1.5" /> : <Copy className="w-4 h-4 mr-1.5" />}
                Copy Full Details
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setAllocationResult(null)}
                className="rounded-xl"
              >
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL 3: Reset Password Result */}
      <Modal
        open={Boolean(resetResult)}
        onClose={() => setResetResult(null)}
        title="Temporary Password Reset"
        size="sm"
      >
        {resetResult && (
          <div className="p-5 space-y-4">
            <p className="text-xs text-gray-600 dark:text-gray-400">
              New temporary password for <strong>{resetResult.internCode}</strong>:
            </p>

            <div className="flex items-center justify-between p-3 rounded-xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-800">
              <span className="font-mono font-bold text-sm text-orange-600 dark:text-orange-400 select-all">
                {resetResult.temporaryPassword}
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => handleCopy(resetResult.temporaryPassword, 'resetPass')}
                className="h-8 px-2"
              >
                {copiedKey === 'resetPass' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              </Button>
            </div>

            <p className="text-[11px] text-gray-400">
              The trainee will be prompted to change this password on their next sign-in.
            </p>

            <div className="flex justify-end pt-2">
              <Button
                size="sm"
                onClick={() => setResetResult(null)}
                className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl"
              >
                Done
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL 4: Extend Validity */}
      <Modal
        open={extendModal.open}
        onClose={() => setExtendModal(prev => ({ ...prev, open: false }))}
        title={`Extend Access (${extendModal.internCode} - ${extendModal.internName})`}
        size="sm"
      >
        <div className="p-5 space-y-4">
          {/* Live Preview of Expiry Date Extension */}
          {(() => {
            const currentExp = extendModal.currentExpiresAt ? new Date(extendModal.currentExpiresAt) : null
            const baseTime = currentExp ? Math.max(Date.now(), currentExp.getTime()) : Date.now()
            const previewNewExp = new Date(baseTime + (extendModal.days || 1) * 24 * 60 * 60 * 1000)
            return (
              <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-xl p-3 text-xs space-y-1.5">
                <div className="flex justify-between text-gray-600 dark:text-gray-300">
                  <span>Current Expiration:</span>
                  <span className="font-semibold">{currentExp ? currentExp.toLocaleDateString() : 'Active Assignment'}</span>
                </div>
                <div className="flex justify-between text-blue-700 dark:text-blue-400 font-bold">
                  <span>New Expiration (+{extendModal.days}d):</span>
                  <span>{previewNewExp.toLocaleDateString()}</span>
                </div>
              </div>
            )
          })()}

          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Additional Days to Grant
            </label>
            <input
              type="number"
              min={1}
              max={60}
              value={extendModal.days}
              onChange={e => setExtendModal(prev => ({ ...prev, days: parseInt(e.target.value) || 1 }))}
              className="w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Reason for Extension
            </label>
            <input
              type="text"
              placeholder="e.g. Outstanding performance, project extension"
              value={extendModal.reason}
              onChange={e => setExtendModal(prev => ({ ...prev, reason: e.target.value }))}
              className="w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setExtendModal(prev => ({ ...prev, open: false }))}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={actionLoading}
              onClick={submitExtend}
              className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl"
            >
              {actionLoading ? 'Saving...' : `Extend by ${extendModal.days} Days`}
            </Button>
          </div>
        </div>
      </Modal>

      {/* MODAL 5: Reclaim / Delete Revoked Slot */}
      <Modal
        open={reclaimModal.open}
        onClose={() => setReclaimModal(prev => ({ ...prev, open: false }))}
        title={
          credentials.find(c => c.id === reclaimModal.credentialId || c.internCode === reclaimModal.internCode)?.computedStatus === 'REVOKED'
            ? `Delete Revoked Trainee (${reclaimModal.internCode})`
            : `Reclaim Credential Slot (${reclaimModal.internCode})`
        }
        size="sm"
      >
        <div className="p-5 space-y-4">
          {credentials.find(c => c.id === reclaimModal.credentialId || c.internCode === reclaimModal.internCode)?.computedStatus === 'REVOKED' ? (
            <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl text-xs text-red-800 dark:text-red-300">
              <p className="font-semibold flex items-center gap-1.5">
                <Trash2 className="w-4 h-4 text-red-600" /> Delete Revoked Trainee & Release Slot
              </p>
              <p className="mt-1">
                This will clear the revoked trainee assignment, rotate the temporary password, and immediately return slot <strong>{reclaimModal.internCode}</strong> to the <strong>AVAILABLE</strong> pool for new trainees. Historical lead updates stay permanently archived.
              </p>
            </div>
          ) : (
            <>
              <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-800 dark:text-amber-300">
                <p className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600" /> Safe Data Isolation
                </p>
                <p className="mt-1">
                  Reclaiming this slot will archive the current trainee assignment, rotate the password, terminate active sessions, and mark the slot as Available for the next trainee. Historical lead updates and sales stay permanently attributed to the past trainee.
                </p>
              </div>

              {/* Conversion Option Prompt */}
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold flex items-center gap-1.5 text-emerald-800 dark:text-emerald-200">
                    <Award className="w-4 h-4 text-emerald-600" /> Hiring this trainee?
                  </p>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-0.5">
                    Promote them to a permanent employee and preserve their leads.
                  </p>
                </div>
                <Button
                  size="sm"
                  type="button"
                  onClick={() => {
                    const slot = credentials.find(c => c.id === reclaimModal.credentialId || c.internCode === reclaimModal.internCode)
                    setReclaimModal(prev => ({ ...prev, open: false }))
                    if (slot) openConvertModal(slot)
                  }}
                  className="h-7 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold flex-shrink-0"
                >
                  Convert Instead
                </Button>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              {credentials.find(c => c.id === reclaimModal.credentialId || c.internCode === reclaimModal.internCode)?.computedStatus === 'REVOKED'
                ? 'Reason / Note (Optional)'
                : 'Reclaim Reason / Note (Optional)'}
            </label>
            <input
              type="text"
              placeholder={
                credentials.find(c => c.id === reclaimModal.credentialId || c.internCode === reclaimModal.internCode)?.computedStatus === 'REVOKED'
                  ? 'e.g. Trainee concluded, slot cleared'
                  : 'e.g. 17-day training completed'
              }
              value={reclaimModal.reason}
              onChange={e => setReclaimModal(prev => ({ ...prev, reason: e.target.value }))}
              className="w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setReclaimModal(prev => ({ ...prev, open: false }))}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={actionLoading}
              onClick={submitReclaim}
              className={
                credentials.find(c => c.id === reclaimModal.credentialId || c.internCode === reclaimModal.internCode)?.computedStatus === 'REVOKED'
                  ? 'bg-red-600 hover:bg-red-700 text-white rounded-xl'
                  : 'bg-orange-500 hover:bg-orange-600 text-white rounded-xl'
              }
            >
              {actionLoading
                ? 'Processing...'
                : credentials.find(c => c.id === reclaimModal.credentialId || c.internCode === reclaimModal.internCode)?.computedStatus === 'REVOKED'
                ? 'Delete Revoked & Make Available'
                : 'Reclaim Slot & Reset'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* MODAL 5B: Convert Trainee to Full-Time Employee */}
      <Modal
        open={convertModal.open}
        onClose={() => setConvertModal(prev => ({ ...prev, open: false }))}
        title={`Convert Trainee to Full-Time Employee (${convertModal.internCode})`}
        size="lg"
      >
        <div ref={convertFormRef} className="p-5 space-y-4">
          {/* Banner */}
          <div className="p-3.5 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-xs text-emerald-900 dark:text-emerald-200">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-emerald-600 text-white rounded-xl flex-shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="font-bold text-sm text-emerald-900 dark:text-emerald-100">
                  Promote {convertModal.internName} to Permanent Employee
                </p>
                <p className="text-emerald-700 dark:text-emerald-300 leading-relaxed">
                  This action creates a permanent corporate <strong>User & Employee Profile</strong> in the CRM, transfers open leads, terminates the temporary 17-day training period, and returns slot <strong>{convertModal.internCode}</strong> to the <strong>AVAILABLE</strong> pool for future trainees.
                </p>
              </div>
            </div>
          </div>

          {/* Form Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
            {/* Full Name */}
            <div data-field="name">
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Full Employee Name *
              </label>
              <input
                name="name"
                type="text"
                aria-invalid={Boolean(convertErrors.name)}
                value={convertModal.name}
                onChange={e => {
                  setConvertModal(prev => ({ ...prev, name: e.target.value }))
                  setConvertErrors(prev => ({ ...prev, name: '' }))
                }}
                placeholder="e.g. Aarav Reddy"
                className={cn('w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500', inputErrorClass(Boolean(convertErrors.name)))}
              />
              <FieldError message={convertErrors.name} />
            </div>

            {/* Official Work Email */}
            <div data-field="email">
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Official Login Email *
              </label>
              <input
                name="email"
                type="email"
                aria-invalid={Boolean(convertErrors.email)}
                value={convertModal.email}
                onChange={e => {
                  setConvertModal(prev => ({ ...prev, email: e.target.value }))
                  setConvertErrors(prev => ({ ...prev, email: '' }))
                }}
                placeholder="e.g. aarav.reddy@adyapan.com"
                className={cn('w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500 font-mono', inputErrorClass(Boolean(convertErrors.email)))}
              />
              <FieldError message={convertErrors.email} />
              {convertModal.internEmail && (
                <p className="text-[10px] text-gray-400 mt-1 truncate">
                  Personal email: <span className="font-medium text-gray-600 dark:text-gray-300">{convertModal.internEmail}</span>
                </p>
              )}
            </div>

            {/* Mobile Number */}
            <div data-field="mobile">
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Contact Mobile Number (10 Digits) *
              </label>
              <input
                name="mobile"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                aria-invalid={Boolean(convertErrors.mobile || convertMobileError)}
                value={convertModal.mobile}
                onChange={e => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 10)
                  setConvertModal(prev => ({ ...prev, mobile: val }))
                  if (val.length === 10) {
                    setConvertMobileError('')
                    setConvertErrors(prev => ({ ...prev, mobile: '' }))
                  } else if (convertErrors.mobile) {
                    setConvertErrors(prev => ({ ...prev, mobile: '' }))
                  }
                }}
                placeholder="e.g. 9876543210"
                className={cn('w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500 font-mono', inputErrorClass(Boolean(convertErrors.mobile || convertMobileError)))}
              />
              {(convertErrors.mobile || convertMobileError) ? (
                <FieldError message={convertErrors.mobile || convertMobileError} />
              ) : convertModal.mobile && convertModal.mobile.replace(/\D/g, '').length !== 10 ? (
                <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3 flex-shrink-0" />
                  Must be exactly 10 digits ({convertModal.mobile.replace(/\D/g, '').length}/10)
                </p>
              ) : null}
            </div>

            {/* Employee ID */}
            <div data-field="employeeId">
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Employee ID *
              </label>
              <input
                name="employeeId"
                type="text"
                autoComplete="off"
                aria-invalid={Boolean(convertErrors.employeeId)}
                value={convertModal.employeeId}
                onChange={e => {
                  setConvertModal(prev => ({ ...prev, employeeId: e.target.value }))
                  setConvertErrors(prev => ({ ...prev, employeeId: '' }))
                }}
                placeholder="e.g. ADY-EMP-1042"
                className={cn('w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500 font-mono font-semibold', inputErrorClass(Boolean(convertErrors.employeeId)))}
              />
              <FieldError message={convertErrors.employeeId} />
            </div>

            {/* Role */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Corporate Role *
              </label>
              <select
                value={convertModal.role}
                onChange={e => {
                  const nextRole = e.target.value
                  setConvertModal(prev => ({
                    ...prev,
                    role: nextRole,
                    designation: nextRole === 'LEAD_GEN_EMPLOYEE'
                      ? 'Lead Gen Specialist'
                      : nextRole === 'LEAD_GEN_TEAM_LEADER'
                        ? 'Lead Gen Team Leader'
                        : nextRole === 'SALES_MEMBER'
                          ? 'Inside Sales Specialist'
                          : prev.designation,
                    empDepartment: nextRole === 'LEAD_GEN_EMPLOYEE' || nextRole === 'LEAD_GEN_TEAM_LEADER'
                      ? 'Lead Generation'
                      : nextRole === 'SALES_MEMBER'
                        ? 'Sales'
                        : prev.empDepartment,
                  }))
                }}
                className="w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500"
              >
                <option value="SALES_MEMBER">Sales Employee (Inside Sales Specialist)</option>
                <option value="LEAD_GEN_EMPLOYEE">Lead Gen Employee (Lead Gen Specialist)</option>
                <option value="TECH">Tech Team Member (TECH)</option>
                <option value="TECH_LEAD">Tech Team Lead (TECH_LEAD)</option>
                <option value="HR">HR Specialist (HR)</option>
                <option value="TEAM_LEADER">Sales Team Leader (TEAM_LEADER)</option>
                <option value="LEAD_GEN_TEAM_LEADER">Lead Gen Team Leader</option>
              </select>
            </div>

            {/* Designation */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Designation
              </label>
              <input
                type="text"
                value={convertModal.designation}
                onChange={e => setConvertModal(prev => ({ ...prev, designation: e.target.value }))}
                placeholder="e.g. Inside Sales Specialist"
                className="w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {/* Department */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Department
              </label>
              <input
                type="text"
                value={convertModal.empDepartment}
                onChange={e => setConvertModal(prev => ({ ...prev, empDepartment: e.target.value }))}
                placeholder="e.g. Sales / Business Development"
                className="w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {/* Assigned Team */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Assigned Team
              </label>
              <select
                value={convertModal.teamId}
                onChange={e => setConvertModal(prev => ({ ...prev, teamId: e.target.value }))}
                className="w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">No Team Assigned</option>
                {teamLeaders.map(tl => (
                  <option key={tl.id} value={tl.id}>
                    {tl.teamName ? `${tl.teamName} (TL: ${tl.name})` : `${tl.name}'s Team`}
                  </option>
                ))}
              </select>
            </div>

            {/* Monthly Base Salary */}
            <div data-field="baseSalary">
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Monthly Base Salary (₹)
              </label>
              <input
                name="baseSalary"
                type="number"
                min="0"
                aria-invalid={Boolean(convertErrors.baseSalary)}
                value={convertModal.baseSalary}
                onChange={e => {
                  setConvertModal(prev => ({ ...prev, baseSalary: e.target.value }))
                  setConvertErrors(prev => ({ ...prev, baseSalary: '' }))
                }}
                placeholder="e.g. 25000"
                className={cn('w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500 font-mono', inputErrorClass(Boolean(convertErrors.baseSalary)))}
              />
              <FieldError message={convertErrors.baseSalary} />
            </div>

            {/* Joining Date */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Joining Date
              </label>
              <input
                type="date"
                value={convertModal.joiningDate}
                onChange={e => setConvertModal(prev => ({ ...prev, joiningDate: e.target.value }))}
                className="w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Lead Transfer Toggle */}
          <div className="p-3 bg-gray-50 dark:bg-gray-800/60 rounded-xl border border-gray-200 dark:border-gray-700">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={convertModal.transferLeads}
                onChange={e => setConvertModal(prev => ({ ...prev, transferLeads: e.target.checked }))}
                className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
              />
              <div>
                <p className="text-xs font-semibold text-gray-900 dark:text-white">
                  Transfer Active Trainee Leads to New Employee Account
                </p>
                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                  When enabled, all currently active leads previously handled under slot {convertModal.internCode} will be reassigned directly to this new employee.
                </p>
              </div>
            </label>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end gap-2 pt-2 border-t border-gray-200 dark:border-gray-800">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setConvertModal(prev => ({ ...prev, open: false }))}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={actionLoading}
              onClick={submitConvertModal}
              className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold shadow-sm"
            >
              {actionLoading ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  Converting...
                </>
              ) : (
                <>
                  <Award className="w-3.5 h-3.5 mr-1.5" />
                  Confirm & Convert to Employee
                </>
              )}
            </Button>
          </div>
        </div>
      </Modal>

      {/* MODAL 5C: Conversion Success Result */}
      <Modal
        open={conversionResult.open}
        onClose={() => setConversionResult(prev => ({ ...prev, open: false }))}
        title="Employee Conversion Complete!"
        size="md"
      >
        {conversionResult.employee && (
          <div className="p-5 space-y-4">
            <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-lg flex-shrink-0">
                ✓
              </div>
              <div>
                <p className="font-bold text-sm text-emerald-900 dark:text-emerald-100">
                  {conversionResult.employee.name} is now a Permanent Employee!
                </p>
                <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-0.5">
                  Slot <strong>{conversionResult.releasedSlot.internCode}</strong> has been released and is now <strong>Available</strong> for new trainees.
                </p>
              </div>
            </div>

            {/* Credential summary table */}
            <div className="p-3.5 bg-gray-50 dark:bg-gray-800/60 rounded-xl border border-gray-200 dark:border-gray-700 space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-gray-200 dark:border-gray-700">
                <span className="text-gray-500">Employee ID:</span>
                <span className="font-mono font-bold text-gray-900 dark:text-white">{conversionResult.employee.employeeId}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-gray-200 dark:border-gray-700">
                <span className="text-gray-500">Official Login Email:</span>
                <span className="font-mono font-semibold text-gray-900 dark:text-white">{conversionResult.employee.email}</span>
              </div>
              {conversionResult.employee.temporaryPassword && (
                <div className="flex justify-between py-1 border-b border-gray-200 dark:border-gray-700">
                  <span className="text-gray-500">Temporary Password:</span>
                  <span className="font-mono font-bold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 px-2 py-0.5 rounded">
                    {conversionResult.employee.temporaryPassword}
                  </span>
                </div>
              )}
              <div className="flex justify-between py-1 border-b border-gray-200 dark:border-gray-700">
                <span className="text-gray-500">Designation / Role:</span>
                <span className="font-medium text-gray-900 dark:text-white">{conversionResult.employee.designation} ({conversionResult.employee.role})</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-gray-500">Department:</span>
                <span className="font-medium text-gray-900 dark:text-white">{conversionResult.employee.department}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                size="sm"
                onClick={() => {
                  const clip = `Adyapan Employee Onboarding Details:
Name: ${conversionResult.employee.name}
Employee ID: ${conversionResult.employee.employeeId}
Official Email: ${conversionResult.employee.email}
Temporary Password: ${conversionResult.employee.temporaryPassword || '(Existing / Set on Login)'}
Designation: ${conversionResult.employee.designation}
Department: ${conversionResult.employee.department}
Portal: ${typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'}/login`
                  handleCopy(clip, 'convertedAll')
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl"
              >
                {copiedKey === 'convertedAll' ? <Check className="w-4 h-4 mr-1.5" /> : <Copy className="w-4 h-4 mr-1.5" />}
                Copy Employee Credentials
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConversionResult(prev => ({ ...prev, open: false }))}
                className="rounded-xl"
              >
                Done
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL 5D: Create Additional Trainee Slots */}
      <Modal
        open={createSlotsModal.open}
        onClose={() => setCreateSlotsModal(prev => ({ ...prev, open: false }))}
        title="Create Additional Trainee Slots"
        size="md"
      >
        <div className="p-5 space-y-4">
          <div className="p-3.5 bg-gradient-to-r from-purple-50 to-indigo-50 dark:from-purple-950/40 dark:to-indigo-950/40 border border-purple-200 dark:border-purple-800 rounded-2xl text-xs text-purple-900 dark:text-purple-200">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-purple-600 text-white rounded-xl shrink-0">
                <Layers className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="font-bold text-sm text-purple-900 dark:text-purple-100">
                  Expand Trainees Pool Capacity
                </p>
                <p className="text-purple-700 dark:text-purple-300 leading-relaxed">
                  Current pool capacity is <strong>{summary.totalCredentials || 50} slots</strong> ({summary.maxInternCode ? `INT-001 through ${summary.maxInternCode}` : 'INT-001 through INT-050'}). You can add more reusable slots to onboard and allocate more trainees simultaneously.
                </p>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2">
              Select Number of Slots to Add
            </label>
            <div className="grid grid-cols-4 gap-2 mb-3">
              {[5, 10, 25, 50].map(cnt => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setCreateSlotsModal(prev => ({ ...prev, count: cnt }))}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                    createSlotsModal.count === cnt
                      ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                      : 'border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
                  }`}
                >
                  +{cnt} Slots
                </button>
              ))}
            </div>

            <div className="relative">
              <label className="block text-[11px] text-gray-500 dark:text-gray-400 mb-1">
                Or enter custom count (1 – 100):
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={createSlotsModal.count}
                onChange={e => setCreateSlotsModal(prev => ({ ...prev, count: Math.max(1, parseInt(e.target.value) || 1) }))}
                className="w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono font-semibold"
              />
            </div>
          </div>

          {/* Live Preview */}
          {(() => {
            const currentHighest = summary.maxInternCode ? parseInt(summary.maxInternCode.replace(/\D/g, ''), 10) : (summary.totalCredentials || 50)
            const startNum = currentHighest + 1
            const endNum = currentHighest + (createSlotsModal.count || 1)
            const startCode = `INT-${String(startNum).padStart(3, '0')}`
            const endCode = `INT-${String(endNum).padStart(3, '0')}`

            return (
              <div className="p-3 bg-gray-50 dark:bg-gray-800/60 rounded-xl border border-gray-200 dark:border-gray-700 space-y-1 text-xs">
                <p className="font-semibold text-gray-900 dark:text-white">
                  Preview of new slots to be generated:
                </p>
                <p className="text-gray-600 dark:text-gray-300">
                  • Slot Codes: <span className="font-mono font-bold text-purple-600 dark:text-purple-400">{startCode}</span> to <span className="font-mono font-bold text-purple-600 dark:text-purple-400">{endCode}</span>
                </p>
                <p className="text-gray-600 dark:text-gray-300">
                  • System Emails: <span className="font-mono text-gray-700 dark:text-gray-300">intern{String(startNum).padStart(3, '0')}@adyapan.com</span> to <span className="font-mono text-gray-700 dark:text-gray-300">intern{String(endNum).padStart(3, '0')}@adyapan.com</span>
                </p>
                <p className="text-gray-600 dark:text-gray-300">
                  • New Total Pool Capacity: <strong className="text-emerald-600 dark:text-emerald-400">{endNum} Slots</strong>
                </p>
              </div>
            )
          })()}

          <div className="flex justify-end gap-2 pt-2 border-t border-gray-200 dark:border-gray-800">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCreateSlotsModal(prev => ({ ...prev, open: false }))}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={createSlotsModal.loading}
              onClick={submitCreateSlots}
              className="bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-semibold shadow-sm"
            >
              {createSlotsModal.loading ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  Creating {createSlotsModal.count} Slots...
                </>
              ) : (
                <>
                  <Layers className="w-3.5 h-3.5 mr-1.5" />
                  Create {createSlotsModal.count} Slots
                </>
              )}
            </Button>
          </div>
        </div>
      </Modal>

      {/* MODAL 6: Revoke Access */}
      <Modal
        open={revokeModal.open}
        onClose={() => setRevokeModal(prev => ({ ...prev, open: false }))}
        title={`Revoke Access (${revokeModal.internCode} - ${revokeModal.internName})`}
        size="sm"
      >
        <div className="p-5 space-y-4">
          <p className="text-xs text-red-600 dark:text-red-400">
            Are you sure you want to immediately terminate access for <strong>{revokeModal.internName}</strong>? They will be locked out of the CRM instantly.
          </p>

          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Revocation Reason
            </label>
            <input
              type="text"
              placeholder="e.g. Policy violation / discontinued internship"
              value={revokeModal.reason}
              onChange={e => setRevokeModal(prev => ({ ...prev, reason: e.target.value }))}
              className="w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRevokeModal(prev => ({ ...prev, open: false }))}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={actionLoading}
              onClick={submitRevoke}
              className="bg-red-600 hover:bg-red-700 text-white rounded-xl"
            >
              {actionLoading ? 'Revoking...' : 'Confirm Revoke'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* MODAL 7: Assignment History */}
      <Modal
        open={historyModal.open}
        onClose={() => setHistoryModal(prev => ({ ...prev, open: false }))}
        title={`Assignment History for ${historyModal.internCode}`}
        size="lg"
      >
        <div className="p-5 space-y-4">
          {historyModal.loading ? (
            <div className="py-8 text-center text-gray-400">
              <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-orange-500" />
              Loading assignment history...
            </div>
          ) : historyModal.assignments.length === 0 ? (
            <div className="py-8 text-center text-gray-400 text-xs">
              No previous assignments recorded for this credential slot yet.
            </div>
          ) : (
            <div className="space-y-3 max-h-[60vh] overflow-y-auto">
              {historyModal.assignments.map(item => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/40 text-xs space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-gray-900 dark:text-white">
                      {item.assignmentCode}
                    </span>
                    {statusBadge(item.status)}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-gray-600 dark:text-gray-300">
                    <div>
                      <p className="font-semibold text-gray-900 dark:text-white">{item.internName}</p>
                      <p className="text-[11px] text-gray-400">{item.internEmail}</p>
                      {item.internPhone && <p className="text-[11px] text-gray-400">{item.internPhone}</p>}
                    </div>

                    <div>
                      <p className="font-medium text-gray-800 dark:text-gray-200">{item.college}</p>
                      {item.department && <p className="text-[11px] text-gray-400">{item.department}</p>}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-gray-200 dark:border-gray-700 text-[11px] text-gray-400">
                    <span>Assigned: {new Date(item.assignedAt).toLocaleDateString()}</span>
                    <span>Expires: {new Date(item.expiresAt).toLocaleDateString()}</span>
                    {item._count && (
                      <span className="font-medium text-orange-600 dark:text-orange-400">
                        {item._count.leads} Leads | {item._count.sales} Sales
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setHistoryModal(prev => ({ ...prev, open: false }))}
              className="rounded-xl"
            >
              Close
            </Button>
          </div>
        </div>
      </Modal>

      {/* MODAL 7: Bulk Intern Onboarding (Excel) */}
      <Modal
        open={bulkModalOpen}
        onClose={() => {
          if (!bulkLoading) {
            setBulkModalOpen(false)
            setBulkMaximized(false)
            setBulkStep('upload')
            setBulkValidation(null)
            setBulkAllocated(null)
            setBulkInputRows([])
            setBulkHeaderHints([])
            setBulkPreviewFilter('ALL')
          }
        }}
        title={
          bulkStep === 'upload'
            ? 'Bulk Trainee Onboarding (Excel / CSV)'
            : bulkStep === 'preview'
            ? 'Validate & Preview Uploaded Trainees'
            : 'Bulk Trainee Credentials Generated'
        }
        size="xl"
        maximizable
        maximized={bulkMaximized}
        onToggleMaximize={() => setBulkMaximized((prev) => !prev)}
      >
        <div className="space-y-4 relative min-h-[360px]">
          {/* Centered Uploading Animation Overlay */}
          {bulkLoading && (
            <div className="absolute inset-0 bg-white/90 dark:bg-gray-900/90 backdrop-blur-sm z-50 flex flex-col items-center justify-center rounded-2xl p-6 transition-all duration-300">
              <div className="relative flex items-center justify-center mb-5">
                {/* Outer spinning ring */}
                <div className="w-20 h-20 rounded-full border-4 border-orange-500/20 border-t-orange-500 animate-spin" />
                {/* Secondary counter-spinning dashed ring */}
                <div className="absolute w-16 h-16 rounded-full border-2 border-dashed border-amber-400/40 animate-spin [animation-direction:reverse] [animation-duration:3s]" />
                {/* Center glowing badge */}
                <div className="absolute w-10 h-10 rounded-full bg-gradient-to-tr from-orange-500 to-amber-500 flex items-center justify-center shadow-lg shadow-orange-500/30">
                  <Upload className="w-5 h-5 text-white animate-bounce" />
                </div>
              </div>

              <h4 className="text-base font-bold text-gray-900 dark:text-white text-center">
                {bulkStep === 'upload' ? 'Reading & Validating Spreadsheet...' : 'Allocating Trainee Credentials...'}
              </h4>
              <p className="text-xs text-gray-500 dark:text-gray-400 text-center max-w-sm mt-1.5 leading-relaxed">
                {bulkStep === 'upload'
                  ? 'Analyzing student records, validating email formats, and checking slot availability...'
                  : 'Generating secure passwords, provisioning 17-day isolated slots, and dispatching credentials...'}
              </p>

              <div className="flex items-center gap-2 mt-5 text-[11px] font-mono text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-950/50 px-3.5 py-1.5 rounded-full border border-orange-200 dark:border-orange-800 shadow-sm">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-orange-500" />
                <span>Processing — please do not close this window</span>
              </div>
            </div>
          )}

          {/* STEP 1: Upload & Download Template */}
          {bulkStep === 'upload' && (
            <div className="space-y-4 py-1">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-3.5 bg-orange-50/60 dark:bg-orange-950/20 border border-orange-200/80 dark:border-orange-800/60 rounded-2xl gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-orange-100 dark:bg-orange-900/40 flex items-center justify-center text-orange-600 shrink-0">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-gray-900 dark:text-white">
                      Need the standard spreadsheet format?
                    </p>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">
                      Download the ready-to-use template with predefined columns and sample rows.
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={downloadBulkTemplate}
                  className="rounded-xl border-orange-300 text-orange-700 hover:bg-orange-100/60 dark:border-orange-700 dark:text-orange-300 shrink-0 text-xs"
                >
                  <Download className="w-3.5 h-3.5 mr-1.5" />
                  Download Template (.xlsx)
                </Button>
              </div>

              {/* Drag & Drop Upload Zone */}
              <div
                onClick={() => bulkFileInputRef.current?.click()}
                className="border-2 border-dashed border-gray-300 dark:border-gray-700 hover:border-orange-500 dark:hover:border-orange-500 rounded-2xl p-6 sm:p-8 text-center cursor-pointer transition-colors bg-gray-50/50 dark:bg-gray-800/30"
              >
                <input
                  ref={bulkFileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleBulkFileSelect}
                  className="hidden"
                />
                <div className="w-12 h-12 mx-auto rounded-2xl bg-orange-100/70 dark:bg-orange-900/30 flex items-center justify-center text-orange-600 mb-3">
                  <Upload className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                  {bulkLoading ? 'Reading & Validating spreadsheet...' : 'Click to select or drag & drop Excel sheet'}
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  Supports <strong>.xlsx</strong>, <strong>.xls</strong>, and <strong>.csv</strong> files (Up to 50 trainees per batch)
                </p>
                {bulkFileName && (
                  <p className="text-xs text-orange-600 font-mono mt-2 font-semibold">
                    Selected: {bulkFileName}
                  </p>
                )}
              </div>

              {/* Default Role & Reporting Team Leader (Fallbacks when blank in Excel) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Default Trainee Role (Fallback)
                  </label>
                  <select
                    value={bulkDefaultRole}
                    onChange={e => {
                      const nextRole = e.target.value === 'LEAD_GEN' ? 'LEAD_GEN' : 'SALES'
                      setBulkDefaultRole(nextRole)
                      setBulkDefaultTL('')
                    }}
                    className="w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-semibold"
                  >
                    <option value="SALES">Sales Trainee</option>
                    <option value="LEAD_GEN">Lead Gen Trainee</option>
                  </select>
                  <p className="text-[11px] text-gray-400 mt-1">
                    Used when a row&apos;s <span className="font-mono">Role</span> column is blank.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Default Reporting Team Leader (Fallback)
                  </label>
                  <select
                    value={bulkDefaultTL}
                    onChange={e => setBulkDefaultTL(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                  >
                    <option value="">-- Auto-Assign Department Default --</option>
                    {getTeamLeadersForRole(bulkDefaultRole).map(tl => (
                      <option key={tl.id} value={tl.id}>
                        {tl.name} ({tl.email}) {tl.teamName ? `— ${tl.teamName}` : ''}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-gray-400 mt-1">
                    Used when a row&apos;s <span className="font-mono">Team Leader</span> column is blank.
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-200 dark:border-gray-800">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setBulkModalOpen(false)}
                  className="rounded-xl"
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {/* STEP 2: Pre-Validation Preview */}
          {bulkStep === 'preview' && bulkValidation && (
            <div className="space-y-4 py-1">
              {/* Summary Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700">
                  <p className="text-[10px] uppercase font-bold text-gray-400">Total in File</p>
                  <p className="text-lg font-bold text-gray-900 dark:text-white mt-0.5">
                    {bulkValidation.totalRequested}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                  <p className="text-[10px] uppercase font-bold text-emerald-600">Valid to Allocate</p>
                  <p className="text-lg font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
                    {bulkValidation.validCount}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800">
                  <p className="text-[10px] uppercase font-bold text-red-600">Issues Found</p>
                  <p className="text-lg font-bold text-red-700 dark:text-red-400 mt-0.5">
                    {bulkValidation.errorCount}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800">
                  <p className="text-[10px] uppercase font-bold text-orange-600">Pool Slots Available</p>
                  <p className="text-lg font-bold text-orange-700 dark:text-orange-400 mt-0.5">
                    {bulkValidation.totalAvailable} / 50
                  </p>
                </div>
              </div>

              {/* Capacity Warning */}
              {!bulkValidation.hasCapacity && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Batch exceeds pool capacity</p>
                    <p className="mt-0.5">
                      You have {bulkValidation.totalRequested} trainees, but only {bulkValidation.totalAvailable} slots are available. Only the first {bulkValidation.validCount} valid trainees will be allocated.
                    </p>
                  </div>
                </div>
              )}

              {/* Header Auto-Match / Missing Column Hints */}
              {bulkHeaderHints.length > 0 && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                  <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">Column Header Hints</p>
                    <ul className="list-disc list-inside space-y-0.5 text-[11px]">
                      {bulkHeaderHints.map((h, idx) => (
                        <li key={idx}>
                          {h.type === 'auto'
                            ? <>Matched Excel column <span className="font-mono font-semibold">&quot;{h.excelHeader}&quot;</span> to <strong>{h.fieldLabel}</strong> (minor spelling difference).</>
                            : <>Required column <strong>{h.fieldLabel}</strong> was not found in the uploaded headers.</>}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {/* Preview Filter & Nearest Match Quick Actions Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 p-2.5 bg-gray-50/80 dark:bg-gray-800/40 border border-gray-200 dark:border-gray-800 rounded-xl">
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: 'ALL', label: 'All Rows', count: bulkValidation.totalRequested },
                      { id: 'ISSUES', label: 'Issues Only', count: bulkValidation.errorCount },
                      { id: 'VALID', label: 'Valid', count: bulkValidation.validCount },
                    ] as const
                  ).map(tab => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setBulkPreviewFilter(tab.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                        bulkPreviewFilter === tab.id
                          ? 'bg-orange-500 text-white shadow-sm'
                          : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800'
                      }`}
                    >
                      {tab.label} ({tab.count})
                    </button>
                  ))}
                </div>

                {applicableHintsCount > 0 && (
                  <Button
                    size="sm"
                    onClick={handleApplyAllNearestHints}
                    disabled={bulkLoading}
                    className="h-7 px-3 text-[11px] font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-sm shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                    Apply Nearest Matches ({applicableHintsCount})
                  </Button>
                )}
              </div>

              {/* Table of Rows */}
              <div className="border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden">
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="Uploaded trainees preview table"
                  className={`${bulkMaximized ? 'max-h-[calc(100dvh-22rem)] min-h-[300px]' : 'max-h-[38vh]'} overflow-auto overscroll-contain focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500`}
                >
                  <table className="w-full text-xs text-left border-collapse">
                    <thead className="bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 uppercase text-[10px] sticky top-0 z-10 font-semibold">
                      <tr>
                        <th className="px-3 py-2.5 w-10">#</th>
                        <th className="px-3 py-2.5 min-w-[140px]">Trainee Name</th>
                        <th className="px-3 py-2.5 min-w-[200px]">Personal Email</th>
                        <th className="px-3 py-2.5 min-w-[145px]">Role</th>
                        <th className="px-3 py-2.5 min-w-[195px]">Team Leader</th>
                        <th className="px-3 py-2.5 min-w-[140px]">College</th>
                        <th className="px-3 py-2.5 w-24">Slot</th>
                        <th className="px-3 py-2.5 min-w-[200px]">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-gray-800 [&_td]:align-top">
                      {bulkValidation.rows
                        .filter(row =>
                          bulkPreviewFilter === 'ISSUES'
                            ? !row.valid
                            : bulkPreviewFilter === 'VALID'
                            ? row.valid
                            : true
                        )
                        .map(row => {
                        const rowIdx = row.rowNumber - 1
                        const tlError = row.errors?.some(err => err.toLowerCase().includes('team leader'))
                        const invalidRoleError = row.errors?.some(err => err.toLowerCase().includes('invalid role'))
                        const roleConflictError = row.errors?.some(err => err.toLowerCase().includes('conflicts'))
                        const roleError = invalidRoleError || roleConflictError
                        const sortedTeamLeaders = teamLeaders
                          .filter(tl => tl.isActive !== false)
                          .slice()
                          .sort((a, b) => {
                            const aLeadGen = Boolean(a.isLeadGen) || isLeadGenAccount({ role: a.role, email: a.email, designation: a.designation, teamName: a.teamName })
                            const bLeadGen = Boolean(b.isLeadGen) || isLeadGenAccount({ role: b.role, email: b.email, designation: b.designation, teamName: b.teamName })
                            const targetLeadGen = row.isLeadGen || row.internRole === 'LEAD_GEN'
                            return Number(bLeadGen === targetLeadGen) - Number(aLeadGen === targetLeadGen) || a.name.localeCompare(b.name)
                          })
                        const tlHintList = (row.hints?.teamLeaderHints || []).slice(0, 2)
                        const hasAnyHint = Boolean(row.hints?.emailHint || row.hints?.roleHint || tlHintList.length > 0)

                        return (
                        <tr
                          key={row.rowNumber}
                          className={row.valid ? 'bg-white dark:bg-gray-900' : 'bg-red-50/40 dark:bg-red-950/20'}
                        >
                          <td className="px-3 py-2.5 font-mono text-gray-400">{row.rowNumber}</td>
                          <td className="px-3 py-2.5 font-medium text-gray-900 dark:text-white">
                            {row.internName || <span className="text-red-500 italic">Missing</span>}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-gray-600 dark:text-gray-300">
                            <div className="break-all leading-snug">{row.internEmail || <span className="text-red-500 italic">Missing</span>}</div>
                            {row.hints?.emailHint && (
                              <button
                                type="button"
                                disabled={bulkLoading}
                                onClick={() => handleApplyRowFix(rowIdx, { internEmail: row.hints!.emailHint!.suggestedEmail })}
                                className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 hover:bg-amber-200 text-amber-900 dark:bg-amber-950/70 dark:hover:bg-amber-900/70 dark:text-amber-200 text-[10px] font-sans font-semibold border border-amber-300 dark:border-amber-700 transition-colors text-left"
                              >
                                <Sparkles className="w-2.5 h-2.5 shrink-0 text-amber-600 dark:text-amber-400" />
                                <span>Fix: {row.hints.emailHint.suggestedEmail}</span>
                              </button>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            {invalidRoleError ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800 whitespace-nowrap">
                                &quot;{row.rawRole}&quot; (Invalid)
                              </span>
                            ) : (
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border whitespace-nowrap ${
                                  row.isLeadGen || row.internRole === 'LEAD_GEN'
                                    ? 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800'
                                    : 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800'
                                }`}
                              >
                                {formatRoleLabel(row)}
                              </span>
                            )}
                            {(row.hints?.roleHint || roleError) && (
                              <div className="mt-1.5 flex flex-col items-start gap-1">
                                {row.hints?.roleHint && (
                                  <button
                                    type="button"
                                    disabled={bulkLoading}
                                    onClick={() => handleApplyRowFix(rowIdx, { internRole: row.hints!.roleHint!.value, role: undefined })}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 hover:bg-amber-200 text-amber-900 dark:bg-amber-950/70 dark:hover:bg-amber-900/70 dark:text-amber-200 text-[10px] font-semibold border border-amber-300 dark:border-amber-700 transition-colors whitespace-nowrap"
                                  >
                                    <Sparkles className="w-2.5 h-2.5 shrink-0 text-amber-600 dark:text-amber-400" />
                                    Use {row.hints.roleHint.label}
                                  </button>
                                )}
                                {invalidRoleError && (
                                  <select
                                    aria-label={`Select Role for row ${row.rowNumber}`}
                                    disabled={bulkLoading}
                                    value=""
                                    onChange={e => {
                                      if (e.target.value === 'SALES' || e.target.value === 'LEAD_GEN') {
                                        handleApplyRowFix(rowIdx, { internRole: e.target.value, role: undefined })
                                      }
                                    }}
                                    className="w-full max-w-[140px] text-[10px] py-1 px-1.5 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200"
                                  >
                                    <option value="">Pick Role...</option>
                                    <option value="SALES">Sales Trainee</option>
                                    <option value="LEAD_GEN">Lead Gen Trainee</option>
                                  </select>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-gray-700 dark:text-gray-300">
                            <div className={tlError ? 'text-red-600 dark:text-red-400 font-semibold leading-snug' : 'whitespace-nowrap leading-snug'}>
                              {row.teamLeaderName || <span className="text-gray-400">Auto</span>}
                              {tlError && row.rawTeamLeader && (
                                <span className="ml-1 text-[10px] font-normal text-red-500">
                                  ({roleConflictError ? 'conflict' : 'not found'})
                                </span>
                              )}
                            </div>
                            {tlHintList.length > 0 && (
                              <div className="mt-1.5 flex flex-col items-start gap-1">
                                {tlHintList.map(hint => (
                                  <button
                                    key={hint.teamLeaderId}
                                    type="button"
                                    disabled={bulkLoading}
                                    onClick={() => handleApplyRowFix(rowIdx, { teamLeader: hint.name, teamLeaderId: hint.teamLeaderId })}
                                    title={`Select ${hint.name} (${hint.trackLabel})`}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 hover:bg-amber-200 text-amber-900 dark:bg-amber-950/70 dark:hover:bg-amber-900/70 dark:text-amber-200 text-[10px] font-semibold border border-amber-300 dark:border-amber-700 transition-colors whitespace-nowrap"
                                  >
                                    <Sparkles className="w-2.5 h-2.5 shrink-0 text-amber-600 dark:text-amber-400" />
                                    <span>Use {hint.name} ({hint.trackLabel})</span>
                                  </button>
                                ))}
                              </div>
                            )}
                            {tlError && sortedTeamLeaders.length > 0 && (
                              <select
                                aria-label={`Select Team Leader for row ${row.rowNumber}`}
                                disabled={bulkLoading}
                                value=""
                                onChange={e => {
                                  const selected = teamLeaders.find(t => t.id === e.target.value)
                                  if (selected) {
                                    handleApplyRowFix(rowIdx, { teamLeader: selected.name, teamLeaderId: selected.id })
                                  }
                                }}
                                className="mt-1.5 w-full text-[10px] py-1 px-1.5 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200"
                              >
                                <option value="">Pick Team Leader...</option>
                                {sortedTeamLeaders.map(tl => {
                                  const tlLeadGen = Boolean(tl.isLeadGen) || isLeadGenAccount({ role: tl.role, email: tl.email, designation: tl.designation, teamName: tl.teamName })
                                  return (
                                    <option key={tl.id} value={tl.id}>
                                      [{tlLeadGen ? 'Lead Gen' : 'Sales'}] {tl.name}
                                    </option>
                                  )
                                })}
                              </select>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-gray-600 dark:text-gray-300">
                            {row.collegeName || '—'}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            {row.projectedSlot ? (
                              <span className="font-mono text-[11px] font-bold text-orange-600 bg-orange-50 dark:bg-orange-950/40 px-2 py-0.5 rounded border border-orange-200 dark:border-orange-800">
                                {row.projectedSlot}
                              </span>
                            ) : (
                              <span className="text-gray-400">—</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            {row.valid ? (
                              <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold text-[11px]">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Valid
                              </span>
                            ) : (
                              <div className="space-y-0.5">
                                <span className="inline-flex items-start gap-1 text-red-600 dark:text-red-400 font-medium text-[11px] leading-snug" title={row.error || ''}>
                                  <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                  <span>{row.error}</span>
                                </span>
                                {hasAnyHint && (
                                  <p className="text-[10px] text-amber-700 dark:text-amber-300 pl-4">
                                    Use the highlighted hint or picker to fix.
                                  </p>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-gray-200 dark:border-gray-800">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setBulkStep('upload')}
                  disabled={bulkLoading}
                  className="rounded-xl"
                >
                  Back to Upload
                </Button>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={handleConfirmBulkAllocation}
                    disabled={bulkLoading || bulkValidation.validCount === 0}
                    className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl shadow-md shadow-orange-500/20"
                  >
                    {bulkLoading
                      ? 'Generating Credentials...'
                      : `Confirm & Allocate (${bulkValidation.validCount}) Trainees`}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Generation Success & Credentials Export */}
          {bulkStep === 'success' && bulkAllocated && (
            <div className="space-y-4 py-1">
              <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center text-emerald-600 shrink-0 mt-0.5">
                  <Check className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                    {bulkAllocated.length} Trainee Credentials Successfully Allocated!
                  </p>
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-0.5">
                    Each credential is valid for 17 days in UTC. Download the generated credentials spreadsheet to share with the trainees.
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <Button
                  onClick={handleDownloadCredentialsExcel}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-md shadow-emerald-600/20 py-2.5 text-xs font-semibold"
                >
                  <FileSpreadsheet className="w-4 h-4 mr-2" />
                  Download Credentials (.xlsx)
                </Button>

                <Button
                  variant="outline"
                  onClick={handleCopyAllBulkCredentials}
                  className="flex-1 rounded-xl border-gray-300 dark:border-gray-700 py-2.5 text-xs font-semibold"
                >
                  {copiedKey === 'bulkAll' ? (
                    <Check className="w-4 h-4 mr-2 text-emerald-600" />
                  ) : (
                    <Copy className="w-4 h-4 mr-2" />
                  )}
                  {copiedKey === 'bulkAll' ? 'Copied to Clipboard!' : 'Copy All Credentials as Text'}
                </Button>
              </div>

              {/* Allocated Credentials Table */}
              <div className="border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden">
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="Allocated trainee credentials table"
                  className={`${bulkMaximized ? 'max-h-[calc(100dvh-21rem)] min-h-[300px]' : 'max-h-[38vh]'} overflow-auto overscroll-contain focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500`}
                >
                  <table className="w-full text-xs text-left">
                    <thead className="bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 uppercase text-[10px] sticky top-0 z-10 font-semibold">
                      <tr>
                        <th className="px-3 py-2">Slot</th>
                        <th className="px-3 py-2">Role & TL</th>
                        <th className="px-3 py-2">Generated Login Email</th>
                        <th className="px-3 py-2">Temp Password</th>
                        <th className="px-3 py-2">Trainee (Personal Email)</th>
                        <th className="px-3 py-2">Email Notification</th>
                        <th className="px-3 py-2 text-right">Copy</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                      {bulkAllocated.map((c, idx) => (
                        <tr key={c.id || idx} className="bg-white dark:bg-gray-900">
                          <td className="px-3 py-2">
                            <span className="font-mono font-bold text-[11px] text-gray-900 dark:text-white bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded border border-gray-200 dark:border-gray-700">
                              {c.internCode}
                            </span>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <div className="flex flex-col gap-0.5">
                              <span
                                className={`inline-flex w-fit items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                                  c.isLeadGen || c.internRole === 'LEAD_GEN'
                                    ? 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800'
                                    : 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800'
                                }`}
                              >
                                {c.isLeadGen || c.internRole === 'LEAD_GEN' ? 'Lead Gen' : 'Sales'}
                              </span>
                              {c.teamLeaderName && (
                                <span className="text-[10px] text-gray-500">{c.teamLeaderName}</span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2 font-mono text-gray-900 dark:text-white font-medium select-all">
                            {c.loginEmail || c.systemEmail}
                          </td>
                          <td className="px-3 py-2 font-mono font-bold text-orange-600 select-all">
                            {c.temporaryPassword}
                          </td>
                          <td className="px-3 py-2 text-gray-600 dark:text-gray-300">
                            {c.internName} <span className="text-gray-400 text-[11px]">({c.internEmail})</span>
                          </td>
                          <td className="px-3 py-2">
                            {c.emailDelivery?.sent ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                                <CheckCircle2 className="w-3 h-3" /> {c.emailDelivery.mock ? 'Logged (Mock)' : 'Dispatched'}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 rounded-full border border-blue-200 dark:border-blue-800" title={c.emailDelivery?.message || 'Ready'}>
                                <Mail className="w-3 h-3" /> {c.emailDelivery?.message ? 'Ready' : 'Sent'}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                const clip = `Login ID: ${c.loginEmail || c.systemEmail}\nTemp Password: ${c.temporaryPassword}\nPersonal Email: ${c.internEmail}\nPortal: ${typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'}/login`
                                handleCopy(clip, `cred-${idx}`)
                              }}
                              className="h-6 px-2 text-[10px]"
                            >
                              {copiedKey === `cred-${idx}` ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex justify-end pt-2 border-t border-gray-200 dark:border-gray-800">
                <Button
                  size="sm"
                  onClick={() => {
                    setBulkModalOpen(false)
                    setBulkMaximized(false)
                    setBulkAllocated(null)
                    setBulkStep('upload')
                  }}
                  className="rounded-xl bg-orange-500 hover:bg-orange-600 text-white"
                >
                  Done & Close
                </Button>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Bulk Revoke Confirmation Modal */}
      <Modal
        open={bulkRevokeModalOpen}
        onClose={() => setBulkRevokeModalOpen(false)}
        title={`Revoke ${selectedCodes.length} Trainee Assignment${selectedCodes.length > 1 ? 's' : ''}`}
      >
        <div className="space-y-4 pt-2">
          <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl text-xs text-red-800 dark:text-red-300">
            <p className="font-semibold flex items-center gap-1.5 mb-1">
              <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0" />
              Immediate Access Revocation
            </p>
            <p>
              This will immediately deactivate portal access for the <strong>{selectedCodes.length}</strong> selected trainee{selectedCodes.length > 1 ? 's' : ''}, rotate their passwords, and terminate active sessions.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              Selected Trainee Slots ({selectedCodes.length})
            </label>
            <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2 bg-gray-50 dark:bg-gray-800/60 rounded-xl border border-gray-200 dark:border-gray-700">
              {selectedCodes.map(code => (
                <span
                  key={code}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-mono font-semibold bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300"
                >
                  {code}
                </span>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
              Reason for Revocation (Optional)
            </label>
            <input
              type="text"
              value={bulkRevokeReason}
              onChange={e => setBulkRevokeReason(e.target.value)}
              placeholder="e.g. Completed early, training concluded, policy violation..."
              className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500 text-gray-900 dark:text-white"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-200 dark:border-gray-800">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setBulkRevokeModalOpen(false)}
              disabled={actionLoading}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={submitBulkRevoke}
              disabled={actionLoading}
              className="bg-red-600 hover:bg-red-700 text-white rounded-xl font-semibold"
            >
              {actionLoading ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  Revoking...
                </>
              ) : (
                <>
                  <Ban className="w-3.5 h-3.5 mr-1.5" />
                  Revoke {selectedCodes.length} Trainee{selectedCodes.length > 1 ? 's' : ''}
                </>
              )}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Bulk Reclaim & Reset Modal */}
      <Modal
        open={bulkReclaimModalOpen}
        onClose={() => setBulkReclaimModalOpen(false)}
        title={`Reclaim & Reset ${selectedCodes.length} Credential Slot${selectedCodes.length > 1 ? 's' : ''}`}
      >
        <div className="space-y-4 pt-2">
          <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-xl text-xs text-amber-800 dark:text-amber-300">
            <p className="font-semibold flex items-center gap-1.5 mb-1">
              <RotateCcw className="w-4 h-4 text-amber-600 flex-shrink-0" />
              Slot Reclaim & Pipeline Cleanup
            </p>
            <p>
              Reclaiming will conclude any active assignments for these slots, unassign any remaining open leads back to the Team Leader triage, generate fresh cryptographically-random passwords, and return all <strong>{selectedCodes.length}</strong> slot{selectedCodes.length > 1 ? 's' : ''} to the <strong>AVAILABLE</strong> pool.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              Target Slots to Reclaim ({selectedCodes.length})
            </label>
            <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2 bg-gray-50 dark:bg-gray-800/60 rounded-xl border border-gray-200 dark:border-gray-700">
              {selectedCodes.map(code => (
                <span
                  key={code}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-mono font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300"
                >
                  {code}
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-200 dark:border-gray-800">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setBulkReclaimModalOpen(false)}
              disabled={actionLoading}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={submitBulkReclaim}
              disabled={actionLoading}
              className="bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-semibold"
            >
              {actionLoading ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  Reclaiming...
                </>
              ) : (
                <>
                  <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                  Reclaim & Reset {selectedCodes.length} Slot{selectedCodes.length > 1 ? 's' : ''}
                </>
              )}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Bulk Delete Revoked Confirmation Modal (Choice A) */}
      <Modal
        open={bulkDeleteRevokedModalOpen}
        onClose={() => setBulkDeleteRevokedModalOpen(false)}
        title={`Delete & Clear ${selectedBreakdown.revoked.length || selectedCodes.length} Revoked Trainee Slot${(selectedBreakdown.revoked.length || selectedCodes.length) > 1 ? 's' : ''}`}
      >
        <div className="space-y-4 pt-2">
          <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl text-xs text-red-800 dark:text-red-300">
            <p className="font-semibold flex items-center gap-1.5 mb-1">
              <Trash2 className="w-4 h-4 text-red-600 flex-shrink-0" />
              Delete Revoked Trainees & Release Slots to Available
            </p>
            <p>
              This will clear the revoked trainee assignments from the selected slots, archive assignment records, generate fresh temporary passwords, and immediately return all <strong>{selectedBreakdown.revoked.length || selectedCodes.length}</strong> slot{(selectedBreakdown.revoked.length || selectedCodes.length) > 1 ? 's' : ''} to the <strong>AVAILABLE</strong> pool for new trainees.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              Selected Revoked Slots to Delete & Reset ({(selectedBreakdown.revoked.length || selectedCodes.length)})
            </label>
            <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2 bg-gray-50 dark:bg-gray-800/60 rounded-xl border border-gray-200 dark:border-gray-700">
              {(selectedBreakdown.revoked.length > 0 ? selectedBreakdown.revoked : selectedCodes).map(code => (
                <span
                  key={code}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-mono font-semibold bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300"
                >
                  {code}
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-200 dark:border-gray-800">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setBulkDeleteRevokedModalOpen(false)}
              disabled={actionLoading}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={submitBulkDeleteRevoked}
              disabled={actionLoading}
              className="bg-red-600 hover:bg-red-700 text-white rounded-xl font-semibold"
            >
              {actionLoading ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  Deleting & Resetting...
                </>
              ) : (
                <>
                  <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                  Delete Revoked & Make Available ({selectedBreakdown.revoked.length || selectedCodes.length})
                </>
              )}
            </Button>
          </div>
        </div>
      </Modal>

      {/* MODAL 8: Last 5 Bulk Upload Excel Sheets History */}
      <Modal
        open={bulkHistoryOpen}
        onClose={() => setBulkHistoryOpen(false)}
        title="Bulk Upload History (Last 5 Excel Sheets)"
        size="xl"
        maximizable
      >
        <div className="space-y-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Shows the 5 most recent bulk-allocated Excel batches. Expand any batch to inspect its trainees or re-download the spreadsheet.
          </p>

          {bulkHistoryLoading ? (
            <div className="py-12 text-center text-gray-400 text-xs">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-500" />
              Loading last 5 bulk upload batches...
            </div>
          ) : bulkHistoryBatches.length === 0 ? (
            <div className="py-10 text-center rounded-2xl border border-dashed border-gray-200 dark:border-gray-800 text-xs text-gray-500 dark:text-gray-400">
              <FileSpreadsheet className="w-8 h-8 mx-auto mb-2 text-gray-300 dark:text-gray-600" />
              No bulk upload Excel batches found yet.
            </div>
          ) : (
            <div className="space-y-3">
              {bulkHistoryBatches.map((batch, idx) => {
                const isExpanded = expandedBatchId === batch.id
                return (
                  <div
                    key={batch.id}
                    className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 overflow-hidden shadow-sm"
                  >
                    <div className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gray-50/70 dark:bg-gray-800/40">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 font-bold text-xs">
                          #{idx + 1}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-bold text-gray-900 dark:text-white truncate">
                              {batch.fileName}
                            </p>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                              {batch.count} Trainee{batch.count === 1 ? '' : 's'}
                            </span>
                            <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded bg-orange-50 text-orange-700 border border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800">
                              {batch.slotRange}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 flex-wrap text-[11px] text-gray-500 dark:text-gray-400 mt-1">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {new Date(batch.allocatedAt).toLocaleString()}
                            </span>
                            {batch.uploadedBy && (
                              <span className="inline-flex items-center gap-1">
                                <User className="w-3 h-3" />
                                Uploaded by {batch.uploadedBy}
                              </span>
                            )}
                            <span className="text-[10px] text-gray-400">
                              {batch.source === 'audit_log' ? 'Logged upload' : 'Grouped allocation batch'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setExpandedBatchId(isExpanded ? null : batch.id)}
                          className="h-8 px-2.5 text-xs rounded-xl"
                        >
                          <ChevronRight className={`w-3.5 h-3.5 mr-1 transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                          {isExpanded ? 'Hide Rows' : 'View Rows'}
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => handleDownloadHistoryBatchExcel(batch)}
                          className="h-8 px-3 text-xs rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                          <Download className="w-3.5 h-3.5 mr-1.5" />
                          Download .xlsx
                        </Button>
                      </div>
                    </div>

                    {isExpanded && batch.rows && batch.rows.length > 0 && (
                      <div
                        tabIndex={0}
                        role="region"
                        aria-label={`Batch ${idx + 1} rows`}
                        className="max-h-64 overflow-auto overscroll-contain border-t border-gray-200 dark:border-gray-800"
                      >
                        <table className="w-full text-xs text-left border-collapse">
                          <thead className="bg-gray-100/90 dark:bg-gray-800/80 text-[10px] uppercase text-gray-500 dark:text-gray-300 sticky top-0 z-10 font-semibold">
                            <tr>
                              <th className="px-3 py-2">Slot</th>
                              <th className="px-3 py-2">Trainee</th>
                              <th className="px-3 py-2">Login Email</th>
                              <th className="px-3 py-2">Temp Password</th>
                              <th className="px-3 py-2">Personal Email</th>
                              <th className="px-3 py-2">Mobile</th>
                              <th className="px-3 py-2">Role</th>
                              <th className="px-3 py-2">Team Leader</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200 dark:divide-gray-800 [&_td]:align-top">
                            {batch.rows.map((r, rIdx) => (
                              <tr key={`${r.internCode}-${rIdx}`} className="bg-white dark:bg-gray-900">
                                <td className="px-3 py-2 font-mono font-bold text-orange-600 whitespace-nowrap">
                                  {r.internCode}
                                </td>
                                <td className="px-3 py-2 font-medium text-gray-900 dark:text-white">
                                  {r.internName}
                                </td>
                                <td className="px-3 py-2 font-mono text-gray-600 dark:text-gray-300 whitespace-nowrap">
                                  {r.loginEmail}
                                </td>
                                <td className="px-3 py-2 whitespace-nowrap">
                                  {r.temporaryPassword ? (
                                    <div className="inline-flex items-center gap-1">
                                      <span className="font-mono font-bold text-[11px] text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/40 px-1.5 py-0.5 rounded border border-orange-200 dark:border-orange-800 select-all">
                                        {r.temporaryPassword}
                                      </span>
                                      <button
                                        type="button"
                                        title="Copy temporary password"
                                        onClick={() => handleCopy(r.temporaryPassword!, `hist-pass-${batch.id}-${rIdx}`)}
                                        className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500"
                                      >
                                        {copiedKey === `hist-pass-${batch.id}-${rIdx}` ? (
                                          <Check className="w-3 h-3 text-emerald-600" />
                                        ) : (
                                          <Copy className="w-3 h-3" />
                                        )}
                                      </button>
                                    </div>
                                  ) : (
                                    <span className="text-[10px] text-gray-400 italic">
                                      {r.passwordStatus || 'Not stored'}
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-2 font-mono text-gray-600 dark:text-gray-300 break-all">
                                  {r.internEmail}
                                </td>
                                <td className="px-3 py-2 font-mono text-gray-600 dark:text-gray-300 whitespace-nowrap">
                                  {r.internMobile || '—'}
                                </td>
                                <td className="px-3 py-2 whitespace-nowrap">
                                  <span
                                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                      r.isLeadGen || r.internRole === 'LEAD_GEN'
                                        ? 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800'
                                        : 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800'
                                    }`}
                                  >
                                    {formatRoleLabel(r)}
                                  </span>
                                </td>
                                <td className="px-3 py-2 text-gray-700 dark:text-gray-300 whitespace-nowrap">
                                  {r.teamLeaderName || '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          <div className="flex justify-end pt-2 border-t border-gray-200 dark:border-gray-800">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setBulkHistoryOpen(false)}
              className="rounded-xl"
            >
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
