'use client'

import React from 'react'
import { motion } from 'framer-motion'
import { Target, Flame, Trophy } from 'lucide-react'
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
  const isAchieved = percentage >= 100

  return (
    <div className="relative rounded-2xl bg-white dark:bg-gray-800/80 border border-gray-100 dark:border-gray-700/50 overflow-hidden">
      {/* Subtle gradient top accent */}
      <div className={`absolute top-0 left-0 right-0 h-1 ${isAchieved ? 'bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-500' : 'bg-gradient-to-r from-orange-400 via-amber-400 to-orange-500'}`} />

      <div className="p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          {/* Left: Icon + Info */}
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${isAchieved ? 'bg-gradient-to-br from-emerald-500 to-teal-500 shadow-lg shadow-emerald-500/20' : 'bg-gradient-to-br from-orange-500 to-amber-500 shadow-lg shadow-orange-500/20'}`}>
              {isAchieved ? <Trophy className="w-5 h-5 text-white" /> : <Target className="w-5 h-5 text-white" />}
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">Monthly Target</h3>
              <p className="text-xs text-gray-400 mt-0.5 truncate">
                {hasTarget
                  ? `${formatCurrency(revenue)} of ${formatCurrency(target)}`
                  : 'No target assigned this month'}
              </p>
            </div>
          </div>

          {/* Right: Percentage badge */}
          {hasTarget && (
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-bold ${
              isAchieved
                ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400'
                : percentage >= 50
                ? 'bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400'
                : 'bg-red-50 dark:bg-red-900/20 text-red-500 dark:text-red-400'
            }`}>
              <Flame className="w-3.5 h-3.5" />
              {percentage.toFixed(0)}%
            </div>
          )}
        </div>

        {/* Progress bar */}
        <div className="mt-4">
          <div className="w-full h-3 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
            <motion.div
              className={`h-full rounded-full ${
                isAchieved
                  ? 'bg-gradient-to-r from-emerald-400 to-teal-400'
                  : percentage >= 50
                  ? 'bg-gradient-to-r from-amber-400 to-orange-400'
                  : 'bg-gradient-to-r from-red-400 to-rose-400'
              }`}
              initial={{ width: 0 }}
              animate={{ width: `${displayPercentage}%` }}
              transition={{ delay: 0.3, duration: 1, ease: [0.25, 0.46, 0.45, 0.94] }}
            />
          </div>
          {hasTarget && (
            <div className="flex justify-between mt-1.5">
              <span className="text-[10px] text-gray-400 font-medium">₹0</span>
              <span className="text-[10px] text-gray-400 font-medium">{formatCurrency(target)}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
