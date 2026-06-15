'use client'

import React from 'react'
import { motion } from 'framer-motion'
import { CreditCard, CheckCircle2, Clock, AlertTriangle, XCircle } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatCurrency } from '@/lib/utils'

interface Payment {
  id: string
  studentName: string | null
  courseName: string | null
  amountPaid: number
  paymentMode: string | null
  paymentStatus: string
  paidAt: string | null
  createdAt: string
}

interface Props {
  payments: Payment[]
}

const STATUS_STYLES: Record<string, { icon: React.ElementType; color: string; bg: string }> = {
  PAID: { icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-900/20' },
  PENDING: { icon: Clock, color: 'text-amber-600', bg: 'bg-amber-50 dark:bg-amber-900/20' },
  OVERDUE: { icon: AlertTriangle, color: 'text-red-600', bg: 'bg-red-50 dark:bg-red-900/20' },
  FAILED: { icon: XCircle, color: 'text-red-600', bg: 'bg-red-50 dark:bg-red-900/20' },
}

export function EmployeeRecentPayments({ payments }: Props) {
  const recentPayments = payments.slice(0, 10)

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3, duration: 0.4 }}
    >
      <Card className="border-0 shadow-md bg-white dark:bg-gray-800">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-orange-500" />
            Recent Payments
            <span className="ml-auto text-xs font-normal text-gray-400">
              {payments.length} total
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {recentPayments.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-gray-700">
                    <th className="text-left py-2.5 px-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">Student</th>
                    <th className="text-left py-2.5 px-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">Course</th>
                    <th className="text-left py-2.5 px-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">Amount</th>
                    <th className="text-left py-2.5 px-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">Mode</th>
                    <th className="text-left py-2.5 px-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">Status</th>
                    <th className="text-left py-2.5 px-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {recentPayments.map((payment) => {
                    const statusStyle = STATUS_STYLES[payment.paymentStatus] || STATUS_STYLES.PENDING
                    const StatusIcon = statusStyle.icon
                    const date = payment.paidAt || payment.createdAt
                    return (
                      <tr key={payment.id} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                        <td className="py-2.5 px-3">
                          <p className="font-medium text-gray-900 dark:text-white truncate max-w-[140px]">
                            {payment.studentName || '—'}
                          </p>
                        </td>
                        <td className="py-2.5 px-3">
                          <p className="text-gray-600 dark:text-gray-300 truncate max-w-[140px]">
                            {payment.courseName || '—'}
                          </p>
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-gray-900 dark:text-white">
                          {formatCurrency(payment.amountPaid)}
                        </td>
                        <td className="py-2.5 px-3 text-gray-500">
                          {payment.paymentMode || '—'}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${statusStyle.bg} ${statusStyle.color}`}>
                            <StatusIcon className="w-3 h-3" />
                            {payment.paymentStatus}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-gray-500 text-xs">
                          {date ? new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' }) : '—'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-sm text-gray-400">
              No payments recorded yet
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  )
}
