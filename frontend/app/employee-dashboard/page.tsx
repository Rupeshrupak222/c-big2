'use client'

import React from 'react'
import { EmployeeDashboardContent } from '@/components/employee-dashboard/employee-dashboard-content'
import { ClientOnly } from '@/components/providers/client-only'

export default function EmployeeDashboardPage() {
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
