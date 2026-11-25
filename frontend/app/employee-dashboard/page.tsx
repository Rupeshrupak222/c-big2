'use client'

import React, { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { EmployeeDashboardContent } from '@/components/employee-dashboard/employee-dashboard-content'
import { ClientOnly } from '@/components/providers/client-only'
import { getProfile } from '@/lib/profile-store'

const LEAD_GEN_EMAILS = [
  'hemantsingh7004@gmail.com',
  'aditya030904@gmail.com',
  'udapurenikhil150@gmail.com',
  'asad56230@gmail.com',
  'waradeharshal2004@gmail.com',
  'abhishekkatre50@gmail.com',
  'charulogade01@gmail.com',
  'krutikkongare@gmail.com',
  'yadavchetan051@gmail.com',
  'dreamboydebu07@gmail.com',
  'mantashakhan7279@gmail.com',
  'himanimotghare123@gmail.com',
]

export default function EmployeeDashboardPage() {
  const router = useRouter()

  useEffect(() => {
    try {
      const p = getProfile()
      const email = (p?.email || '').toLowerCase().trim()
      const empId = (p?.employeeId || '').toUpperCase().trim()
      const roleText = `${p?.designation || ''} ${p?.department || ''} ${p?.company || ''}`.toLowerCase()
      if (LEAD_GEN_EMAILS.includes(email) || empId.startsWith('ADP') || roleText.includes('lead gen')) {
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
