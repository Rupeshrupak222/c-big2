'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getAuthRole, getVerifiedAuth, logout, ensureInactivityWatcher } from '@/lib/auth'

// Roles allowed to access the tech-team portal.
// 'teamlead' included because Rupesh's DB role is TEAM_LEADER but he
// signs in via the Tech portal and gets promoted to tech_lead in session.
const ALLOWED_ROLES = ['tech', 'tech_lead', 'teamlead', 'admin', 'superadmin', 'hr']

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
      if (cachedRole && ALLOWED_ROLES.includes(cachedRole)) {
        setReady(true)
      }
      // Background verify against server — only logout if no cached role either
      const verified = await getVerifiedAuth()
      if (!active) return
      if (!verified) {
        // Only force logout if we also have no cached role (full session loss)
        const stillCached = getAuthRole()
        if (!stillCached || !ALLOWED_ROLES.includes(stillCached)) {
          await logout()
          router.replace('/login')
          return
        }
        // Network blip — keep user logged in, they have a valid cached role
        setReady(true)
        return
      }
      if (!ALLOWED_ROLES.includes(verified.role)) {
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
