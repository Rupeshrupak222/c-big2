'use client'

import React, { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { EmployeeDashboardContent } from '@/components/employee-dashboard/employee-dashboard-content'
import { ClientOnly } from '@/components/providers/client-only'
import { isLeadGenAccount } from '@/lib/lead-gen'
import { getProfile } from '@/lib/profile-store'

export default function EmployeeDashboardPage() {
  const router = useRouter()

  useEffect(() => {
    try {
      const p = getProfile()
      if (isLeadGenAccount({
        email: p?.email,
        employeeId: p?.employeeId,
        designation: p?.designation,
        department: p?.department,
        company: p?.company,
        isLeadGen: p?.isLeadGen,
      })) {
        router.replace('/lead-gen/dashboard')
      }
    } catch {}
  }, [router])

  return (
    <ClientOnly fallback={<Skeleton />}>
      <EmployeeDashboardContent />
    </ClientOnly>
  )
}

function Skeleton() {
  return (
    <div className="p-4 sm:p-6 lg:p-8 min-h-screen bg-[#f8f9fb] dark:bg-gray-950">
      <div className="h-8 w-48 bg-gray-200 dark:bg-gray-800 rounded-lg animate-pulse mb-8" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        {[1,2,3,4].map(i => <div key={i} className="h-32 bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 animate-pulse" />)}
      </div>
    </div>
  )
}
