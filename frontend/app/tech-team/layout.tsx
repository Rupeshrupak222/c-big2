'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getAuthRole, getVerifiedAuth, logout, ensureInactivityWatcher } from '@/lib/auth'

export default function TechTeamLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let active = true
    async function check() {
      // Fast path: trust localStorage for instant render
      const cachedRole = getAuthRole()
      if (cachedRole && ['tech', 'tech_lead', 'admin', 'superadmin', 'hr'].includes(cachedRole)) {
        setReady(true)
      }
      // Background verify against server
      const verified = await getVerifiedAuth()
      if (!active) return
      if (!verified || !['tech', 'tech_lead', 'admin', 'superadmin', 'hr'].includes(verified.role)) {
        await logout()
        router.replace('/login')
        return
      }
      ensureInactivityWatcher()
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

  return <>{children}</>
}
