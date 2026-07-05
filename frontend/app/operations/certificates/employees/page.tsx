'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { Award, CheckCircle2, Download, Eye, FileText, Mail, Search, UserCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import {
  HRDataState,
  HRField,
  HRPageHeader,
  HRStatus,
  HRTd,
  HRTable,
  HRTh,
  formatDate,
  hrInputClass,
} from '@/components/hr/hr-ui'
import { authFetch, getVerifiedAuth } from '@/lib/auth'
import { apiUrl } from '@/lib/api-base'

function getWhatsAppMessage(studentName: string, courseName: string, certificateType: string, downloadUrl: string): string {
  const type = certificateType ? certificateType.trim().toLowerCase() : ''

  if (type === 'internship completion' || type === 'internship') {
    return [
      `Dear *${studentName}*,`,
      '',
      `Greetings from *ADYAPAN*.`,
      '',
      `We are pleased to share your Internship Certificate in recognition of your successful completion of the internship program with our organization. Your dedication, commitment, and contributions throughout the internship period have been greatly appreciated.`,
      '',
      `Please find your Internship Certificate at the link below. We congratulate you on this achievement and wish you continued success in your academic and professional journey.`,
      '',
      `Certificate Link: ${downloadUrl}`,
      '',
      `Thank you for being a part of *ADYAPAN*.`,
      '',
      `Best regards,`,
      `*ADYAPAN Team*`
    ].join('\n')
  } else if (type === 'course completion' || type === 'course') {
    return [
      `Dear *${studentName}*,`,
      '',
      `Greetings from *ADYAPAN*.`,
      '',
      `Congratulations on successfully completing the *${courseName}* program. Your hard work, dedication, and commitment to learning have been commendable.`,
      '',
      `Please find your Course Completion Certificate at the link below. We hope the knowledge and skills gained during this program contribute significantly to your future growth and success.`,
      '',
      `Certificate Link: ${downloadUrl}`,
      '',
      `We wish you all the best in your future endeavors.`,
      '',
      `Best regards,`,
      `*ADYAPAN Team*`
    ].join('\n')
  } else if (type === 'project completion' || type === 'project') {
    return [
      `Dear *${studentName}*,`,
      '',
      `Greetings from *ADYAPAN*.`,
      '',
      `We are delighted to recognize your successful completion of the *${courseName}* project. Your efforts, technical skills, and dedication demonstrated throughout the project have been truly appreciated.`,
      '',
      `Please find your Project Completion Certificate at the link below. We congratulate you on this accomplishment and wish you continued success in your future projects and career.`,
      '',
      `Certificate Link: ${downloadUrl}`,
      '',
      `Thank you for your valuable contribution.`,
      '',
      `Best regards,`,
      `*ADYAPAN Team*`
    ].join('\n')
  } else if (type === 'best performer') {
    return [
      `Dear *${studentName}*,`,
      '',
      `Greetings from *ADYAPAN*.`,
      '',
      `Congratulations on being recognized as the Best Performer. This award reflects your exceptional dedication, outstanding performance, leadership qualities, and commitment to excellence.`,
      '',
      `Please find your Best Performer Certificate at the link below. We are proud of your achievements and appreciate your remarkable contribution.`,
      '',
      `Certificate Link: ${downloadUrl}`,
      '',
      `We wish you continued success and many more accomplishments in the future.`,
      '',
      `Best regards,`,
      `*ADYAPAN Team*`
    ].join('\n')
  } else if (type === 'employee certificate' || type === 'employee') {
    return [
      `Dear *${studentName}*,`,
      '',
      `Greetings from *ADYAPAN*.`,
      '',
      `We are pleased to present you with this Employee Certificate in recognition of your dedication, commitment, and valuable contributions to our organization. Your professionalism, hard work, and consistent efforts have played an important role in achieving our organizational goals.`,
      '',
      `Please check your Employee Certificate at the link below. We sincerely appreciate your contributions and thank you for being an integral part of our team.`,
      '',
      `Certificate Link: ${downloadUrl}`,
      '',
      `We wish you continued success, growth, and many more achievements in your professional journey.`,
      '',
      `Congratulations and best wishes for your future endeavors.`,
      '',
      `Warm regards,`,
      `*ADYAPAN*`
    ].join('\n')
  } else {
    // Default fallback
    const hasCertWord = (certificateType || 'Certificate').toLowerCase().includes('certificate')
    const certLabel = hasCertWord ? (certificateType || 'Certificate') : `${certificateType} certificate`
    return [
      `Dear *${studentName}*,`,
      '',
      `Greetings from *ADYAPAN*.`,
      '',
      `Congratulations! We are absolutely thrilled to present your official *${certLabel}* for *${courseName}*.`,
      '',
      `Please find your Certificate at the link below. Your hard work, dedication, and learning journey have successfully culminated in this achievement.`,
      '',
      `Certificate Link: ${downloadUrl}`,
      '',
      `Keep up the fantastic work, and we wish you the absolute best in your future career endeavors!`,
      '',
      `Best regards,`,
      `*ADYAPAN Team*`
    ].join('\n')
  }
}

