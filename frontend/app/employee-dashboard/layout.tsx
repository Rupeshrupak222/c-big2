'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getAuthRole, getVerifiedAuth, logout, ensureInactivityWatcher } from '@/lib/auth'
import { TermsModal, useTermsAccepted } from '@/components/ui/terms-modal'

export default function EmployeeDashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()
  const [ready, setReady] = useState(false)
  const [showTerms, setShowTerms] = useState(false)

  useEffect(() => {
    let active = true
    async function check() {
      const cachedRole = getAuthRole()
      if (cachedRole === 'teammember') setReady(true)
      const verified = await getVerifiedAuth()
      if (!active) return
      if (!verified) {
        const stillCached = getAuthRole()
        if (stillCached === 'teammember') {
          if (!useTermsAccepted()) setShowTerms(true)
          setReady(true); return
        }
        await logout(); router.replace('/login'); return
      }
      if (verified.role !== 'teammember') {
        await logout(); router.replace('/login'); return
      }
      ensureInactivityWatcher()
      if (!useTermsAccepted()) setShowTerms(true)
      setReady(true)
    }
    void check()
    return () => { active = false }
  }, [router])

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8f9fb] dark:bg-gray-950">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" />
      </div>
    )
  }

  return (
    <>
      {showTerms && <TermsModal onAccept={() => setShowTerms(false)} />}
      {children}
    </>
  )
}
