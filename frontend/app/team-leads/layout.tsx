'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getAuthRole, getVerifiedAuth, logout, ensureInactivityWatcher } from '@/lib/auth'
import { isLeadGenAccount } from '@/lib/lead-gen'
import { TermsModal, useTermsAccepted } from '@/components/ui/terms-modal'

export default function TeamLeadsLayout({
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
      if (cachedRole && ['teamlead', 'admin', 'superadmin'].includes(cachedRole)) setReady(true)
      const verified = await getVerifiedAuth()
      if (!active) return
      if (!verified || !['teamlead', 'admin', 'superadmin'].includes(verified.role)) {
        await logout(); router.replace('/login'); return
      }
      if (verified.role === 'teamlead' && isLeadGenAccount(verified.user)) {
        router.replace('/lead-gen/dashboard'); return
      }
      ensureInactivityWatcher()
      // Show T&C only for team leaders, not admins
      if (verified.role === 'teamlead' && !useTermsAccepted()) setShowTerms(true)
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
