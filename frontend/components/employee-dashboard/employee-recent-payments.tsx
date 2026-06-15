'use client'

import React from 'react'
import { motion } from 'framer-motion'
import { CreditCard, CheckCircle2, Clock, AlertTriangle, XCircle, ArrowUpRight } from 'lucide-react'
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
  PAID: { icon: CheckCircle2, color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-900/20' },
  PENDING: { icon: Clock, color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-900/20' },
  CREATED: { icon: Clock, color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-900/20' },
  OVERDUE: { icon: AlertTriangle, color: 'text-red-600 dark:text-red-400', bg: 'bg-red-50 dark:bg-red-900/20' },
  FAILED: { icon: XCircle, color: 'text-red-600 dark:text-red-400', bg: 'bg-red-50 dark:bg-red-900/20' },
}

export function EmployeeRecentPayments({ payments }: Props) {
  const recentPayments = payments.slice(0, 8)

  return (
    <div className="rounded-2xl bg-white dark:bg-gray-800/80 border border-gray-100 dark:border-gray-700/50 overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-700/50 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-purple-500 flex items-center justify-center">
            <CreditCard className="w-4 h-4 text-white" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Recent Payments</h3>
            <p className="text-[11px] text-gray-400">{payments.length} transactions</p>
          </div>
        </div>
      </div>

      <div className="p-5">
        {recentPayments.length > 0 ? (
          <div className="space-y-2">
            {recentPayments.map((payment, i) => {
              const statusStyle = STATUS_STYLES[payment.paymentStatus] || STATUS_STYLES.PENDING
              const StatusIcon = statusStyle.icon
              const date = payment.paidAt || payment.createdAt
              return (
                <motion.div
                  key={payment.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors group"
                >
                  {/* Status icon */}
                  <div className={`w-9 h-9 rounded-lg ${statusStyle.bg} flex items-center justify-center flex-shrink-0`}>
                    <StatusIcon className={`w-4 h-4 ${statusStyle.color}`} />
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                      {payment.studentName || '—'}
                    </p>
                    <p className="text-xs text-gray-400 truncate mt-0.5">
                      {payment.courseName || '—'}
                      {payment.paymentMode && <span className="ml-1.5">• {payment.paymentMode}</span>}
                    </p>
                  </div>

                  {/* Amount + Date */}
                  <div className="text-right flex-shrink-0">
                    <p className="text-sm font-bold text-gray-900 dark:text-white tabular-nums">
                      {formatCurrency(payment.amountPaid)}
                    </p>
                    <p className="text-[10px] text-gray-400 mt-0.5">
                      {date ? new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '—'}
                    </p>
                  </div>

                  <ArrowUpRight className="w-3.5 h-3.5 text-gray-300 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                </motion.div>
              )
            })}
          </div>
        ) : (
          <div className="text-center py-10">
            <div className="w-12 h-12 mx-auto rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center mb-3">
              <CreditCard className="w-5 h-5 text-gray-400" />
            </div>
            <p className="text-sm text-gray-400 font-medium">No payments recorded yet</p>
          </div>
        )}
      </div>
    </div>
  )
}
