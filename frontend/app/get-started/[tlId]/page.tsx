'use client'

import React, { useEffect, useState, useCallback } from 'react'
import { useParams } from 'next/navigation'
import { Loader2, AlertCircle, RefreshCw } from 'lucide-react'
import { GetStartedForm } from '../get-started-form'

export default function GetStartedWithTL() {
  const params = useParams()
  const tlId = params.tlId as string

  const [tlName, setTlName] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [isFatal404, setIsFatal404] = useState(false)

  // Save TL ID to permanent browser storage so session is never lost
  const persistTL = useCallback((id: string, name?: string | null) => {
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem('adyapan_get_started_tl_id', id)
        sessionStorage.setItem('adyapan_get_started_tl_id', id)
        document.cookie = `adyapan_tl_ref=${id};path=/;max-age=${60 * 60 * 24 * 30};SameSite=Lax`
        if (name) {
          localStorage.setItem('adyapan_get_started_tl_name', name)
          sessionStorage.setItem('adyapan_get_started_tl_name', name)
          document.cookie = `adyapan_tl_name=${encodeURIComponent(name)};path=/;max-age=${60 * 60 * 24 * 30};SameSite=Lax`
        }
      }
    } catch {}
  }, [])

  const verifyLink = useCallback(() => {
    if (!tlId) return
    setLoading(true)
    setError('')
    setIsFatal404(false)

    // Pre-persist the TL ID right away so in-app browsers / refresh won't lose it
    persistTL(tlId)

    fetch(`/api/public/get-started-tl/${tlId}`)
      .then(async r => {
        const data = await r.json().catch(() => ({}))
        if (r.ok && data.success) {
          setTlName(data.tlName)
          persistTL(tlId, data.tlName)
        } else if (r.status === 404) {
          setIsFatal404(true)
          setError(data.message || 'Tracking link not found or team leader account is inactive.')
        } else {
          setError(data.message || 'Could not verify link due to network or server load. You can still proceed.')
        }
      })
      .catch(() => {
        setError('Network connection issue. You can retry or proceed directly.')
      })
      .finally(() => setLoading(false))
  }, [tlId, persistTL])

  useEffect(() => {
    verifyLink()
  }, [verifyLink])

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-gradient-to-br from-orange-50 via-white to-amber-50 flex items-center justify-center">
        <div className="flex items-center gap-3 text-orange-600">
          <Loader2 className="w-6 h-6 animate-spin" />
          <span className="text-sm font-medium">Verifying link...</span>
        </div>
      </div>
    )
  }

  // Only show blocking error screen if link is explicitly 404 (non-existent/inactive user)
  if (error && isFatal404) {
    return (
      <div className="min-h-[100dvh] bg-gradient-to-br from-orange-50 via-white to-amber-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-lg p-8 max-w-sm w-full text-center border border-red-100">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h2 className="text-lg font-bold text-gray-900 mb-2">Invalid Tracking Link</h2>
          <p className="text-sm text-gray-600 mb-6">{error}</p>
          <a
            href="/get-started"
            className="inline-block h-10 px-6 leading-10 rounded-xl bg-orange-500 text-white text-sm font-medium hover:bg-orange-600 transition-colors shadow-md shadow-orange-200"
          >
            Go to Standard Registration
          </a>
        </div>
      </div>
    )
  }

  // For transient errors (network glitch, rate-limit), still allow student to proceed with tlId
  return (
    <GetStartedForm
      referredByTlId={tlId}
      referredByTlName={tlName || undefined}
      verificationWarning={error ? error : undefined}
    />
  )
}
