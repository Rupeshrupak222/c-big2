'use client'

import React, { useEffect, useState } from 'react'
import { Award, CheckCircle2, Download, FileSpreadsheet, AlertTriangle, Upload, RefreshCw, X, ArrowLeft, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  HRDataState,
  HRField,
  HRPageHeader,
  HRTd,
  HRTable,
  HRTh,
  formatDate,
  hrInputClass,
} from '@/components/hr/hr-ui'
import { authFetch, getVerifiedAuth } from '@/lib/auth'
import Link from 'next/link'
import * as XLSX from 'xlsx'

const CERTIFICATE_TYPES = [
  'Internship Completion',
  'Course Completion',
  'Project Completion',
  'Best Performer',
  'Employee Certificate',
]

type Template = {
  id: string
  templateName: string
  certificateType: string
  filePath: string
  active: boolean
  createdAt: string
}

type ParsedRecord = {
  studentName?: string
  email?: string
  contactNumber?: string
  courseName?: string
  duration?: string
  startDate?: string
  endDate?: string
  issueDate?: string
  certificateType?: string
  
  // validation status
  isValid: boolean
  errors: string[]
  pdfPath?: string
}

export default function BulkCertificatesPage() {
  const [authorized, setAuthorized] = useState(false)
  const [authChecked, setAuthChecked] = useState(false)
  const [loading, setLoading] = useState(true)
  const [activeTemplates, setActiveTemplates] = useState<Template[]>([])
  
  const [defaultType, setDefaultType] = useState(CERTIFICATE_TYPES[0])
  const [records, setRecords] = useState<ParsedRecord[]>([])
  const [fileName, setFileName] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const [parseError, setParseError] = useState('')
  
  const [submitting, setSubmitting] = useState(false)
  const [submitResult, setSubmitResult] = useState<{
    success: boolean
    counts: { requested: number; created: number; failed: number }
    failedDetails: Array<{ studentName: string; email: string; message: string }>
  } | null>(null)

  async function loadActiveTemplates() {
    try {
      const response = await authFetch('/certificates/templates?active=true')
      const payload = await response.json().catch(() => ({}))
      if (response.ok && payload.templates) {
        setActiveTemplates(payload.templates)
      }
    } catch (err) {
      console.error('Failed to load active templates:', err)
    } finally {
      setLoading(false)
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
        void loadActiveTemplates()
      } else {
        setLoading(false)
      }
    }
    void checkAccess()
    return () => {
      active = false
    }
  }, [])

  const downloadSampleExcel = () => {
    const sampleData = [
      {
        'Student Name': 'Rohan Sharma',
        'Email': 'rohan.sharma@example.com',
        'Contact Number': '9876543210',
        'Course Name': 'Full Stack Web Development',
        'Duration': '3 Months',
        'Start Date': '2026-01-01',
        'End Date': '2026-03-31',
        'Issue Date': '2026-04-01',
        'Certificate Type': 'Course Completion'
      },
      {
        'Student Name': 'Sneha Patel',
        'Email': 'sneha.patel@example.com',
        'Contact Number': '9876543211',
        'Course Name': 'Data Science & AI',
        'Duration': '6 Months',
        'Start Date': '2026-01-01',
        'End Date': '2026-06-30',
        'Issue Date': '2026-07-01',
        'Certificate Type': 'Internship Completion'
      }
    ]
    const worksheet = XLSX.utils.json_to_sheet(sampleData)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Bulk Certificates Sample')

    const maxProps = [
      { wch: 20 }, // Student Name
      { wch: 25 }, // Email
      { wch: 15 }, // Contact Number
      { wch: 30 }, // Course Name
      { wch: 12 }, // Duration
      { wch: 12 }, // Start Date
      { wch: 12 }, // End Date
      { wch: 12 }, // Issue Date
      { wch: 22 }, // Certificate Type
    ]
    worksheet['!cols'] = maxProps

    XLSX.writeFile(workbook, 'bulk_certificates_sample.xlsx')
  }

  const normalizeHeadersAndValidate = (jsonData: any[], templatesList: Template[]) => {
    const getVal = (row: any, keys: string[]) => {
      for (const key of keys) {
        const foundKey = Object.keys(row).find(
          k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === key.toLowerCase().replace(/[^a-z0-9]/g, '')
        )
        if (foundKey && row[foundKey] !== undefined) {
          return String(row[foundKey]).trim()
        }
      }
      return undefined
    }

    const validated: ParsedRecord[] = jsonData.map(row => {
      const studentName = getVal(row, ['studentname', 'name', 'student'])
      const email = getVal(row, ['email', 'emailaddress', 'mail'])
      const contactNumber = getVal(row, ['contactnumber', 'phone', 'phonenumber', 'contact'])
      const courseName = getVal(row, ['coursename', 'course', 'subject'])
      const duration = getVal(row, ['duration', 'period']) || '3 Months'
      const startDate = getVal(row, ['startdate', 'start'])
      const endDate = getVal(row, ['enddate', 'end'])
      const issueDate = getVal(row, ['issuedate', 'issue']) || new Date().toISOString().split('T')[0]
      const certificateType = getVal(row, ['certificatetype', 'type', 'certtype']) || defaultType

      const errors: string[] = []
      if (!studentName) errors.push('Student Name is required')
      if (!email) {
        errors.push('Email is required')
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.push('Invalid email address format')
      }
      if (!courseName) errors.push('Course Name is required')
      if (!startDate) {
        errors.push('Start Date is required')
      } else if (isNaN(Date.parse(startDate))) {
        errors.push('Start Date must be a valid date (YYYY-MM-DD)')
      }
      if (!endDate) {
        errors.push('End Date is required')
      } else if (isNaN(Date.parse(endDate))) {
        errors.push('End Date must be a valid date (YYYY-MM-DD)')
      }

      // Match template
      const matchedTemplate = templatesList.find(t => t.certificateType.toLowerCase() === certificateType.toLowerCase())
      let pdfPath = ''
      if (!matchedTemplate) {
        errors.push(`No active template found for certificate type: "${certificateType}"`)
      } else {
        pdfPath = matchedTemplate.filePath
      }

      return {
        studentName,
        email,
        contactNumber,
        courseName,
        duration,
        startDate,
        endDate,
        issueDate,
        certificateType: matchedTemplate ? matchedTemplate.certificateType : certificateType,
        isValid: errors.length === 0,
        errors,
        pdfPath
      }
    })

    return validated
  }

  const handleFile = (file: File) => {
    setFileName(file.name)
    setParseError('')
    setSubmitResult(null)
    
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const bstr = e.target?.result
        const workbook = XLSX.read(bstr, { type: 'binary' })
        const sheetName = workbook.SheetNames[0]
        const worksheet = workbook.Sheets[sheetName]
        const rawJson = XLSX.utils.sheet_to_json(worksheet)
        
        if (rawJson.length === 0) {
          setParseError('The uploaded excel sheet has no records.')
          setRecords([])
          return
        }

        const parsed = normalizeHeadersAndValidate(rawJson, activeTemplates)
        setRecords(parsed)
      } catch (err) {
        setParseError('Failed to parse Excel file. Please ensure it is a valid format.')
        setRecords([])
      }
    }
    reader.readAsBinaryString(file)
  }

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(true)
  }

  const onDragLeave = () => {
    setDragOver(false)
  }

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files?.[0]
    if (file) handleFile(file)
  }

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
  }

  const handleIssueBulk = async () => {
    const validRecords = records.filter(r => r.isValid)
    if (validRecords.length === 0) return
    
    setSubmitting(true)
    setSubmitResult(null)

    try {
      const payload = validRecords.map(r => ({
        studentName: r.studentName,
        email: r.email?.trim().toLowerCase(),
        contactNumber: r.contactNumber || undefined,
        courseName: r.courseName,
        duration: r.duration,
        startDate: new Date(r.startDate!).toISOString(),
        endDate: new Date(r.endDate!).toISOString(),
        issueDate: new Date(r.issueDate!).toISOString(),
        certificateType: r.certificateType,
        pdfPath: r.pdfPath,
        status: 'ISSUED'
      }))

      const response = await authFetch('/certificates/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ certificates: payload })
      })

      const result = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(result.message || 'Bulk creation failed.')
      }

      setSubmitResult({
        success: result.success,
        counts: result.counts,
        failedDetails: result.failed || []
      })
      
      // Clear records on fully successful generation
      if (result.success) {
        setRecords([])
        setFileName('')
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Unable to issue certificates')
    } finally {
      setSubmitting(false)
    }
  }

  const clearFile = () => {
    setRecords([])
    setFileName('')
    setParseError('')
    setSubmitResult(null)
  }

  if (!authChecked || (loading && activeTemplates.length === 0)) {
    return (
      <div className="space-y-6 p-4 sm:p-6">
        <HRPageHeader title="Bulk Certificates" description="Create and issue certificates in bulk." />
        <HRDataState loading error="" empty={false}><div /></HRDataState>
      </div>
    )
  }

  if (!authorized) {
    return (
      <div className="space-y-6 p-4 sm:p-6">
        <HRPageHeader title="Bulk Certificates" description="Create and issue certificates in bulk." />
        <HRDataState loading={false} error="Only authorized HR users can issue certificates." empty={false}><div /></HRDataState>
      </div>
    )
  }

  const validCount = records.filter(r => r.isValid).length
  const invalidCount = records.length - validCount

  return (
    <div className="space-y-6 p-4 sm:p-6 max-w-7xl mx-auto">
      <div className="flex items-center gap-2 text-gray-500 hover:text-orange-500 cursor-pointer w-fit transition-colors mb-2">
        <ArrowLeft className="h-4.5 w-4.5" />
        <Link href="/operations/certificates" className="text-sm font-medium">Back to Certificates</Link>
      </div>

      <HRPageHeader
        title="Bulk Certificates Upload"
        description="Upload an Excel spreadsheet containing student graduation details to issue certificates in bulk."
      />

      <div className="grid gap-6 md:grid-cols-3">
        {/* Upload box and Configuration */}
        <div className="md:col-span-1 space-y-6">
          <div className="rounded-2xl border border-gray-200 bg-white p-5 space-y-4 dark:border-gray-800 dark:bg-gray-900">
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">Step 1: Configuration</h2>
            
            <HRField label="Default Certificate Type">
              <select
                value={defaultType}
                onChange={e => {
                  setDefaultType(e.target.value)
                  if (records.length > 0) {
                    const revalidated = normalizeHeadersAndValidate(records, activeTemplates)
                    setRecords(revalidated)
                  }
                }}
                className={hrInputClass}
              >
                {CERTIFICATE_TYPES.map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
              <span className="text-xs text-gray-400">Used if the sheet lacks a "Certificate Type" column.</span>
            </HRField>

            <div className="pt-2">
              <Button
                variant="outline"
                className="w-full flex items-center justify-center gap-2 border-orange-200 hover:bg-orange-50 text-orange-600 dark:border-orange-950 dark:hover:bg-orange-950/20"
                onClick={downloadSampleExcel}
              >
                <Download className="h-4 w-4" />
                Download Sample Excel
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 space-y-4 dark:border-gray-800 dark:bg-gray-900">
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">Step 2: Upload Excel File</h2>
            
            {fileName ? (
              <div className="flex items-center justify-between p-3 bg-orange-50 border border-orange-200 rounded-xl dark:bg-orange-950/20 dark:border-orange-900">
                <div className="flex items-center gap-2 min-w-0">
                  <FileSpreadsheet className="h-5 w-5 text-orange-500 flex-shrink-0" />
                  <span className="text-sm font-semibold truncate text-gray-700 dark:text-gray-300">{fileName}</span>
                </div>
                <button onClick={clearFile} className="p-1 rounded-full hover:bg-orange-100 dark:hover:bg-orange-900 text-gray-500">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onDrop={onDrop}
                className={`relative flex flex-col items-center justify-center border-2 border-dashed rounded-2xl p-8 text-center transition-all cursor-pointer ${
                  dragOver
                    ? 'border-orange-500 bg-orange-50/50 dark:bg-orange-950/10'
                    : 'border-gray-300 bg-gray-50 hover:bg-gray-100/50 dark:border-gray-700 dark:bg-gray-800/40 dark:hover:bg-gray-800/60'
                }`}
              >
                <input
                  type="file"
                  id="excel-file-upload"
                  accept=".xlsx, .xls"
                  onChange={onFileChange}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <Upload className="h-10 w-10 text-gray-400 mb-3" />
                <p className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1">Drag and drop file here</p>
                <p className="text-xs text-gray-400">or click to browse from files (.xlsx, .xls)</p>
              </div>
            )}

            {parseError && (
              <p className="text-xs font-semibold text-red-500 flex items-center gap-1.5 bg-red-50 p-2.5 rounded-xl border border-red-200 dark:bg-red-950/20 dark:border-red-900">
                <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                {parseError}
              </p>
            )}
          </div>
        </div>

        {/* Preview Panel */}
        <div className="md:col-span-2 space-y-6">
          {submitResult && (
            <div className={`p-4 rounded-2xl border ${
              submitResult.success
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/20 dark:border-emerald-900 dark:text-emerald-300'
                : 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/20 dark:border-amber-900 dark:text-amber-300'
            }`}>
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                <h3 className="text-base font-bold">Bulk Issuance Complete</h3>
              </div>
              <p className="text-sm">
                Successfully processed {submitResult.counts.requested} records.
                <span className="font-bold text-emerald-600 dark:text-emerald-400 ml-1">Created: {submitResult.counts.created}</span>.
                {submitResult.counts.failed > 0 && (
                  <span className="font-bold text-red-500 ml-2">Failed: {submitResult.counts.failed}</span>
                )}
              </p>

              {submitResult.failedDetails.length > 0 && (
                <div className="mt-3 space-y-1.5 border-t border-amber-200 pt-3 dark:border-amber-900">
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Error Logs:</p>
                  <div className="max-h-36 overflow-y-auto space-y-1 text-xs">
                    {submitResult.failedDetails.map((f, i) => (
                      <div key={i} className="flex gap-2">
                        <span className="font-semibold text-gray-700 dark:text-gray-300">{f.studentName || f.email}:</span>
                        <span className="text-red-500">{f.message}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="rounded-2xl border border-gray-200 bg-white p-5 space-y-4 dark:border-gray-800 dark:bg-gray-900 flex flex-col min-h-[400px]">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3 dark:border-gray-800">
              <div>
                <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">Step 3: Preview Records</h2>
                <p className="text-xs text-gray-400">Ensure all rows are valid and show template match.</p>
              </div>

              {records.length > 0 && (
                <div className="flex gap-3 items-center">
                  <div className="text-right text-xs">
                    <span className="text-emerald-500 font-bold">{validCount} Ready</span>
                    {invalidCount > 0 && <span className="text-red-500 font-bold ml-2">{invalidCount} Invalid</span>}
                  </div>
                  <Button
                    onClick={handleIssueBulk}
                    disabled={validCount === 0 || submitting}
                    className="bg-orange-500 hover:bg-orange-600 text-white font-bold h-9 px-4 rounded-xl text-xs flex gap-1.5"
                  >
                    {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Issue {validCount} Certificates
                  </Button>
                </div>
              )}
            </div>

            {records.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-gray-400">
                <FileSpreadsheet className="h-12 w-12 text-gray-300 dark:text-gray-700 mb-3 animate-pulse" />
                <p className="text-sm font-semibold">No records loaded</p>
                <p className="text-xs max-w-sm mt-1 text-gray-400">Select default template, download sample file, add details and upload sheet to preview graduation records.</p>
              </div>
            ) : (
              <div className="flex-grow overflow-x-auto min-h-0">
                <div className="max-h-[500px] overflow-y-auto">
                  <HRTable>
                    <thead>
                      <tr>
                        <HRTh>Row Status</HRTh>
                        <HRTh>Student Info</HRTh>
                        <HRTh>Course & Duration</HRTh>
                        <HRTh>Graduation Dates</HRTh>
                        <HRTh>Type</HRTh>
                      </tr>
                    </thead>
                    <tbody>
                      {records.map((r, i) => (
                        <tr key={i} className="border-t border-gray-100 hover:bg-gray-50/60 dark:border-gray-800 dark:hover:bg-gray-800/40 align-top">
                          <HRTd className="whitespace-nowrap">
                            {r.isValid ? (
                              <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                                Ready
                              </span>
                            ) : (
                              <div className="space-y-1">
                                <span className="inline-flex rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700 dark:bg-red-950/40 dark:text-red-300">
                                  Error
                                </span>
                                {r.errors.map((err, idx) => (
                                  <p key={idx} className="text-[10px] text-red-500 font-medium leading-tight max-w-[150px] whitespace-normal">
                                    • {err}
                                  </p>
                                ))}
                              </div>
                            )}
                          </HRTd>
                          <HRTd>
                            <div className="min-w-[150px]">
                              <p className="font-semibold text-gray-900 dark:text-gray-100 truncate">{r.studentName || '-'}</p>
                              <p className="text-xs text-gray-400 truncate">{r.email || '-'}</p>
                              {r.contactNumber && <p className="text-xs text-gray-400 font-mono truncate">{r.contactNumber}</p>}
                            </div>
                          </HRTd>
                          <HRTd>
                            <div className="min-w-[150px]">
                              <p className="font-medium truncate">{r.courseName || '-'}</p>
                              <p className="text-xs text-gray-400">{r.duration || '-'}</p>
                            </div>
                          </HRTd>
                          <HRTd className="whitespace-nowrap">
                            <div className="text-xs">
                              <p className="text-gray-500">From: <span className="font-mono text-gray-800 dark:text-gray-200">{r.startDate ? formatDate(r.startDate) : '-'}</span></p>
                              <p className="text-gray-500">To: <span className="font-mono text-gray-800 dark:text-gray-200">{r.endDate ? formatDate(r.endDate) : '-'}</span></p>
                              <p className="text-[10px] text-gray-400 mt-0.5">Issue: {r.issueDate ? formatDate(r.issueDate) : '-'}</p>
                            </div>
                          </HRTd>
                          <HRTd>
                            <span className="text-xs truncate max-w-[150px] block" title={r.certificateType}>
                              {r.certificateType || '-'}
                            </span>
                          </HRTd>
                        </tr>
                      ))}
                    </tbody>
                  </HRTable>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