function addDuration(date: Date, amount: number, unit: string): string {
  const result = new Date(date)
  switch (unit) {
    case 'year':
      result.setFullYear(result.getFullYear() + amount)
      break
    case 'month':
      result.setMonth(result.getMonth() + amount)
      break
    case 'week':
      result.setDate(result.getDate() + amount * 7)
      break
    case 'day':
      result.setDate(result.getDate() + amount)
      break
  }
  return result.toISOString().split('T')[0]
}

function calculateEndDate(startDateStr: string, durationStr: string): string {
  if (!startDateStr) return ''
  const date = new Date(startDateStr)
  if (isNaN(date.getTime())) return ''

  const cleanDuration = durationStr.trim().toLowerCase()
  const match = cleanDuration.match(/^(\d+)\s*(month|week|day|year)s?/i)
  if (!match) {
    const fallbackMatch = cleanDuration.match(/(\d+)\s*(month|week|day|year)s?/i)
    if (!fallbackMatch) return ''
    return addDuration(date, parseInt(fallbackMatch[1], 10), fallbackMatch[2])
  }
  return addDuration(date, parseInt(match[1], 10), match[2])
}

type AuditLog = {
  id: string
  action: string
  userId: string
  userName: string
  userEmail: string
  createdAt: string
}

type Certificate = {
  id: string
  certificateId: string
  studentName: string // maps to Employee Name
  email: string
  contactNumber?: string
  courseName: string // maps to Role / Designation
  duration: string
  startDate: string
  endDate: string
  issueDate: string
  certificateType: string
  pdfPath: string
  status: string
  createdAt: string
  auditLogs?: AuditLog[]
}

type CertificatesPayload = {
  success: boolean
  certificates: Certificate[]
  pagination?: {
    page: number
    limit: number
    total: number
  }
}

type Template = {
  id: string
  templateName: string
  certificateType: string
  filePath: string
  active: boolean
  createdAt: string
}

const emptyPayload: CertificatesPayload = { success: true, certificates: [] }

