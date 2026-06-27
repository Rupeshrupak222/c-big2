'use client'

import React, { useEffect, useState } from 'react'
import { AlertTriangle, Bell, Clock, XCircle } from 'lucide-react'
import { authFetch } from '@/lib/auth'

type ReminderEnrollment = {
  id: string
  studentName: string
  studentEmail: string
  studentMobile: string
  courseName: string
  pendingAmount: number
  paidAmount: number
  totalCourseFee: number
  enrollmentDate: string
  daysOld: number
  paymentStatus: string
  salespersonName: string
  batch: string
}

function fmt(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)
}

function ReminderCard({ enrollment, tier }: { enrollment: ReminderEnrollment; tier: 'day5' | 'day7' | 'hold' }) {
  const colors = {
    day5: { bg: 'bg-amber-50', border: 'border-amber-200', badge: 'bg-amber-100 text-amber-700', icon: Clock, iconColor: 'text-amber-500' },
    day7: { bg: 'bg-orange-50', border: 'border-orange-200', badge: 'bg-orange-100 text-orange-700', icon: AlertTriangle, iconColor: 'text-orange-500' },
    hold: { bg: 'bg-red-50', border: 'border-red-200', badge: 'bg-red-100 text-red-700', icon: XCircle, iconColor: 'text-red-500' },
  }[tier]
  const Icon = colors.icon

  const wa = `https://api.whatsapp.com/send?phone=91${enrollment.studentMobile.replace(/\D/g, '')}&text=${encodeURIComponent(
    `Hello ${enrollment.studentName}, this is a reminder from Adyapan regarding your pending course fee of ${fmt(enrollment.pendingAmount)} for ${enrollment.courseName}. Kindly complete the payment at the earliest. Thank you.`
  )}`

  return (
    <div className={`${colors.bg} ${colors.border} border rounded-2xl p-4 flex flex-col gap-3`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-bold text-gray-900">{enrollment.studentName}</p>
          <p className="text-xs text-gray-500">{enrollment.studentEmail}</p>
          <p className="text-xs text-gray-500 font-mono">{enrollment.studentMobile}</p>
        </div>
        <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${colors.badge} whitespace-nowrap`}>
          Day {enrollment.daysOld}
        </span>
      </div>
      <div>
        <p className="text-sm font-semibold text-gray-700">{enrollment.courseName}</p>
        <p className="text-xs text-gray-500">{enrollment.batch}</p>
      </div>
      <div className="flex gap-4 text-sm">
        <div>
          <p className="text-xs text-gray-400">Pending</p>
          <p className="font-bold text-red-600">{fmt(enrollment.pendingAmount)}</p>
        </div>
        <div>
          <p className="text-xs text-gray-400">Paid</p>
          <p className="font-semibold text-emerald-600">{fmt(enrollment.paidAmount)}</p>
        </div>
        <div>
          <p className="text-xs text-gray-400">Total</p>
          <p className="font-semibold text-gray-700">{fmt(enrollment.totalCourseFee)}</p>
        </div>
      </div>
      <div className="flex gap-2 flex-wrap">
        <a href={wa} target="_blank" rel="noopener noreferrer"
          className="flex items-center gap-1.5 text-xs font-semibold bg-emerald-500 text-white px-3 py-1.5 rounded-lg hover:bg-emerald-600 transition-colors">
          <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-white"><path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.06 5.348 5.397.01 12.008.01c3.202.001 6.212 1.246 8.477 3.514 2.266 2.268 3.507 5.28 3.505 8.484-.004 6.657-5.34 11.997-11.953 11.997-2.005-.001-3.973-.502-5.724-1.457L0 24zm6.59-4.846c1.6.95 3.188 1.449 4.825 1.451 5.436 0 9.86-4.37 9.864-9.799.002-2.63-1.023-5.101-2.885-6.965C16.528 1.977 14.07.953 11.453.953 6.014.953 1.59 5.324 1.588 10.756c-.001 1.674.452 3.3 1.311 4.757L1.901 20.8l5.35-1.401c1.39.757 2.82 1.156 4.396 1.156zm12.39-7.234c-.308-.154-1.82-.9-2.1-.998-.28-.098-.485-.146-.689.155-.203.3-.787.998-.964 1.201-.177.203-.355.228-.663.074-1.282-.64-2.186-1.12-3.048-2.597-.226-.388.226-.361.649-1.202.07-.145.034-.27-.018-.374-.052-.104-.485-1.171-.664-1.602-.176-.424-.37-.366-.508-.373-.13-.007-.28-.008-.43-.008-.15 0-.393.056-.598.28-.205.224-.783.765-.783 1.866 0 1.1.8 2.167.912 2.316.113.15 1.574 2.41 3.817 3.38.533.23 1.01.383 1.353.493.535.17 1.022.146 1.406.089.429-.064 1.82-.744 2.078-1.46.257-.717.257-1.332.18-1.46-.078-.128-.283-.204-.59-.358z"/></svg>
          WhatsApp
        </a>
        <a href={`mailto:${enrollment.studentEmail}`}
          className="text-xs font-semibold bg-blue-500 text-white px-3 py-1.5 rounded-lg hover:bg-blue-600 transition-colors">
          Email
        </a>
        <a href={`tel:${enrollment.studentMobile}`}
          className="text-xs font-semibold bg-gray-700 text-white px-3 py-1.5 rounded-lg hover:bg-gray-800 transition-colors">
          Call
        </a>
      </div>
      <p className="text-xs text-gray-400">Sold by: {enrollment.salespersonName}</p>
    </div>
  )
}

export default function RemindersPage() {
  const [day5, setDay5] = useState<ReminderEnrollment[]>([])
  const [day7, setDay7] = useState<ReminderEnrollment[]>([])
  const [hold, setHold] = useState<ReminderEnrollment[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      try {
        const res = await authFetch('/operations/reminders')
        const data = await res.json().catch(() => ({}))
        if (res.ok && data.success) {
          setDay5(data.day5 || [])
          setDay7(data.day7 || [])
          setHold(data.hold || [])
        }
      } catch {}
      finally { setLoading(false) }
    }
    void load()
  }, [])

  if (loading) return (
    <div className="flex justify-center py-20">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" />
    </div>
  )

  return (
    <div className="space-y-8 p-4 sm:p-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Payment Reminders</h1>
        <p className="text-sm text-gray-500 mt-0.5">Students with pending payments — sorted by urgency</p>
      </div>

      {/* Day 5 */}
      <section>
        <div className="flex items-center gap-2 mb-4">
          <Clock className="w-5 h-5 text-amber-500" />
          <h2 className="text-base font-bold text-gray-800">Day 5 — Send Reminder</h2>
          <span className="bg-amber-100 text-amber-700 text-xs font-bold px-2 py-0.5 rounded-full">{day5.length}</span>
        </div>
        {day5.length === 0 ? (
          <p className="text-sm text-gray-400 bg-gray-50 rounded-xl p-4">No day-5 reminders. 🎉</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {day5.map(e => <ReminderCard key={e.id} enrollment={e} tier="day5" />)}
          </div>
        )}
      </section>

      {/* Day 7 */}
      <section>
        <div className="flex items-center gap-2 mb-4">
          <AlertTriangle className="w-5 h-5 text-orange-500" />
          <h2 className="text-base font-bold text-gray-800">Day 7 — Payment Due Today</h2>
          <span className="bg-orange-100 text-orange-700 text-xs font-bold px-2 py-0.5 rounded-full">{day7.length}</span>
        </div>
        {day7.length === 0 ? (
          <p className="text-sm text-gray-400 bg-gray-50 rounded-xl p-4">No day-7 collections due today.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {day7.map(e => <ReminderCard key={e.id} enrollment={e} tier="day7" />)}
          </div>
        )}
      </section>

      {/* On Hold (>10 days) */}
      <section>
        <div className="flex items-center gap-2 mb-4">
          <XCircle className="w-5 h-5 text-red-500" />
          <h2 className="text-base font-bold text-gray-800">On Hold — Beyond Day 10</h2>
          <span className="bg-red-100 text-red-700 text-xs font-bold px-2 py-0.5 rounded-full">{hold.length}</span>
        </div>
        {hold.length === 0 ? (
          <p className="text-sm text-gray-400 bg-gray-50 rounded-xl p-4">No enrollments on hold. ✅</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {hold.map(e => <ReminderCard key={e.id} enrollment={e} tier="hold" />)}
          </div>
        )}
      </section>
    </div>
  )
}
