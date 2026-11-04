'use client'

import React, { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { GetStartedForm } from './get-started-form'

function GetStartedPageContent() {
  const searchParams = useSearchParams()
  const [referredByTlId, setReferredByTlId] = useState<string | undefined>()
  const [referredByTlName, setReferredByTlName] = useState<string | undefined>()

  useEffect(() => {
    // 1. Check URL query params first (e.g. /get-started?ref=xxx or /get-started?tl=xxx)
    const queryTlId = searchParams.get('ref') || searchParams.get('tl') || searchParams.get('tlId')
    if (queryTlId) {
      setReferredByTlId(queryTlId)
      try {
        localStorage.setItem('adyapan_get_started_tl_id', queryTlId)
        sessionStorage.setItem('adyapan_get_started_tl_id', queryTlId)
        document.cookie = `adyapan_tl_ref=${queryTlId};path=/;max-age=${60 * 60 * 24 * 30};SameSite=Lax`
      } catch {}
      return
    }

    // 2. Check localStorage / sessionStorage
    try {
      const storedId = localStorage.getItem('adyapan_get_started_tl_id') || sessionStorage.getItem('adyapan_get_started_tl_id')
      const storedName = localStorage.getItem('adyapan_get_started_tl_name') || sessionStorage.getItem('adyapan_get_started_tl_name')
      if (storedId) {
        setReferredByTlId(storedId)
        if (storedName) setReferredByTlName(storedName)
        return
      }

      // 3. Check cookies as fallback
      const cookieMatch = document.cookie.match(/(?:^|;\\s*)adyapan_tl_ref=([^;]+)/)
      if (cookieMatch) {
        setReferredByTlId(cookieMatch[1])
      }
      const cookieNameMatch = document.cookie.match(/(?:^|;\\s*)adyapan_tl_name=([^;]+)/)
      if (cookieNameMatch) {
        setReferredByTlName(decodeURIComponent(cookieNameMatch[1]))
      }
    } catch {}
  }, [searchParams])

  return <GetStartedForm referredByTlId={referredByTlId} referredByTlName={referredByTlName} />
}

export default function GetStartedPage() {
  return (
    <Suspense fallback={<div className="min-h-[100dvh]" />}>
      <GetStartedPageContent />
    </Suspense>
  )
}
