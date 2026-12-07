'use client'

import React, { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { LeadCaptureForm, LeadCaptureOptions } from '@/components/lead-gen/lead-capture-form'

function LeadFormGenericContent() {
  const searchParams = useSearchParams()
  const empParam = (
    searchParams.get('emp') ||
    searchParams.get('counselor') ||
    searchParams.get('empCode') ||
    ''
  ).trim()

  const [options, setOptions] = useState<LeadCaptureOptions | null>(null)
  const [verifiedEmpCode, setVerifiedEmpCode] = useState<string | null>(null)
  const [verifiedEmpName, setVerifiedEmpName] = useState<string | null>(null)
  const [warning, setWarning] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const endpoint = empParam
      ? `/api/public/lead-capture/verify/${encodeURIComponent(empParam)}`
      : '/api/public/lead-capture/verify'

    fetch(endpoint)
      .then(async r => {
        const data = await r.json().catch(() => ({}))
        if (data.options) setOptions(data.options)
        if (empParam) {
          if (r.ok && data.success && data.valid) {
            setVerifiedEmpCode(data.empCode || empParam.toUpperCase())
            setVerifiedEmpName(data.employeeName || null)
          } else {
            setVerifiedEmpCode(empParam.toUpperCase())
            setWarning('Counselor link could not be verified automatically, please confirm your Counselor Code below.')
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [empParam])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-50 via-white to-orange-50">
        <Loader2 className="w-8 h-8 animate-spin text-purple-600" />
      </div>
    )
  }

  return (
    <LeadCaptureForm
      lockedCounselorCode={verifiedEmpCode}
      counselorName={verifiedEmpName}
      verificationWarning={warning}
      options={options}
    />
  )
}

export default function LeadFormPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-50 via-white to-orange-50">
          <Loader2 className="w-8 h-8 animate-spin text-purple-600" />
        </div>
      }
    >
      <LeadFormGenericContent />
    </Suspense>
  )
}
