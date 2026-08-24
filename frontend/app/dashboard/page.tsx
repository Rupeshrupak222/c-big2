'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { getAuthRole } from '@/lib/auth'

export default function DashboardRedirect() {
  const router = useRouter()
  const role = getAuthRole()

  useEffect(() => {
    if (role === 'teamlead') router.replace('/team-leads')
    else if (role === 'manager') router.replace('/manager/dashboard')
    else if (role === 'teammember') router.replace('/employee-dashboard')
    else if (role === 'tech' || role === 'tech_lead') router.replace('/tech-team')
    else if (role === 'hr') router.replace('/hr/dashboard')
    else router.replace('/admin/dashboard')
  }, [role, router])

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f8f9fb]">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" />
    </div>
  )
}
