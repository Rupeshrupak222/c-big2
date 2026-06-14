'use client'

import React from 'react'
import { motion } from 'framer-motion'
import { Target } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { formatCurrency } from '@/lib/utils'

interface Props {
  targetProgress: {
    revenue: number
    target: number
    percentage: number
  }
}

export function EmployeeTargetProgress({ targetProgress }: Props) {
  const { revenue, target, percentage } = targetProgress
  const hasTarget = target > 0
  const displayPercentage = hasTarget ? Math.min(percentage, 100) : 0

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15, duration: 0.4 }}
    >
      <Card className="border-0 shadow-md bg-white dark:bg-gray-800 overflow-hidden relative">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-400 to-emerald-600" />
        <CardContent className="p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-900/20">
              <Target className="w-5 h-5 text-emerald-500" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Monthly Target</h3>
              <p className="text-xs text-gray-400">
                {hasTarget
                  ? `${formatCurrency(revenue)} of ${formatCurrency(target)}`
                  : 'No target set for this month'}
              </p>
            </div>
            {hasTarget && (
              <div className="ml-auto">
                <span className={`text-lg font-bold ${percentage >= 100 ? 'text-emerald-500' : percentage >= 50 ? 'text-amber-500' : 'text-red-500'}`}>
                  {percentage.toFixed(0)}%
                </span>
              </div>
            )}
          </div>

          {hasTarget ? (
            <div className="w-full h-3 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
              <motion.div
                className={`h-full rounded-full ${
                  percentage >= 100
                    ? 'bg-gradient-to-r from-emerald-400 to-emerald-500'
                    : percentage >= 50
                    ? 'bg-gradient-to-r from-amber-400 to-amber-500'
                    : 'bg-gradient-to-r from-red-400 to-red-500'
                }`}
                initial={{ width: 0 }}
                animate={{ width: `${displayPercentage}%` }}
                transition={{ delay: 0.4, duration: 0.8, ease: 'easeOut' }}
              />
            </div>
          ) : (
            <div className="w-full h-3 bg-gray-100 dark:bg-gray-700 rounded-full">
              <div className="h-full w-0 rounded-full bg-gray-300" />
            </div>
          )}

          {hasTarget && (
            <div className="flex justify-between mt-2">
              <span className="text-[10px] text-gray-400">₹0</span>
              <span className="text-[10px] text-gray-400">{formatCurrency(target)}</span>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  )
}
