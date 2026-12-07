'use client'

import React from 'react'
import { ClientOnly } from '@/components/providers/client-only'
import { EmployeeDashboardContent } from '@/components/employee-dashboard/employee-dashboard-content'

export default function LeadGenSalesDashboardPage() {
  return (
    <ClientOnly>
      <EmployeeDashboardContent />
    </ClientOnly>
  )
}
