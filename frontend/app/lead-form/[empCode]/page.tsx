'use client'

import React, { useEffect, useState, useCallback } from 'react'
import { useParams } from 'next/navigation'
import { Loader2, RefreshCw, AlertCircle } from 'lucide-react'
import { LeadCaptureForm, LeadCaptureOptions } from '@/components/lead-gen/lead-capture-form'

export default function LeadFormWithCounselorPage() {
  const params = useParams()
  const rawEmpCode = decodeURIComponent(String(params?.empCode || '')).trim()

  const [options, setOptions] = useState<LeadCaptureOptions | null>(null)
  const [verifiedEmpCode, setVerifiedEmpCode] = useState<string>(rawEmpCode.toUpperCase())
  const [employeeName, setEmployeeName] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [warning, setWarning] = useState<string | null>(null)
  const [fatalError, setFatalError] = useState<string | null>(null)

  const verifyCounselor = useCallback(() => {
    if (!rawEmpCode) return
    setLoading(true)
    setWarning(null)
    setFatalError(null)

    fetch(`/api/public/lead-capture/verify/${encodeURIComponent(rawEmpCode)}`)
      .then(async res => {
        const data = await res.json().catch(() => ({}))
        if (data.options) setOptions(data.options)

        if (res.ok && data.success && data.valid) {
          setVerifiedEmpCode(data.empCode || rawEmpCode.toUpperCase())
          setEmployeeName(data.employeeName || null)
        } else if (res.status === 404) {
          setVerifiedEmpCode(rawEmpCode.toUpperCase())
          setWarning(
            `Counselor code "${rawEmpCode.toUpperCase()}" was not found in active staff records. You can still submit your registration cleanly.`
          )
        } else {
          setVerifiedEmpCode(rawEmpCode.toUpperCase())
          setWarning('Could not verify counselor name right now, but your registration will still be submitted.')
        }
      })
      .catch(() => {
        setVerifiedEmpCode(rawEmpCode.toUpperCase())
        setWarning('Network issue while verifying counselor details — submitting will still preserve the code.')
      })
      .finally(() => setLoading(false))
  }, [rawEmpCode])

  useEffect(() => {
    verifyCounselor()
  }, [verifyCounselor])

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-purple-50 via-white to-orange-50">
        <Loader2 className="w-8 h-8 animate-spin text-purple-600" />
        <p className="text-xs font-semibold text-gray-500">Loading Adyapan Registration Form...</p>
      </div>
    )
  }

  if (fatalError) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-purple-50 via-white to-orange-50">
        <div className="max-w-md w-full bg-white rounded-3xl p-6 border border-red-200 shadow-sm text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-red-500 mx-auto" />
          <h2 className="text-base font-bold text-gray-900">Unable to load form</h2>
          <p className="text-xs text-gray-600">{fatalError}</p>
          <button
            type="button"
            onClick={verifyCounselor}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-bold"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <LeadCaptureForm
      lockedCounselorCode={verifiedEmpCode}
      counselorName={employeeName}
      verificationWarning={warning}
      options={options}
    />
  )
}
