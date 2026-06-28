'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getAuthRole, getVerifiedAuth, logout, ensureInactivityWatcher } from '@/lib/auth'
import { TermsModal, useTermsAccepted } from '@/components/ui/terms-modal'

const ALLOWED_ROLES = ['tech', 'tech_lead', 'teamlead', 'admin', 'superadmin', 'hr']
const NON_ADMIN_ROLES = ['tech', 'tech_lead', 'teamlead']

export default function TechTeamLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [ready, setReady] = useState(false)
  const [showTerms, setShowTerms] = useState(false)

  useEffect(() => {
    let active = true
    async function check() {
      const cachedRole = getAuthRole()
      if (cachedRole && ALLOWED_ROLES.includes(cachedRole)) setReady(true)

      const verified = await getVerifiedAuth()
      if (!active) return
      if (!verified) {
        const stillCached = getAuthRole()
        if (!stillCached || !ALLOWED_ROLES.includes(stillCached)) {
          await logout(); router.replace('/login'); return
        }
        setReady(true); return
      }
      if (!ALLOWED_ROLES.includes(verified.role)) {
        await logout(); router.replace('/login'); return
      }
      ensureInactivityWatcher()
      if (NON_ADMIN_ROLES.includes(verified.role) && !useTermsAccepted()) setShowTerms(true)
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
