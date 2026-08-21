'use client'

import React, { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { Loader2, AlertCircle } from 'lucide-react'
import { GetStartedForm } from '../get-started-form'

export default function GetStartedWithTL() {
  const params = useParams()
  const tlId = params.tlId as string

  const [tlName, setTlName] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!tlId) return
    fetch(`/api/public/get-started-tl/${tlId}`)
      .then(r => r.json())
      .then(data => {
        if (data.success) {
          setTlName(data.tlName)
        } else {
          setError(data.message || 'Invalid link')
        }
      })
      .catch(() => setError('Failed to verify link. Please try again.'))
      .finally(() => setLoading(false))
  }, [tlId])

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

  if (error) {
    return (
      <div className="min-h-[100dvh] bg-gradient-to-br from-orange-50 via-white to-amber-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-lg p-8 max-w-sm w-full text-center border border-red-100">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h2 className="text-lg font-bold text-gray-900 mb-2">Invalid Link</h2>
          <p className="text-sm text-gray-600 mb-4">{error}</p>
          <a
            href="/get-started"
            className="inline-block h-10 px-6 leading-10 rounded-xl bg-orange-500 text-white text-sm font-medium hover:bg-orange-600 transition-colors"
          >
            Go to Registration
          </a>
        </div>
      </div>
    )
  }

  return <GetStartedForm referredByTlId={tlId} referredByTlName={tlName || undefined} />
}
