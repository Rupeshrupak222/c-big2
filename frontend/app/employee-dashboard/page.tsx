'use client'

import React from 'react'
import { EmployeeDashboardContent } from '@/components/employee-dashboard/employee-dashboard-content'
import { ClientOnly } from '@/components/providers/client-only'

export default function EmployeeDashboardPage() {
  return (
    <ClientOnly fallback={<EmployeeDashboardSkeleton />}>
      <EmployeeDashboardContent />
    </ClientOnly>
  )
}

function EmployeeDashboardSkeleton() {
  return (
    <div className="p-6 space-y-6 min-h-screen bg-gradient-to-br from-gray-50 via-white to-orange-50/30 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950">
      <div className="h-12 w-64 bg-gray-100 dark:bg-gray-800 rounded-xl animate-pulse" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="h-32 bg-gray-100 dark:bg-gray-800 rounded-2xl animate-pulse" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="h-64 bg-gray-100 dark:bg-gray-800 rounded-2xl animate-pulse" />
        <div className="h-64 bg-gray-100 dark:bg-gray-800 rounded-2xl animate-pulse" />
      </div>
    </div>
  )
}
