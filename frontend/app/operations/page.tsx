'use client'

import React, { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Clock, CreditCard, IndianRupee, Users, XCircle } from 'lucide-react'
import { authFetch } from '@/lib/auth'

type Stats = {
  totalEnrollments: number
  paidEnrollments: number
  pendingEnrollments: number
  overdueEnrollments: number
  onHoldEnrollments: number
  totalRevenue: number
  pendingRevenue: number
  remindersDay5: number
  remindersDay7: number
  remindersOverdue: number
}

const emptyStats: Stats = {
  totalEnrollments: 0, paidEnrollments: 0, pendingEnrollments: 0,
  overdueEnrollments: 0, onHoldEnrollments: 0, totalRevenue: 0,
  pendingRevenue: 0, remindersDay5: 0, remindersDay7: 0, remindersOverdue: 0,
}

function StatCard({ icon: Icon, label, value, sub, color }: {
  icon: React.ElementType; label: string; value: string | number; sub?: string; color: string
}) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm flex items-start gap-4">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${color}`}>
        <Icon className="w-5 h-5 text-white" />
      </div>
      <div>
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-0.5">{label}</p>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
        {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  )
}

function fmt(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)
}

export default function OperationsDashboard() {
  const [stats, setStats] = useState<Stats>(emptyStats)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      try {
        const res = await authFetch('/operations/dashboard')
        const data = await res.json().catch(() => ({}))
        if (res.ok && data.success) setStats(data.stats)
      } catch {}
      finally { setLoading(false) }
    }
    void load()
  }, [])

  if (loading) return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" />
    </div>
  )

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Operations Dashboard</h1>
        <p className="text-sm text-gray-500 mt-0.5">Post-sales tracking — payments, reminders & certificates</p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Users} label="Total Enrollments" value={stats.totalEnrollments} color="bg-orange-500" />
        <StatCard icon={CheckCircle2} label="Fully Paid" value={stats.paidEnrollments} color="bg-emerald-500" />
        <StatCard icon={Clock} label="Pending Payment" value={stats.pendingEnrollments} color="bg-amber-500" />
        <StatCard icon={XCircle} label="On Hold" value={stats.onHoldEnrollments} color="bg-red-500" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <StatCard icon={IndianRupee} label="Total Revenue" value={fmt(stats.totalRevenue)} color="bg-blue-500" />
        <StatCard icon={CreditCard} label="Pending Revenue" value={fmt(stats.pendingRevenue)} color="bg-violet-500" />
        <StatCard icon={AlertTriangle} label="Overdue Enrollments" value={stats.overdueEnrollments} color="bg-rose-500" />
      </div>

      {/* Payment reminder alerts */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-2">
            <Clock className="w-4 h-4 text-amber-600" />
            <span className="text-sm font-bold text-amber-800">Day 5 Reminders</span>
          </div>
          <p className="text-3xl font-bold text-amber-700">{stats.remindersDay5}</p>
          <p className="text-xs text-amber-600 mt-1">Pending payment — send reminder today</p>
        </div>
        <div className="bg-orange-50 border border-orange-200 rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="w-4 h-4 text-orange-600" />
            <span className="text-sm font-bold text-orange-800">Day 7 Reminders</span>
          </div>
          <p className="text-3xl font-bold text-orange-700">{stats.remindersDay7}</p>
          <p className="text-xs text-orange-600 mt-1">Payment must be collected today</p>
        </div>
        <div className="bg-red-50 border border-red-200 rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-2">
            <XCircle className="w-4 h-4 text-red-600" />
            <span className="text-sm font-bold text-red-800">Beyond Day 10</span>
          </div>
          <p className="text-3xl font-bold text-red-700">{stats.remindersOverdue}</p>
          <p className="text-xs text-red-600 mt-1">Auto-placed on HOLD</p>
        </div>
      </div>

      {/* Quick links */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { href: '/operations/enrollments', label: 'All Enrollments', color: 'bg-orange-500' },
          { href: '/operations/enrollments?mode=online', label: 'Online Sales', color: 'bg-blue-500' },
          { href: '/operations/enrollments?mode=offline', label: 'Offline Sales', color: 'bg-violet-500' },
          { href: '/operations/reminders', label: 'Payment Reminders', color: 'bg-red-500' },
        ].map(link => (
          <a key={link.href} href={link.href}
            className={`${link.color} text-white text-sm font-semibold text-center py-3 px-4 rounded-xl hover:opacity-90 transition-opacity`}>
            {link.label}
          </a>
        ))}
      </div>
    </div>
  )
}