export default function EmployeeCertificatesPage() {
  const [authorized, setAuthorized] = useState(false)
  const [authChecked, setAuthChecked] = useState(false)
  const [data, setData] = useState(emptyPayload)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')

  // Issuance modal state
  const [open, setOpen] = useState(false)
  const [studentName, setStudentName] = useState('') // Employee Name
  const [email, setEmail] = useState('')
  const [contactNumber, setContactNumber] = useState('')
  const [courseName, setCourseName] = useState('') // Role / Designation
  const [duration, setDuration] = useState('1 Year')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [issueDate, setIssueDate] = useState(new Date().toISOString().split('T')[0])
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  // View details modal state
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [selectedCertificate, setSelectedCertificate] = useState<Certificate | null>(null)
  const [detailsLoading, setDetailsLoading] = useState(false)

  // Active templates cache to validate issuance
  const [activeTemplates, setActiveTemplates] = useState<Template[]>([])
  const [sendingEmailId, setSendingEmailId] = useState<string | null>(null)

  async function reload() {
    setLoading(true)
    setError('')
    try {
      const url = new URL('/certificates', window.location.origin)
      if (query.trim()) url.searchParams.set('q', query.trim())
      url.searchParams.set('type', 'Employee Certificate')
      if (statusFilter !== 'ALL') url.searchParams.set('status', statusFilter)

      const response = await authFetch(url.pathname + url.search)
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.message || `Request failed with HTTP ${response.status}`)
      setData(payload as CertificatesPayload)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load certificates')
    } finally {
      setLoading(false)
    }
  }

  async function loadActiveTemplates() {
    try {
      const response = await authFetch('/certificates/templates?active=true')
      const payload = await response.json().catch(() => ({}))
      if (response.ok && payload.templates) {
        setActiveTemplates(payload.templates)
      }
    } catch (err) {
      console.error('Failed to load active templates:', err)
    }
  }

  useEffect(() => {
    let active = true
    async function checkAccess() {
      const verified = await getVerifiedAuth()
      if (!active) return
      const isAuthorized = verified?.role === 'operational_head' || verified?.role === 'superadmin' || verified?.role === 'admin'
      setAuthorized(isAuthorized)
      setAuthChecked(true)
      if (isAuthorized) {
        void reload()
        void loadActiveTemplates()
      } else {
        setLoading(false)
      }
    }
    void checkAccess()
    return () => {
      active = false
    }
  }, [statusFilter]) // reload when status filter changes

  // Auto-calculate end date when startDate or duration changes
  useEffect(() => {
    if (startDate && duration) {
      const calculated = calculateEndDate(startDate, duration)
      if (calculated) {
        setEndDate(calculated)
      }
    }
  }, [startDate, duration])

  // Trigger search on Enter key
  const handleSearchKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      void reload()
    }
  }

  function openIssuance() {
    setStudentName('')
    setEmail('')
    setContactNumber('')
    setCourseName('')
    setDuration('1 Year')
    setStartDate('')
    setEndDate('')
    setIssueDate(new Date().toISOString().split('T')[0])
    setFormError('')
    setOpen(true)
    void loadActiveTemplates() // Refresh templates when opening modal
  }

  const canSave = useMemo(() => {
    return activeTemplates.some(t => t.certificateType === 'Employee Certificate')
  }, [activeTemplates])

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setFormError('')

    try {
      const activeTemplate = activeTemplates.find(t => t.certificateType === 'Employee Certificate')
      if (!activeTemplate) {
        throw new Error("No active template found for 'Employee Certificate'. Please activate a template under Templates page first.")
      }

      const payload = {
        studentName,
        email: email.trim().toLowerCase(),
        contactNumber: contactNumber.trim() || undefined,
        courseName,
        duration,
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(endDate).toISOString(),
        issueDate: new Date(issueDate).toISOString(),
        certificateType: 'Employee Certificate',
        pdfPath: activeTemplate.filePath,
        status: 'ISSUED',
      }

      const response = await authFetch('/certificates/create', {
        method: 'POST',
        body: JSON.stringify(payload),
      })

      const result = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(result.message || 'Unable to create employee certificate')
      }

      void reload()
      setOpen(false)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create employee certificate')
    } finally {
      setSaving(false)
    }
  }

  async function viewDetails(certificateId: string) {
    setDetailsLoading(true)
    setDetailsOpen(true)
    try {
      const response = await authFetch(`/certificates/${certificateId}`)
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.message || `HTTP ${response.status}`)
      setSelectedCertificate(payload.certificate as Certificate)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Unable to load certificate audit logs')
      setDetailsOpen(false)
    } finally {
      setDetailsLoading(false)
    }
  }

  async function handleDownload(certificateId: string) {
    try {
      const response = await authFetch(`/certificates/download/${certificateId}`)
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}))
        throw new Error(payload.message || `Download failed with HTTP ${response.status}`)
      }
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${certificateId}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to download certificate')
      console.error('Failed to trigger download:', err)
    }
  }

  async function handleSendEmail(certificateId: string) {
    setSendingEmailId(certificateId)
    try {
      const response = await authFetch('/certificates/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ certificateId }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.message || 'Failed to send certificate email')
      alert(result.message || 'Certificate sent successfully!')
      void reload()
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to send email')
    } finally {
      setSendingEmailId(null)
    }
  }

  const handleWhatsAppShare = async (cert: Certificate) => {
    let phone = cert.contactNumber ? cert.contactNumber.replace(/[^0-9]/g, '') : ''
    if (phone.startsWith('0')) {
      phone = phone.substring(1)
    }
    if (phone.length === 10) {
      phone = '91' + phone
    }
    const rawUrl = apiUrl(`/public/certificates/download/${cert.certificateId}`)
    const downloadUrl = rawUrl.startsWith('http') ? rawUrl : `${window.location.origin}${rawUrl}`
    const message = getWhatsAppMessage(cert.studentName, cert.courseName, cert.certificateType, downloadUrl)

    try {
      // Try to share the physical PDF file directly via Web Share API if supported
      const response = await authFetch(`/certificates/download/${cert.certificateId}`)
      if (response.ok) {
        const blob = await response.blob()
        const file = new File([blob], `${cert.certificateId}.pdf`, { type: 'application/pdf' })

        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: 'Certificate',
            text: message,
          })
          return
        }
      }
    } catch (err) {
      console.warn('Native sharing not available, falling back to link share:', err)
    }

    // Fallback: Open WhatsApp URL with the clickable public download link
    const encodedText = encodeURIComponent(message)
    const whatsappUrl = `https://wa.me/${phone}?text=${encodedText}`
    window.open(whatsappUrl, '_blank')
  }

  if (!authChecked || (loading && data.certificates.length === 0)) {
    return (
      <div className="space-y-6 p-4 sm:p-6">
        <HRPageHeader title="Employee Certificates" description="Manage and issue employee experience and completion certificates." />
        <HRDataState loading error="" empty={false}><div /></HRDataState>
      </div>
    )
  }

  if (!authorized) {
    return (
      <div className="space-y-6 p-4 sm:p-6">
        <HRPageHeader title="Employee Certificates" description="Manage and issue employee experience and completion certificates." />
        <HRDataState loading={false} error="Only authorized HR users can manage employee certificates." empty={false}><div /></HRDataState>
      </div>
    )
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <HRPageHeader
        title="Employee Certificates"
        description="Verify, issue, download, and audit employee credentials."
        actionLabel="Create Certificate"
        onAction={openIssuance}
        onRefresh={reload}
      />

      {/* Filters bar */}
      <div className="grid gap-3 rounded-2xl border border-gray-200 bg-white p-4 sm:grid-cols-[1fr_200px_100px] dark:border-gray-800 dark:bg-gray-900">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            onKeyDown={handleSearchKeyPress}
            placeholder="Search by ID, name, email or role... (Press Enter)"
            className={`${hrInputClass} pl-9`}
          />
        </div>
        <select value={statusFilter} onChange={event => setStatusFilter(event.target.value)} className={hrInputClass}>
          <option value="ALL">All statuses</option>
          <option value="ISSUED">Issued</option>
          <option value="NOT_ISSUED">Not Issued</option>
        </select>
        <Button onClick={reload} className="bg-orange-500 hover:bg-orange-600 text-white w-full h-10 rounded-xl font-bold">
          Search
        </Button>
      </div>

      <HRDataState
        loading={loading}
        error={error}
        empty={data.certificates.length === 0}
        emptyLabel="No employee certificates matched your search criteria."
        onRetry={reload}
      >
        <HRTable>
          <thead>
            <tr>
              <HRTh>Certificate ID</HRTh>
              <HRTh>Employee</HRTh>
              <HRTh>Role / Designation</HRTh>
              <HRTh>Status</HRTh>
              <HRTh>Issue Date</HRTh>
              <HRTh>Actions</HRTh>
            </tr>
          </thead>
          <tbody>
            {data.certificates.map(cert => (
              <tr key={cert.id} className="border-t border-gray-100 hover:bg-gray-50/60 dark:border-gray-800 dark:hover:bg-gray-800/40">
                <HRTd className="font-mono text-xs font-semibold text-gray-900 dark:text-gray-100">
                  {cert.certificateId}
                </HRTd>
                <HRTd>
                  <div>
                    <p className="font-semibold text-gray-900 dark:text-gray-100">{cert.studentName}</p>
                    <p className="text-xs text-gray-400">{cert.email}</p>
                    {cert.contactNumber && (
                      <p className="text-xs text-gray-400 font-mono">{cert.contactNumber}</p>
                    )}
                  </div>
                </HRTd>
                <HRTd>
                  <div>
                    <p className="font-medium">{cert.courseName}</p>
                    <p className="text-xs text-gray-400">{cert.duration}</p>
                  </div>
                </HRTd>
                <HRTd>
                  {(() => {
                    const hasBeenSent = cert.auditLogs?.some(log => log.action === 'EMAIL_SENT')
                    const displayStatus = cert.status === 'REVOKED' ? 'REVOKED' : (hasBeenSent ? 'ISSUED' : 'NOT_ISSUED')
                    return <HRStatus value={displayStatus} />
                  })()}
                </HRTd>
                <HRTd>{formatDate(cert.issueDate)}</HRTd>
                <HRTd>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      title="View Details & Audit Logs"
                      onClick={() => void viewDetails(cert.certificateId)}
                    >
                      <Eye className="h-4 w-4 text-gray-500" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      title="Download PDF"
                      onClick={() => void handleDownload(cert.certificateId)}
                    >
                      <Download className="h-4 w-4 text-orange-500" />
                    </Button>
                    {(() => {
                      const hasBeenSent = cert.auditLogs?.some(log => log.action === 'EMAIL_SENT')
                      return (
                        <Button
                          variant="ghost"
                          size="icon"
                          title={hasBeenSent ? "Certificate Sent (Send Again)" : "Send Certificate via Email"}
                          onClick={() => void handleSendEmail(cert.certificateId)}
                          disabled={sendingEmailId === cert.certificateId}
                        >
                          <Mail
                            className={`h-4 w-4 text-gray-900 dark:text-gray-100 ${hasBeenSent ? 'fill-orange-500' : ''
                              } ${sendingEmailId === cert.certificateId ? 'animate-pulse' : ''}`}
                          />
                        </Button>
                      )
                    })()}
                    <Button
                      variant="ghost"
                      size="icon"
                      title="Share via WhatsApp"
                      onClick={() => handleWhatsAppShare(cert)}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        className="h-4 w-4 text-emerald-600 fill-emerald-600"
                        xmlns="http://www.w3.org/2000/svg"
                      >
                        <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.06 5.348 5.397.01 12.008.01c3.202.001 6.212 1.246 8.477 3.514 2.266 2.268 3.507 5.28 3.505 8.484-.004 6.657-5.34 11.997-11.953 11.997-2.005-.001-3.973-.502-5.724-1.457L0 24zm6.59-4.846c1.6.95 3.188 1.449 4.825 1.451 5.436 0 9.86-4.37 9.864-9.799.002-2.63-1.023-5.101-2.885-6.965C16.528 1.977 14.07 .953 11.453.953 6.014.953 1.59 5.324 1.588 10.756c-.001 1.674.452 3.3 1.311 4.757L1.901 20.8l5.35-1.401c1.39.757 2.82 1.156 4.396 1.156zm12.39-7.234c-.308-.154-1.82-.9-2.1-.998-.28-.098-.485-.146-.689.155-.203.3-.787.998-.964 1.201-.177.203-.355.228-.663.074-1.282-.64-2.186-1.12-3.048-2.597-.226-.388.226-.361.649-1.202.07-.145.034-.27-.018-.374-.052-.104-.485-1.171-.664-1.602-.176-.424-.37-.366-.508-.373-.13-.007-.28-.008-.43-.008-.15 0-.393.056-.598.28-.205.224-.783.765-.783 1.866 0 1.1.8 2.167.912 2.316.113.15 1.574 2.41 3.817 3.38.533.23 1.01.383 1.353.493.535.17 1.022.146 1.406.089.429-.064 1.82-.744 2.078-1.46.257-.717.257-1.332.18-1.46-.078-.128-.283-.204-.59-.358z" />
                      </svg>
                    </Button>
                  </div>
                </HRTd>
              </tr>
            ))}
          </tbody>
        </HRTable>
      </HRDataState>

      {/* Modal: Create Employee Certificate */}
      <Modal open={open} onClose={() => setOpen(false)} title="Create Employee Certificate" size="lg">
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <HRField label="Employee Name">
              <input
                required
                value={studentName}
                onChange={event => setStudentName(event.target.value)}
                className={hrInputClass}
                placeholder="Example: John Doe"
              />
            </HRField>
            <HRField label="Employee Email Address">
              <input
                required
                type="email"
                value={email}
                onChange={event => setEmail(event.target.value)}
                className={hrInputClass}
                placeholder="Example: john.doe@example.com"
              />
            </HRField>
            <HRField label="Employee Contact Number">
              <input
                type="text"
                value={contactNumber}
                onChange={event => setContactNumber(event.target.value)}
                className={hrInputClass}
                placeholder="Example: +919876543210"
              />
            </HRField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <HRField label="Role / Designation">
              <input
                required
                value={courseName}
                onChange={event => setCourseName(event.target.value)}
                className={hrInputClass}
                placeholder="Example: Senior Software Engineer"
              />
            </HRField>
            <HRField label="Employment Duration">
              <input
                required
                value={duration}
                onChange={event => setDuration(event.target.value)}
                className={hrInputClass}
                placeholder="Example: 1 Year / 2 Years / Permanent"
              />
            </HRField>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <HRField label="Employment Start Date">
              <input
                required
                type="date"
                value={startDate}
                onChange={event => setStartDate(event.target.value)}
                className={hrInputClass}
              />
            </HRField>
            <HRField label="Employment End Date">
              <input
                required
                type="date"
                value={endDate}
                onChange={event => setEndDate(event.target.value)}
                className={hrInputClass}
              />
            </HRField>
            <HRField label="Date of Issue">
              <input
                required
                type="date"
                value={issueDate}
                onChange={event => setIssueDate(event.target.value)}
                className={hrInputClass}
              />
            </HRField>
          </div>

          {/* Active template validator notice */}
          {(() => {
            const hasTemplate = activeTemplates.some(t => t.certificateType === 'Employee Certificate')
            if (hasTemplate) {
              return (
                <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-xs text-emerald-800 flex items-center gap-2 dark:border-emerald-950/40 dark:bg-emerald-950/20 dark:text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                  <span>
                    Active template found for 'Employee Certificate'. Ready to create.
                  </span>
                </div>
              )
            } else {
              return (
                <div className="rounded-xl border border-red-100 bg-red-50 p-3 text-xs text-red-800 dark:border-red-950/40 dark:bg-red-950/20 dark:text-red-300">
                  <span>
                    ⚠️ No active template found for <strong>Employee Certificate</strong>. Please upload and activate the template under the Templates page first.
                  </span>
                </div>
              )
            }
          })()}

          {formError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{formError}</p>}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end border-t border-gray-100 pt-4 mt-6 dark:border-gray-800">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              disabled={saving || !canSave}
              className="bg-orange-500 text-white hover:bg-orange-600 font-bold"
            >
              {saving ? 'Creating...' : 'Create Certificate'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: View Details & Audit Log */}
      <Modal open={detailsOpen} onClose={() => setDetailsOpen(false)} title="Certificate Audit Log & Details" size="lg">
        {detailsLoading && (
          <div className="flex h-48 items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" />
          </div>
        )}

        {!detailsLoading && selectedCertificate && (
          <div className="space-y-6">
            <div className="grid gap-4 rounded-xl border border-gray-100 bg-gray-50/50 p-4 sm:grid-cols-2 dark:border-gray-800 dark:bg-gray-900/40">
              <div>
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Credential ID</p>
                <p className="font-mono text-sm text-gray-900 dark:text-gray-100 font-semibold">{selectedCertificate.certificateId}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Status</p>
                <p className="mt-0.5">
                  <HRStatus
                    value={
                      selectedCertificate.status === 'REVOKED'
                        ? 'REVOKED'
                        : selectedCertificate.auditLogs?.some(log => log.action === 'EMAIL_SENT')
                          ? 'ISSUED'
                          : 'NOT_ISSUED'
                    }
                  />
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Employee Name</p>
                <p className="text-sm text-gray-900 dark:text-gray-100 font-medium">{selectedCertificate.studentName}</p>
                <p className="text-xs text-gray-400">{selectedCertificate.email}</p>
                {selectedCertificate.contactNumber && (
                  <p className="text-xs text-gray-400 font-mono">Phone: {selectedCertificate.contactNumber}</p>
                )}
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Employment Info</p>
                <p className="text-sm text-gray-900 dark:text-gray-100 font-medium">{selectedCertificate.courseName}</p>
                <p className="text-xs text-gray-400">{selectedCertificate.duration}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Employment Period</p>
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  {formatDate(selectedCertificate.startDate)} — {formatDate(selectedCertificate.endDate)}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Issued Date</p>
                <p className="text-sm text-gray-600 dark:text-gray-300">{formatDate(selectedCertificate.issueDate)}</p>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100 mb-3 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-orange-500" />
                History & Audit Trail
              </h3>

              <div className="relative border-l border-gray-200 dark:border-gray-800 ml-3 pl-5 space-y-4">
                {selectedCertificate.auditLogs && selectedCertificate.auditLogs.length > 0 ? (
                  selectedCertificate.auditLogs.map((log) => (
                    <div key={log.id} className="relative">
                      {/* Timeline Dot */}
                      <span className="absolute -left-[27px] top-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-orange-100 ring-4 ring-white dark:bg-orange-950 dark:ring-gray-950">
                        <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="inline-flex rounded-md bg-orange-50 px-2 py-0.5 text-xs font-semibold text-orange-600 dark:bg-orange-950/40 dark:text-orange-400">
                            {log.action}
                          </span>
                          <span className="text-xs text-gray-400">{formatDate(log.createdAt)}</span>
                        </div>
                        <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">
                          Performed by: <strong>{log.userName}</strong> ({log.userEmail})
                        </p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-gray-400 italic">No audit records found.</p>
                )}
              </div>
            </div>

            <div className="flex justify-between items-center border-t border-gray-100 pt-4 mt-6 dark:border-gray-800">
              <Button
                variant="outline"
                size="sm"
                className="text-orange-500 hover:text-orange-600"
                onClick={() => void handleDownload(selectedCertificate.certificateId)}
              >
                <Download className="mr-2 h-4 w-4" />
                Download PDF File
              </Button>
              <Button type="button" onClick={() => setDetailsOpen(false)}>Close</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
